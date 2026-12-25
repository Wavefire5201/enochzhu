<script lang="ts">
	import type { Entry } from "$lib/content";
	import type { Project } from "$lib/content/schema";
	import { reveal } from "$lib/reveal";

	interface Props {
		projects: Entry<Project>[];
	}

	const { projects }: Props = $props();

	// The whole row opens the project, not just its title, but a drag to select
	// the description must stay a selection.
	function onRowClick(event: MouseEvent) {
		const row = event.currentTarget as HTMLElement;
		if ((event.target as HTMLElement).closest("a")) return;
		if (window.getSelection()?.toString()) return;
		row.querySelector<HTMLAnchorElement>("a")?.click();
	}
</script>

{#if projects.length > 0}
	<section class="mx-auto max-w-4xl px-6 py-12">
		<h2
			id="projects"
			class="scroll-mt-8 font-mono text-sm/6 text-muted"
			use:reveal
		>
			projects
		</h2>

		<ul class="project-list rule-rows mt-6">
			{#each projects as project (project.slug)}
				{@const href = project.meta.live ?? project.meta.github}
				<li use:reveal>
					<!-- svelte-ignore a11y_click_events_have_key_events -->
					<!-- svelte-ignore a11y_no_static_element_interactions -->
					<!-- the title link is the keyboard/AT path; the row click is a
					     pointer convenience on top of it -->
					<div
						class="project-row grid py-6 sm:grid-cols-[10rem_1fr_auto] sm:gap-x-6"
						class:cursor-pointer={href}
						onclick={href ? onRowClick : undefined}
					>
						<h3 class="font-display text-base/6 text-bright">
							{#if href}
								<a
									{href}
									class="link-trace project-link"
									target="_blank"
									rel="noopener noreferrer"
								>
									{project.meta.title}
								</a>
							{:else}
								{project.meta.title}
							{/if}
						</h3>
						<div>
							<p class="text-base/6 text-fg">
								{project.meta.description}
							</p>
							{#if project.meta.stack.length > 0}
								<!-- Mobile: show first 3 tags with +X indicator -->
								<p class="block font-mono text-xs/6 text-muted sm:hidden">
									{project.meta.stack.slice(0, 3).join(" ・ ")}
									{#if project.meta.stack.length > 3}
										・ +{project.meta.stack.length - 3}
									{/if}
								</p>
								<!-- Desktop: show full list -->
								<p class="hidden font-mono text-xs/6 text-muted sm:block">
									{project.meta.stack.join(" ・ ")}
								</p>
							{/if}
						</div>
						{#if project.meta.year}
							<!-- the year rolls away to say where the row goes -->
							<span class="roll font-mono text-xs/6 text-muted">
								<span>{project.meta.year}</span>
								{#if href}
									<span aria-hidden="true" class="text-bright"
										>{project.meta.live ? "visit" : "github"}</span
									>
								{/if}
							</span>
						{/if}
					</div>
				</li>
			{/each}
		</ul>
	</section>
{/if}

<style>
	.project-row {
		transition: opacity 250ms;
	}

	/* hover one row and the rest step back */
	@media (hover: hover) {
		.project-list:has(.project-row:hover)
			.project-row:not(:hover, :focus-within) {
			opacity: 0.42;
		}
	}

	.project-list:has(a:focus-visible) .project-row:not(:focus-within) {
		opacity: 0.42;
	}

	/* year → destination: the year lifts out and blurs as the label rises in */
	.roll {
		display: inline-grid;
		align-self: start;
		vertical-align: top;
	}

	/* on desktop the year column is right-aligned; the year and its wider
	   label share one cell, so both must hug the right edge or short years
	   drift left of the column */
	@media (width >= 40rem) {
		.roll {
			justify-items: end;
		}
	}

	.roll > span {
		grid-area: 1 / 1;
		white-space: nowrap;
		transition:
			transform 500ms cubic-bezier(0.22, 1, 0.36, 1),
			opacity 350ms,
			filter 350ms;
	}

	.roll > span + span {
		opacity: 0;
		filter: blur(1.5px);
		transform: translateY(0.3em);
	}

	@media (hover: hover) {
		.project-row:hover .roll > span:first-child {
			opacity: 0;
			filter: blur(1.5px);
			transform: translateY(-0.3em);
			transition-duration: 450ms, 220ms, 220ms;
			transition-delay: 60ms;
		}

		.project-row:hover .roll > span + span {
			opacity: 1;
			filter: none;
			transform: none;
			transition-delay: 140ms;
		}
	}

	.project-row:focus-within:has(:focus-visible) .roll > span:first-child {
		opacity: 0;
		filter: blur(1.5px);
		transform: translateY(-0.3em);
	}

	.project-row:focus-within:has(:focus-visible) .roll > span + span {
		opacity: 1;
		filter: none;
		transform: none;
	}

	@media (hover: none) {
		.roll > span + span {
			display: none;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.roll > span {
			filter: none !important;
			transform: none !important;
		}
	}
</style>
