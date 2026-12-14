/**
 * srcset for an album cover shown small (the strip tiles, 144-176 css px).
 * scripts/music/cover-thumbs.py writes the files; the full-size cover stays
 * the `src` fallback and is what the CD wall's textures load.
 */
export const COVER_THUMB_WIDTHS = [256, 512] as const;

export function coverThumbPath(cover: string, width: number): string | null {
	const match = /^\/music\/([^/]+)\.(?:jpe?g|png)$/.exec(cover);
	return match ? `/music/thumb/${match[1]}-${width}.webp` : null;
}

export function coverThumbSrcset(cover: string): string | undefined {
	const paths = COVER_THUMB_WIDTHS.map((w) => [coverThumbPath(cover, w), w]);
	if (paths.some(([p]) => p === null)) return undefined;
	return paths.map(([p, w]) => `${p} ${w}w`).join(", ");
}
