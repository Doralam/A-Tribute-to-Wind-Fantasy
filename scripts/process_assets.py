#!/usr/bin/env python3
"""
Batch background removal, alpha defringing, trimming, scaling, and
foot-center bottom alignment script for 天使風色幻想 Web sprites.

Usage:
    python3 scripts/process_assets.py [--input DIR] [--output DIR] [--qa PATH]
"""

from __future__ import annotations

import argparse
import math
from collections import deque
from pathlib import Path
from PIL import Image, ImageDraw

# Standardized output heights (px) per ART_STYLE.md
TARGET_HEIGHTS = {
    "char_maid": 256,
    "char_butler": 256,
    "char_knight": 256,
    "char_mage": 256,
    "char_gunner": 256,
    "npc_blacksmith": 256,
    "mob_slime": 160,
    "mob_rabbit": 160,
    "mob_angel_king": 320,
    # V2.0 專屬生態怪物（普通 160px / 精英 200px）
    "mob_mushroom": 160,
    "mob_wolf": 200,
    "mob_starfish": 160,
    "mob_crab": 200,
    "mob_golem": 160,
    "mob_wyvern": 200,
    "mob_wisp": 160,
    "mob_gargoyle": 200,
    "mob_guardian": 160,
    # V2.2 英雄碑透明貼圖
    "prop_monument": 220,
}

# Per-sprite fine-tuned thresholds and optional hole seeds (raw coordinates)
SPRITE_OVERRIDES = {
    "mob_rabbit": {
        "hole_min_size": 120,
        "hole_outline_ratio": 0.65,
    },
    "mob_slime": {
        "hole_min_size": 120,
        "hole_outline_ratio": 0.55,
        # Clear pure-white gaps inside the floating golden halo ring
        "hole_seeds": [(495, 269), (570, 276)],
    },
    "mob_angel_king": {
        "hole_min_size": 80,
        "hole_outline_ratio": 0.55,
    },
    "mob_mushroom": {
        "hole_min_size": 120,
        "hole_outline_ratio": 0.60,
    },
}


def find_source_file(input_dir: Path, name: str) -> Path | None:
    for ext in (".png", ".jpg", ".jpeg", ".webp"):
        candidate = input_dir / f"{name}{ext}"
        if candidate.exists():
            return candidate
    return None


def border_transparency_ratio(rgba: Image.Image) -> float:
    w, h = rgba.size
    px = rgba.load()
    total = 0
    transparent = 0
    for x in range(w):
        for y in (0, h - 1):
            total += 1
            if px[x, y][3] < 10:
                transparent += 1
    for y in range(1, h - 1):
        for x in (0, w - 1):
            total += 1
            if px[x, y][3] < 10:
                transparent += 1
    return transparent / max(1, total)


def is_bg_candidate(r: int, g: int, b: int) -> bool:
    mx = max(r, g, b)
    mn = min(r, g, b)
    return r >= 224 and g >= 224 and b >= 224 and (mx - mn) <= 26


def is_pure_white(r: int, g: int, b: int) -> bool:
    return r >= 244 and g >= 244 and b >= 244 and (max(r, g, b) - min(r, g, b)) <= 12


def luminance(r: int, g: int, b: int) -> float:
    return 0.299 * r + 0.587 * g + 0.114 * b


