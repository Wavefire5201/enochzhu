import type { z } from "zod";
import type { projectSchema } from "$lib/content/schema";

export const projectEntries: (z.input<typeof projectSchema> & {
	slug: string;
})[] = [
	{
		slug: "bell-pepper",
		title: "bell pepper",
		description:
			"farm-to-customer marketplace where local farmers sell produce, independent drivers deliver, and stripe connect pays both",
		stack: [
			"react-native",
			"expo",
			"supabase",
			"plpgsql",
			"stripe connect",
			"typescript",
		],
		year: "2025–now",
		live: "https://bellpepper.shop",
	},
	{
		slug: "clickr",
		title: "clickr",
		description: "lightweight autoclicker for wayland",
		stack: ["rust", "wayland"],
		year: 2026,
		github: "https://github.com/Wavefire5201/clickr",
	},
	{
		slug: "cuaya",
		title: "cuaya",
		description:
			"pre-health app with a provider directory over 2.9m us healthcare records, searched in 7ms with postgis knn, plus a clinical hours tracker tiered against admissions targets",
		stack: [
			"react-native",
			"expo",
			"hono",
			"drizzle",
			"postgresql",
			"postgis",
			"docker",
			"r2",
			"traefik",
			"typescript",
		],
		year: "2026–now",
		live: "https://cuaya.co",
	},
	{
		slug: "dotfiles",
		title: "dotfiles",
		description:
			"my personal configuration files for linux and various applications",
		stack: ["linux", "chezmoi", "bash"],
		year: "2025-now",
		github: "https://github.com/Wavefire5201/dotfiles",
	},
	{
		slug: "duzhe",
		title: "duzhe",
		description: "chinese epub reader with pinyin",
		stack: ["typescript", "epub", "pinyin"],
		year: 2026,
		github: "https://github.com/Wavefire5201/duzhe",
	},
	{
		slug: "monoline",
		title: "monoline",
		description:
			"a minimal quickshell shell for hyprland: bar, fzf-style launcher, clipboard, notifications. everforest, hairlines, monospace",
		stack: ["qml", "quickshell", "hyprland", "wayland"],
		year: 2026,
		github: "https://github.com/Wavefire5201/monoline",
	},
	{
		slug: "private-cloud",
		title: "private cloud",
		description:
			"self-hosted linux homelab across 3 hosts running 20+ containers behind nginx with zero public ingress, serving production backends for sbi and cuaya, with netdata alarms on disk, cpu, and memory across 4tb+",
		stack: [
			"linux",
			"docker",
			"dokploy",
			"nginx",
			"tailscale",
			"wireguard",
			"cloudflare",
			"netdata",
		],
		year: "2024–now",
		live: "https://homepage.wavefire.co",
		featured: true,
	},
	{
		slug: "rewind",
		title: "rewind",
		description: "mobile app to take a daily selfie to view a timelapse",
		stack: ["typescript", "react-native", "expo"],
		year: 2026,
		github: "https://github.com/Wavefire5201/rewind",
	},
	{
		slug: "signature-steel",
		title: "signature steel structures",
		description:
			"marketing site for a central texas steel builder doing barndominiums, metal buildings, and fabrication",
		stack: ["astro", "tailwind", "netlify"],
		year: 2026,
		live: "https://signaturesteelstructures.com",
	},
	{
		slug: "sbi-portal",
		title: "sbi portal",
		description:
			"custom client/team portal for the sustainable building initiative at ut austin",
		stack: ["next.js", "typescript", "tailwind", "supabase", "postgresql"],
		year: "2024–now",
		live: "https://utsbi.org",
		featured: true,
	},
	{
		slug: "silicon-valley-foodie",
		title: "silicon valley foodie",
		description:
			"editorial site for a silicon valley food publication with restaurant reviews, eating guides, annual awards, and a weekly newsletter",
		stack: ["astro", "sanity", "tailwind", "netlify"],
		year: 2026,
		live: "https://siliconvalleyfoodie.com",
	},
	{
		slug: "texas-marine-robotics",
		title: "texas marine robotics",
		description:
			"website and autonomy stack for a ut austin student team building an autonomous surface vessel for roboboat, the international competition for self-driving boats",
		stack: [
			"next.js",
			"react-three-fiber",
			"three.js",
			"gsap",
			"ros 2",
			"gazebo",
			"docker",
		],
		year: "2026–now",
		live: "https://texasmarinerobotics.com",
	},
	{
		slug: "txtfx",
		title: "txtfx",
		description: "make cool ascii backgrounds",
		stack: ["typescript", "webgl", "canvas", "ascii"],
		year: 2026,
		github: "https://github.com/Wavefire5201/txtfx",
		live: "https://txtfx.wavefire.co",
		featured: true,
	},
	{
		slug: "enochzhu",
		title: "enochzhu",
		description: "my personal website",
		stack: [
			"sveltekit",
			"threlte",
			"three.js",
			"webgl",
			"typescript",
			"cloudflare",
		],
		year: 2026,
		github: "https://github.com/Wavefire5201/enochzhu",
		live: "https://enochzhu.com",
		featured: true,
	},
];
