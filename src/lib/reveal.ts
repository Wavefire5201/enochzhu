/**
 * Scroll reveal: elements rise 6px and fade in the first time they enter the
 * viewport. Everything that enters in the same frame is staggered top to
 * bottom, 60ms apart, so a section arrives as a short cascade rather than all
 * at once.
 *
 * Only below-the-fold content is ever hidden: an element already on screen
 * when the action runs (a reload mid-page, the first fold) is left alone, so
 * nothing visible flashes out and back in, and LCP is never delayed. Reduced
 * motion and no-JS skip it entirely (the hiding class is added here, in JS).
 */
const STAGGER_MS = 60;
const MAX_STAGGER = 8;

let observer: IntersectionObserver | null = null;

function getObserver(): IntersectionObserver {
	observer ??= new IntersectionObserver(
		(entries) => {
			const entering = entries
				.filter((entry) => entry.isIntersecting)
				.sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
			entering.forEach((entry, index) => {
				const el = entry.target as HTMLElement;
				observer?.unobserve(el);
				el.style.transitionDelay = `${Math.min(index, MAX_STAGGER) * STAGGER_MS}ms`;
				el.classList.add("is-in");
				// the delay is for the entrance only; drop it so later transitions on
				// the same element (hover dimming, etc.) respond immediately
				el.addEventListener(
					"transitionend",
					() => {
						el.style.transitionDelay = "";
					},
					{ once: true },
				);
			});
		},
		{ rootMargin: "0px 0px -6% 0px" },
	);
	return observer;
}

export function reveal(node: HTMLElement) {
	if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
	if (node.getBoundingClientRect().top < window.innerHeight) return;
	node.classList.add("reveal");
	getObserver().observe(node);
	return {
		destroy() {
			observer?.unobserve(node);
		},
	};
}