def remove_white_background(
    img: Image.Image,
    hole_min_size: int = 80,
    hole_outline_ratio: float = 0.53,
    hole_seeds: list[tuple[int, int]] | None = None,
) -> Image.Image:
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()

    # Step 1: 4-connected BFS flood-fill from image borders
    visited = bytearray(w * h)
    q: deque[tuple[int, int]] = deque()

    def try_seed(x: int, y: int) -> None:
        idx = y * w + x
        if visited[idx]:
            return
        r, g, b, a = px[x, y]
        if a < 10 or is_bg_candidate(r, g, b):
            visited[idx] = 1
            q.append((x, y))

    for x in range(w):
        try_seed(x, 0)
        try_seed(x, h - 1)
    for y in range(1, h - 1):
        try_seed(0, y)
        try_seed(w - 1, y)

    while q:
        x, y = q.popleft()
        px[x, y] = (0, 0, 0, 0)
        if x > 0:
            ni = y * w + (x - 1)
            if not visited[ni]:
                r, g, b, a = px[x - 1, y]
                if a < 10 or is_bg_candidate(r, g, b):
                    visited[ni] = 1
                    q.append((x - 1, y))
        if x + 1 < w:
            ni = y * w + (x + 1)
            if not visited[ni]:
                r, g, b, a = px[x + 1, y]
                if a < 10 or is_bg_candidate(r, g, b):
                    visited[ni] = 1
                    q.append((x + 1, y))
        if y > 0:
            ni = (y - 1) * w + x
            if not visited[ni]:
                r, g, b, a = px[x, y - 1]
                if a < 10 or is_bg_candidate(r, g, b):
                    visited[ni] = 1
                    q.append((x, y - 1))
        if y + 1 < h:
            ni = (y + 1) * w + x
            if not visited[ni]:
                r, g, b, a = px[x, y + 1]
                if a < 10 or is_bg_candidate(r, g, b):
                    visited[ni] = 1
                    q.append((x, y + 1))

    # Step 1b: Optional explicit hole seeds (e.g., halo rings bordered by bright gold)
    if hole_seeds:
        for sx, sy in hole_seeds:
            if not (0 <= sx < w and 0 <= sy < h):
                continue
            if visited[sy * w + sx]:
                continue
            r, g, b, a = px[sx, sy]
            if a == 0 or not is_bg_candidate(r, g, b):
                continue
            dq_s: deque[tuple[int, int]] = deque([(sx, sy)])
            visited[sy * w + sx] = 1
            while dq_s:
                cx, cy = dq_s.popleft()
                px[cx, cy] = (0, 0, 0, 0)
                for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                    if 0 <= nx < w and 0 <= ny < h:
                        ni = ny * w + nx
                        if not visited[ni] and is_bg_candidate(*px[nx, ny][:3]):
                            visited[ni] = 1
                            dq_s.append((nx, ny))

    # Step 2: Enclosed pure-white background holes bordered by ink outline + AA transition
    hole_seen = bytearray(w * h)
    for sy in range(h):
        for sx in range(w):
            si = sy * w + sx
            if hole_seen[si] or visited[si]:
                continue
            r, g, b, a = px[sx, sy]
            if a == 0 or not is_pure_white(r, g, b):
                continue

            comp: list[tuple[int, int]] = []
            dq: deque[tuple[int, int]] = deque([(sx, sy)])
            hole_seen[si] = 1
            boundary_total = 0
            boundary_dark = 0
            boundary_mid = 0

            while dq:
                cx, cy = dq.popleft()
                comp.append((cx, cy))
                for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                    if nx < 0 or ny < 0 or nx >= w or ny >= h:
                        boundary_total += 1
                        boundary_dark += 1
                        boundary_mid += 1
                        continue
                    ni = ny * w + nx
                    nr, ng, nb, na = px[nx, ny]
                    if na == 0:
                        boundary_total += 1
                        boundary_dark += 1
                        boundary_mid += 1
                    elif is_pure_white(nr, ng, nb):
                        if not hole_seen[ni]:
                            hole_seen[ni] = 1
                            dq.append((nx, ny))
                    else:
                        boundary_total += 1
                        lum = luminance(nr, ng, nb)
                        if lum < 185:
                            boundary_dark += 1
                        if lum < 220:
                            boundary_mid += 1

            if len(comp) >= hole_min_size and boundary_total > 0:
                ratio_dark = boundary_dark / boundary_total
                ratio_mid = boundary_mid / boundary_total
                if ratio_mid >= hole_outline_ratio and ratio_dark >= 0.25:
                    for cx, cy in comp:
                        px[cx, cy] = (0, 0, 0, 0)
                        visited[cy * w + cx] = 1
                    # Also clear 1px soft white fringe inside the punched hole
                    for cx, cy in comp:
                        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                            if 0 <= nx < w and 0 <= ny < h and not visited[ny * w + nx]:
                                nr, ng, nb, na = px[nx, ny]
                                if na > 0 and is_bg_candidate(nr, ng, nb):
                                    px[nx, ny] = (0, 0, 0, 0)
                                    visited[ny * w + nx] = 1

    # Step 3: Remove tiny detached floating speckles (< 24 opaque pixels)
    sp_seen = bytearray(w * h)
    for sy in range(h):
        for sx in range(w):
            si = sy * w + sx
            if sp_seen[si] or px[sx, sy][3] == 0:
                continue
            comp = []
            dq = deque([(sx, sy)])
            sp_seen[si] = 1
            too_big = False
            while dq:
                cx, cy = dq.popleft()
                if not too_big:
                    comp.append((cx, cy))
                    if len(comp) > 24:
                        too_big = True
                for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                    if 0 <= nx < w and 0 <= ny < h:
                        ni = ny * w + nx
                        if not sp_seen[ni] and px[nx, ny][3] > 0:
                            sp_seen[ni] = 1
                            dq.append((nx, ny))
            if not too_big and len(comp) < 24:
                for cx, cy in comp:
                    px[cx, cy] = (0, 0, 0, 0)

    # Step 4: Anti-aliased edge defringing (un-premultiply light fringe vs white)
    trans_mask = bytearray(w * h)
    for y in range(h):
        for x in range(w):
            if px[x, y][3] == 0:
                trans_mask[y * w + x] = 1

    # Distance 1 & 2 from transparent background
    near_bg = bytearray(w * h)
    for y in range(h):
        for x in range(w):
            if trans_mask[y * w + x]:
                continue
            found = False
            for dy in (-1, 0, 1):
                ny = y + dy
                if ny < 0 or ny >= h:
                    continue
                for dx in (-1, 0, 1):
                    nx = x + dx
                    if 0 <= nx < w and trans_mask[ny * w + nx]:
                        found = True
                        break
                if found:
                    break
            if found:
                near_bg[y * w + x] = 1

    # Pass 1: distance-1 light fringe -> soft alpha + un-premultiply white
    updates: list[tuple[int, int, tuple[int, int, int, int]]] = []
    for y in range(h):
        for x in range(w):
            idx = y * w + x
            if not near_bg[idx]:
                continue
            r, g, b, a = px[x, y]
            mx = max(r, g, b)
            mn = min(r, g, b)
            lum = luminance(r, g, b)
            if mn >= 185 and (mx - mn) <= 34:
                # Pure light halo pixel against white
                if lum >= 242 and (mx - mn) <= 14:
                    updates.append((x, y, (0, 0, 0, 0)))
                else:
                    # Estimate coverage assuming foreground dark-brown outline ~ (70, 56, 58)
                    alpha_f = max(0.0, min(1.0, (250.0 - lum) / 145.0))
                    if alpha_f < 0.12:
                        updates.append((x, y, (0, 0, 0, 0)))
                    else:
                        nr = int(max(0, min(255, (r - (1.0 - alpha_f) * 255.0) / alpha_f)))
                        ng = int(max(0, min(255, (g - (1.0 - alpha_f) * 255.0) / alpha_f)))
                        nb = int(max(0, min(255, (b - (1.0 - alpha_f) * 255.0) / alpha_f)))
                        updates.append((x, y, (nr, ng, nb, int(round(alpha_f * 255)))))

    for x, y, val in updates:
        px[x, y] = val

    # Pass 2: soft-clean any newly exposed 1px white rim
    updates2: list[tuple[int, int, tuple[int, int, int, int]]] = []
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            if px[x - 1, y][3] < 40 or px[x + 1, y][3] < 40 or px[x, y - 1][3] < 40 or px[x, y + 1][3] < 40:
                mx = max(r, g, b)
                mn = min(r, g, b)
                lum = luminance(r, g, b)
                if mn >= 218 and (mx - mn) <= 20 and lum >= 225:
                    alpha_f = max(0.0, min(1.0, (250.0 - lum) / 110.0))
                    if alpha_f < 0.18:
                        updates2.append((x, y, (0, 0, 0, 0)))
                    else:
                        nr = int(max(0, min(255, (r - (1.0 - alpha_f) * 255.0) / alpha_f)))
                        ng = int(max(0, min(255, (g - (1.0 - alpha_f) * 255.0) / alpha_f)))
                        nb = int(max(0, min(255, (b - (1.0 - alpha_f) * 255.0) / alpha_f)))
                        updates2.append((x, y, (nr, ng, nb, min(a, int(round(alpha_f * 255))))))

    for x, y, val in updates2:
        px[x, y] = val

    return rgba


