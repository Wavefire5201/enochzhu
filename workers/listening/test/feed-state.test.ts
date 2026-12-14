import { describe, expect, test } from "bun:test";
import {
	advance,
	emptyState,
	feedOf,
	IDLE_AFTER_MS,
	LIVE_GRACE_MS,
	needsRecent,
	RECENT_MAX_AGE_MS,
	shouldPoll,
} from "../src/feed-state";
import type { SpotifyCurrent, SpotifyRecent, SpotifyTrack } from "../src/trim";

const track = (id: string): SpotifyTrack => ({
	id,
	type: "track",
	name: id,
	duration_ms: 200_000,
	artists: [{ name: "Radiohead" }],
	album: { name: "In Rainbows", images: [{ url: `https://i.scdn.co/image/${id}`, width: 300 }] },
	external_urls: { spotify: `https://open.spotify.com/track/${id}` },
});
const playing = (id: string, progress = 50_000): SpotifyCurrent => ({ is_playing: true, progress_ms: progress, item: track(id) });
const recent: SpotifyRecent = { items: [{ track: track("old"), played_at: "2026-12-01T00:00:00.000Z" }] };
// a minute boundary that is also an idle-poll minute
const T0 = 1_797_000_000_000 - (1_797_000_000_000 % 300_000);

describe("advance", () => {
	test("a playing track is live until its end plus grace", () => {
		const s = advance(null, playing("a"), recent, T0, 12);
		expect(s.currentId).toBe("a");
		expect(s.liveUntil).toBe(T0 + 150_000 + LIVE_GRACE_MS);
		expect(s.history.map((t) => t.name)).toEqual(["old"]);
		expect(s.idleSince).toBe(0);
	});

	test("an unchanged minute serializes identically (no KV write)", () => {
		const s1 = advance(null, playing("a", 50_000), recent, T0, 12);
		const s2 = advance(s1, playing("a", 110_000), null, T0 + 60_000, 12);
		expect(JSON.stringify(s2)).toBe(JSON.stringify(s1));
	});

	test("keeps history when recently-played was not fetched", () => {
		const s1 = advance(null, null, recent, T0, 12);
		const s2 = advance(s1, playing("b"), null, T0 + 60_000, 12);
		expect(s2.history).toEqual(s1.history);
		expect(s2.recentAt).toBe(T0);
	});

	test("idleSince is set when playback stops and held while idle", () => {
		const s1 = advance(null, playing("a"), recent, T0, 12);
		const s2 = advance(s1, null, recent, T0 + 60_000, 12);
		const s3 = advance(s2, { is_playing: false, item: track("a") }, null, T0 + 120_000, 12);
		expect(s2.idleSince).toBe(T0 + 60_000);
		expect(s3.idleSince).toBe(T0 + 60_000);
		expect(s3.current).toBeNull();
	});

	test("a successful poll clears a back-off", () => {
		const paused = { ...emptyState(), pausedUntil: T0 + 999 };
		expect(advance(paused, null, recent, T0, 12).pausedUntil).toBe(0);
	});
});

describe("needsRecent", () => {
	const s = advance(null, playing("a"), recent, T0, 12);
	test("only on a track change or when stale", () => {
		expect(needsRecent(null, null, T0)).toBe(true);
		expect(needsRecent(s, "a", T0 + 60_000)).toBe(false);
		expect(needsRecent(s, "b", T0 + 60_000)).toBe(true);
		expect(needsRecent(s, null, T0 + 60_000)).toBe(true);
		expect(needsRecent(s, "a", T0 + RECENT_MAX_AGE_MS + 1)).toBe(true);
	});
});

describe("shouldPoll", () => {
	test("waits out a back-off", () => {
		const s = { ...emptyState(), pausedUntil: T0 + 60_000 };
		expect(shouldPoll(s, T0)).toBe(false);
		expect(shouldPoll(s, T0 + 60_000)).toBe(true);
	});

	test("slows to every fifth minute after a long idle", () => {
		const s = { ...emptyState(), idleSince: T0 - IDLE_AFTER_MS - 1 };
		expect(shouldPoll(s, T0)).toBe(true);
		expect(shouldPoll(s, T0 + 60_000)).toBe(false);
		expect(shouldPoll(s, T0 + 300_000)).toBe(true);
		// recently idle: still every minute
		expect(shouldPoll({ ...s, idleSince: T0 - 60_000 }, T0 + 60_000)).toBe(true);
	});
});

describe("feedOf", () => {
	test("shows the live track over history", () => {
		const s = advance(null, playing("a"), recent, T0, 12);
		const feed = feedOf(s, T0 + 1000, 12);
		expect(feed.nowPlaying).toBe(true);
		expect(feed.tracks.map((t) => t.name)).toEqual(["a", "old"]);
	});

	test("drops a track whose deadline passed (polling stalled)", () => {
		const s = advance(null, playing("a"), recent, T0, 12);
		const feed = feedOf(s, s.liveUntil + 1, 12);
		expect(feed.nowPlaying).toBe(false);
		expect(feed.tracks.map((t) => t.name)).toEqual(["old"]);
	});
});
