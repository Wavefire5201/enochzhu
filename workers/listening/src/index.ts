/**
 * Spotify proxy for the site's live listening feed.
 * A cron polls Spotify about once a minute and keeps the trimmed state in KV;
 * visitors only ever read that state. Spotify's Development Mode quota is per
 * developer account, and the old per-request fetch (2 calls per colo per 10s
 * while any tab was open) used it up: HTTP 429, reason QUOTA_EXCEEDED. The
 * SvelteKit site stays fully static; this worker is the only stateful piece.
 */
import { advance, emptyState, type FeedState, feedOf, needsRecent, playingTrack, shouldPoll } from "./feed-state";
import type { SpotifyCurrent, SpotifyRecent } from "./trim";

const SPOTIFY_API = "https://api.spotify.com/v1/me/player";
const SPOTIFY_TOKEN_URL = "https://accounts.spotify.com/api/token";
/** KV key for a rotated refresh token, which then wins over the secret (spotify-login clears it) */
const REFRESH_KEY = "spotify:refresh";
/** KV key for the access token, so each cron isolate doesn't mint its own */
const ACCESS_KEY = "spotify:access";
/** KV key for the polled FeedState */
const STATE_KEY = "spotify:state";
/** KV key: ms epoch of the last `bun run spotify-login` (written by the script) */
const AUTHORIZED_AT_KEY = "spotify:authorized_at";
/** KV key that holds back a second owner notice within a day */
const NOTICE_KEY = "spotify:notice";
/** Spotify refresh tokens die 6 months after login; start reminding a couple of weeks early */
const REAUTH_WARN_MS = 165 * 86_400_000;
/** edge + browser cache TTL, seconds — matches the site's 10s poll */
const CACHE_TTL = 10;
const TRACK_LIMIT = 12;
/** album art is immutable — cache it hard once fetched */
const IMG_CACHE_TTL = 31536000;
/**
 * Only these hosts may be proxied through /img (never an open proxy). Spotify
 * serves album art from i.scdn.co.
 */
const IMG_HOSTS = new Set(["i.scdn.co"]);
/**
 * Visit notifications are rate-limited twice over: at most one note per
 * NOTIFY_BUCKET window (so a burst of distinct visitors cannot fan out into a
 * burst of notes) and at most NOTIFY_DAILY_CAP in a day. Both live in KV, whose
 * reads are edge-cached for ~60s — coarse by design, which is all a cap needs.
 */
const NOTIFY_BUCKET_MS = 300_000;
/** KV's minimum expirationTtl is 60s; two buckets of slack keeps it honest */
const NOTIFY_BUCKET_TTL = 600;
const NOTIFY_DAILY_CAP = 200;
const NOTIFY_DAY_TTL = 90000;

export type VisitEnv = Env & {
	BLACKLISTED_LOCATIONS?: string;
	/** ntfy topic URL, e.g. https://ntfy.sh/<unguessable-topic> — a secret */
	NTFY_URL?: string;
	/** optional bearer token for a reserved / self-hosted topic */
	NTFY_TOKEN?: string;
};

export default {
	async fetch(request, env, ctx): Promise<Response> {
		const cors = corsHeaders(request.headers.get("Origin"), env);

		if (request.method === "OPTIONS") {
			return new Response(null, { status: 204, headers: cors });
		}
		if (request.method !== "GET") {
			return json({ error: "method not allowed" }, 405, cors);
		}

		// first-party, edge-cached album art — avoids the third-party image host
		// that content/DNS blockers flag (same reasoning as the custom domain)
		if (new URL(request.url).pathname === "/img") {
			return proxyImage(request);
		}

		// ambient visitor trace — a cumulative count plus the previous visitor's
		// coarse trace. Independent of the Spotify config below.
		if (new URL(request.url).pathname === "/visit") {
			return handleVisit(request, env, ctx, cors);
		}

		if (!env.SPOTIFY_CLIENT_ID || !env.SPOTIFY_CLIENT_SECRET || !env.SPOTIFY_REFRESH_TOKEN) {
			return json({ error: "not configured" }, 503, cors);
		}

		// one assembled feed per colo per CACHE_TTL, so visitors don't fan out to Spotify
		const origin = new URL(request.url).origin;
		const cacheKey = new Request(`${origin}/__feed`);
		const hit = await caches.default.match(cacheKey);
		if (hit) return json(await hit.json(), 200, cors, CACHE_TTL);

		try {
			const state = await env.VISITS.get<FeedState>(STATE_KEY, "json");
			// no state yet: the cron writes one within a minute of the first deploy
			if (!state) return json({ error: "warming up" }, 503, cors);
			const feed = feedOf(state, Date.now(), TRACK_LIMIT);
			// route covers through our own /img so they are first-party + edge-cached
			const upstreamCovers = new Set<string>();
			for (const track of feed.tracks) {
				if (track.cover) {
					if (allowedImageUrl(track.cover)) upstreamCovers.add(track.cover);
					track.cover = `${origin}/img?u=${encodeURIComponent(track.cover)}`;
				}
			}
			ctx.waitUntil(warmCovers([...upstreamCovers].slice(0, TRACK_LIMIT)));
			ctx.waitUntil(caches.default.put(cacheKey, json(feed, 200, {}, CACHE_TTL)));
			return json(feed, 200, cors, CACHE_TTL);
		} catch (err) {
			console.log(
				JSON.stringify({
					level: "error",
					event: "feed_read_failed",
					message: String(err),
				}),
			);
			return json({ error: "upstream" }, 502, cors);
		}
	},

	async scheduled(_controller, env, ctx): Promise<void> {
		if (!env.SPOTIFY_CLIENT_ID || !env.SPOTIFY_CLIENT_SECRET || !env.SPOTIFY_REFRESH_TOKEN) return;
		ctx.waitUntil(poll(env));
	},
} satisfies ExportedHandler<Env>;