def trim_scale_align(rgba: Image.Image, target_h: int) -> Image.Image:
    w, h = rgba.size
    a = rgba.getchannel("A")
    mask = a.point(lambda v: 255 if v >= 20 else 0)
    bbox = mask.getbbox()
    if bbox is None:
        return Image.new("RGBA", (target_h, target_h), (0, 0, 0, 0))

    # Expand 2px so anti-aliased edge / glow stays intact
    x0 = max(0, bbox[0] - 2)
    y0 = max(0, bbox[1] - 2)
    x1 = min(w, bbox[2] + 2)
    y1 = min(h, bbox[3] + 2)
    cropped = rgba.crop((x0, y0, x1, y1))

    cw, ch = cropped.size
    # Keep 2px headroom at top, align bottom edge to canvas bottom
    resized_h = target_h - 2
    scale = resized_h / ch
    resized_w = max(1, int(round(cw * scale)))
    resized = cropped.resize((resized_w, resized_h), Image.Resampling.LANCZOS)

    # Detect bottom 5% strip to find horizontal foot contact center
    ra = resized.getchannel("A")
    rmask = ra.point(lambda v: 255 if v >= 32 else 0)
    strip_h = max(4, int(round(resized_h * 0.05)))
    foot_strip = rmask.crop((0, resized_h - strip_h, resized_w, resized_h))
    fb = foot_strip.getbbox()
    if fb is not None:
        foot_cx = (fb[0] + fb[2]) / 2.0
    else:
        foot_cx = resized_w / 2.0

    # Build symmetric canvas so foot_cx lands EXACTLY at canvas_w / 2
    half_w = max(math.ceil(foot_cx), math.ceil(resized_w - foot_cx)) + 4
    canvas_w = half_w * 2
    canvas_h = target_h

    out = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
    paste_x = half_w - int(round(foot_cx))
    paste_y = canvas_h - resized_h
    out.paste(resized, (paste_x, paste_y), resized)
    return out


