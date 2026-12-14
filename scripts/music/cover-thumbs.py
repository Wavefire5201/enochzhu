# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow"]
# ///
"""Resized WebP covers: the album strip's srcset and the CD wall's textures.

    uv run scripts/music/cover-thumbs.py

static/music/<name>.{jpg,png} -> static/music/thumb/<name>-{256,512,1024}.webp

256/512 are the strip's srcset (144-176 css px). It used to load the 1200px
source covers (60-460 KB each) at page load on phones, ~1.9 MB competing with
the hero. 1024 is the CD wall's texture and disc art (2.7 MB of jpegs -> ~1.2
MB), still sharp on an opened case at 2x. The sources stay as the fallback. src/lib/music/cover-thumbs.ts builds the srcset, and
cover-thumbs.test.ts fails if a cover in src/content/music.ts has no thumbs.
"""

from pathlib import Path

from PIL import Image

REPO = Path(__file__).resolve().parents[2]
MUSIC = REPO / "static/music"
WIDTHS = (256, 512, 1024)


def main() -> None:
    (MUSIC / "thumb").mkdir(exist_ok=True)
    for src in sorted([*MUSIC.glob("*.jpg"), *MUSIC.glob("*.png")]):
        img = Image.open(src).convert("RGB")
        sizes = []
        for w in WIDTHS:
            out = MUSIC / "thumb" / f"{src.stem}-{w}.webp"
            img.resize((w, round(w * img.height / img.width)), Image.Resampling.LANCZOS).save(
                out, "WEBP", quality=80, method=6
            )
            sizes.append(f"{w}w {out.stat().st_size // 1024} KB")
        print(f"{src.name} ({src.stat().st_size // 1024} KB) -> {', '.join(sizes)}")


if __name__ == "__main__":
    main()
