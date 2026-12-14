# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow", "numpy", "opencv-python-headless"]
# ///
"""Bring an externally made depth map (Gemini, Photoshop, a paint-over…) into
the hero pipeline for a photo that is already in static/hero/.

    uv run scripts/hero/import-depth.py ~/Downloads/tree_depth.jpeg forest-road-gemini --photo forest-road

The map must be framed like the photo (same crop, any resolution, near =
bright). It is resized to the 1920x800 hero frame, then gets the same tail
backdrops.py gives a model's output — percentile normalisation and a small
gaussian soften — and is written as the packed 16-bit png the shader reads
(static/hero/depth/<id>.png). A viewable preview lands in scripts/hero/out/.

Generative models redraw rather than trace, and their output can come back
shifted or rescaled by a few percent (Gemini's forest-road map sat ~17px high).
--align-to <id> fits an affine warp (ECC) onto an existing depth map of the
same photo — one made by backdrops.py is pixel-aligned by construction — and
applies it before anything else, but only if it raises the correlation with
that map by at least 0.02; otherwise the source is left as framed.

This does not touch pairs.ts or app.html; add the entry by hand (copy the
photo's entry, change id/label/depth). Then run mobile-textures.py and
capture-posters.mjs for the new id.
"""

from __future__ import annotations

import argparse
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

REPO = Path(__file__).resolve().parents[2]
HERO = REPO / "static/hero"
OUT = REPO / "scripts/hero/out"
FRAME_W, FRAME_H = 1920, 800


def pack16(d: np.ndarray) -> Image.Image:
    # identical to backdrops.py: high byte -> R, low byte -> G
    v = np.clip(d * 65535.0, 0, 65535).astype(np.uint32)
    rgb = np.dstack(
        [(v >> 8).astype(np.uint8), (v & 0xFF).astype(np.uint8), np.zeros(v.shape, np.uint8)]
    )
    return Image.fromarray(rgb, "RGB")


def unpack16(png: Path) -> np.ndarray:
    arr = np.asarray(Image.open(png).convert("RGB")).astype(np.float32)
    return (arr[..., 0] * 256.0 + arr[..., 1]) / 65535.0


def align(d: np.ndarray, ref: np.ndarray) -> np.ndarray:
    """Warp d onto ref with an affine ECC fit on blurred copies (shape, not texture)."""
    warp = np.eye(2, 3, dtype=np.float32)
    blur = lambda x: cv2.GaussianBlur(x, (0, 0), 3)  # noqa: E731
    before = float(np.corrcoef(ref.ravel(), d.ravel())[0, 1])
    _, warp = cv2.findTransformECC(
        blur(ref), blur(d), warp, cv2.MOTION_AFFINE,
        (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 200, 1e-6), None, 5,
    )
    out = cv2.warpAffine(
        d, warp, (d.shape[1], d.shape[0]),
        flags=cv2.INTER_LINEAR + cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE,
    )
    after = float(np.corrcoef(ref.ravel(), out.ravel())[0, 1])
    fit = (f"shift {warp[0, 2]:+.1f},{warp[1, 2]:+.1f}px scale {warp[0, 0]:.3f}x{warp[1, 1]:.3f}"
           f"  correlation with reference {before:.3f} -> {after:.3f}")
    # The reference is a model's estimate, not ground truth. When the source is
    # already framed right, a small warp just chases the reference's own blobby
    # shapes and moves crisp edges OFF the photo (Gemini take 2: 70% of depth
    # edges on photo edges unaligned, 59% "aligned"). Only take a real fix.
    if after - before < 0.02:
        print(f"  alignment skipped, no real gain ({fit})")
        return d
    print(f"  aligned: {fit}")
    return out


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("source", type=Path, help="depth image, near = bright")
    ap.add_argument("id", help="writes static/hero/depth/<id>.png")
    ap.add_argument("--photo", help="photo id it belongs to (default: same as id); only checked for existence")
    ap.add_argument("--invert", action="store_true", help="source is near = dark")
    ap.add_argument("--percentiles", default="0.5,99.5", help="normalisation clip points, or 'off'")
    ap.add_argument("--soften", type=float, default=1.5, help="gaussian sigma in px after resize (0 = off)")
    ap.add_argument("--gamma", type=float, default=1.0)
    ap.add_argument("--align-to", metavar="ID", help="affine-align onto static/hero/depth/<ID>.png first")
    args = ap.parse_args()

    photo = HERO / f"{args.photo or args.id}.jpeg"
    if not photo.exists():
        raise SystemExit(f"no photo at {photo}")

    src = Image.open(args.source)
    # 16-bit greyscale sources keep their precision; everything else is 8-bit
    if src.mode in ("I;16", "I;16B", "I"):
        d = np.asarray(src, np.float32) / 65535.0
    else:
        d = np.asarray(src.convert("L"), np.float32) / 255.0

    sw, sh = d.shape[1], d.shape[0]
    if abs(sw / sh - FRAME_W / FRAME_H) > 0.01:
        print(f"  ! source is {sw}x{sh} ({sw / sh:.3f}), the hero frame is {FRAME_W / FRAME_H:.3f} — it will be stretched")

    # INTER_AREA downsamples without ringing and averages away jpeg blocking
    interp = cv2.INTER_AREA if sw > FRAME_W else cv2.INTER_CUBIC
    d = cv2.resize(d, (FRAME_W, FRAME_H), interpolation=interp)
    if args.invert:
        d = 1.0 - d
    if args.align_to:
        d = align(d.astype(np.float32), unpack16(HERO / "depth" / f"{args.align_to}.png"))
    if args.percentiles != "off":
        lo_p, hi_p = (float(x) for x in args.percentiles.split(","))
        lo, hi = np.percentile(d, [lo_p, hi_p])
        d = np.clip((d - lo) / (hi - lo + 1e-9), 0.0, 1.0)
    if args.soften > 0:
        d = cv2.GaussianBlur(d, (0, 0), sigmaX=args.soften, sigmaY=args.soften)
    if args.gamma != 1.0:
        d = np.power(np.clip(d, 0.0, 1.0), args.gamma)
    d = np.clip(d, 0.0, 1.0).astype(np.float32)

    dest = HERO / "depth" / f"{args.id}.png"
    pack16(d).save(dest, optimize=True)
    OUT.mkdir(parents=True, exist_ok=True)
    preview = OUT / f"{args.id}-depth-preview.png"
    Image.fromarray((d * 255).astype(np.uint8), "L").save(preview)
    print(f"wrote {dest.relative_to(REPO)} ({dest.stat().st_size // 1024} KB) and {preview.relative_to(REPO)}")


if __name__ == "__main__":
    main()
