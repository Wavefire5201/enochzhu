/**
 * Bandwidth ordering between the hero and the CD wall on the home page.
 *
 * On a phone both warm up right after load, and the wall's prefetch (HDRI +
 * GLBs, ~2 MB) used to starve the hero's textures: the visible shader waited
 * behind assets for a section further down the page. The hero now marks itself
 * warm once its own textures are cached (or once it knows it will not run the
 * shader), and the wall's prefetch waits for that — never longer than
 * `timeoutMs`, so a page without a hero or a stalled request cannot hold the
 * wall back.
 */
let markWarm: () => void = () => {};
const warm = new Promise<void>((resolve) => {
	markWarm = resolve;
});

export function heroWarmed(): void {
	markWarm();
}

export function afterHeroWarm(timeoutMs = 8000): Promise<void> {
	return Promise.race([
		warm,
		new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
	]);
}
