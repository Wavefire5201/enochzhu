# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow", "numpy"]
# ///
"""Write the lightweight hero textures phones load instead of the full set.

    uv run scripts/hero/mobile-textures.py            # every photo + depth map
    uv run scripts/hero/mobile-textures.py forest-road snow-peak

static/hero/<id>.jpeg        -> static/hero/mobile/<id>.webp        (1440x600, q75)
static/hero/depth/<id>.png   -> static/hero/mobile/depth/<id>.webp  (960x400, 8-bit, q90)

The full set costs ~1.7-2.2 MB a backdrop, almost all of it the packed 16-bit
depth png, whose noisy low byte does not compress. On a phone the 16 bits buy
nothing: one 8-bit step of depth moves a pixel by parallax/255 ≈ 1e-4 uv,
a fifth of a pixel. Depth is smooth, so 960 wide and lossy webp are invisible
under the glyphs; the photo shows through at baseTint and can drop to 1440.

The 8-bit map is stored greyscale. The shader's (r*65280 + g*255)/65535
decode reduces to exactly r when r == g, so no shader branch is needed.
pairs.ts derives the mobile paths from the full ones (mobileTextures()), and
the renderer falls back to the full file if a mobile one is missing.
"""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
from PIL import Image

REPO = Path(__file__).resolve().parents[2]
HERO = REPO / "static/hero"
MOBILE = HERO / "mobile"
PHOTO_W, DEPTH_W, ASPECT = 1440, 960, 1920 / 800


def unpack16(png: Path) -> np.ndarray:
    arr = np.asarray(Image.open(png).convert("RGB")).astype(np.float32)
    return (arr[..., 0] * 256.0 + arr[..., 1]) / 65535.0


def main() -> None:
    ids = set(sys.argv[1:])
    (MOBILE / "depth").mkdir(parents=True, exist_ok=True)

    for photo in sorted(HERO.glob("*.jpeg")):
        if ids and photo.stem not in ids:
            continue
        out = MOBILE / f"{photo.stem}.webp"
        img = Image.open(photo).convert("RGB")
        img.resize((PHOTO_W, round(PHOTO_W / ASPECT)), Image.Resampling.LANCZOS).save(out, "WEBP", quality=75, method=6)
        print(f"{out.relative_to(REPO)}  {photo.stat().st_size // 1024} KB -> {out.stat().st_size // 1024} KB")

    for depth in sorted((HERO / "depth").glob("*.png")):
        if ids and depth.stem not in ids:
            continue
        out = MOBILE / "depth" / f"{depth.stem}.webp"
        d = unpack16(depth)
        # resize in float, then quantise once
        small = Image.fromarray(d, "F").resize((DEPTH_W, round(DEPTH_W / ASPECT)), Image.Resampling.LANCZOS)
        grey = Image.fromarray(np.clip(np.round(np.asarray(small) * 255), 0, 255).astype(np.uint8), "L")
        grey.save(out, "WEBP", quality=90, method=6)
        # what the phone actually reconstructs, against the float reference
        back = np.asarray(Image.open(out).convert("L"), np.float32) / 255.0
        err = np.abs(back - np.asarray(small))
        print(
            f"{out.relative_to(REPO)}  {depth.stat().st_size // 1024} KB -> {out.stat().st_size // 1024} KB"
            f"  (mean err {err.mean() * 255:.2f}/255, p99 {np.percentile(err, 99) * 255:.1f}/255)"
        )


if __name__ == "__main__":
    main()
