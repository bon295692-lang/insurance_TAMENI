#!/usr/bin/env python3
"""Visual regression comparison: hellopeloha.cc reference vs redesigned admin.

Reads screenshots from docs/audit/admin-redesign/screenshots/{reference,after},
computes SSIM / MAE / changed-pixel ratio / palette similarity, writes
docs/audit/admin-redesign/visual-regression.json and side-by-side composites.

Usage: python3 tools/audit/admin_visual_compare.py [--check]
"""
from __future__ import annotations
import argparse
import json
import os
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from skimage.metrics import structural_similarity as ssim

ROOT = Path(__file__).resolve().parents[2]
BASE = ROOT / "docs" / "audit" / "admin-redesign"
REF = BASE / "screenshots" / "reference"
AFTER = BASE / "screenshots" / "after"
OUT = BASE / "screenshots" / "compare"
JSON_OUT = BASE / "visual-regression.json"

# name, reference file, after file, viewport, regression floor (SSIM)
PAIRS = [
    ("login_desktop", "login_desktop.png", "desktop_login.png", "1440x900", 0.85),
    ("login_mobile", "login_mobile.png", "mobile_login.png", "390x844", 0.75),
    ("visitors_desktop", "visitors_populated_desktop.png", "desktop_dashboard.png", "1440x900", 0.80),
    ("visitors_mobile", "visitors_responsive_mobile.png", "mobile_dashboard.png", "390x844", 0.65),
    ("cards_desktop", "cards_desktop.png", "desktop_payments.png", "1440x900", 0.80),
    ("cards_mobile", "cards_mobile.png", "mobile_payments.png", "390x844", 0.70),
    ("archive_desktop", "archive_desktop.png", "desktop_archive.png", "1440x900", 0.90),
    ("archive_mobile", "archive_mobile.png", "mobile_archive.png", "390x844", 0.85),
    ("admins_desktop", "admins_desktop.png", "desktop_admins.png", "1440x900", 0.75),
    ("admins_mobile", "admins_mobile.png", "mobile_admins.png", "390x844", 0.50),
    ("visitor_detail_desktop", "visitor_detail_desktop.png", "desktop_visitor_detail.png", "1440x900", 0.80),
    ("visitor_detail_mobile", "visitor_detail_mobile.png", "mobile_visitor_detail.png", "390x844", 0.70),
]

HEADER_HEIGHT = {"login": 0, "archive": 48, "desktop": 110, "mobile": 93}


def top_palette(arr: np.ndarray, k: int = 16) -> set[tuple[int, int, int]]:
    q = (arr.reshape(-1, 3) // 32).astype(np.uint8)
    uniq, counts = np.unique(q, axis=0, return_counts=True)
    idx = np.argsort(counts)[-k:]
    return set(map(tuple, uniq[idx].tolist()))


def compare_pair(name: str, ref_name: str, after_name: str) -> dict:
    ref_img = Image.open(REF / ref_name).convert("RGB")
    after_img = Image.open(AFTER / after_name).convert("RGB")
    if ref_img.size != after_img.size:
        return {"name": name, "error": f"size mismatch {ref_img.size} vs {after_img.size}"}
    r = np.asarray(ref_img).astype(np.float32)
    a = np.asarray(after_img).astype(np.float32)
    score = float(ssim(r, a, channel_axis=2, data_range=255))
    mae = float(np.mean(np.abs(r - a)) / 255.0)
    changed = float(np.mean(np.max(np.abs(r - a), axis=2) > 25))
    p_ref, p_after = top_palette(r), top_palette(a)
    palette = len(p_ref & p_after) / max(1, len(p_ref | p_after))
    h = HEADER_HEIGHT["login"] if name.startswith("login") else HEADER_HEIGHT["archive"] if "archive" in name else HEADER_HEIGHT["desktop"] if "desktop" in name else HEADER_HEIGHT["mobile"]
    header_ssim = None
    if h:
        header_ssim = float(ssim(r[:h], a[:h], channel_axis=2, data_range=255))
    return {
        "name": name,
        "reference": f"screenshots/reference/{ref_name}",
        "after": f"screenshots/after/{after_name}",
        "viewport": ref_img.size[0] and f"{ref_img.size[0]}x{ref_img.size[1]}",
        "ssim": round(score, 4),
        "ssim_percent": round(score * 100, 1),
        "mae_percent": round(mae * 100, 2),
        "changed_pixels_percent": round(changed * 100, 2),
        "palette_similarity_percent": round(palette * 100, 1),
        "header_ssim": round(header_ssim, 4) if header_ssim is not None else None,
    }


def side_by_side(name: str, ref_name: str, after_name: str) -> str:
    ref = Image.open(REF / ref_name).convert("RGB")
    after = Image.open(AFTER / after_name).convert("RGB")
    if ref.size[0] > 600:
        tw, th = 720, 450
    else:
        tw, th = ref.size
    ref_t = ref.resize((tw, th))
    after_t = after.resize((tw, th)) if after.size != ref.size else after
    if after_t.size != (tw, th):
        after_t = after.resize((tw, th))
    pad, bar = 12, 28
    canvas = Image.new("RGB", (tw * 2 + pad * 3, th + bar + pad), (241, 245, 249))
    d = ImageDraw.Draw(canvas)
    d.text((pad, 8), "Reference: hellopeloha.cc", fill=(15, 23, 42))
    d.text((tw + pad * 2, 8), "After: Insurance TAMENI admin", fill=(15, 23, 42))
    canvas.paste(ref_t, (pad, bar))
    canvas.paste(after_t, (tw + pad * 2, bar))
    out_path = OUT / f"{name}.png"
    canvas.save(out_path)
    return f"screenshots/compare/{name}.png"


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true", help="fail when SSIM is below the recorded regression floor")
    args = parser.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    results = []
    failures = []
    for name, ref_file, after_file, viewport, floor in PAIRS:
        row = compare_pair(name, ref_file, after_file)
        if "error" in row:
            failures.append(f"{name}: {row['error']}")
            results.append(row)
            continue
        row["regression_floor_ssim"] = floor
        row["regression_pass"] = row["ssim"] >= floor
        if not row["regression_pass"]:
            failures.append(f"{name}: SSIM {row['ssim']:.3f} < floor {floor:.2f}")
        row["composite"] = side_by_side(name, ref_file, after_file)
        row["viewport"] = f"{Image.open(REF / ref_file).size[0]}x{Image.open(REF / ref_file).size[1]}"
        results.append(row)
    valid = [r for r in results if "ssim" in r]
    summary = {
        "pairs": len(results),
        "mean_ssim": round(float(np.mean([r["ssim"] for r in valid])), 4),
        "min_ssim": min(valid, key=lambda r: r["ssim"])["name"] if valid else None,
        "mean_ssim_percent": round(float(np.mean([r["ssim"] for r in valid])) * 100, 1),
        "regression_failures": failures,
        "method": "SSIM (scikit-image, RGB, data_range=255) + MAE + changed-pixel ratio (>25/255) + palette Jaccard; full screenshots include different mock data; see report caveats.",
    }
    payload = {"summary": summary, "pairs": results}
    JSON_OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    for r in results:
        if "ssim" in r:
            print(f"{r['name']:24s} SSIM {r['ssim']*100:5.1f}%  changed {r['changed_pixels_percent']:5.1f}%  header {r['header_ssim']}")
    if args.check and failures:
        print("VISUAL REGRESSION CHECK FAILED:", failures, file=sys.stderr)
        return 1
    print("visual regression check passed" if args.check else "wrote", JSON_OUT.relative_to(ROOT))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
