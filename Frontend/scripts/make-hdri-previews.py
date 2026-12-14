"""Make small preview images for the HDRI files in public/hdri.

The browser cannot draw a .hdr file, so this script reads each Radiance
.pm/.hdr file, tone maps it, and writes a WebP image that the environment
picker can show as a thumbnail.

Run it again when you add or replace an HDRI:
    python Frontend/scripts/make-hdri-previews.py
"""

import pathlib
import sys

import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[1]
HDR_DIR = ROOT / "public" / "hdri"
OUT_DIR = HDR_DIR / "previews"
WIDTH = 320
HEIGHT = 160

# Short preview names, so the picker cards get a simple path.
ALIASES = {"roitou_park_1k": "park_1k"}


def read_header(data):
    """Return (width, height, offset after the resolution line)."""
    pos = 0
    lines = []
    while True:
        end = data.index(b"\n", pos)
        line = data[pos:end].strip()
        pos = end + 1
        if not line:
            break
        lines.append(line)

    if not any(line.startswith(b"FORMAT=32-bit_rle_rgbe") for line in lines):
        raise ValueError("not a 32-bit RGBE Radiance file")

    end = data.index(b"\n", pos)
    parts = data[pos:end].split()
    pos = end + 1
    if len(parts) != 4 or parts[0] != b"-Y" or parts[2] != b"+X":
        raise ValueError(f"unsupported orientation: {parts}")

    return int(parts[3]), int(parts[1]), pos


def read_rgbe(path):
    data = path.read_bytes()
    width, height, pos = read_header(data)
    out = np.zeros((height, width, 4), dtype=np.uint8)

    for y in range(height):
        # New style run-length encoding starts with 2,2 and the width.
        if width >= 8 and data[pos] == 2 and data[pos + 1] == 2:
            run_width = (data[pos + 2] << 8) | data[pos + 3]
            if run_width != width:
                raise ValueError(f"bad scanline width in {path.name}")
            pos += 4

            for channel in range(4):
                x = 0
                while x < width:
                    count = data[pos]
                    pos += 1
                    if count > 128:
                        count -= 128
                        out[y, x : x + count, channel] = data[pos]
                        pos += 1
                    else:
                        chunk = np.frombuffer(data[pos : pos + count], dtype=np.uint8)
                        out[y, x : x + count, channel] = chunk
                        pos += count
                    x += count
        else:
            row = np.frombuffer(data[pos : pos + width * 4], dtype=np.uint8)
            out[y] = row.reshape(width, 4)
            pos += width * 4

    return out


def rgba_to_rgb(rgbe):
    """Radiance RGBE to linear floats in 0..1 and above."""
    rgb = rgbe[..., :3].astype(np.float32)
    exponent = rgbe[..., 3].astype(np.int32)
    scale = np.zeros(exponent.shape, dtype=np.float32)
    lit = exponent > 0
    scale[lit] = np.ldexp(1.0, exponent[lit] - 136)
    return rgb * scale[..., None]


def main():
    files = sorted(HDR_DIR.glob("*.hdr"))
    if not files:
        print("No .hdr files found.")
        return 1

    OUT_DIR.mkdir(parents=True, exist_ok=True)

    for path in files:
        try:
            linear = rgba_to_rgb(read_rgbe(path))
        except Exception as error:  # noqa: BLE001 - report and keep going
            print(f"skip {path.name}: {error}")
            continue

        # Normalise the brightness, then soften the highlights (Reinhard).
        luminance = linear.mean(axis=2)
        peak = np.percentile(luminance, 99.5) or 1.0
        linear = linear / max(peak, 1e-6)
        mapped = linear / (1.0 + linear)
        mapped = np.clip(mapped, 0.0, 1.0) ** (1 / 2.2)
        image = Image.fromarray((mapped * 255).astype(np.uint8), mode="RGB")
        image = image.resize((WIDTH, HEIGHT), Image.LANCZOS)

        name = ALIASES.get(path.stem, path.stem)
        target = OUT_DIR / f"{name}.webp"
        image.save(target, format="WEBP", quality=80, method=6)
        print(f"{target.relative_to(ROOT)}  {target.stat().st_size // 1024} KB")

    return 0


if __name__ == "__main__":
    sys.exit(main())
