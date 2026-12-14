# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow", "numpy"]
# ///
"""Write the light hero textures the site loads instead of the full set.

    uv run scripts/hero/textures.py            # every photo + depth map
    uv run scripts/hero/textures.py forest-road snow-peak

static/hero/<id>.jpeg       -> static/hero/{mobile,desktop}/<id>.webp
static/hero/depth/<id>.png  -> static/hero/{mobile,desktop}/depth/<id>.webp

    tier     photo           depth
    mobile   1440x600, q75   960x400, 8-bit, q90
    desktop  1920x800, q80   1920x800, 8-bit, q90

The full set costs ~1.7-2.2 MB a backdrop, almost all of it the packed 16-bit
depth png, whose noisy low byte does not compress. The 16 bits buy nothing on
screen: one 8-bit step of depth moves a pixel by parallax/255 ≈ 1e-4 uv, a
fifth of a pixel at 1920 wide. Depth is smooth, so lossy webp is invisible
under the glyphs (mean error ~0.5-0.8/255); the photo shows through at
baseTint, and q80 webp is ~40% under the source jpeg.

The 8-bit map is stored greyscale. The shader's (r*65280 + g*255)/65535
decode reduces to exactly r when r == g, so no shader branch is needed.
pairs.ts derives these paths from the full ones (lightTextures()), and the
renderer falls back to the full file if a light one is missing. The full
files stay as the sources for this script and capture-posters.mjs.
"""

from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
from PIL import Image

REPO = Path(__file__).resolve().parents[2]
HERO = REPO / "static/hero"
ASPECT = 1920 / 800
# tier -> (photo width, photo quality, depth width)
TIERS = {"mobile": (1440, 75, 960), "desktop": (1920, 80, 1920)}


def unpack16(png: Path) -> np.ndarray:
    arr = np.asarray(Image.open(png).convert("RGB")).astype(np.float32)
    return (arr[..., 0] * 256.0 + arr[..., 1]) / 65535.0


def main() -> None:
    ids = set(sys.argv[1:])
    for tier, (photo_w, photo_q, depth_w) in TIERS.items():
        out_dir = HERO / tier
        (out_dir / "depth").mkdir(parents=True, exist_ok=True)

        for photo in sorted(HERO.glob("*.jpeg")):
            if ids and photo.stem not in ids:
                continue
            out = out_dir / f"{photo.stem}.webp"
            img = Image.open(photo).convert("RGB")
            img.resize((photo_w, round(photo_w / ASPECT)), Image.Resampling.LANCZOS).save(
                out, "WEBP", quality=photo_q, method=6
            )
            print(f"{out.relative_to(REPO)}  {photo.stat().st_size // 1024} KB -> {out.stat().st_size // 1024} KB")

        for depth in sorted((HERO / "depth").glob("*.png")):
            if ids and depth.stem not in ids:
                continue
            out = out_dir / "depth" / f"{depth.stem}.webp"
            d = unpack16(depth)
            # resize in float, then quantise once
            small = Image.fromarray(d, "F").resize((depth_w, round(depth_w / ASPECT)), Image.Resampling.LANCZOS)
            grey = Image.fromarray(np.clip(np.round(np.asarray(small) * 255), 0, 255).astype(np.uint8), "L")
            grey.save(out, "WEBP", quality=90, method=6)
            # what the browser actually reconstructs, against the float reference
            back = np.asarray(Image.open(out).convert("L"), np.float32) / 255.0
            err = np.abs(back - np.asarray(small))
            print(
                f"{out.relative_to(REPO)}  {depth.stat().st_size // 1024} KB -> {out.stat().st_size // 1024} KB"
                f"  (mean err {err.mean() * 255:.2f}/255, p99 {np.percentile(err, 99) * 255:.1f}/255)"
            )


if __name__ == "__main__":
    main()
