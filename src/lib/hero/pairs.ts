export interface HeroPair {
	id: string;
	label: string;
	photo: string;
	depth: string;
	/**
	 * Stills of the tuned glyph render for the static <img> layer (the LCP
	 * element and every fallback path). Two widths served via srcset — the
	 * glyph texture compresses poorly, so mobile must get the small file.
	 * Regenerate with scripts/hero/capture-posters.mjs after retuning.
	 */
	poster: { small: string; large: string };
	/** width / height of the source photograph */
	aspect: number;
	/** normalized focal point retained when the landscape source is cropped */
	focus: readonly [x: number, y: number];
	/**
	 * Unsplash attribution, rendered bottom-left over the hero. Omit for
	 * uncredited/non-Unsplash images. `url` points to the photo's Unsplash page
	 * (append `?utm_source=enochzhu&utm_medium=referral` per their guidelines).
	 */
	credit?: { name: string; url: string };
}

/**
 * Curated (photo, depth map) pairs. Swapping or adding a pair is data, not
 * code: add the wallpaper url to scripts/hero/input.txt and run
 * scripts/hero/backdrops.py, which crops the photo, builds its depth map and
 * writes the entry below; then scripts/hero/capture-posters.mjs for the
 * poster stills. See scripts/hero/README.md.
 *
 * To attribute: add `credit: { name: "Jane Doe", url: "https://unsplash.com/photos/…" }`
 * to a pair below; it appears bottom-left over the hero automatically.
 */
export const heroPairs: HeroPair[] = [
	{
		id: "mountain",
		label: "mountain",
		photo: "/hero/mountain.jpeg",
		poster: {
			small: "/hero/mountain-poster-800.webp",
			large: "/hero/mountain-poster-1600.webp",
		},
		depth: "/hero/depth/mountain.png",
		aspect: 1920 / 800,
		focus: [0.5, 0.5],
		credit: {
			name: "robert haverly",
			url: "https://unsplash.com/photos/mqpGa3H_w7M?utm_source=enochzhu&utm_medium=referral",
		},
	},
	{
		id: "forest-road",
		label: "forest road",
		photo: "/hero/forest-road.jpeg",
		poster: {
			small: "/hero/forest-road-poster-800.webp",
			large: "/hero/forest-road-poster-1600.webp",
		},
		depth: "/hero/depth/forest-road.png",
		aspect: 1920 / 800,
		focus: [0.5, 0.5],
		credit: {
			name: "karina skrypnik",
			url: "https://unsplash.com/photos/-EQ8L9lY50A?utm_source=enochzhu&utm_medium=referral",
		},
	},
	{
		// test: same photo, depth map made in Gemini instead of Depth Anything
		// (scripts/hero/import-depth.py). Flip between the two in the switcher,
		// or force it on a phone with /?hero=forest-road-gemini.
		id: "forest-road-gemini",
		label: "forest road (gemini)",
		photo: "/hero/forest-road.jpeg",
		poster: {
			small: "/hero/forest-road-gemini-poster-800.webp",
			large: "/hero/forest-road-gemini-poster-1600.webp",
		},
		depth: "/hero/depth/forest-road-gemini.png",
		aspect: 1920 / 800,
		focus: [0.5, 0.5],
		credit: {
			name: "karina skrypnik",
			url: "https://unsplash.com/photos/-EQ8L9lY50A?utm_source=enochzhu&utm_medium=referral",
		},
	},
	{
		id: "blossom",
		label: "blossom",
		photo: "/hero/blossom.jpeg",
		poster: {
			small: "/hero/blossom-poster-800.webp",
			large: "/hero/blossom-poster-1600.webp",
		},
		depth: "/hero/depth/blossom.png",
		aspect: 1920 / 800,
		focus: [0.5, 0.5],
		credit: {
			name: "jessica kramer",
			url: "https://unsplash.com/photos/AZTTuralYco?utm_source=enochzhu&utm_medium=referral",
		},
	},
	{
		id: "gapstow-bridge",
		label: "gapstow bridge",
		photo: "/hero/gapstow-bridge.jpeg",
		poster: {
			small: "/hero/gapstow-bridge-poster-800.webp",
			large: "/hero/gapstow-bridge-poster-1600.webp",
		},
		depth: "/hero/depth/gapstow-bridge.png",
		aspect: 1920 / 800,
		focus: [0.5, 0.5],
		credit: {
			name: "juan di nella",
			url: "https://unsplash.com/photos/ne1X1c9M0Hg?utm_source=enochzhu&utm_medium=referral",
		},
	},
	{
		id: "snow-peak",
		label: "snow peak",
		photo: "/hero/snow-peak.jpeg",
		poster: {
			small: "/hero/snow-peak-poster-800.webp",
			large: "/hero/snow-peak-poster-1600.webp",
		},
		depth: "/hero/depth/snow-peak.png",
		aspect: 1920 / 800,
		focus: [0.5, 0.5],
		credit: {
			name: "slava auchynnikau",
			url: "https://unsplash.com/photos/Z4g5S4sksPQ?utm_source=enochzhu&utm_medium=referral",
		},
	},
	{
		id: "red-flowers",
		label: "red flowers",
		photo: "/hero/red-flowers.jpeg",
		poster: {
			small: "/hero/red-flowers-poster-800.webp",
			large: "/hero/red-flowers-poster-1600.webp",
		},
		depth: "/hero/depth/red-flowers.png",
		aspect: 1920 / 800,
		focus: [0.5, 0.5],
		credit: {
			name: "mariano baraldi",
			url: "https://unsplash.com/photos/oWljDFJCVAs?utm_source=enochzhu&utm_medium=referral",
		},
	},
	{
		// test: Gemini depth for red flowers (scripts/hero/import-depth.py) —
		// /?hero=red-flowers-gemini on a phone
		id: "red-flowers-gemini",
		label: "red flowers (gemini)",
		photo: "/hero/red-flowers.jpeg",
		poster: {
			small: "/hero/red-flowers-gemini-poster-800.webp",
			large: "/hero/red-flowers-gemini-poster-1600.webp",
		},
		depth: "/hero/depth/red-flowers-gemini.png",
		aspect: 1920 / 800,
		focus: [0.5, 0.5],
		credit: {
			name: "mariano baraldi",
			url: "https://unsplash.com/photos/oWljDFJCVAs?utm_source=enochzhu&utm_medium=referral",
		},
	},
];

