#!/usr/bin/env python3
"""
scripts/process_skins.py — V3.1 Modular Watercolor Cosmetics Processor

1. Processes the 9 AI-generated weapon-free bodies & Tier-1 outfits into
   transparent, defringed, foot-centered 256px quantized PNGs in public/assets/skins/.
2. Generates the 11 remaining class-exclusive outfits using strict high-res
   clothing-only HSV/diff masks (ZERO face/skin/hair/outline tint leakage).
3. Slices the Chrome-rendered 4x supersampled painterly watercolor weapon &
   headgear sheets into 20 weapons (<=160px) and 20 headgears (<=112px).
4. Builds visual QA contact sheets in the conversation scratch directory.
"""

from __future__ import annotations

import argparse
import colorsys
import io
import math
import sys
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
from process_assets import remove_white_background, trim_scale_align  # noqa: E402

ART_DIR = Path(
    "/home/antigravity/.gemini/jetski/brain/v1/default/"
    "jetski_remote_agents_3p_devbox/74bfe142-f2e5-4e20-854f-da7bf3308d8e"
)
SCRATCH_DIR = ART_DIR / "scratch"
OUT_DIR = ROOT / "public" / "assets" / "skins"

AI_SOURCES = {
    "body_maid_classic": ART_DIR / "body_maid_classic_1798856078832.jpg",
    "body_butler_classic": ART_DIR / "body_butler_classic_1798856078926.jpg",
    "body_knight_classic": ART_DIR / "body_knight_classic_1798856079191.jpg",
    "body_mage_classic": ART_DIR / "body_mage_classic_1798856080844.jpg",
    "body_gunner_classic": ART_DIR / "body_gunner_classic_1798856082090.jpg",
    "outfit_maid_sakura": ART_DIR / "outfit_maid_sakura_1798856121160.jpg",
    "outfit_butler_white": ART_DIR / "outfit_butler_white_1798856121979.jpg",
    "outfit_knight_azure": ART_DIR / "outfit_knight_azure_1798856131675.jpg",
    "outfit_mage_sakura": ART_DIR / "outfit_mage_sakura_1798856124839.jpg",
}


