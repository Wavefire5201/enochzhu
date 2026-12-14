import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { musicEntries } from "../../content/music";
import {
	COVER_TEXTURE_WIDTH,
	COVER_THUMB_WIDTHS,
	coverThumbPath,
	coverTexturePath,
} from "./cover-thumbs";

describe("cover thumbs", () => {
	test("every cover has its thumbs (run scripts/music/cover-thumbs.py)", () => {
		const missing = musicEntries
			.filter((e) => e.cover)
			.flatMap((e) =>
				[...COVER_THUMB_WIDTHS, COVER_TEXTURE_WIDTH].map((w) =>
					coverThumbPath(e.cover!, w),
				),
			)
			.filter((p) => !p || !existsSync(`static${p}`));
		expect(missing).toEqual([]);
	});

	test("non-music paths get no thumb", () => {
		expect(coverThumbPath("https://example.com/a.jpg", 256)).toBeNull();
		// the wall then textures the cover as given
		expect(coverTexturePath("https://example.com/a.jpg")).toBe(
			"https://example.com/a.jpg",
		);
	});
});
