<script lang="ts">
	import { onMount, tick } from "svelte";
	import { afterNavigate } from "$app/navigation";
	import { about } from "$lib/content";

	// The home page's sticky bar. It stays out of the way until the hero's own
	// name and links scroll up to the top edge, then takes over from them. It has
	// no box: the page dissolves into fog as it passes underneath. The other pages
	// are short and carry their own `cd /`, so they go without.
	const SECTIONS = ["music", "about", "experience", "projects", "contact"];
	const PAGES = ["now", "notes"];

	let docked = $state(false);
	let current = $state<string | null>(null);
	let open = $state(false);

	// a bare hash keeps the query string (?hero=…) intact
	const items = [
		...SECTIONS.map((id) => ({ id, href: `#${id}` })),
		...PAGES.map((id) => ({ id, href: `/${id}` })),
	];

	let bar = $state<HTMLElement>();
	let toggle = $state<HTMLButtonElement>();

	// ——— where am I ———
	let frame = 0;

	function update() {
		frame = 0;
		// Take over exactly when the hero's own links scroll up to the bar's row
		// (12px down), so they appear to stick. Phones have no links up there:
		// use the name leaving instead.
		const links = document.getElementById("hero-links");
		const name = document.getElementById("hero-name");
		docked = links?.offsetParent
			? links.getBoundingClientRect().top <= 12
			: !name || name.getBoundingClientRect().bottom < 48;

		// the last section whose top has crossed the reading line
		const line = window.innerHeight * 0.4;
		let next: string | null = null;
		for (const id of SECTIONS) {
			const anchor = document.getElementById(id);
			const el = anchor?.closest("section, footer") ?? anchor;
			if (el && el.getBoundingClientRect().top <= line) next = id;
		}
		// at the very bottom the last section may never reach the line
		if (
			window.scrollY > 0 &&
			window.innerHeight + window.scrollY >=
				document.documentElement.scrollHeight - 2
		)
			next = SECTIONS[SECTIONS.length - 1];
		current = next;
	}

	function queueUpdate() {
		frame ||= requestAnimationFrame(update);
	}

	onMount(() => {
		update();
		return () => cancelAnimationFrame(frame);
	});

	afterNavigate(() => {
		open = false;
		void tick().then(update);
	});

	// ——— small-screen menu ———
	function onKeydown(event: KeyboardEvent) {
		if (event.key !== "Escape" || !open) return;
		open = false;
		toggle?.focus();
	}

	function onPointerDown(event: PointerEvent) {
		if (open && !bar?.contains(event.target as Node)) open = false;
	}

	function onFocusOut(event: FocusEvent) {
		const next = event.relatedTarget as Node | null;
		if (open && next && !bar?.contains(next)) open = false;
	}
</script>

<svelte:window
	onscroll={queueUpdate}
	onresize={queueUpdate}
	onkeydown={onKeydown}
	onpointerdown={onPointerDown}
/>

<header
	bind:this={bar}
	class="site-nav pointer-events-none fixed inset-x-0 top-0 z-40 print:hidden"
	class:docked
	class:open
	onfocusout={onFocusOut}