/** Spotify said stop: wait `waitMs` before calling again. */
class SpotifyLimited extends Error {
	constructor(
		readonly waitMs: number,
		readonly reason: string,
	) {
		super(`spotify 429 ${reason}`);
	}
}

/** The refresh token is dead (6-month expiry or revoked): only a new login fixes it. */
class LoginExpired extends Error {}

/** One cron tick: maybe call Spotify, fold the answer into the KV state, write it only if it changed. */
async function poll(env: Env): Promise<void> {
	const now = Date.now();
	const prev = await env.VISITS.get<FeedState>(STATE_KEY, "json");
	const before = JSON.stringify(prev);
	let next: FeedState;
	try {
		await remindReauth(env, now);
		if (!shouldPoll(prev, now)) return;
		const current = await spotifyGet<SpotifyCurrent>("/currently-playing", env);
		const recent = needsRecent(prev, playingTrack(current)?.id ?? null, now)
			? await spotifyGet<SpotifyRecent>(`/recently-played?limit=${TRACK_LIMIT}`, env)
			: null;
		next = advance(prev, current, recent, now, TRACK_LIMIT);
	} catch (err) {
		if (err instanceof SpotifyLimited) {
			next = { ...(prev ?? emptyState()), pausedUntil: now + err.waitMs };
		} else if (err instanceof LoginExpired) {
			// back off an hour so a dead login is one notice and 24 calls a day, not 1440
			next = { ...(prev ?? emptyState()), pausedUntil: now + 3_600_000 };
			await notifyOwner(env, "spotify login expired", "the listening feed is frozen. run `bun run spotify-login` in workers/listening");
		} else {
			console.log(JSON.stringify({ level: "error", event: "spotify_poll_failed", message: String(err) }));
			return;
		}
		console.log(JSON.stringify({ level: "warn", event: "spotify_paused", message: err.message, until: new Date(next.pausedUntil).toISOString() }));
	}
	if (JSON.stringify(next) !== before) await env.VISITS.put(STATE_KEY, JSON.stringify(next));
}

/** Hourly: nudge the owner once a day when the 6-month login is close to expiring. */
async function remindReauth(env: Env, now: number): Promise<void> {
	if (new Date(now).getUTCMinutes() !== 0) return;
	const at = Number(await env.VISITS.get(AUTHORIZED_AT_KEY));
	if (!at || now - at < REAUTH_WARN_MS) return;
	const left = Math.max(0, Math.round((at + 182 * 86_400_000 - now) / 86_400_000));
	await notifyOwner(env, "spotify login expires soon", `about ${left} days left. run \`bun run spotify-login\` in workers/listening`);
}

