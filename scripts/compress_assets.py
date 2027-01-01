#!/usr/bin/env python3
"""
Compress all 24 game assets in public/assets/ in-place while preserving exact
filenames, dimensions, and clean 8-bit PNG alpha transparency.

- .jpg maps  -> JPEG quality=75, optimize, progressive, 4:2:0 subsampling
- .png sprites -> zero RGB on alpha=0 pixels, 256-color FASTOCTREE RGBA PNG-8
Only replaces a file if the compressed output is strictly smaller.
"""

from __future__ import annotations

import glob
import io
import os
from PIL import Image

ASSETS_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public", "assets")


def compress_jpg(path: str) -> tuple[int, int, tuple[int, int]]:
    orig_size = os.path.getsize(path)
    with Image.open(path) as im:
        size = im.size
        buf = io.BytesIO()
        im.convert("RGB").save(
            buf,
            format="JPEG",
            quality=75,
            optimize=True,
            progressive=True,
            subsampling="4:2:0",
        )
    data = buf.getvalue()
    if len(data) < orig_size:
        with open(path, "wb") as f:
            f.write(data)
        return orig_size, len(data), size
    return orig_size, orig_size, size


def compress_png(path: str) -> tuple[int, int, tuple[int, int]]:
    orig_size = os.path.getsize(path)
    with Image.open(path) as im:
        rgba = im.convert("RGBA")
        size = rgba.size
        px = rgba.load()
        w, h = size
        for y in range(h):
            for x in range(w):
                if px[x, y][3] == 0:
                    px[x, y] = (0, 0, 0, 0)
        q = rgba.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
        buf = io.BytesIO()
        q.save(buf, format="PNG", optimize=True, compress_level=9)
    data = buf.getvalue()
    if len(data) < orig_size:
        with open(path, "wb") as f:
            f.write(data)
        return orig_size, len(data), size
    return orig_size, orig_size, size


def verify_png_transparency(path: str, expected_size: tuple[int, int]) -> tuple[bool, float]:
    with Image.open(path) as im:
        rgba = im.convert("RGBA")
        if rgba.size != expected_size:
            return False, 0.0
        w, h = rgba.size
        px = rgba.load()
        corners = [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]
        if any(px[x, y][3] != 0 for x, y in corners):
            return False, 0.0
        border = 0
        trans = 0
        for x in range(w):
            for y in (0, h - 1):
                border += 1
                if px[x, y][3] == 0:
                    trans += 1
        for y in range(1, h - 1):
            for x in (0, w - 1):
                border += 1
                if px[x, y][3] == 0:
                    trans += 1
        return True, trans / max(1, border)


def main() -> None:
    files = sorted(glob.glob(os.path.join(ASSETS_DIR, "*")))
    total_before = 0
    total_after = 0
    failures = []

    for path in files:
        name = os.path.basename(path)
        ext = os.path.splitext(name)[1].lower()
        if ext == ".jpg" or ext == ".jpeg":
            before, after, sz = compress_jpg(path)
            status = "OK"
        elif ext == ".png":
            before, after, sz = compress_png(path)
            ok, border_alpha = verify_png_transparency(path, sz)
            status = f"OK (border_trans={border_alpha:.2f})" if ok else "FAIL_ALPHA"
            if not ok:
                failures.append(name)
        else:
            continue

        total_before += before
        total_after += after
        pct = 100.0 * (1.0 - after / max(1, before))
        print(f"{name:26s} {before/1024:6.1f}KB -> {after/1024:6.1f}KB ({pct:4.1f}% saved) {sz[0]}x{sz[1]} {status}")

    total_pct = 100.0 * (1.0 - total_after / max(1, total_before))
    print("-" * 78)
    print(f"TOTAL: {total_before/1024:.1f}KB ({total_before/1024/1024:.2f}MB) -> {total_after/1024:.1f}KB ({total_after/1024/1024:.2f}MB)  [{total_pct:.1f}% saved]")
    if failures:
        raise SystemExit(f"Transparency check failed for: {', '.join(failures)}")


if __name__ == "__main__":
    main()
