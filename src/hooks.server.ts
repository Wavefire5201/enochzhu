import type { Handle } from "@sveltejs/kit";

// The hero <h1> (EB Garamond) is the mobile LCP element. Fonts are font-display:
// swap, so the name first paints in Georgia and the swap to Garamond becomes the
// LCP — which used to wait for the CSS to download before the font was even
// requested (~2.8 s render delay on Lighthouse mobile). Preload the two faces the
// first screen uses so they start with the HTML. Only these two: every other
// weight/subset stays on-demand.
// matched on the built path (eb-garamond-latin-wght-normal.<hash>.woff2):
// this kit version leaves `filename` undefined during prerender
const CRITICAL_FONTS = [
	/\/eb-garamond-latin-wght-normal\.[^/]*woff2$/,
	/\/commit-mono-latin-400-normal\.[^/]*woff2$/,
];

export const handle: Handle = ({ event, resolve }) =>
	resolve(event, {
		preload: (asset) =>
			asset.type === "font"
				? CRITICAL_FONTS.some((re) => re.test(asset.path))
				: asset.type === "js" || asset.type === "css",
	});