/** GET a /me/player endpoint; null for 204 (nothing playing). */
async function spotifyGet<T>(path: string, env: Env): Promise<T | null> {
	const res = await fetch(`${SPOTIFY_API}${path}`, { headers: { Authorization: `Bearer ${await accessToken(env)}` } });
	if (res.status === 204) return null;
	if (res.ok) return (await res.json()) as T;
	const body = (await res.text()).slice(0, 300);
	if (res.status === 401) {
		token = null;
		await env.VISITS.delete(ACCESS_KEY);
	}
	if (res.status === 429) {
		// QUOTA_EXCEEDED is a stop signal, not a burst limit: wait an hour unless told otherwise
		const quota = body.includes("QUOTA_EXCEEDED");
		const retry = Number(res.headers.get("Retry-After")) * 1000;
		const wait = Math.max(60_000, retry || (quota ? 3_600_000 : 300_000));
		throw new SpotifyLimited(wait, quota ? "QUOTA_EXCEEDED" : "rate limited");
	}
	throw new Error(`spotify ${res.status} ${path} ${body}`);
}

/** access token, reused in this isolate and shared through KV until a minute before expiry */
let token: { value: string; exp: number } | null = null;

async function accessToken(env: Env): Promise<string> {
	if (token && Date.now() < token.exp) return token.value;
	const shared = await env.VISITS.get<{ value: string; exp: number }>(ACCESS_KEY, "json");
	if (shared && Date.now() < shared.exp) {
		token = shared;
		return token.value;
	}
	const refresh = (await env.VISITS.get(REFRESH_KEY)) ?? env.SPOTIFY_REFRESH_TOKEN;
	const res = await fetch(SPOTIFY_TOKEN_URL, {
		method: "POST",
		headers: {
			"Content-Type": "application/x-www-form-urlencoded",
			Authorization: `Basic ${btoa(`${env.SPOTIFY_CLIENT_ID}:${env.SPOTIFY_CLIENT_SECRET}`)}`,
		},
		body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: refresh }),
	});
	const j = (await res.json()) as { access_token?: string; expires_in?: number; refresh_token?: string; error?: string };
	if (j.error === "invalid_grant") throw new LoginExpired("spotify refresh token rejected");
	if (!res.ok || !j.access_token) throw new Error(`spotify token ${res.status} ${j.error ?? ""}`);
	if (j.refresh_token && j.refresh_token !== refresh) await env.VISITS.put(REFRESH_KEY, j.refresh_token);
	const ttl = (j.expires_in ?? 3600) - 60;
	token = { value: j.access_token, exp: Date.now() + ttl * 1000 };
	await env.VISITS.put(ACCESS_KEY, JSON.stringify(token), { expirationTtl: Math.max(60, ttl) });
	return token.value;
}

/** The allowlist gate, shared by /img and the cover warmer. Null → not ours. */
function allowedImageUrl(src: string): URL | null {
	let target: URL;
	try {
		target = new URL(src);
	} catch {
		return null;
	}
	if (target.protocol !== "https:" || !IMG_HOSTS.has(target.hostname)) {
		return null;
	}
	return target;
}

/**
 * Pull each cover into the edge cache while the visitor is still reading the
 * feed response, so the /img requests their browser fires a moment later are
 * already warm. It has to happen here, inside their own request: Cloudflare's
 * cache is per-colo, so a cron would only ever warm whichever colo the
 * scheduled run landed in — never the one this visitor is talking to.
 * Best-effort by construction: allSettled swallows every upstream failure, and
 * the body is cancelled because only the cache entry is wanted.
 */
async function warmCovers(covers: string[]): Promise<void> {
	await Promise.allSettled(
		covers.map(async (url) => {
			const res = await fetch(url, {
				cf: { cacheTtl: IMG_CACHE_TTL, cacheEverything: true },
			});
			await res.body?.cancel();
		}),
	);
}

/** Proxy + edge-cache an allowlisted album-art URL. Loaded via <img>, so no CORS. */
async function proxyImage(request: Request): Promise<Response> {
	const src = new URL(request.url).searchParams.get("u");
	if (!src) return new Response("missing u", { status: 400 });
	if (!URL.canParse(src)) return new Response("bad url", { status: 400 });
	const target = allowedImageUrl(src);
	if (!target) return new Response("forbidden", { status: 403 });
	const upstream = await fetch(target.toString(), {
		cf: { cacheTtl: IMG_CACHE_TTL, cacheEverything: true },
	});
	if (!upstream.ok) return new Response("upstream", { status: 502 });
	const headers = new Headers();
	headers.set(
		"Content-Type",
		upstream.headers.get("Content-Type") ?? "image/jpeg",
	);
	headers.set("Cache-Control", `public, max-age=${IMG_CACHE_TTL}, immutable`);
	return new Response(upstream.body, { status: 200, headers });
}