def build_qa_sheet(items: list[tuple[str, Image.Image]], qa_path: Path) -> None:
    pad = 28
    max_h = max(im.height for _, im in items)
    total_w = sum(im.width + pad for _, im in items) + pad
    sheet_h = max_h + 90

    sheet = Image.new("RGBA", (total_w, sheet_h), (48, 56, 70, 255))
    draw = ImageDraw.Draw(sheet)

    # Split background: top dark slate, bottom meadow green to reveal white halos
    ground_y = 32 + max_h
    draw.rectangle([0, ground_y - 120, total_w, sheet_h], fill=(98, 152, 74, 255))
    draw.line([(0, ground_y), (total_w, ground_y)], fill=(255, 80, 80, 255), width=2)

    cur_x = pad
    for name, im in items:
        px = cur_x
        py = ground_y - im.height
        cx = px + im.width // 2
        draw.line([(cx, py - 10), (cx, ground_y + 18)], fill=(80, 240, 255, 180), width=1)
        sheet.alpha_composite(im, (px, py))
        draw.text((px + 4, ground_y + 10), f"{name}", fill=(255, 255, 255, 255))
        draw.text((px + 4, ground_y + 26), f"{im.width}x{im.height}", fill=(225, 245, 220, 255))
        cur_x += im.width + pad

    qa_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.convert("RGB").save(qa_path)
    print(f"[QA] Saved contact sheet -> {qa_path}")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--input",
        type=Path,
        default=Path("/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/74bfe142-f2e5-4e20-854f-da7bf3308d8e/scratch/raw_assets"),
    )
    parser.add_argument("--output", type=Path, default=Path("public/assets"))
    parser.add_argument("--qa", type=Path, default=None)
    parser.add_argument("--only", type=str, default=None, help="Comma-separated sprite names to process")
    args = parser.parse_args()

    only_set = {s.strip() for s in args.only.split(",") if s.strip()} if args.only else None

    args.output.mkdir(parents=True, exist_ok=True)
    processed: list[tuple[str, Image.Image]] = []

    for name, target_h in TARGET_HEIGHTS.items():
        if only_set is not None and name not in only_set:
            continue
        src = find_source_file(args.input, name)
        if src is None:
            print(f"[WARN] Missing source for {name} in {args.input}")
            continue

        raw = Image.open(src).convert("RGBA")
        bt_ratio = border_transparency_ratio(raw)
        if bt_ratio > 0.85:
            # Already transparent RGBA (preserve original soft AA alpha)
            mode_note = f"preserve-alpha (border={bt_ratio:.2f})"
            cleaned = raw.copy()
            # Zero tiny stray specks < 6 alpha
            cp = cleaned.load()
            w, h = cleaned.size
            for y in range(h):
                for x in range(w):
                    r, g, b, a = cp[x, y]
                    if a < 6:
                        cp[x, y] = (0, 0, 0, 0)
        else:
            mode_note = f"remove-white-bg (border={bt_ratio:.2f})"
            ov = SPRITE_OVERRIDES.get(name, {})
            cleaned = remove_white_background(
                raw,
                hole_min_size=ov.get("hole_min_size", 80),
                hole_outline_ratio=ov.get("hole_outline_ratio", 0.53),
                hole_seeds=ov.get("hole_seeds"),
            )

        final_im = trim_scale_align(cleaned, target_h)
        out_path = args.output / f"{name}.png"
        final_im.save(out_path, optimize=True)
        processed.append((name, final_im))
        print(f"[OK] {name}: {raw.size} -> {final_im.size} | {mode_note} -> {out_path}")

    if args.qa and processed:
        build_qa_sheet(processed, args.qa)


if __name__ == "__main__":
    main()
