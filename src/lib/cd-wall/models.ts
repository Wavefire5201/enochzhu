export type JewelCaseModel = "detailed" | "charcoal";

export const DEFAULT_JEWEL_CASE_MODEL: JewelCaseModel = "detailed";

/** Production wall defaults; the prototype keeps its own selectable fixture. */
export const DEFAULT_WALL_CASE_MODEL: JewelCaseModel = "charcoal";
// The pine-attic room as TRUE HDR. HDR matters here: its bright window becomes a
// sharp specular glint + bloom on the glass/disc (an SDR jpg clamps that away and
// the reflections go flat). It is log-encoded into an ordinary WebP, warm cast
// already removed, and the glass and disc read it directly (see room.ts).
export const DEFAULT_WALL_HDRI_FILE = "pine_attic-4k.log.webp";
export const DEFAULT_WALL_HDRI_PATH = `/hdri/${DEFAULT_WALL_HDRI_FILE}`;

/** Phones get the 2K room: a quarter of the texture memory (11 MB, not 43), and
 * their opened case is small enough not to show the difference. Client only. */
export function wallRoomPath(): string {
	return window.matchMedia("(max-width: 639px)").matches
		? "/hdri/pine_attic-2k.log.webp"
		: DEFAULT_WALL_HDRI_PATH;
}

/**
 * The production wall and the single-case lab deliberately start from this
 * one setup. The wall keeps every album in one Three scene, so the shared
 * filtered attic environment is sampled from a consistent room rather than
 * each case getting its own approximation.
 */
export const DEFAULT_CD_CASE_SCENE = {
	caseModel: DEFAULT_WALL_CASE_MODEL,
	hdriPath: DEFAULT_WALL_HDRI_PATH,
	hdriRotation: 0,
	backgroundIntensity: 0.75,
	backgroundBlurriness: 0,
	showBackground: false,
	lightboxEnabled: false,
	environmentDesaturation: 0.85,
	// Linear HDR level subtracted from the GLASS's copy of the attic only. The
	// room's walls and ceiling (avg ~0.7) are what the lid reflected as a flat
	// grey veil over every cover; the window (peaks in the hundreds) barely
	// notices, so the glints survive while the fog goes. The trays and disc keep
	// the full room as their light, so the wall doesn't go dark.
	environmentFloor: 1.5,
	// Film grain on the case pixels only (alpha-weighted, see Scene's grain
	// pass). Read as "how much the photo shimmers"; 0 turns the pass off.
	grainAmount: 0.18,
	// The cover insert as a printed transparency: below 1 the disc and tray read
	// through the art (alpha-hashed, see CdCase's coverMaterial).
	coverOpacity: 0.75,
	keyIntensity: 5,
	softboxScale: 0.3,
	fillIntensity: 2,
	rimIntensity: 1,
	stripCount: 2,
	stripIntensity: 10,
	stripWidth: 0.15,
	stripLength: 8,
	stripSpacing: 2.2,
	stripHeight: 1.25,
	stripDistance: -2.5,
	stripSpecular: 18,
	// satin, not dead-mirror (0.02): the disc reads the room at 1024px (Scene's
	// discRoom), so it stays a smooth gloss while the bright window still glints
	discRoughness: 0.07,
	glassRoughness: 0.01,
	glassTransmission: 1,
	glassClearcoat: 1,
	glassClearcoatRoughness: 0.04,
	// The lid's own envMap strength. It was 2.2 while it silently did nothing
	// (three 0.185 ignores a material's envMapIntensity unless the material has
	// its own envMap, and the lid used scene.environment at intensity 1). The lid
	// now has its own floored envMap, so this is live; 1 keeps the tuned look.
	glassReflectivity: 1,
	environmentIntensity: 1,
	exposure: 0.95,
	bloomStrength: 0.35,
	bloomRadius: 0.4,
	// linear HDR units, and the ONE knob that separates "too bright" from the
	// diamond glints: only the brightest specular PEAKS (the sharp window
	// reflection) clear this and bloom; the merely-bright washes on the lid/disc
	// stay put. Raised from 3 → 8 to pull back the broad glare while keeping the
	// sparkle — it isolates bloom without dimming the reflection itself
	// (glassReflectivity), so the diamonds survive at full strength.
	bloomThreshold: 8,
} as const;

/**
 * Where the tray's disc hub sits, in final world units, from least-squares
 * circle fits of the hub teeth AND the disc-seat rim (the two agree to
 * <0.001 per model). Both artists modeled the hub right of the case center —
 * the hinge/spine eats the left edge, exactly like a real jewel case — so a
 * disc drawn at x=0 misses the seat.
 */
export const CASE_MODEL_HUB: Record<JewelCaseModel, { x: number; y: number }> =
	{
		detailed: { x: 0.045, y: 0 },
		charcoal: { x: 0.051, y: 0 },
	};

/**
 * The booklet rectangle, measured from the detailed bundle's own
 * "Insert Paper" mesh (1.2201×1.1618 raw, centered at x +0.0135) and scaled
 * into world units. The model says the booklet is slightly wider than tall
 * and hugs the right lip — the square-art-at-center guess left a bare,
 * see-through strip along the case's right edge.
 */
export const BOOKLET_RECT = { x: 0.059, y: 0, w: 1.244, h: 1.185 };

export const JEWEL_CASE_MODELS: {
	value: JewelCaseModel;
	label: string;
	description: string;
}[] = [
	{
		value: "detailed",
		label: "detailed",
		description: "Jewel Case: detailed clear shell and black tray.",
	},
	{
		value: "charcoal",
		label: "charcoal",
		description: "Jewel Case(smudge) geometry with clean, texture-free glass.",
	},
];
