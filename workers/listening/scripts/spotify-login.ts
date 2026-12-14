/**
 * Spotify login: authorize in the browser, then store client id, secret and
 * refresh token as worker secrets. Run again every 6 months, when Spotify
 * expires the refresh token (the worker sends an ntfy reminder first).
 * Nothing is printed or written to disk.
 * App setup: developer.spotify.com/dashboard → Web API, redirect URI below.
 */
const PORT = 8791;
const REDIRECT = `http://127.0.0.1:${PORT}/callback`;
const SCOPES = "user-read-currently-playing user-read-recently-played";

const id = process.env.SPOTIFY_CLIENT_ID || prompt("Spotify client ID:")?.trim();
const secret = process.env.SPOTIFY_CLIENT_SECRET || prompt("Spotify client secret:")?.trim();
if (!id || !secret) throw new Error("client id and secret are required");

const state = crypto.randomUUID();
const auth = new URL("https://accounts.spotify.com/authorize");
auth.search = new URLSearchParams({ client_id: id, response_type: "code", redirect_uri: REDIRECT, scope: SCOPES, state }).toString();

const code = await new Promise<string>((resolve, reject) => {
	const server = Bun.serve({
		hostname: "127.0.0.1",
		port: PORT,
		fetch(req) {
			const u = new URL(req.url);
			if (u.pathname !== "/callback") return new Response("not found", { status: 404 });
			const c = u.searchParams.get("code");
			setTimeout(() => server.stop(), 100);
			if (u.searchParams.get("state") !== state || !c) {
				reject(new Error(`authorize failed: ${u.searchParams.get("error") ?? "bad state"}`));
				return new Response("Login failed, see terminal.");
			}
			resolve(c);
			return new Response("Logged in. You can close this tab.");
		},
	});
	console.log(`Open this URL and approve:\n\n${auth}\n`);
});

const res = await fetch("https://accounts.spotify.com/api/token", {
	method: "POST",
	headers: { "Content-Type": "application/x-www-form-urlencoded", Authorization: `Basic ${btoa(`${id}:${secret}`)}` },
	body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: REDIRECT }),
});
const j = (await res.json()) as { refresh_token?: string; scope?: string; error?: string };
if (!res.ok || !j.refresh_token) throw new Error(`token exchange failed: ${res.status} ${j.error ?? ""}`);
console.log(`Granted scopes: ${j.scope}`);

const cwd = `${import.meta.dir}/..`;
const proc = Bun.spawn(["bunx", "wrangler", "secret", "bulk"], { cwd, stdin: "pipe", stdout: "inherit", stderr: "inherit" });
proc.stdin.write(JSON.stringify({ SPOTIFY_CLIENT_ID: id, SPOTIFY_CLIENT_SECRET: secret, SPOTIFY_REFRESH_TOKEN: j.refresh_token }));
proc.stdin.end();
if ((await proc.exited) !== 0) process.exit(1);

// The worker prefers a rotated refresh token in KV over the secret, so a stale
// one there would shadow this login; the cached access token and any back-off
// belong to the old login too. Then record when this login happened: Spotify
// expires it after 6 months, and the worker sends a reminder ahead of that.
const kv = async (...args: string[]) => {
	const p = Bun.spawn(["bunx", "wrangler", "kv", "key", ...args, "--binding", "VISITS", "--remote"], { cwd, stdout: "ignore", stderr: "inherit" });
	return p.exited;
};
for (const key of ["spotify:refresh", "spotify:access", "spotify:notice"]) await kv("delete", key);
const saved = Bun.spawn(["bunx", "wrangler", "kv", "key", "get", "spotify:state", "--binding", "VISITS", "--remote", "--text"], { cwd, stdout: "pipe", stderr: "ignore" });
const raw = (await new Response(saved.stdout).text()).trim();
if (raw.startsWith("{")) await kv("put", "spotify:state", JSON.stringify({ ...JSON.parse(raw), pausedUntil: 0 }));
process.exit(await kv("put", "spotify:authorized_at", String(Date.now())));
