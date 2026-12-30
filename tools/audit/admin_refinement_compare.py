#!/usr/bin/env python3
"""Compare the refinement screenshot set against true-responsive reference captures.

Reads docs/audit/admin-refinement/screenshots/{reference,before,after}, computes
SSIM / MAE / changed-pixel ratio / palette Jaccard for before and after, writes
visual-regression.json and reference|before|after composites, and fails with
--check when a page drops below its recorded floor.
"""
from __future__ import annotations
import argparse
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from skimage.metrics import structural_similarity as ssim

ROOT = Path(__file__).resolve().parents[2]
BASE = ROOT / "docs" / "audit" / "admin-refinement"
SHOTS = BASE / "screenshots"
REF, BEFORE, AFTER, OUT = SHOTS / "reference", SHOTS / "before", SHOTS / "after", SHOTS / "compare"
JSON_OUT = BASE / "visual-regression.json"
PAGES = ["login", "visitors", "cards", "archive", "admins", "visitor_detail"]
VIEWPORTS = ["mobile", "desktop"]
FLOORS = {
    "login_mobile": 0.84, "visitors_mobile": 0.90, "cards_mobile": 0.90, "archive_mobile": 0.90,
    "admins_mobile": 0.80, "visitor_detail_mobile": 0.90,
    "login_desktop": 0.95, "visitors_desktop": 0.95, "cards_desktop": 0.95, "archive_desktop": 0.95,
    "admins_desktop": 0.90, "visitor_detail_desktop": 0.90,
}

def palette(arr: np.ndarray, k: int = 16) -> set[tuple[int, int, int]]:
    q = (arr.reshape(-1, 3) // 32).astype(np.uint8)
    uniq, counts = np.unique(q, axis=0, return_counts=True)
    return set(map(tuple, uniq[np.argsort(counts)[-k:]].tolist()))

def metrics(ref: Image.Image, img: Image.Image) -> dict:
    if ref.size != img.size:
        raise ValueError(f"size mismatch {ref.size} vs {img.size}")
    r = np.asarray(ref).astype(np.float32); a = np.asarray(img).astype(np.float32)
    score = float(ssim(r, a, channel_axis=2, data_range=255))
    mae = float(np.mean(np.abs(r - a)) / 255.0)
    changed = float(np.mean(np.max(np.abs(r - a), axis=2) > 25))
    p1, p2 = palette(r), palette(a)
    pall = len(p1 & p2) / max(1, len(p1 | p2))
    return {"ssim": round(score, 4), "ssim_percent": round(score * 100, 1), "mae_percent": round(mae * 100, 2),
            "changed_pixels_percent": round(changed * 100, 2), "palette_similarity_percent": round(pall * 100, 1)}

def composite(name: str, ref_name: str) -> str:
    ref = Image.open(REF / ref_name).convert("RGB")
    before = Image.open(BEFORE / ref_name).convert("RGB")
    after = Image.open(AFTER / ref_name).convert("RGB")
    scale = 720 / ref.width if ref.width > 600 else 1.0
    tw, th = int(ref.width * scale), int(ref.height * scale)
    panels = [img.resize((tw, th), Image.LANCZOS) for img in (ref, before, after)]
    pad, bar = 12, 28
    canvas = Image.new("RGB", (tw * 3 + pad * 4, th + bar + pad), (241, 245, 249))
    d = ImageDraw.Draw(canvas)
    for i, label in enumerate(["Reference (true-responsive)", "Before refinement", "After refinement"]):
        d.text((pad + i * (tw + pad), 8), label, fill=(15, 23, 42))
        canvas.paste(panels[i], (pad + i * (tw + pad), bar))
    OUT.mkdir(parents=True, exist_ok=True)
    canvas.save(OUT / f"{name}.png")
    return f"screenshots/compare/{name}.png"

def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    rows, failures = [], []
    for vp in VIEWPORTS:
        for page in PAGES:
            name = f"{page}_{vp}"
            fn = f"{name}.png"
            ref = Image.open(REF / fn).convert("RGB")
            b = metrics(ref, Image.open(BEFORE / fn).convert("RGB"))
            a = metrics(ref, Image.open(AFTER / fn).convert("RGB"))
            floor = FLOORS[name]
            ok = a["ssim"] >= floor
            if not ok:
                failures.append(f"{name}: after SSIM {a['ssim']:.3f} < floor {floor:.2f}")
            rows.append({
                "name": name, "viewport": f"{ref.width}x{ref.height}",
                "reference": f"screenshots/reference/{fn}", "before": f"screenshots/before/{fn}", "after": f"screenshots/after/{fn}",
                "before_ssim_percent": b["ssim_percent"], "after_ssim_percent": a["ssim_percent"],
                "delta_percentage_points": round(a["ssim_percent"] - b["ssim_percent"], 1),
                "before_mae_percent": b["mae_percent"], "after_mae_percent": a["mae_percent"],
                "before_changed_pixels_percent": b["changed_pixels_percent"], "after_changed_pixels_percent": a["changed_pixels_percent"],
                "palette_similarity_percent": a["palette_similarity_percent"], "ssim": a["ssim"],
                "regression_floor_ssim": floor, "regression_pass": ok, "composite": composite(name, fn),
            })
    summary = {}
    for vp in VIEWPORTS:
        vp_rows = [r for r in rows if r["name"].endswith(vp)]
        summary[vp] = {
            "pairs": len(vp_rows),
            "before_mean_ssim_percent": round(float(np.mean([r["before_ssim_percent"] for r in vp_rows])), 1),
            "after_mean_ssim_percent": round(float(np.mean([r["after_ssim_percent"] for r in vp_rows])), 1),
            "min_after": min(vp_rows, key=lambda r: r["after_ssim_percent"])["name"],
            "pages_over_90_after": sum(1 for r in vp_rows if r["after_ssim_percent"] >= 90),
        }
    payload = {
        "summary": {
            "method": "SSIM (scikit-image, RGB, data_range=255) + MAE + changed-pixel ratio (>25/255) + palette Jaccard; reference captures use the reference CSS/JS with the viewport meta overridden to initial-scale=1.0 only, at true 390x844 / 1440x900 CSS pixels. Remaining differences are mock data, required extra TOTP field (login), admin role/password controls and IP/status content.",
            "mobile": summary["mobile"], "desktop": summary["desktop"], "regression_failures": failures,
        },
        "pairs": rows,
    }
    JSON_OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(payload["summary"], ensure_ascii=False, indent=2))
    for r in rows:
        print(f"{r['name']:24s} {r['before_ssim_percent']:5.1f}% -> {r['after_ssim_percent']:5.1f}%  ({r['delta_percentage_points']:+5.1f})  changed {r['after_changed_pixels_percent']:5.1f}%")
    if args.check and failures:
        print("REFINEMENT VISUAL CHECK FAILED:", failures, file=sys.stderr)
        return 1
    print("refinement visual check passed" if args.check else "wrote", JSON_OUT.relative_to(ROOT))
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
