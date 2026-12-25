<script lang="ts">
	import type { About } from "$lib/content/schema";
	import { reveal } from "$lib/reveal";

	interface Props {
		about: About;
	}

	const { about }: Props = $props();
</script>

<section class="mx-auto max-w-4xl px-6 py-12">
	<h2 id="about" class="scroll-mt-8 font-mono text-sm/6 text-muted" use:reveal>
		about
	</h2>

	<div
		class="rule-top mt-6 grid gap-y-12 pt-6 sm:grid-cols-[13rem_1fr] sm:gap-x-20"
		use:reveal
	>
		<div>
			<p class="font-display text-3xl/9 text-bright">
				{about.title}
			</p>
			{#if about.location}
				<p class="font-mono text-xs/6 text-muted">{about.location}</p>
			{/if}
			{#if about.bio}
				<p class="mt-6 font-mono text-sm/6 text-muted whitespace-pre-line">
					{about.bio}
				</p>
			{/if}
		</div>

		<!-- generic rows: order, labels, and count all come from about.md -->
		<dl
			class="grid font-mono text-sm/6 sm:grid-cols-[6rem_1fr] sm:gap-x-6 sm:gap-y-6"
		>
			{#each about.sections as section (section.label)}
				<!-- stacked on mobile, the line of space goes between pairs, not
				     between a label and its own value -->
				<dt class="mt-6 text-muted first:mt-0 sm:mt-0">{section.label}</dt>
				<dd class="text-fg {section.text ? 'whitespace-pre-line' : ''}">
					{section.items ? section.items.join(", ") : section.text}
					{#if section.sub}
						<span class="block text-xs/6 text-muted">
							{#each section.sub as item (item)}
								<span class="block">{item}</span>
							{/each}
						</span>
					{/if}
				</dd>
			{/each}
		</dl>
	</div>
</section>
