/**
 * Resized WebP covers, written by scripts/music/cover-thumbs.py. 256/512 make
 * the srcset for covers shown small (the strip tiles, 144-176 css px); 1024 is
 * the CD wall's texture, enough for an opened case on a 2x screen. The 1200px
 * source stays the `src` fallback.
 */
export const COVER_THUMB_WIDTHS = [256, 512] as const;
export const COVER_TEXTURE_WIDTH = 1024;

export function coverThumbPath(cover: string, width: number): string | null {
	const match = /^\/music\/([^/]+)\.(?:jpe?g|png)$/.exec(cover);
	return match ? `/music/thumb/${match[1]}-${width}.webp` : null;
}

/** the wall's texture for a cover: the 1024 WebP, or the cover itself if it has none */
export function coverTexturePath(cover: string): string {
	return coverThumbPath(cover, COVER_TEXTURE_WIDTH) ?? cover;
}

export function coverThumbSrcset(cover: string): string | undefined {
	const paths = COVER_THUMB_WIDTHS.map((w) => [coverThumbPath(cover, w), w]);
	if (paths.some(([p]) => p === null)) return undefined;
	return paths.map(([p, w]) => `${p} ${w}w`).join(", ");
}
