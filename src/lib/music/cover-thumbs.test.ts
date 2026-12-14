import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { musicEntries } from "../../content/music";
import { COVER_THUMB_WIDTHS, coverThumbPath } from "./cover-thumbs";

describe("cover thumbs", () => {
	test("every cover has its thumbs (run scripts/music/cover-thumbs.py)", () => {
		const missing = musicEntries
			.filter((e) => e.cover)
			.flatMap((e) =>
				COVER_THUMB_WIDTHS.map((w) => coverThumbPath(e.cover!, w)),
			)
			.filter((p) => !p || !existsSync(`static${p}`));
		expect(missing).toEqual([]);
	});

	test("non-music paths get no thumb", () => {
		expect(coverThumbPath("https://example.com/a.jpg", 256)).toBeNull();
	});
});
