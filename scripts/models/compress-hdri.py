# /// script
# requires-python = ">=3.11"
# dependencies = ["openexr", "numpy"]
# ///
"""Re-encode the wall's HDRI as half-float DWAB, in place.

    uv run scripts/models/compress-hdri.py

pine_attic-1k.exr shipped as float32 PIZ, 1.5 MB, served uncompressed
(image/aces). three's EXRLoader turns it into half floats on load anyway, so
the extra mantissa never reached the GPU; DWAB (lossy, OpenEXR's default
quality 45) on half floats is 0.7 MB, and side-by-side renders of the wall
and of an opened case were indistinguishable. Already-DWAB files are skipped.
"""

from pathlib import Path

import numpy as np
import OpenEXR

REPO = Path(__file__).resolve().parents[2]
FILES = [REPO / "static/hdri/pine_attic-1k.exr"]


def main() -> None:
    for path in FILES:
        src = OpenEXR.File(str(path))
        if src.header()["compression"] == OpenEXR.DWAB_COMPRESSION:
            print(f"{path.name}: already DWAB")
            continue
        before = path.stat().st_size
        channels = {name: ch.pixels.astype(np.float16) for name, ch in src.channels().items()}
        header = {"compression": OpenEXR.DWAB_COMPRESSION, "type": OpenEXR.scanlineimage}
        tmp = path.with_suffix(".tmp.exr")
        OpenEXR.File(header, channels).write(str(tmp))
        tmp.replace(path)
        print(f"{path.name}: {before // 1024} KB -> {path.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
