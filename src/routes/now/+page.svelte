<script lang="ts">
	import FogNotFound from "$lib/components/FogNotFound.svelte";
	import Seo from "$lib/components/Seo.svelte";
	import { now } from "$lib/content";
	import NowPlayingCard from "$lib/listening/NowPlayingCard.svelte";
	import RecentTracks from "$lib/listening/RecentTracks.svelte";
</script>

{#if now}
	<Seo title="now — enoch zhu" description="what enoch is doing now" />
{/if}

<svelte:head>
	{#if !now}
		<title>404</title>
		<meta name="robots" content="noindex" />
	{/if}
</svelte:head>

{#if now}
	<main class="mx-auto max-w-4xl px-6 py-24">
		<header>
			<h1 class="font-mono text-sm/6 text-muted">now</h1>
			<p class="font-mono text-xs/6 text-muted">
				updated {now.meta.updated} ・
				<a
					class="italic link-trace"
					href="https://nownownow.com/about"
					target="_blank">what is a now page?</a
				>
			</p>
		</header>

		<!-- the prose renders fully without JS; the widgets below are enhancement -->
		<div class="now-prose mt-12 max-w-prose text-base/6 text-fg">
			{#if now.body}
				<now.body />
			{/if}
		</div>

		<section
			class="mt-12 flex max-w-prose flex-col gap-12"
			aria-label="listening"
		>
			<NowPlayingCard />
			<RecentTracks limit={10} />
		</section>

		<p class="mt-12 font-mono text-xs/6">
			<a href="/" class="link-trace text-muted">cd /</a>
		</p>
	</main>
{:else}
	<!-- empty collection: indistinguishable from a route that doesn't exist -->
	<FogNotFound />
{/if}

<style>
	/* line grid: 24px lines, gaps in 24/48 (see app.css) */
	.now-prose :global(p) {
		margin-top: 1.5rem;
	}

	.now-prose :global(h2) {
		margin-top: 3rem;
		font-family: var(--font-mono);
		font-size: 0.875rem;
		line-height: 1.5rem;
		color: var(--color-muted);
	}

	.now-prose :global(ul) {
		margin-top: 1.5rem;
		padding-left: 1.25rem;
		list-style: disc;
	}

	.now-prose :global(blockquote) {
		margin-top: 1.5rem;
		padding-left: 1rem;
		border-left: 1px solid var(--color-line);
		color: var(--color-fg);
	}

	/* who said it: `> <cite>name</cite>` as the quote's last line */
	.now-prose :global(blockquote cite) {
		display: block;
		margin-top: 0.75rem;
		font-family: var(--font-mono);
		font-size: 0.75rem;
		font-style: normal;
		line-height: 1.5rem;
		color: var(--color-muted);
	}

	.now-prose :global(a) {
		color: var(--color-bright);
		text-decoration: underline;
		text-decoration-color: var(--color-line);
		text-underline-offset: 0.2em;
	}

	.now-prose :global(a:hover) {
		color: var(--color-ember);
	}
</style>
