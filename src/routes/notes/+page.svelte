<script lang="ts">
	import FogNotFound from "$lib/components/FogNotFound.svelte";
	import Seo from "$lib/components/Seo.svelte";
	import { posts } from "$lib/content/posts";
</script>

{#if posts.length > 0}
	<Seo title="notes — enoch zhu" description="writing by enoch zhu" />
{/if}

<svelte:head>
	{#if posts.length === 0}
		<title>404</title>
		<meta name="robots" content="noindex" />
	{/if}
</svelte:head>

{#if posts.length > 0}
	<main class="mx-auto max-w-4xl px-6 py-24">
		<header>
			<h1 class="font-mono text-sm/6 text-muted">notes</h1>
		</header>

		<ul class="mt-12 flex max-w-prose flex-col gap-12">
			{#each posts as post (post.slug)}
				<li class="font-display text-xl/6">
					<a
						class="link-trace text-bright"
						href="/notes/{post.slug}">{post.meta.title}</a
					>
					<p class="mt-3 font-mono text-xs/6 text-muted">
						<time datetime={post.meta.date}>{post.meta.date}</time>
						・ {post.meta.series}
					</p>
					{#if post.meta.description}
						<p class="text-base/6 text-fg">
							{post.meta.description}
						</p>
					{/if}
				</li>
			{/each}
		</ul>

		<p class="mt-12 font-mono text-xs/6">
			<a href="/" class="link-trace text-muted">cd /</a>
		</p>
	</main>
{:else}
	<!-- empty collection: indistinguishable from a route that doesn't exist -->
	<FogNotFound />
{/if}
