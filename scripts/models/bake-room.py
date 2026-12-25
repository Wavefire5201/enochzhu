# /// script
# requires-python = ">=3.11"
# dependencies = ["openexr", "numpy", "pillow"]
# ///
"""Bake the CD wall's room into log-encoded WebP panoramas.

    uv run scripts/models/bake-room.py ~/Downloads/enochzhu/hdri/pine_attic_8k.exr

-> static/hdri/pine_attic-{4k,2k}.log.webp

Each texel stores log2(1 + radiance) / STOPS in 8 bits, so one ordinary image
carries the window's ~500x peak at a fraction of an EXR's size. The renderer
interpolates it BEFORE decoding (src/lib/cd-wall/room.ts): blending in log space
is what keeps the window's edge smooth, where blending linear HDR turns it into
a staircase (5% of a 500x texel is already pure white).

Brightness only: at 8 bits the three channels of a near-grey room round apart, and
the disc's iridescence turned those errors into green and pink patches. The
attic's faint warmth is one constant, added back by the shader (ROOM_TINT).
STOPS must match ROOM_STOPS in room.ts.
"""

import sys
from pathlib import Path

import numpy as np
import OpenEXR
from PIL import Image

OUT = Path(__file__).resolve().parents[2] / "static/hdri"
STOPS = 10.0
SIZES = {"4k": (4096, 92), "2k": (2048, 92)}


def main() -> None:
    src = OpenEXR.File(str(Path(sys.argv[1]).expanduser()), separate_channels=True)
    ch = src.channels()
    rgb = np.stack([ch[c].pixels.astype(np.float32) for c in "RGB"], -1).clip(0)
    room = rgb @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    print(f"source {room.shape[1]}x{room.shape[0]}, mean {room.mean():.3f}, peak {room.max():.0f}")
    for name, (width, quality) in SIZES.items():
        f = room.shape[1] // width
        # average radiance, then encode: the light in the room is preserved
        small = room.reshape(room.shape[0] // f, f, width, f).mean((1, 3))
        code = np.log2(1 + small) / STOPS
        img = Image.fromarray((code.clip(0, 1) * 255 + 0.5).astype(np.uint8), "L")
        out = OUT / f"pine_attic-{name}.log.webp"
        img.save(out, "WEBP", quality=quality, method=6)
        back = 2 ** (np.asarray(Image.open(out).convert("L"), np.float32) / 255 * STOPS) - 1
        print(f"{out.name}: {out.stat().st_size // 1024} KB, mean {small.mean():.3f} -> {back.mean():.3f}, peak {small.max():.0f} -> {back.max():.0f}")


if __name__ == "__main__":
    main()
