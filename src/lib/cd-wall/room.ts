import type { MeshPhysicalMaterial, WebGLRenderer } from "three";
import {
	ClampToEdgeWrapping,
	EquirectangularReflectionMapping,
	HalfFloatType,
	LinearFilter,
	LinearMipmapLinearFilter,
	NoColorSpace,
	RepeatWrapping,
	ShaderChunk,
	ShaderMaterial,
	Texture,
	WebGLRenderTarget,
} from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";

/**
 * The room the cases stand in, as a log-encoded panorama
 * (scripts/models/bake-room.py), and mirror reflections read straight from it.
 *
 * three's own path can't be sharp here: it prefilters the room into a cube and
 * picks the level by roughness, and roughness never goes below 0.0525, which is
 * a ~256px face however large the source. An opened case shows ~20° of the room
 * across ~550px, so each of those texels was ~10px wide, and blending linear
 * HDR between a 500x window texel and a 1x wall texel turned every window edge
 * into a staircase. Sampling the 4K panorama itself fixes the size; blending
 * before the log decode, with a bicubic kernel, fixes the edge.
 */

/** encoding range; must match STOPS in scripts/models/bake-room.py */
const ROOM_STOPS = 10;

/**
 * The file holds brightness only (why: the bake script). The attic's wood is
 * warm and its window is neutral daylight; this is the measured cast at 15%
 * strength, fading out as the light gets as bright as the window.
 */
const ROOM_TINT = "vec3(1.075, 0.987, 0.907)";

const DECODE = /* glsl */ `
	vec3 decodeRoom(float code) {
		float light = exp2(code * ${ROOM_STOPS.toFixed(1)}) - 1.0;
		return light * mix(${ROOM_TINT}, vec3(1.0), smoothstep(1.0, 20.0, light));
	}
`;

export async function loadRoom(path: string): Promise<Texture> {
	const response = await fetch(path);
	if (!response.ok) throw new Error(`room ${path}: ${response.status}`);
	const bitmap = await createImageBitmap(await response.blob(), {
		// the texels are data, not colour
		colorSpaceConversion: "none",
		premultiplyAlpha: "none",
	});
	const texture = new Texture(bitmap);
	texture.colorSpace = NoColorSpace;
	texture.wrapS = RepeatWrapping;
	texture.wrapT = ClampToEdgeWrapping;
	texture.minFilter = LinearMipmapLinearFilter;
	texture.magFilter = LinearFilter;
	// row 0 is the top of the image: the shaders below flip v themselves
	texture.flipY = false;
	texture.needsUpdate = true;
	texture.addEventListener("dispose", () => bitmap.close());
	return texture;
}

/**
 * Decode the room to a small linear HDR panorama, the input PMREMGenerator wants
 * for the soft light (trays, irradiance). 1024x512 fills its 256px cube exactly.
 */
