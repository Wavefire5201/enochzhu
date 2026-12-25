<script lang="ts">
	import Seo from "$lib/components/Seo.svelte";

	const { data } = $props();
	const post = $derived(data.post);

	let articleEl = $state<HTMLElement>();
	let wordCount = $state<number | null>(null);

	$effect(() => {
		const el = articleEl;
		if (!el) return;
		const text = el.innerText ?? el.textContent ?? "";
		wordCount = text.split(/\s+/).filter((word) => word.length > 0).length;
	});
</script>

<Seo
	title="{post.meta.series}: {post.meta.title}"
	description={post.meta.description ?? post.meta.title}
/>

<svelte:head>
	<!-- og:type is set site-wide in +layout.svelte; just date the article here -->
	<meta property="article:published_time" content={post.meta.date} />
</svelte:head>

<main class="mx-auto max-w-prose px-6 py-24 print:py-8">
	<header class="grid grid-cols-[auto_1fr] items-stretch gap-4">
		{#if post.meta.headshot}
			<!-- square that takes its height from the text column, so the photo's
			     top and bottom meet the series line and the date. grid, not flex:
			     flex sizes the main axis before stretching, so aspect-ratio would
			     have nothing to derive the width from -->
			<div class="relative aspect-square h-full">
				<img
					src={post.meta.headshot}
					alt="enoch zhu"
					width="96"
					height="96"
					class="absolute inset-0 h-full w-full rounded-sm object-cover print:grayscale-0"
				/>
			</div>
		{/if}
		<div>
			<h1 class="font-mono text-xs/6 text-muted">{post.meta.series}</h1>
			<h2 class="font-display text-2xl/9 text-bright">{post.meta.title}</h2>
			<p class="font-mono text-xs/6 text-muted">
				<time datetime={post.meta.date}>{post.meta.date}</time>
			</p>
		</div>
	</header>

	<article
		bind:this={articleEl}
		class="post-prose mt-12 text-base/6 text-fg"
	>
		{#if post.body}
			<post.body />
		{/if}
	</article>

	<p class="mt-12 flex items-baseline gap-2 font-mono text-xs/6 text-muted">
		<a href="/notes" class="link-trace print:hidden">cd ..</a>
		{#if wordCount !== null}
			<span class="print:hidden">・</span>
			<span>{wordCount} words</span>
		{/if}
	</p>
</main>

<style>
	/* line grid: 24px lines, gaps in 24/48 (see app.css) */
	.post-prose :global(p) {
		margin-top: 1.5rem;
	}

	.post-prose :global(h2),
	.post-prose :global(h3) {
		margin-top: 3rem;
		font-family: var(--font-mono);
		font-size: 0.875rem;
		line-height: 1.5rem;
		color: var(--color-muted);
	}

	.post-prose :global(ul),
	.post-prose :global(ol) {
		margin-top: 1.5rem;
		padding-left: 1.25rem;
		list-style: disc;
	}

	.post-prose :global(ol) {
		list-style: decimal;
	}

	.post-prose :global(blockquote) {
		margin-top: 1.5rem;
		padding-left: 1rem;
		border-left: 1px solid var(--color-line);
		color: var(--color-fg);
	}

	/* who said it: `> <cite>name</cite>` as the quote's last line */
	.post-prose :global(blockquote cite) {
		display: block;
		margin-top: 0.75rem;
		font-family: var(--font-mono);
		font-size: 0.75rem;
		font-style: normal;
		line-height: 1.5rem;
		color: var(--color-muted);
	}

	.post-prose :global(code) {
		font-family: var(--font-mono);
		font-size: 0.875em;
		color: var(--color-bright);
	}

	.post-prose :global(pre) {
		margin-top: 1.5rem;
		overflow-x: auto;
		border: 1px solid var(--color-line);
		padding: 0.75rem 1rem;
	}

	.post-prose :global(a) {
		color: var(--color-bright);
		text-decoration: underline;
		text-decoration-color: var(--color-line);
		text-underline-offset: 0.2em;
	}

	.post-prose :global(a:hover) {
		color: var(--color-ember);
	}

	@media print {
		main {
			color: #000;
		}
		.post-prose :global(a) {
			color: #000;
		}
	}
</style>
