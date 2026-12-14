import { BufferAttribute, type BufferGeometry } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

/**
 * The wall's GLBs are meshopt-compressed and quantized
 * (scripts/models/compress-glbs.sh): ~190 KB instead of ~690 KB of raw
 * float32 geometry, which Cloudflare serves uncompressed.
 */
export function modelLoader(): GLTFLoader {
	return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
}

/**
 * Quantized attributes (normalized int16/int8) back to float32, in place.
 * The wall bakes world transforms into the geometry and rescales it; on a
 * normalized attribute both would clamp to [-1, 1].
 */
export function dequantize(geometry: BufferGeometry): BufferGeometry {
	for (const [name, attr] of Object.entries(geometry.attributes)) {
		if (
			attr.array instanceof Float32Array &&
			!attr.normalized &&
			!("isInterleavedBufferAttribute" in attr)
		)
			continue;
		const size = attr.itemSize;
		const out = new Float32Array(attr.count * size);
		for (let i = 0; i < attr.count; i++) {
			out[i * size] = attr.getX(i);
			if (size > 1) out[i * size + 1] = attr.getY(i);
			if (size > 2) out[i * size + 2] = attr.getZ(i);
			if (size > 3) out[i * size + 3] = attr.getW(i);
		}
		geometry.setAttribute(name, new BufferAttribute(out, size));
	}
	return geometry;
}