def quantize_save_png(rgba: Image.Image, out_path: Path, colors: int = 256) -> int:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    work = rgba.convert("RGBA")
    px = work.load()
    w, h = work.size
    for y in range(h):
        for x in range(w):
            if px[x, y][3] == 0:
                px[x, y] = (0, 0, 0, 0)
    q = work.quantize(colors=colors, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    buf = io.BytesIO()
    q.save(buf, format="PNG", optimize=True, compress_level=9)
    data = buf.getvalue()
    out_path.write_bytes(data)
    return len(data)


def rgb_to_hsv_deg(r: int, g: int, b: int) -> tuple[float, float, float]:
    h, s, v = colorsys.rgb_to_hsv(r / 255.0, g / 255.0, b / 255.0)
    return h * 360.0, s, v


def hsv_deg_to_rgb(h: float, s: float, v: float) -> tuple[int, int, int]:
    r, g, b = colorsys.hsv_to_rgb((h % 360.0) / 360.0, max(0.0, min(1.0, s)), max(0.0, min(1.0, v)))
    return int(round(r * 255)), int(round(g * 255)), int(round(b * 255))


def hue_dist(a: float, b: float) -> float:
    d = abs(a - b) % 360.0
    return min(d, 360.0 - d)


def smoothstep(edge0: float, edge1: float, x: float) -> float:
    if edge1 == edge0:
        return 1.0 if x >= edge1 else 0.0
    t = max(0.0, min(1.0, (x - edge0) / (edge1 - edge0)))
    return t * t * (3.0 - 2.0 * t)


def load_clean_raw(name: str) -> Image.Image:
    src = AI_SOURCES[name]
    with Image.open(src) as im:
        return remove_white_background(im, hole_min_size=90, hole_outline_ratio=0.54)


def in_ellipse(x: float, y: float, cx: float, cy: float, rx: float, ry: float) -> bool:
    return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.0


def clamp01(v: float) -> float:
    return max(0.0, min(1.0, v))


def blend_rgb(orig: tuple[int, int, int], target: tuple[int, int, int], weight: float) -> tuple[int, int, int]:
    w = clamp01(weight)
    return (
        int(round(orig[0] * (1.0 - w) + target[0] * w)),
        int(round(orig[1] * (1.0 - w) + target[1] * w)),
        int(round(orig[2] * (1.0 - w) + target[2] * w)),
    )


def make_maid_variants(base_raw: Image.Image, sakura_raw: Image.Image) -> dict[str, Image.Image]:
    """Recolor ONLY the pink cloth/bows/shoes of outfit_maid_sakura, keeping face/hair/skin/white lace intact."""
    w, h = sakura_raw.size
    bp = base_raw.load()
    sp = sakura_raw.load()
    alice = sakura_raw.copy()
    seraph = sakura_raw.copy()
    ap = alice.load()
    ep = seraph.load()

    for y in range(h):
        for x in range(w):
            r, g, b, a = sp[x, y]
            if a == 0:
                continue
            br, bg, bb, ba = bp[x, y]
            hh, ss, vv = rgb_to_hsv_deg(r, g, b)
            # Strict pink/rose cloth detector (sakura ribbons, bodice, skirt, shoes)
            is_pink = (hue_dist(hh, 342.0) < 26.0) and ss > 0.13 and vv > 0.30
            if not is_pink:
                continue
            # Protect face blush/mouth/skin area strictly (only hair ribbons sit outside face oval)
            if in_ellipse(x, y, w * 0.50, h * 0.25, w * 0.16, h * 0.115):
                continue
            # Protect dark brown lineart and warm golden buttons/lacing
            if vv < 0.34 or (30.0 <= hh <= 58.0 and ss > 0.25):
                continue
            diff = abs(r - br) + abs(g - bg) + abs(b - bb)
            w_diff = smoothstep(26.0, 72.0, float(diff))
            # Hair ribbons sit above dress; dress pink is also well-separated from blonde hair
            if y < h * 0.35:
                w_sat = smoothstep(0.18, 0.30, ss)
                weight = w_diff * w_sat
            else:
                w_sat = smoothstep(0.13, 0.24, ss)
                weight = max(w_diff * 0.85, w_sat) * w_sat
            if weight < 0.05:
                continue

            # Alice sky-blue: crisp storybook blue with airy pastel brightness
            a_rgb = hsv_deg_to_rgb(206.0 + (hh - 344.0) * 0.35, clamp01(ss * 1.15 + 0.05), clamp01(vv * 0.99))
            ap[x, y] = (*blend_rgb((r, g, b), a_rgb, weight), a)

            # Seraph pearl-ivory & champagne gold trim (bow accents slightly warmer gold)
            is_accent = y < h * 0.35 or ss > 0.30
            if is_accent and (0.37 < y / h < 0.50 or y / h < 0.28 or y / h > 0.86):
                e_rgb = hsv_deg_to_rgb(42.0, clamp01(ss * 0.72 + 0.10), clamp01(vv * 1.03 + 0.05))
            else:
                e_rgb = hsv_deg_to_rgb(40.0, clamp01(ss * 0.32), clamp01(vv * 1.04 + 0.08))
            ep[x, y] = (*blend_rgb((r, g, b), e_rgb, weight), a)

    return {"outfit_maid_alice": alice, "outfit_maid_seraph": seraph}


def make_butler_variants(classic_raw: Image.Image, white_raw: Image.Image) -> dict[str, Image.Image]:
    """Recolor ONLY coat/vest/trousers/shoes of outfit_butler_white; protect head, gloves, silver tea tray."""
    w, h = white_raw.size
    cp = classic_raw.load()
    wp = white_raw.load()
    rose = white_raw.copy()
    seraph = white_raw.copy()
    rp = rose.load()
    ep = seraph.load()

    for y in range(h):
        ny = y / h
        for x in range(w):
            nx = x / w
            r, g, b, a = wp[x, y]
            if a == 0:
                continue
            # Strictly protect head, hair, face, monocle
            if ny < 0.372:
                continue
            # Strictly protect raised silver tea tray + teapot + teacup + white glove on right side
            if nx > 0.62 and ny < 0.52:
                continue
            # Strictly protect bare right white glove (left side of image)
            if in_ellipse(nx, ny, 0.305, 0.64, 0.075, 0.068):
                continue

            hh, ss, vv = rgb_to_hsv_deg(r, g, b)
            cr, cg, cb, ca = cp[x, y]
            # Protect warm metallic champagne-gold embroidery & buttons
            is_gold = (26.0 <= hh <= 56.0) and ss > 0.24 and vv > 0.35
            if is_gold:
                continue
            # Protect dark brown outlines
            if vv < 0.24:
                continue

            # Detect blue silk vest & cravat in outfit_butler_white
            is_sky_vest = (182.0 <= hh <= 232.0) and ss > 0.09 and vv > 0.48
            # Detect ivory-white coat (differs strongly from classic dark navy coat)
            diff_l = (r + g + b) - (cr + cg + cb)
            is_white_coat = (ny >= 0.38 and ny <= 0.83 and diff_l > 95 and ss < 0.19 and vv > 0.62)
            # Detect pearl-grey trousers (lower half below waistcoat)
            is_trousers = (ny >= 0.60 and ny <= 0.91 and diff_l > 55 and ss < 0.14 and vv > 0.38 and vv < 0.86)
            # Detect ivory dress shoes
            is_shoes = (ny >= 0.88 and ss < 0.22 and vv > 0.55)

            if is_sky_vest:
                # Rose variant -> warm blush cream cravat/vest with soft rose shadow
                r_rgb = hsv_deg_to_rgb(346.0, clamp01(ss * 0.85 + 0.08), clamp01(vv * 0.98))
                rp[x, y] = (*blend_rgb((r, g, b), r_rgb, 0.90), a)
                # Seraph variant -> celestial ice-azure luminous silk
                e_rgb = hsv_deg_to_rgb(202.0, clamp01(ss * 1.15 + 0.05), clamp01(vv * 1.04 + 0.04))
                ep[x, y] = (*blend_rgb((r, g, b), e_rgb, 0.85), a)
            elif is_white_coat and not is_trousers:
                # Protect white shirt cuff edge near left wrist
                if in_ellipse(nx, ny, 0.33, 0.57, 0.055, 0.045):
                    continue
                # Rose variant -> rich vintage burgundy-rose tailcoat preserving watercolor folds!
                r_rgb = hsv_deg_to_rgb(346.0, clamp01(0.46 - (vv - 0.65) * 0.25), clamp01(vv * 0.56))
                rp[x, y] = (*blend_rgb((r, g, b), r_rgb, 0.92), a)
                # Seraph variant -> pure luminous sunlit pearl-ivory
                e_rgb = hsv_deg_to_rgb(42.0, clamp01(ss * 0.55 + 0.02), clamp01(vv * 1.03 + 0.04))
                ep[x, y] = (*blend_rgb((r, g, b), e_rgb, 0.80), a)
            elif is_trousers:
                # Rose variant -> warm plum-charcoal aristocratic trousers
                r_rgb = hsv_deg_to_rgb(328.0, clamp01(0.18 + (0.8 - vv) * 0.12), clamp01(vv * 0.52))
                rp[x, y] = (*blend_rgb((r, g, b), r_rgb, 0.90), a)
                # Seraph variant -> soft champagne-pearl trousers
                e_rgb = hsv_deg_to_rgb(212.0, clamp01(0.08), clamp01(vv * 1.08 + 0.05))
                ep[x, y] = (*blend_rgb((r, g, b), e_rgb, 0.78), a)
            elif is_shoes:
                r_rgb = hsv_deg_to_rgb(344.0, clamp01(0.32), clamp01(vv * 0.44))
                rp[x, y] = (*blend_rgb((r, g, b), r_rgb, 0.92), a)
                e_rgb = hsv_deg_to_rgb(42.0, clamp01(0.24), clamp01(vv * 1.03))
                ep[x, y] = (*blend_rgb((r, g, b), e_rgb, 0.82), a)

    return {"outfit_butler_rose": rose, "outfit_butler_seraph": seraph}


def make_knight_variants(azure_raw: Image.Image) -> dict[str, Image.Image]:
    """Recolor ONLY sky-blue/mint cloth, cape lining & sash of outfit_knight_azure; protect face/hair/skin/gold."""
    w, h = azure_raw.size
    ap = azure_raw.load()
    dawn = azure_raw.copy()
    seraph = azure_raw.copy()
    dp = dawn.load()
    ep = seraph.load()

    for y in range(h):
        ny = y / h
        for x in range(w):
            r, g, b, a = ap[x, y]
            if a == 0:
                continue
            # Strictly protect head, face, eyes, hair, wing ear-clip
            if ny < 0.37:
                continue
            hh, ss, vv = rgb_to_hsv_deg(r, g, b)
            if vv < 0.24:
                continue

            # Mint-sage waist sash
            is_mint = (95.0 <= hh <= 165.0) and ss > 0.12 and vv > 0.35
            # Sky-blue tunic, inner cape, pauldrons trim, armor blue panels
            is_blue = (176.0 <= hh <= 236.0) and ss > 0.12 and vv > 0.32
            # White/cream cape & silver armor highlight (for seraph golden warmth)
            is_gold = (26.0 <= hh <= 58.0) and ss > 0.22 and vv > 0.35

            if is_mint:
                w_m = smoothstep(0.11, 0.22, ss)
                # Dawn -> rich warm ruby-crimson sash
                d_rgb = hsv_deg_to_rgb(348.0, clamp01(ss * 1.45 + 0.14), clamp01(vv * 0.82))
                dp[x, y] = (*blend_rgb((r, g, b), d_rgb, w_m), a)
                # Seraph -> luminous champagne-gold silk sash
                e_rgb = hsv_deg_to_rgb(44.0, clamp01(ss * 0.85 + 0.16), clamp01(vv * 1.06 + 0.06))
                ep[x, y] = (*blend_rgb((r, g, b), e_rgb, w_m), a)
            elif is_blue:
                w_b = smoothstep(0.12, 0.24, ss)
                # Dawn -> vintage wine-crimson royal tunic & cape interior
                d_rgb = hsv_deg_to_rgb(350.0, clamp01(ss * 1.15 + 0.12), clamp01(vv * 0.82))
                dp[x, y] = (*blend_rgb((r, g, b), d_rgb, w_b), a)
                # Seraph -> radiant luminous pearl-ivory & subtle celestial gold
                e_rgb = hsv_deg_to_rgb(44.0, clamp01(ss * 0.24), clamp01(vv * 1.12 + 0.10))
                ep[x, y] = (*blend_rgb((r, g, b), e_rgb, w_b * 0.94), a)
            elif is_gold:
                # Enhance dawn gold slightly warmer; seraph brighter champagne
                d_rgb = hsv_deg_to_rgb(38.0, clamp01(ss * 1.10), clamp01(vv * 1.02))
                dp[x, y] = (*blend_rgb((r, g, b), d_rgb, 0.55), a)
                e_rgb = hsv_deg_to_rgb(45.0, clamp01(ss * 1.05), clamp01(vv * 1.08 + 0.04))
                ep[x, y] = (*blend_rgb((r, g, b), e_rgb, 0.65), a)

    return {"outfit_knight_dawn": dawn, "outfit_knight_seraph": seraph}


def make_mage_variants(base_raw: Image.Image, sakura_raw: Image.Image) -> dict[str, Image.Image]:
    """Recolor ONLY pink hat/capelet/skirt/bows of outfit_mage_sakura; protect face, braids, eyes, legs, gold stars."""
    w, h = sakura_raw.size
    bp = base_raw.load()
    sp = sakura_raw.load()
    forest = sakura_raw.copy()
    seraph = sakura_raw.copy()
    fp = forest.load()
    ep = seraph.load()

    for y in range(h):
        ny = y / h
        for x in range(w):
            nx = x / w
            r, g, b, a = sp[x, y]
            if a == 0:
                continue
            # Strictly protect face, eyes, mouth, blush, skin & braids inside head oval
            if in_ellipse(nx, ny, 0.49, 0.34, 0.17, 0.105):
                continue
            # Protect hands & bare thighs/knees
            if in_ellipse(nx, ny, 0.25, 0.54, 0.06, 0.045) or in_ellipse(nx, ny, 0.72, 0.61, 0.06, 0.045):
                continue
            if 0.69 < ny < 0.79 and 0.36 < nx < 0.63:
                hh_chk, ss_chk, vv_chk = rgb_to_hsv_deg(r, g, b)
                if 8.0 <= hh_chk <= 36.0 and vv_chk > 0.72:
                    continue

            hh, ss, vv = rgb_to_hsv_deg(r, g, b)
            # Protect dark brown outlines and golden stars/trim
            if vv < 0.26 or (28.0 <= hh <= 58.0 and ss > 0.25):
                continue
            is_pink = (hue_dist(hh, 344.0) < 28.0) and ss > 0.10 and vv > 0.28
            if not is_pink:
                continue

            br, bg, bb, ba = bp[x, y]
            diff = abs(r - br) + abs(g - bg) + abs(b - bb)
            w_diff = smoothstep(18.0, 58.0, float(diff))
            w_sat = smoothstep(0.10, 0.20, ss)
            weight = max(w_diff * 0.90, w_sat) * w_sat
            if weight < 0.05:
                continue

            # Forest emerald-mint mage robes
            f_rgb = hsv_deg_to_rgb(152.0 + (hh - 344.0) * 0.35, clamp01(ss * 1.12 + 0.06), clamp01(vv * 0.98))
            fp[x, y] = (*blend_rgb((r, g, b), f_rgb, weight), a)

            # Seraph celestial white-ivory + pale sky-blue inner lining & trim
            if (0.17 < ny < 0.32 and (nx < 0.36 or nx > 0.66)) or (0.52 < ny < 0.74 and (nx < 0.34 or nx > 0.68)):
                e_rgb = hsv_deg_to_rgb(204.0, clamp01(ss * 0.85 + 0.06), clamp01(vv * 1.05 + 0.05))
            else:
                e_rgb = hsv_deg_to_rgb(42.0, clamp01(ss * 0.28), clamp01(vv * 1.05 + 0.08))
            ep[x, y] = (*blend_rgb((r, g, b), e_rgb, weight), a)

    return {"outfit_mage_forest": forest, "outfit_mage_seraph": seraph}


def make_gunner_variants(classic_raw: Image.Image) -> dict[str, Image.Image]:
    """Recolor ONLY cool navy coat/beret/trousers and mint-teal cape of body_gunner_classic; keep hair/skin/leather intact."""
    w, h = classic_raw.size
    cp = classic_raw.load()
    sky = classic_raw.copy()
    crimson = classic_raw.copy()
    seraph = classic_raw.copy()
    kp = sky.load()
    rp = crimson.load()
    ep = seraph.load()

    for y in range(h):
        ny = y / h
        for x in range(w):
            nx = x / w
            r, g, b, a = cp[x, y]
            if a == 0:
                continue
            # Strictly protect face oval and eyes (beret sits above ny ~0.23)
            if in_ellipse(nx, ny, 0.50, 0.315, 0.165, 0.10):
                continue

            hh, ss, vv = rgb_to_hsv_deg(r, g, b)
            if vv < 0.16:
                continue

            # Navy coat, beret, trousers (strictly cool blue/slate hue band, far from blonde hair & brown leather!)
            is_navy = (186.0 <= hh <= 268.0) and ss > 0.08 and vv < 0.68
            # Mint-teal flowing short cape (strictly cyan-green hue band)
            is_cape = (140.0 <= hh < 186.0) and ss > 0.14 and vv > 0.35

            if is_navy:
                w_n = smoothstep(0.07, 0.18, ss) * smoothstep(0.15, 0.24, vv)
                # Sky captain: crisp pastel sky-azure beret/coat, slate trousers
                if ny > 0.66:
                    k_rgb = hsv_deg_to_rgb(212.0, clamp01(ss * 0.68), clamp01(vv * 1.18 + 0.04))
                else:
                    k_rgb = hsv_deg_to_rgb(206.0, clamp01(ss * 0.96 + 0.08), clamp01(vv * 1.48 + 0.10))
                kp[x, y] = (*blend_rgb((r, g, b), k_rgb, w_n), a)

                # Crimson phantom gentleman: vintage burgundy-crimson coat & beret, warm plum-dark trousers
                if ny > 0.66:
                    r_rgb = hsv_deg_to_rgb(332.0, clamp01(ss * 0.55), clamp01(vv * 0.95))
                else:
                    r_rgb = hsv_deg_to_rgb(348.0, clamp01(ss * 1.05 + 0.14), clamp01(vv * 1.24 + 0.06))
                rp[x, y] = (*blend_rgb((r, g, b), r_rgb, w_n), a)

                # Seraph judge: sunlit pearl-white coat/beret, soft pearl-slate trousers
                if ny > 0.66:
                    e_rgb = hsv_deg_to_rgb(210.0, clamp01(0.10), clamp01(vv * 1.55 + 0.22))
                else:
                    e_rgb = hsv_deg_to_rgb(42.0, clamp01(0.08), clamp01(vv * 1.65 + 0.28))
                ep[x, y] = (*blend_rgb((r, g, b), e_rgb, w_n), a)

            elif is_cape:
                w_c = smoothstep(0.13, 0.24, ss)
                # Sky captain: warm cream-ivory cape
                k_rgb = hsv_deg_to_rgb(42.0, clamp01(0.14), clamp01(vv * 1.14 + 0.08))
                kp[x, y] = (*blend_rgb((r, g, b), k_rgb, w_c), a)
                # Crimson phantom: warm champagne-ivory cape
                r_rgb = hsv_deg_to_rgb(38.0, clamp01(0.24), clamp01(vv * 1.08 + 0.04))
                rp[x, y] = (*blend_rgb((r, g, b), r_rgb, w_c), a)
                # Seraph judge: celestial sky-blue angel mantle
                e_rgb = hsv_deg_to_rgb(204.0, clamp01(0.36), clamp01(vv * 1.12 + 0.08))
                ep[x, y] = (*blend_rgb((r, g, b), e_rgb, w_c), a)

    return {
        "outfit_gunner_sky": sky,
        "outfit_gunner_crimson": crimson,
        "outfit_gunner_seraph": seraph,
    }


def trim_and_fit(rgba: Image.Image, max_side: int, pad: int = 2) -> Image.Image:
    a = rgba.getchannel("A")
    bbox = a.point(lambda v: 255 if v >= 16 else 0).getbbox()
    if not bbox:
        return Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    w, h = rgba.size
    x0 = max(0, bbox[0] - pad)
    y0 = max(0, bbox[1] - pad)
    x1 = min(w, bbox[2] + pad)
    y1 = min(h, bbox[3] + pad)
    cropped = rgba.crop((x0, y0, x1, y1))
    cw, ch = cropped.size
    scale = min(1.0, (max_side - 4) / max(cw, ch))
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
    out = Image.new("RGBA", (nw + 4, nh + 4), (0, 0, 0, 0))
    out.paste(resized, (2, 2), resized)
    return out


def slice_grid_sheet(sheet_path: Path, names_grid: list[list[str]], max_side: int) -> dict[str, Image.Image]:
    """Slice a 4-col x 5-row transparent PNG sheet rendered by Chrome headless."""
    results: dict[str, Image.Image] = {}
    with Image.open(sheet_path) as im:
        rgba = im.convert("RGBA")
        rows = len(names_grid)
        cols = len(names_grid[0])
        cell_w = rgba.width // cols
        cell_h = rgba.height // rows
        for r, row_names in enumerate(names_grid):
            for c, name in enumerate(row_names):
                cell = rgba.crop((c * cell_w, r * cell_h, (c + 1) * cell_w, (r + 1) * cell_h))
                fitted = trim_and_fit(cell, max_side=max_side)
                out_path = OUT_DIR / f"{name}.png"
                size_b = quantize_save_png(fitted, out_path, colors=256)
                results[name] = fitted
                print(f"  [SLICE] {name:26s} -> {fitted.size[0]:3d}x{fitted.size[1]:3d} ({size_b/1024:4.1f} KB)")
    return results


def make_checker(w: int, h: int, sq: int = 12) -> Image.Image:
    bg = Image.new("RGBA", (w, h), (236, 232, 224, 255))
    d = ImageDraw.Draw(bg)
    for yy in range(0, h, sq):
        for xx in range(0, w, sq):
            if ((xx // sq) + (yy // sq)) % 2 == 1:
                d.rectangle([xx, yy, xx + sq - 1, yy + sq - 1], fill=(220, 215, 206, 255))
    return bg


def build_outfits_qa(outfits: dict[str, Image.Image], out_path: Path) -> None:
    classes = ["maid", "butler", "knight", "mage", "gunner"]
    rows = {
        "maid": ["body_maid_classic", "outfit_maid_sakura", "outfit_maid_alice", "outfit_maid_seraph"],
        "butler": ["body_butler_classic", "outfit_butler_white", "outfit_butler_rose", "outfit_butler_seraph"],
        "knight": ["body_knight_classic", "outfit_knight_azure", "outfit_knight_dawn", "outfit_knight_seraph"],
        "mage": ["body_mage_classic", "outfit_mage_sakura", "outfit_mage_forest", "outfit_mage_seraph"],
        "gunner": ["body_gunner_classic", "outfit_gunner_sky", "outfit_gunner_crimson", "outfit_gunner_seraph"],
    }
    cw, ch = 228, 286
    sheet = make_checker(cw * 4, ch * 5, sq=14)
    draw = ImageDraw.Draw(sheet)
    for r, cls in enumerate(classes):
        for c, key in enumerate(rows[cls]):
            im = outfits[key]
            x0, y0 = c * cw, r * ch
            px = x0 + (cw - im.width) // 2
            py = y0 + ch - 26 - im.height
            sheet.alpha_composite(im, (px, py))
            draw.line([(x0 + 18, y0 + ch - 26), (x0 + cw - 18, y0 + ch - 26)], fill=(196, 120, 82, 190), width=1)
            draw.text((x0 + 10, y0 + ch - 21), key.replace("outfit_", "").replace("body_", ""), fill=(42, 33, 53, 255))
    out_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out_path)
    print(f"[QA] Saved {out_path} ({sheet.size[0]}x{sheet.size[1]})")


def build_props_qa(weapons: dict[str, Image.Image], headgears: dict[str, Image.Image], out_path: Path) -> None:
    def grid_draw(items: dict[str, Image.Image], x_off: int, title: str, sheet: Image.Image, draw: ImageDraw.Draw):
        draw.text((x_off + 12, 8), title, fill=(42, 33, 53, 255))
        keys = list(items.keys())
        cw, ch = 152, 140
        for idx, k in enumerate(keys):
            r, c = divmod(idx, 4)
            im = items[k]
            x0, y0 = x_off + c * cw, 30 + r * ch
            sc = min(1.0, 118 / max(im.width, im.height))
            dw, dh = max(1, int(im.width * sc)), max(1, int(im.height * sc))
            rim = im.resize((dw, dh), Image.Resampling.LANCZOS) if sc < 1.0 else im
            sheet.alpha_composite(rim, (x0 + (cw - dw) // 2, y0 + (ch - 24 - dh) // 2))
            draw.text((x0 + 8, y0 + ch - 20), k.replace("wpn_", "").replace("head_", ""), fill=(42, 33, 53, 255))

    sheet = make_checker(152 * 8 + 24, 30 + 140 * 5 + 10, sq=12)
    draw = ImageDraw.Draw(sheet)
    grid_draw(weapons, 0, "WEAPONS (4 per class)", sheet, draw)
    grid_draw(headgears, 152 * 4 + 24, "HEADGEARS (4 per class)", sheet, draw)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out_path)
    print(f"[QA] Saved {out_path} ({sheet.size[0]}x{sheet.size[1]})")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--outfits-only", action="store_true")
    parser.add_argument("--slices-only", action="store_true")
    args = parser.parse_args()

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    SCRATCH_DIR.mkdir(parents=True, exist_ok=True)

    if not args.slices_only:
        print("=== Processing 9 AI watercolor bodies/outfits + 11 masked watercolor variants ===")
        raw = {}
        for name in AI_SOURCES:
            raw[name] = load_clean_raw(name)
            print(f"  [AI] Loaded & removed bg: {name} {raw[name].size}")

        raw.update(make_maid_variants(raw["body_maid_classic"], raw["outfit_maid_sakura"]))
        raw.update(make_butler_variants(raw["body_butler_classic"], raw["outfit_butler_white"]))
        raw.update(make_knight_variants(raw["outfit_knight_azure"]))
        raw.update(make_mage_variants(raw["body_mage_classic"], raw["outfit_mage_sakura"]))
        raw.update(make_gunner_variants(raw["body_gunner_classic"]))

        processed_outfits: dict[str, Image.Image] = {}
        total_bytes = 0
        for name, rgba in sorted(raw.items()):
            aligned = trim_scale_align(rgba, target_h=256)
            out_path = OUT_DIR / f"{name}.png"
            size_b = quantize_save_png(aligned, out_path, colors=256)
            total_bytes += size_b
            processed_outfits[name] = aligned
            print(f"  [SAVE] {name:24s} {aligned.size[0]:3d}x{aligned.size[1]:3d}  {size_b/1024:5.1f} KB")
        print(f"Outfits total: {len(processed_outfits)} PNGs, {total_bytes/1024:.1f} KB")
        build_outfits_qa(processed_outfits, SCRATCH_DIR / "skins_outfits_qa.png")

    if not args.outfits_only:
        wpn_sheet = SCRATCH_DIR / "sheet_weapons_raw.png"
        head_sheet = SCRATCH_DIR / "sheet_headgears_raw.png"
        if not wpn_sheet.exists() or not head_sheet.exists():
            print("Skipping slices: raw sheets not generated yet.")
            return
        print("=== Slicing 20 watercolor weapons & 20 watercolor headgears ===")
        weapons = slice_grid_sheet(
            wpn_sheet,
            [
                ["wpn_maid_classic", "wpn_maid_sakura", "wpn_maid_coral", "wpn_maid_seraph"],
                ["wpn_butler_classic", "wpn_butler_rose", "wpn_butler_starlight", "wpn_butler_seraph"],
                ["wpn_knight_classic", "wpn_knight_emerald", "wpn_knight_dawn", "wpn_knight_seraph"],
                ["wpn_mage_classic", "wpn_mage_sakura", "wpn_mage_forest", "wpn_mage_seraph"],
                ["wpn_gunner_classic", "wpn_gunner_brass", "wpn_gunner_crimson", "wpn_gunner_seraph"],
            ],
            max_side=160,
        )
        headgears = slice_grid_sheet(
            head_sheet,
            [
                ["head_maid_sakura_bow", "head_maid_bunny_lace", "head_maid_floral_bonnet", "head_maid_seraph_tiara"],
                ["head_butler_tophat", "head_butler_laurel", "head_butler_star_beret", "head_butler_seraph_halo"],
                ["head_knight_wing_circlet", "head_knight_plume", "head_knight_crimson_crest", "head_knight_seraph_crown"],
                ["head_mage_star_charm", "head_mage_blossom", "head_mage_crystal_tiara", "head_mage_seraph_astrolabe"],
                ["head_gunner_goggles", "head_gunner_plume", "head_gunner_coral_crest", "head_gunner_seraph_halo"],
            ],
            max_side=112,
        )
        build_props_qa(weapons, headgears, SCRATCH_DIR / "skins_props_qa.png")


if __name__ == "__main__":
    main()
