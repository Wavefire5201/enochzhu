<script lang="ts">
	import About from "$lib/components/About.svelte";
	import Contact from "$lib/components/Contact.svelte";
	import Experience from "$lib/components/Experience.svelte";
	import Footer from "$lib/components/Footer.svelte";
	import Hero from "$lib/components/Hero.svelte";
	import Music from "$lib/components/Music.svelte";
	import Photos from "$lib/components/Photos.svelte";
	import Projects from "$lib/components/Projects.svelte";
	import SectionIndex from "$lib/components/SectionIndex.svelte";
	import Seo from "$lib/components/Seo.svelte";
	import { about, music, photos, projects } from "$lib/content";
	import { jsonLdScript } from "$lib/jsonld";

	// Person structured data for richer search results
	const jsonld = about
		? jsonLdScript({
				"@context": "https://schema.org",
				"@type": "Person",
				name: about.meta.name,
				url: "https://enochzhu.com",
				jobTitle: about.meta.title,
				sameAs: Object.values(about.meta.links).filter((u) =>
					u.startsWith("http"),
				),
			})
		: null;
</script>

<Seo
	title="enoch zhu ・ cs @ ut austin"
	description="enoch zhu ・ cs @ ut austin. projects and photos."
/>

<svelte:head>
	{#if jsonld}
		<!-- The JSON is serialized above and escapes HTML delimiters. -->
		<!-- eslint-disable-next-line svelte/no-at-html-tags -->
		{@html jsonld}
	{/if}
</svelte:head>

<SectionIndex />

<main>
	{#if about}
		<Hero about={about.meta} />
	{/if}

	<Music {music} />

	{#if about}
		<About about={about.meta} />
	{/if}

	{#if about}
		<Experience about={about.meta} />
	{/if}

	<Projects {projects} />

	<Photos {photos} />

	{#if about}
		<Contact about={about.meta} />
	{/if}

	<Footer />
</main>
