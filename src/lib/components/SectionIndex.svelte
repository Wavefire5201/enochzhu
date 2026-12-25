<script lang="ts">
	import { onMount } from "svelte";

	// The hero's links scroll away with the hero; this carries on from them. A
	// quiet index in the left margin (only where the margin is wide enough to
	// hold it), with one dot that slides to the section under the reading line.
	const CANDIDATES = ["music", "about", "experience", "projects", "contact"];
	const PAGES = ["now", "notes"];

	let sections = $state<{ id: string; el: HTMLElement }[]>([]);
	let current = $state<string | null>(null);
	let visible = $state(false);
	let list = $state<HTMLUListElement>();
	let markerY = $state(0);
	let markerSnap = $state(true);

	onMount(() => {
		// only sections the page actually rendered (empty collections render none)
		sections = CANDIDATES.flatMap((id) => {
			const anchor = document.getElementById(id);
			const el = anchor?.closest<HTMLElement>("section, footer") ?? anchor;
			return el ? [{ id, el }] : [];
		});
		if (sections.length === 0) return;

		let frame = 0;
		const update = () => {
			frame = 0;
			const line = window.innerHeight * 0.4;
			let next: string | null = null;
			for (const { id, el } of sections) {
				if (el.getBoundingClientRect().top <= line) next = id;
			}
			// at the very bottom the last section may never reach the reading line
			if (window.innerHeight + window.scrollY >= document.body.scrollHeight - 2)
				next = sections[sections.length - 1].id;
			current = next;
			// the CD wall runs edge to edge, so there is no margin to sit in yet
			visible = next !== null && next !== "music";
		};
		const onScroll = () => {
			if (!frame) frame = requestAnimationFrame(update);
		};
		update();
		window.addEventListener("scroll", onScroll, { passive: true });
		window.addEventListener("resize", onScroll, { passive: true });
		return () => {
			cancelAnimationFrame(frame);
			window.removeEventListener("scroll", onScroll);
			window.removeEventListener("resize", onScroll);
		};
	});

	// move the dot to the current entry; the first placement snaps so it never
	// flies in from the top of the list
	$effect(() => {
		const id = current;
		if (!list || !id) return;
		const link = list.querySelector<HTMLElement>(`[data-id="${id}"]`);
		if (!link) return;
		markerY =
			link.getBoundingClientRect().top -
			list.getBoundingClientRect().top +
			link.offsetHeight / 2;
		requestAnimationFrame(() => (markerSnap = false));
	});
</script>

{#if sections.length > 0}
	<nav
		aria-label="site"
		class="section-index fixed top-1/2 left-6 z-20 hidden -translate-y-1/2 min-[69rem]:block"
		class:on={visible}
	>
		<ul bind:this={list} class="relative font-mono text-xs/6">
			{#each sections as { id } (id)}
				<li>
					<a
						href="#{id}"
						data-id={id}
						class="link-trace transition-colors duration-200 {current === id
							? 'text-bright'
							: 'text-muted'}"
						aria-current={current === id ? "location" : undefined}>{id}</a
					>
				</li>
			{/each}
			{#each PAGES as page, i (page)}
				<!-- a line apart: these leave the page -->
				<li class:mt-6={i === 0}>
					<a
						href="/{page}"
						class="link-trace text-muted transition-colors duration-200"
						>{page}</a
					>
				</li>
			{/each}
			<li
				aria-hidden="true"
				class="marker"
				class:on={current !== null}
				class:snap={markerSnap}
				style:--y="{markerY}px"
			></li>
		</ul>
	</nav>
{/if}

<style>
	.section-index {
		opacity: 0;
		pointer-events: none;
		transition: opacity 300ms;
	}

	.section-index.on,
	.section-index:focus-within {
		opacity: 1;
		pointer-events: auto;
	}

	.marker {
		position: absolute;
		top: 0;
		left: -0.875rem;
		width: 0.25rem;
		height: 0.25rem;
		margin-top: -0.125rem;
		border-radius: 9999px;
		background: var(--color-bright);
		opacity: 0;
		transform: translateY(var(--y)) scale(0.4);
		transition:
			transform 450ms cubic-bezier(0.2, 0.8, 0.2, 1),
			opacity 200ms;
	}

	.marker.on {
		opacity: 1;
		transform: translateY(var(--y));
	}

	.marker.snap {
		transition: opacity 200ms;
	}
</style>