export function heroPairById(id: string | undefined): HeroPair | undefined {
	return heroPairs.find((pair) => pair.id === id);
}

/**
 * Phones always take the 800w poster. With an honest `100vw` a 3x phone asks
 * for ~1200px and pulls the 1600w file (~300 KB) — on a slow link that delays
 * the poster, and with it the shader, by seconds. The poster is only on
 * screen until the shader fades in, so the smaller still is the right trade.
 * app.html's preload must use the same string or the phone downloads both.
 */
export const POSTER_SIZES = "(max-width: 639px) 260px, 100vw";

/** srcset/sizes for a pair's poster — shared by Hero and FogNotFound. */
export function posterSrcset(pair: HeroPair): {
	srcset: string;
	sizes: string;
} {
	return {
		srcset: `${pair.poster.small} 800w, ${pair.poster.large} 1600w`,
		sizes: POSTER_SIZES,
	};
}

/** Tiling blue-noise for the dither branch (scripts/gen-bluenoise.py). */
export const HERO_BLUE_NOISE = "/hero/bluenoise64.png";

export interface HeroTextures {
	photo: string;
	depth: string;
}

export type TextureTier = "mobile" | "desktop";

/**
 * The light texture sets, derived from the full paths by convention —
 * scripts/hero/textures.py writes them. WebP photo + 8-bit WebP depth:
 * mobile 1440px / 960px (~50-250 KB a backdrop), desktop 1920px / 1920px
 * (~75-400 KB), against ~2 MB for the full jpeg + packed 16-bit png.
 */
export function lightTextures(pair: HeroPair, tier: TextureTier): HeroTextures {
	return {
		photo: pair.photo.replace(
			/^\/hero\/([^/]+)\.jpe?g$/,
			`/hero/${tier}/$1.webp`,
		),
		depth: pair.depth.replace(
			/^\/hero\/depth\/([^/]+)\.png$/,
			`/hero/${tier}/depth/$1.webp`,
		),
	};
}

/**
 * Phones and tablets get the mobile set: they are the likely metered or slow
 * connections, and cover-fit crops a portrait screen to a fifth of the photo
 * anyway. Everything else, touch laptops included, gets the desktop set.
 */
export function prefersLightTextures(): boolean {
	return (
		window.matchMedia("(max-width: 639px)").matches ||
		window.matchMedia("(pointer: coarse)").matches
	);
}

/** The texture urls this device should load for a pair. */
export function heroTextures(pair: HeroPair): HeroTextures {
	return lightTextures(pair, prefersLightTextures() ? "mobile" : "desktop");
}