export function decodeRoom(
	renderer: WebGLRenderer,
	room: Texture,
): WebGLRenderTarget {
	const target = new WebGLRenderTarget(1024, 512, {
		type: HalfFloatType,
		depthBuffer: false,
	});
	target.texture.mapping = EquirectangularReflectionMapping;
	const material = new ShaderMaterial({
		uniforms: { room: { value: room } },
		vertexShader: /* glsl */ `
			varying vec2 vUv;
			void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
		// average the light, not its logarithm, or the window loses energy
		fragmentShader: /* glsl */ `
			varying vec2 vUv;
			uniform sampler2D room;
			${DECODE}
			void main() {
				vec3 sum = vec3(0.0);
				for (int y = 0; y < 4; y++)
					for (int x = 0; x < 4; x++) {
						vec2 at = vUv + (vec2(x, y) - 1.5) / vec2(4096.0, 2048.0);
						sum += decodeRoom(textureLod(room, vec2(at.x, 1.0 - at.y), 0.0).r);
					}
				gl_FragColor = vec4(sum / 16.0, 1.0);
			}`,
		depthTest: false,
		depthWrite: false,
	});
	const quad = new FullScreenQuad(material);
	const previous = renderer.getRenderTarget();
	renderer.setRenderTarget(target);
	quad.render(renderer);
	renderer.setRenderTarget(previous);
	quad.dispose();
	material.dispose();
	return target;
}

const THREE_SAMPLE =
	"textureCubeUV( envMap, envMapRotation * reflectVec, roughness )";

// What the glass sees behind it. On a transparent canvas three clears that
// buffer to half-opaque white, so every edge with only the page behind it turned
// into flat grey. Take the white back out; alpha then says how much is really there.
const THREE_BEHIND =
	"return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );";
const BEHIND = /* glsl */ `
	vec4 behind = textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	float empty = clamp( 2.0 - 2.0 * behind.a, 0.0, 1.0 );
	return vec4( max( behind.rgb - empty, 0.0 ), 1.0 - empty );
`;

/** how strongly the bare plastic edges carry the room's light */
const EDGE_LIGHT = 0.5;
/** a breath of green, as clear plastic has when seen through its thickness */
const EDGE_TINT = "vec3(0.86, 1.0, 0.93)";

// Nothing but a near-black page behind an edge would make clear plastic vanish.
// In a room it never does: it bends the room's own light to you. The room is
// treated as a few case-widths away (the position term), so the light runs along
// an edge instead of filling it with one flat shade.
const THREE_TRANSMITTED = "material.transmissionAlpha = mix(";
const EDGES = /* glsl */ `
	#ifdef ROOM_REFLECTION
		vec3 bent = refract( - v, n, 1.0 / material.ior ) + pos * 0.6;
		// the root lifts the attic's shadows, so no edge goes fully dark
		vec3 around = sqrt( roomLight( envMapRotation * bent, 512.0 ) );
		transmitted.rgb += ( 1.0 - transmitted.a ) * ${EDGE_LIGHT} * ${EDGE_TINT} * around / ( 1.0 + around );
	#endif
`;

// A browser drops any light a pixel holds beyond its alpha, so clear plastic has
// to be as opaque as it is bright, in display terms, for its glints to survive.
const COVERAGE = /* glsl */ `
	#ifdef USE_TRANSMISSION
		float glow = max( gl_FragColor.r, max( gl_FragColor.g, gl_FragColor.b ) );
		gl_FragColor.a = max( gl_FragColor.a, pow( clamp( glow, 0.0, 1.0 ), 1.0 / 2.2 ) );
	#endif
`;

const REFLECTION = /* glsl */ `
#ifdef ROOM_REFLECTION
	uniform sampler2D roomMap;
	uniform float roomFloor;
	uniform float roomDetail;
	${DECODE}

	vec3 roomLight(vec3 dir, float detail) {
		dir = normalize(dir);
		vec2 uv = vec2(
			atan(dir.z, dir.x) * RECIPROCAL_PI2 + 0.5,
			0.5 - asin(clamp(dir.y, -1.0, 1.0)) * RECIPROCAL_PI
		);
		vec2 full = vec2(textureSize(roomMap, 0));
		vec2 dx = dFdx(uv);
		vec2 dy = dFdy(uv);
		// the panorama's seam: u jumps by 1, the direction doesn't
		dx.x -= floor(dx.x + 0.5);
		dy.x -= floor(dy.x + 0.5);
		dx *= full;
		dy *= full;
		float minified = 0.5 * log2(max(max(dot(dx, dx), dot(dy, dy)), 1e-8));
		// detail caps the sharpness, for satin surfaces: texels of this width
		float lod = max(max(log2(full.x / detail), 0.0), minified);

		// cubic B-spline in four bilinear taps
		vec2 size = full * exp2(-lod);
		vec2 p = uv * size - 0.5;
		vec2 f = fract(p);
		p -= f;
		vec2 f2 = f * f;
		vec2 f3 = f2 * f;
		vec2 w0 = (1.0 - 3.0 * f + 3.0 * f2 - f3) / 6.0;
		vec2 w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0;
		vec2 w3 = f3 / 6.0;
		vec2 g0 = w0 + w1;
		vec2 g1 = 1.0 - g0;
		vec2 h0 = (p - 0.5 + w1 / g0) / size;
		vec2 h1 = (p + 1.5 + w3 / g1) / size;
		float code =
			g0.y * (g0.x * textureLod(roomMap, h0, lod).r +
				g1.x * textureLod(roomMap, vec2(h1.x, h0.y), lod).r) +
			g1.y * (g0.x * textureLod(roomMap, vec2(h0.x, h1.y), lod).r +
				g1.x * textureLod(roomMap, h1, lod).r);
		return decodeRoom(code);
	}

	vec4 roomReflection(vec3 dir) {
		return vec4(max(roomLight(dir, roomDetail) - roomFloor, 0.0), 1.0);
	}
#endif
`;

export interface RoomReflection {
	/** reflect this room from now on; null goes back to three's envMap */
	set(room: Texture | null, floor?: number): void;
}

/**
 * Teach a material to mirror the room directly, and its clear edges to carry the
 * room's light where only the page is behind them. `detail` is the panorama width
 * it resolves: 4096 for clear glass, less for a satin surface. The material's
 * envMap must still be set, since three only runs this code when it is.
 */
export function reflectRoom(
	material: MeshPhysicalMaterial,
	detail: number,
): RoomReflection {
	const uniforms = {
		roomMap: { value: null as Texture | null },
		roomFloor: { value: 0 },
		roomDetail: { value: detail },
	};
	const chunk = ShaderChunk.envmap_physical_pars_fragment;
	const behindChunk = ShaderChunk.transmission_pars_fragment;
	const transmittedChunk = ShaderChunk.transmission_fragment;
	if (
		import.meta.env.DEV &&
		!(
			chunk.includes(THREE_SAMPLE) &&
			behindChunk.includes(THREE_BEHIND) &&
			transmittedChunk.includes(THREE_TRANSMITTED)
		)
	)
		console.error("room.ts: three's shaders changed, patches no longer fit");
	material.onBeforeCompile = (shader) => {
		Object.assign(shader.uniforms, uniforms);
		shader.fragmentShader = shader.fragmentShader
			.replace(
				"#include <transmission_pars_fragment>",
				behindChunk.replace(THREE_BEHIND, BEHIND),
			)
			.replace(
				"#include <opaque_fragment>",
				`#include <opaque_fragment>\n${COVERAGE}`,
			)
			.replace(
				"#include <transmission_fragment>",
				transmittedChunk.replace(THREE_TRANSMITTED, EDGES + THREE_TRANSMITTED),
			)
			.replace(
				"#include <envmap_physical_pars_fragment>",
				REFLECTION +
					chunk.replace(
						THREE_SAMPLE,
						`
					#ifdef ROOM_REFLECTION
						roomReflection( envMapRotation * reflectVec )
					#else
						${THREE_SAMPLE}
					#endif
					`,
					),
			);
	};
	material.customProgramCacheKey = () => "room-reflection";
	return {
		set(room, floor = 0) {
			uniforms.roomMap.value = room;
			uniforms.roomFloor.value = floor;
			const on = room !== null;
			if (on === "ROOM_REFLECTION" in (material.defines ?? {})) return;
			const defines = { ...material.defines };
			if (on) defines.ROOM_REFLECTION = "";
			else delete defines.ROOM_REFLECTION;
			material.defines = defines;
			material.needsUpdate = true;
		},
	};
}
