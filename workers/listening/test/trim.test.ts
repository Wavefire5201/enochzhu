import { describe, expect, test } from "bun:test";
import { type SpotifyTrack, trimFeed } from "../src/trim";

const track = (name: string, cover: string): SpotifyTrack => ({
	type: "track",
	name,
	artists: [{ name: "Radiohead" }],
	album: {
		name: "In Rainbows",
		images: [
			{ url: `${cover}-640`, width: 640 },
			{ url: cover, width: 300 },
			{ url: `${cover}-64`, width: 64 },
		],
	},
	external_urls: { spotify: `https://open.spotify.com/track/${name}` },
});

const playing = track("Weird Fishes", "https://i.scdn.co/image/wf");
const played = { track: track("Reckoner", "https://i.scdn.co/image/rk"), played_at: "2025-07-10T17:53:20.000Z" };

describe("trimFeed", () => {
	test("puts the playing track first with null playedAt", () => {
		const feed = trimFeed({ is_playing: true, item: playing }, { items: [played] }, 12);
		expect(feed.nowPlaying).toBe(true);
		expect(feed.tracks[0]).toEqual({
			name: "Weird Fishes",
			artist: "Radiohead",
			album: "In Rainbows",
			cover: "https://i.scdn.co/image/wf",
			url: "https://open.spotify.com/track/Weird Fishes",
			nowPlaying: true,
			playedAt: null,
		});
		expect(feed.tracks[1]?.nowPlaying).toBe(false);
		expect(feed.tracks[1]?.playedAt).toBe(1752170000);
	});

	test("paused, idle (204) and episodes fall back to history", () => {
		for (const current of [{ is_playing: false, item: playing }, null, { is_playing: true, item: { type: "episode" } }]) {
			const feed = trimFeed(current, { items: [played] }, 12);
			expect(feed.nowPlaying).toBe(false);
			expect(feed.tracks).toHaveLength(1);
		}
	});

	test("joins multiple artists", () => {
		const t = { ...played.track, artists: [{ name: "A" }, { name: "B" }] };
		expect(trimFeed(null, { items: [{ ...played, track: t }] }, 12).tracks[0]?.artist).toBe("A, B");
	});

	test("empty payloads yield an empty feed, not a throw", () => {
		expect(trimFeed(null, {}, 12)).toEqual({ nowPlaying: false, tracks: [] });
	});

	test("respects the limit", () => {
		const feed = trimFeed({ is_playing: true, item: playing }, { items: Array.from({ length: 13 }, () => played) }, 12);
		expect(feed.tracks).toHaveLength(12);
	});

	test("missing fields degrade to empty strings", () => {
		const feed = trimFeed(null, { items: [{ track: { name: "?" } }] }, 12);
		expect(feed.tracks[0]).toEqual({
			name: "?",
			artist: "",
			album: "",
			cover: "",
			url: "",
			nowPlaying: false,
			playedAt: 0,
		});
	});
});
