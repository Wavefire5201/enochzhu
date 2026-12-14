/**
 * The polled listening state the cron keeps in KV, and the pure rules for
 * advancing it. Visitors never reach Spotify: they read the last state the
 * cron wrote, so Spotify traffic is fixed by the schedule, not by how many
 * tabs are open. Free of runtime APIs so it is unit-testable with `bun test`.
 */
import { type Feed, type SpotifyCurrent, type SpotifyRecent, type Track, toTrack, trimFeed } from "./trim";

export interface FeedState {
	/** the playing track, or null */
	current: Track | null;
	/** Spotify id of `current`, to notice a track change cheaply */
	currentId: string | null;
	/**
	 * ms epoch: `current` counts as live until about when the track should end.
	 * If polling stops (quota, expired login) the feed stops claiming
	 * "now playing" on its own instead of pinning a stale track.
	 */
	liveUntil: number;
	/** recently-played, newest first */
	history: Track[];
	/** ms epoch of the last recently-played fetch */
	recentAt: number;
	/** ms epoch since nothing has been playing; 0 while playing */
	idleSince: number;
	/** ms epoch: no Spotify calls before this (429 back-off) */
	pausedUntil: number;
}

/** slack past the track's end, covering the gap between two cron runs */
export const LIVE_GRACE_MS = 90_000;
/** a track whose length is unknown stays live this long */
const LIVE_FALLBACK_MS = 600_000;
/** recently-played only changes when a track ends, which a track change shows; refetch anyway this often */
export const RECENT_MAX_AGE_MS = 3_600_000;
/** after this long with nothing playing, poll every IDLE_EVERY_MIN minutes instead of every minute */
export const IDLE_AFTER_MS = 1_800_000;
export const IDLE_EVERY_MIN = 5;

/** Whether this cron tick should call Spotify at all. */
export function shouldPoll(state: FeedState | null, now: number): boolean {
	if (!state) return true;
	if (now < state.pausedUntil) return false;
	const idle = state.current === null && state.idleSince > 0 && now - state.idleSince > IDLE_AFTER_MS;
	return !idle || Math.floor(now / 60_000) % IDLE_EVERY_MIN === 0;
}

/** The playing track and its id, or nulls (paused, nothing, or a podcast episode). */
export function playingTrack(current: SpotifyCurrent | null): { id: string; track: Track } | null {
	const item = current?.item;
	if (!current?.is_playing || !item || item.type !== "track") return null;
	const id = item.id ?? item.external_urls?.spotify ?? item.name ?? "";
	return { id, track: toTrack(item, null) };
}

/** Whether recently-played must be fetched alongside currently-playing. */
export function needsRecent(state: FeedState | null, currentId: string | null, now: number): boolean {
	return !state || currentId !== state.currentId || now - state.recentAt > RECENT_MAX_AGE_MS;
}

/**
 * Fold one poll into the state. `recent` is null when it was not fetched, and
 * the previous history is kept. Fields only change on real transitions, so an
 * unchanged minute serializes identically and costs no KV write.
 */
export function advance(
	prev: FeedState | null,
	current: SpotifyCurrent | null,
	recent: SpotifyRecent | null,
	now: number,
	limit: number,
): FeedState {
	const playing = playingTrack(current);
	let liveUntil = 0;
	if (playing) {
		const sameTrack = prev?.currentId === playing.id;
		// keep the old deadline until it is close, so it doesn't jitter every minute
		if (sameTrack && prev && prev.liveUntil - now > 60_000) {
			liveUntil = prev.liveUntil;
		} else {
			const duration = current?.item?.duration_ms;
			const progress = current?.progress_ms ?? 0;
			liveUntil = now + LIVE_GRACE_MS + (duration ? Math.max(0, duration - progress) : LIVE_FALLBACK_MS);
		}
	}
	return {
		current: playing?.track ?? null,
		currentId: playing?.id ?? null,
		liveUntil,
		history: recent ? trimFeed(null, recent, limit).tracks : (prev?.history ?? []),
		recentAt: recent ? now : (prev?.recentAt ?? 0),
		idleSince: playing ? 0 : prev?.idleSince || now,
		pausedUntil: 0,
	};
}

export function emptyState(): FeedState {
	return { current: null, currentId: null, liveUntil: 0, history: [], recentAt: 0, idleSince: 0, pausedUntil: 0 };
}

/** The visitor-facing feed: the live track (if still plausibly playing) over the history. */
export function feedOf(state: FeedState, now: number, limit: number): Feed {
	const live = state.current && now < state.liveUntil ? [state.current] : [];
	const tracks = [...live, ...state.history].slice(0, limit);
	return { nowPlaying: live.length > 0, tracks };
}
