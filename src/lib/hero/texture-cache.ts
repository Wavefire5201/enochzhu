/**
 * One in-flight fetch per hero texture url, shared between the warm-up in
 * Hero.svelte and the renderer. /hero/* is served no-cache, so leaning on the
 * HTTP cache would cost a revalidation round trip — and a tap that starts the
 * shader mid-warm-up would download the same file twice. Kept tiny: Hero
 * imports it into the main bundle.
 */
const inflight = new Map<string, Promise<Blob>>();

export function fetchTexture(url: string): Promise<Blob> {
	let pending = inflight.get(url);
	if (!pending) {
		pending = fetch(url).then((res) => {
			if (!res.ok) throw new Error(`failed to fetch ${url}: ${res.status}`);
			return res.blob();
		});
		inflight.set(url, pending);
		// a failure must not stick: the next caller retries (or falls back)
		pending.catch(() => inflight.delete(url));
	}
	return pending;
}

/** Drop a consumed blob so switching backdrops does not pile them up. */
export function releaseTexture(url: string): void {
	inflight.delete(url);
}