/**
 * Ambient visitor trace: a cumulative visit count and the coarse trace (city /
 * country + when) of the visitor immediately BEFORE this one — so each visitor
 * sees "someone was here 3h ago from Tokyo". Deliberately privacy-light: the IP
 * is only used, salted-and-hashed with the UTC date, to dedupe same-day
 * refreshes (24h TTL); the raw IP is never stored. Best-effort — KV is
 * eventually consistent and the increment is not atomic, which is fine at this
 * traffic, and any failure just leaves the trace hidden on the site.
 */
async function handleVisit(
	request: Request,
	env: Env,
	ctx: ExecutionContext,
	cors: Record<string, string>,
): Promise<Response> {
	const kv = (env as unknown as { VISITS?: KVNamespace }).VISITS;
	if (!kv) return json({ error: "not configured" }, 503, cors);

	const cf = request.cf as { city?: string; country?: string } | undefined;
	const place = [cf?.city, cf?.country].filter(Boolean).join(", ");
	const isBlacklistedLocation = locationIsBlacklisted(
		place,
		(env as VisitEnv).BLACKLISTED_LOCATIONS,
	);

	const total = parseInt((await kv.get("total")) ?? "0", 10) || 0;
	const last = (await kv.get("last", "json")) as {
		t: number;
		place: string;
	} | null;

	// dedupe same-day refreshes without keeping the IP: only a salted hash is
	// stored, and only for a day
	const ip = request.headers.get("CF-Connecting-IP") ?? "";
	const day = new Date().toISOString().slice(0, 10);
	const seenKey = `seen:${await sha256(`${ip}:${day}`)}`;
	if (await kv.get(seenKey)) {
		return json({ count: total, last }, 200, cors);
	}

	const now = Math.floor(Date.now() / 1000);
	// The new visitor is counted and shown whoever came before them. Blacklisted
	// locations deliberately do not replace the public trace, so local testing
	// cannot expose a real city or hide the previous non-blacklisted visitor.
	await kv.put("total", String(total + 1));
	if (!isBlacklistedLocation) {
		await kv.put("last", JSON.stringify({ t: now, place }));
	}
	await kv.put(seenKey, "1", { expirationTtl: 86400 });

	// push a note about the new visitor — after the response, never blocking it.
	// Own-location (blacklisted) visits are skipped so local testing stays quiet.
	if (!isBlacklistedLocation) {
		const from = new URL(request.url).searchParams.get("from") ?? "";
		ctx.waitUntil(
			notifyVisit(env as VisitEnv, kv, {
				n: total + 1,
				place,
				from: referrerHost(from),
				ua: request.headers.get("User-Agent") ?? "",
			}),
		);
	}
	return json({ count: total + 1, last }, 200, cors);
}

/**
 * Push a "someone visited" note to an ntfy topic. Off by default: with no
 * NTFY_URL configured this is a no-op. The topic URL is a secret so it never
 * ships in the site bundle, and the same-day IP dedupe above means a visitor
 * produces at most one note per day. The KV rate limit below caps the rest:
 * ntfy.sh's free tier allows 250/day and 60 in a burst, and a spike drops
 * notes, never the visit. Nothing derived from the topic URL is ever logged.
 */
export async function notifyVisit(
	env: VisitEnv,
	kv: KVNamespace,
	v: { n: number; place: string; from: string; ua: string },
): Promise<void> {
	if (!env.NTFY_URL) return;
	if (!(await claimNotifySlot(kv))) return;
	const where = v.place ? ` from ${v.place}` : "";
	const via = v.from ? ` via ${v.from}` : "";
	const headers: Record<string, string> = {
		Title: `visitor no. ${v.n.toLocaleString("en-US")}`,
		Tags: "eyes",
		Priority: "low",
	};
	await postNtfy(env, headers, `someone is on enochzhu.com${where}${via}\n${deviceHint(v.ua)}`);
}

/**
 * A note to the owner about the feed itself (login expiring or expired), at
 * most one a day. Shares the visit topic; no-op without NTFY_URL.
 */
async function notifyOwner(env: Env, title: string, body: string): Promise<void> {
	const venv = env as VisitEnv;
	if (!venv.NTFY_URL) return;
	if (await env.VISITS.get(NOTICE_KEY)) return;
	await env.VISITS.put(NOTICE_KEY, "1", { expirationTtl: 86_400 });
	await postNtfy(venv, { Title: title, Tags: "warning", Priority: "default" }, body);
}

