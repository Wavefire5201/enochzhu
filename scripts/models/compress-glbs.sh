#!/usr/bin/env bash
# Meshopt-compress the wall's GLBs in place (after build-jewel-case-glbs.py).
#
#     bash scripts/models/compress-glbs.sh
#
# Cloudflare serves model/gltf-binary uncompressed, and the Blender exports are
# raw float32: jewel-case-charcoal 559 KB -> ~150 KB, cd-case 127 KB -> ~40 KB.
# Quantization: 14-bit positions (~3 um on a 44 mm case), 10-bit normals so
# the glass lid's reflections stay smooth, 12-bit uvs. Scene.svelte loads them
# through src/lib/cd-wall/gltf.ts (meshopt decoder + dequantize). Already
# compressed files are skipped, so a re-run is harmless.
set -euo pipefail
cd "$(dirname "$0")/../.."
for glb in static/models/jewel-case-charcoal.glb static/models/cd-case.glb; do
	if grep -qa EXT_meshopt_compression "$glb"; then
		echo "$glb: already compressed"
		continue
	fi
	tmp="$(mktemp --suffix .glb)"
	bunx --bun @gltf-transform/cli@4.5.1 meshopt "$glb" "$tmp" \
		--level medium --quantize-position 14 --quantize-normal 10 --quantize-texcoord 12
	echo "$glb: $(stat -c %s "$glb") -> $(stat -c %s "$tmp") bytes"
	mv "$tmp" "$glb"
done
