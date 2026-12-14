/**
 * Pure trim of Spotify's currently-playing + recently-played payloads down to
 * what the UI needs. Kept free of runtime APIs so it is unit-testable with `bun test`.
 */

export interface Track {
	name: string;
	artist: string;
	album: string;
	cover: string;
	url: string;
	nowPlaying: boolean;
	/** unix seconds; null while playing */
	playedAt: number | null;
}

export interface Feed {
	nowPlaying: boolean;
	tracks: Track[];
}

interface SpotifyImage {
	url: string;
	width?: number | null;
}

export interface SpotifyTrack {
	id?: string;
	type?: string;
	duration_ms?: number;
	name?: string;
	artists?: { name?: string }[];
	album?: { name?: string; images?: SpotifyImage[] };
	external_urls?: { spotify?: string };
}

/** GET /me/player/currently-playing (null for its 204 "nothing playing") */
export interface SpotifyCurrent {
	is_playing?: boolean;
	progress_ms?: number | null;
	item?: SpotifyTrack | null;
}

/** GET /me/player/recently-played */
export interface SpotifyRecent {
	items?: { track?: SpotifyTrack; played_at?: string }[];
}

/** the image closest to 300px wide, matching Last.fm's old "large" */
function pickCover(images: SpotifyImage[] = []): string {
	let best: SpotifyImage | undefined;
	for (const img of images) {
		if (!best || Math.abs((img.width ?? 0) - 300) < Math.abs((best.width ?? 0) - 300)) best = img;
	}
	return best?.url ?? "";
}

export function toTrack(t: SpotifyTrack, playedAt: number | null): Track {
	return {
		name: t.name ?? "",
		artist: (t.artists ?? []).map((a) => a.name ?? "").filter(Boolean).join(", "),
		album: t.album?.name ?? "",
		cover: pickCover(t.album?.images),
		url: t.external_urls?.spotify ?? "",
		nowPlaying: playedAt === null,
		playedAt,
	};
}

export function trimFeed(current: SpotifyCurrent | null, recent: SpotifyRecent, limit: number): Feed {
	const tracks: Track[] = [];
	const item = current?.item;
	// podcast episodes have no artist/album; skip them like recently-played does
	if (current?.is_playing && item && item.type === "track") tracks.push(toTrack(item, null));
	for (const { track, played_at } of recent.items ?? []) {
		if (!track) continue;
		const ms = Date.parse(played_at ?? "");
		tracks.push(toTrack(track, Number.isFinite(ms) ? Math.floor(ms / 1000) : 0));
	}
	const out = tracks.slice(0, limit);
	return { nowPlaying: out[0]?.nowPlaying ?? false, tracks: out };
}
