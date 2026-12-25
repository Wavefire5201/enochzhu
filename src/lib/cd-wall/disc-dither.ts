import {
	Color,
	LinearMipmapLinearFilter,
	Matrix3,
	MeshBasicMaterial,
	NoBlending,
	ShaderMaterial,
	SRGBColorSpace,
	type Texture,
	VideoTexture,
	type WebGLRenderer,
	WebGLRenderTarget,
} from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import type { CdAlbum } from "./albums";
import { discAccent } from "./disc-art";

/**
 * The opened disc's print: its cover in 1-bit ordered dither, drawn on the GPU
 * from the texture the case is already showing, so an animated cover keeps
 * playing on the disc. Same grid, pattern, colours and anatomy as `ditherBase`
 * in disc-art.ts, which still paints the tunable version in /proto/cd-case.
 *
 * It goes through a texture rather than straight onto the disc because the
 * cells are only a pixel or two wide on screen: mipmaps are what keep them from
 * shimmering while the disc spins.
 */
const SIZE = 1024;
const CELLS = 256;

export interface DiscDither {
	material: MeshBasicMaterial;
	/** Call every frame; it only draws when the cover has something new. */
	update(album: CdAlbum, cover: Texture | null): void;
	dispose(): void;
}

export function createDiscDither(renderer: WebGLRenderer): DiscDither {
	const target = new WebGLRenderTarget(SIZE, SIZE, {
		colorSpace: SRGBColorSpace,
		depthBuffer: false,
		generateMipmaps: true,
		minFilter: LinearMipmapLinearFilter,
	});
	const material = new MeshBasicMaterial({
		map: target.texture,
		transparent: true,
		depthWrite: false,
		visible: false,
	});
	const uniforms = {
		cover: { value: null as Texture | null },
		coverTransform: { value: new Matrix3() },
		encoded: { value: false },
		light: { value: new Color("#f5f5f5") },
		dark: { value: new Color("#0a0a0a") },
		accent: { value: new Color() },
	};
	const print = new ShaderMaterial({
		blending: NoBlending,
		depthTest: false,
		depthWrite: false,
		uniforms,
		vertexShader: /* glsl */ `
			varying vec2 vUv;
			void main() {
				vUv = uv;
				gl_Position = vec4(position.xy, 0.0, 1.0);
			}`,
		fragmentShader: /* glsl */ `
			uniform sampler2D cover;
			uniform mat3 coverTransform;
			uniform bool encoded;
			uniform vec3 light;
			uniform vec3 dark;
			uniform vec3 accent;
			varying vec2 vUv;

			const float CELLS = ${CELLS}.0;
			// ring edges in texture pixels, as in disc-art.ts
			const float CLAMP = ${SIZE}.0 * 0.17;
			const float EDGE = ${SIZE}.0 * 0.47;

			// 8x8 Bayer threshold, built up from its three 2x2 levels
			float bayer(ivec2 p) {
				int v = 0;
				for (int bit = 0; bit < 3; bit++) {
					int x = (p.x >> bit) & 1;
					int y = (p.y >> bit) & 1;
					v += (((x ^ y) << 1) | x) << (2 * (2 - bit));
				}
				return (float(v) + 0.5) / 64.0;
			}

			float brightness(vec2 uv, float lod) {
				vec4 texel = textureLod(cover, (coverTransform * vec3(uv, 1.0)).xy, lod);
				// tone is judged on display values; three hands video over undecoded
				if (!encoded) texel = sRGBTransferOETF(texel);
				return dot(texel.rgb, vec3(0.2126, 0.7152, 0.0722));
			}

			// how much of this pixel lies inside a circle of radius r
			float inside(float d, float r) { return clamp(r - d + 0.5, 0.0, 1.0); }

			void main() {
				vec2 cell = floor(vUv * CELLS);
				vec2 at = (cell + 0.5) / CELLS;
				// four reads average the whole cell, at the mip where each covers a quarter
				float lod = log2(max(float(textureSize(cover, 0).x) / CELLS * 0.5, 1.0));
				vec2 q = vec2(0.25, -0.25) / CELLS;
				float tone = 0.25 * (brightness(at + q.xx, lod) + brightness(at + q.xy, lod)
					+ brightness(at + q.yx, lod) + brightness(at + q.yy, lod));
				// the pattern counts rows from the top of the print
				float threshold = bayer(ivec2(cell.x, CELLS - 1.0 - cell.y));
				vec3 ink = tone > threshold ? light : dark;

				float d = distance(vUv, vec2(0.5)) * ${SIZE}.0;
				float line = inside(d, EDGE - 5.0) - inside(d, EDGE - 7.0);
				gl_FragColor = vec4(mix(ink, accent, line), inside(d, EDGE) - inside(d, CLAMP));
			}`,
	});
	const quad = new FullScreenQuad(print);

	let albumId: string | null = null;
	let drawnVersion = -1;
	let stale = true;

	return {
		material,
		update(album, cover) {
			if (album.id !== albumId) {
				albumId = album.id;
				stale = true;
				uniforms.accent.value.set(album.color);
				void discAccent(album).then((color) => {
					if (albumId !== album.id) return;
					uniforms.accent.value.set(color);
					stale = true;
				});
			}
			material.visible = cover !== null;
			if (!cover) return;
			if (cover !== uniforms.cover.value) {
				uniforms.cover.value = cover;
				uniforms.encoded.value = cover instanceof VideoTexture;
				// still covers are flipped in UV space (see textures.ts)
				cover.updateMatrix();
				uniforms.coverTransform.value.copy(cover.matrix);
				stale = true;
			}
			// browsers without video frame callbacks only notice new frames here
			if (cover instanceof VideoTexture) cover.update();
			if (!stale && cover.version === drawnVersion) return;
			stale = false;
			drawnVersion = cover.version;

			const previous = renderer.getRenderTarget();
			renderer.setRenderTarget(target);
			quad.render(renderer);
			renderer.setRenderTarget(previous);
		},
		dispose() {
			albumId = null;
			quad.dispose();
			print.dispose();
			material.dispose();
			target.dispose();
		},
	};
}
