<script lang="ts">
	import type { About } from "$lib/content/schema";
	import { reveal } from "$lib/reveal";

	interface Props {
		about: About;
	}

	const { about }: Props = $props();

	const links = $derived(Object.entries(about.links));
</script>

<footer class="mx-auto max-w-4xl px-6 py-12">
	<h2
		id="contact"
		class="scroll-mt-8 font-mono text-sm/6 text-muted"
		use:reveal
	>
		contact
	</h2>

	{#if links.length > 0}
		<ul
			class="rule-top mt-6 flex flex-wrap gap-x-6 pt-6 font-mono text-sm/6"
			use:reveal
		>
			{#each links as [label, href] (label)}
				<li>
					<a
						class="link-trace text-fg"
						{href}
						target="_blank"
						rel="me noopener noreferrer"
					>
						{label}
					</a>
				</li>
			{/each}
		</ul>
	{/if}
</footer>
