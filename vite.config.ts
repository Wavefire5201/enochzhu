import adapter from "@sveltejs/adapter-static";
import { sveltekit } from "@sveltejs/kit/vite";
import tailwindcss from "@tailwindcss/vite";
import { mdsvex } from "mdsvex";
import { defineConfig } from "vite";

export default defineConfig({
	plugins: [
		tailwindcss(),
		sveltekit({
			extensions: [".svelte", ".md"],
			// Inline every stylesheet, the 44 kB (9 kB gz) global one included. On a
			// throttled phone the external sheet was a render-blocking round trip:
			// inlining took first paint from ~850 to ~415 ms. The cost is ~9 kB gz
			// per HTML page and no cross-page CSS cache, fine for a site this size.
			inlineStyleThreshold: 48_000,
			preprocess: [mdsvex({ extensions: [".md"] })],
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes("node_modules") ? undefined : true,
				// mdsvex 0.12.7 injects a deprecated `<script context="module">` into
				// every compiled .md; silence only that warning, only for .md, so real
				// warnings in .svelte files still surface. Remove once mdsvex updates.
				warningFilter: (w) =>
					!(
						w.code === "script_context_deprecated" &&
						w.filename?.endsWith(".md")
					),
			},
			// with every post a draft, /notes/[slug] generates no entries and nothing
			// links to it; that is a valid state, not a build failure
			prerender: { handleUnseenRoutes: "warn" },
			adapter: adapter({ fallback: "404.html" }),
		}),
	],
	// reach the dev server from other LAN and tailscale devices by hostname
	server: { allowedHosts: ["galileo", ".ts.net"] },
});