async function postNtfy(env: VisitEnv, headers: Record<string, string>, body: string): Promise<void> {
	if (!env.NTFY_URL) return;
	if (env.NTFY_TOKEN) headers.Authorization = `Bearer ${env.NTFY_TOKEN}`;
	try {
		const res = await fetch(env.NTFY_URL, { method: "POST", headers, body });
		await res.body?.cancel();
		// status only — a runtime fetch error embeds the URL, and that URL is the
		// secret topic, so neither it nor the error message may reach the log
		if (!res.ok) {
			console.log(
				JSON.stringify({
					level: "warn",
					event: "ntfy_rejected",
					status: res.status,
				}),
			);
		}
	} catch (err) {
		console.log(
			JSON.stringify({
				level: "warn",
				event: "ntfy_failed",
				error: err instanceof Error ? err.name : "unknown",
			}),
		);
	}
}

/**
 * Take one notification slot, or report there is none. Coarse on purpose: KV is
 * eventually consistent, so a simultaneous burst can slip an extra note or two
 * through — the point is a ceiling, not an exact count.
 */
async function claimNotifySlot(kv: KVNamespace): Promise<boolean> {
	const bucketKey = `ntfy:bucket:${Math.floor(Date.now() / NOTIFY_BUCKET_MS)}`;
	if (await kv.get(bucketKey)) return false;

	const dayKey = `ntfy:day:${new Date().toISOString().slice(0, 10)}`;
	const sentToday = parseInt((await kv.get(dayKey)) ?? "0", 10) || 0;
	if (sentToday >= NOTIFY_DAILY_CAP) return false;

	await kv.put(bucketKey, "1", { expirationTtl: NOTIFY_BUCKET_TTL });
	await kv.put(dayKey, String(sentToday + 1), { expirationTtl: NOTIFY_DAY_TTL });
	return true;
}

/** "https://news.ycombinator.com/item?id=1" → "news.ycombinator.com"; junk → "" */
export function referrerHost(ref: string): string {
	if (!ref || !URL.canParse(ref)) return "";
	const url = new URL(ref);
	// the value lands in a notification body, so only real web referrers pass:
	// other schemes (javascript:, data:) and anything that is not a plain
	// hostname — percent-escapes, spaces, injected punctuation — are dropped
	if (url.protocol !== "http:" && url.protocol !== "https:") return "";
	const host = url.hostname.toLowerCase();
	if (!/^[a-z0-9.-]+$/i.test(host)) return "";
	// own-site navigation is not a referral
	if (host === "enochzhu.com" || host.endsWith(".enochzhu.com")) return "";
	return host.slice(0, 80);
}

/** coarse, non-identifying device line for the note body */
function deviceHint(ua: string): string {
	const os = /iPhone|iPad/.test(ua)
		? "ios"
		: /Android/.test(ua)
			? "android"
			: /Macintosh/.test(ua)
				? "macos"
				: /Windows/.test(ua)
					? "windows"
					: /Linux/.test(ua)
						? "linux"
						: "unknown os";
	const kind = /Mobile|iPhone|Android/.test(ua) ? "phone" : "desktop";
	return `${kind} ・ ${os}`;
}

/**
 * Semicolon-separated, case-insensitive location fragments. We support a
 * city alone ("chicago") or the exact Cloudflare form ("chicago, us").
 */
function locationIsBlacklisted(place: string, configured?: string): boolean {
	const normalizedPlace = place.trim().toLocaleLowerCase();
	if (!normalizedPlace || !configured) return false;

	return configured
		.split(";")
		.map((entry) => entry.trim().toLocaleLowerCase())
		.filter(Boolean)
		.some(
			(entry) =>
				entry === normalizedPlace ||
				normalizedPlace
					.split(",")
					.map((part) => part.trim())
					.includes(entry),
		);
}

async function sha256(input: string): Promise<string> {
	const digest = await crypto.subtle.digest(
		"SHA-256",
		new TextEncoder().encode(input),
	);
	return [...new Uint8Array(digest)]
		.map((b) => b.toString(16).padStart(2, "0"))
		.join("");
}

function corsHeaders(origin: string | null, env: Env): Record<string, string> {
	const headers: Record<string, string> = { Vary: "Origin" };
	const allowed = env.ALLOWED_ORIGINS.split(",").map((o) => o.trim());
	if (origin && allowed.includes(origin)) {
		headers["Access-Control-Allow-Origin"] = origin;
		headers["Access-Control-Allow-Methods"] = "GET, OPTIONS";
	}
	return headers;
}

function json(
	body: unknown,
	status: number,
	cors: Record<string, string>,
	maxAge = 0,
): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: {
			"Content-Type": "application/json",
			"Cache-Control": maxAge > 0 ? `public, max-age=${maxAge}` : "no-store",
			...cors,
		},
	});
}
