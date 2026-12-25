<script lang="ts">
	import type { Entry } from "$lib/content";
	import type { Photo } from "$lib/content/schema";

	interface Props {
		photos: Entry<Photo>[];
	}

	const { photos }: Props = $props();
</script>

{#if photos.length > 0}
	<section class="mx-auto max-w-4xl px-6 py-12">
		<h2 id="photos" class="scroll-mt-8 font-mono text-sm/6 text-muted">
			photos
		</h2>

		<div class="rule-top mt-6 columns-2 gap-3 pt-6 sm:columns-3">
			{#each photos as photo (photo.slug)}
				<figure class="mb-3 break-inside-avoid">
					<img
						src={photo.meta.src}
						alt={photo.meta.alt}
						loading="lazy"
						decoding="async"
						class="w-full rounded-xs outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10"
					/>
					{#if photo.meta.location || photo.meta.date}
						<figcaption class="font-mono text-xs/6 text-muted">
							{[photo.meta.location, photo.meta.date]
								.filter(Boolean)
								.join(" — ")}
						</figcaption>
					{/if}
				</figure>
			{/each}
		</div>
	</section>
{/if}