>
	<div class="fog" aria-hidden="true"></div>

	<div
		class="relative mx-auto flex h-12 max-w-4xl items-center justify-between px-6"
	>
		<a
			href="/"
			class="brand link-trace font-display text-lg/6 text-bright"
			inert={!docked}>{about?.meta.name ?? "home"}</a
		>

		<nav aria-label="site" class="links hidden md:block" inert={!docked}>
			<ul class="flex gap-5 font-mono text-sm/6">
				{#each items as { id, href } (id)}
					<li>
						<a
							{href}
							data-id={id}
							class="nav-link link-trace"
							class:current={current === id}
							aria-current={current === id ? "location" : undefined}>{id}</a
						>
					</li>
				{/each}
			</ul>
		</nav>

		<button
			bind:this={toggle}
			type="button"
			class="toggle -mr-3 grid h-12 px-3 font-mono text-sm/6 text-fg md:hidden"
			inert={!docked}
			aria-expanded={open}
			aria-controls="site-menu"
			onclick={() => (open = !open)}
		>
			<span class:away={open}>menu</span>
			<span class:away={!open}>close</span>
		</button>
	</div>

	<nav
		id="site-menu"
		aria-label="site"
		class="menu relative px-6 pt-3 md:hidden"
		inert={!open}
	>
		<ul>
			{#each items as { id, href }, i (id)}
				<li style:--i={i}>
					<a
						{href}
						class="flex h-12 items-center font-display text-2xl/12 {current ===
						id
							? 'text-bright'
							: 'text-fg'}"
						aria-current={current === id ? "location" : undefined}
						onclick={() => (open = false)}
						><span class="link-trace leading-7" class:current={current === id}
							>{id}</span
						></a
					>
				</li>
			{/each}
		</ul>
	</nav>
</header>

<style>
	/* The fog: solid behind the text, thinning to nothing below the bar. No hairline and
	   no box, so nothing cuts across the photo or the CD wall. */
	.fog {
		position: absolute;
		inset: 0 0 auto;
		height: 6rem;
		background: linear-gradient(
			to bottom,
			color-mix(in srgb, var(--color-bg) 94%, transparent) 30%,
			color-mix(in srgb, var(--color-bg) 78%, transparent) 48%,
			color-mix(in srgb, var(--color-bg) 40%, transparent) 68%,
			color-mix(in srgb, var(--color-bg) 12%, transparent) 86%,
			transparent
		);
		backdrop-filter: blur(6px);
		-webkit-mask-image: linear-gradient(to bottom, #000 45%, transparent);
		mask-image: linear-gradient(to bottom, #000 45%, transparent);
		opacity: 0;
		transition:
			opacity 300ms,
			height 350ms cubic-bezier(0.22, 1, 0.36, 1);
	}

	.docked .fog {
		opacity: 1;
	}

	.brand,
	.toggle {
		opacity: 0;
		transform: translateY(0.375rem);
		transition:
			opacity 250ms,
			transform 350ms cubic-bezier(0.22, 1, 0.36, 1),
			color 180ms ease,
			text-shadow 180ms ease;
	}

	.docked :is(.brand, .toggle) {
		opacity: 1;
		pointer-events: auto;
		transform: none;
	}

	/* no fade: these replace the hero's links in place */
	.links {
		visibility: hidden;
	}

	.docked .links {
		pointer-events: auto;
		visibility: visible;
	}

	/* same colour as the hero's links at the swap, then the rest step back */
	.nav-link {
		color: var(--color-fg);
	}

	/* 48px tall target without changing the line */
	.nav-link::after {
		position: absolute;
		inset: -0.75rem -0.5rem;
		content: "";
	}

	.docked .nav-link {
		color: var(--color-muted);
	}

	.docked .nav-link.current {
		color: var(--color-bright);
	}

	/* where you are keeps the underline the other links only get on hover */
	.docked .current::before {
		transform: scaleX(1);
		transform-origin: left;
	}

	.nav-link:is(:hover, :focus-visible, :active),
	.docked .nav-link:is(:hover, :focus-visible, :active) {
		color: var(--color-ember);
	}

	/* menu ⇄ close share one cell and roll past each other */
	.toggle {
		align-items: center;
		justify-items: end;
	}

	.toggle > span {
		grid-area: 1 / 1;
		transition:
			opacity 200ms,
			transform 300ms cubic-bezier(0.22, 1, 0.36, 1);
	}

	.toggle > .away {
		opacity: 0;
		transform: translateY(0.3em);
	}

	.menu {
		visibility: hidden;
		transition: visibility 0s 200ms;
	}

	.menu li {
		opacity: 0;
		transform: translateY(-0.375rem);
		transition:
			opacity 150ms,
			transform 200ms;
	}

	@media (width < 48rem) {
		/* seven 48px rows under the bar, plus room for the fade */
		.open .fog {
			height: 31rem;
			background: color-mix(in srgb, var(--color-bg) 94%, transparent);
			-webkit-mask-image: linear-gradient(to bottom, #000 84%, transparent);
			mask-image: linear-gradient(to bottom, #000 84%, transparent);
		}

		.open .menu {
			visibility: visible;
			pointer-events: auto;
			transition-delay: 0s;
		}

		.open .menu li {
			opacity: 1;
			transform: none;
			transition:
				opacity 250ms calc(var(--i) * 30ms),
				transform 350ms cubic-bezier(0.22, 1, 0.36, 1) calc(var(--i) * 30ms);
		}
	}
</style>
