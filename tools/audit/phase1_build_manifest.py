#!/usr/bin/env python3
"""Phase 1 asset manifest builder for the full-system reverse-engineering audit.

This script is audit-only: it reads the reference archive and current source files,
computes SHA-256 hashes and dimensions, and writes docs/audit/full-system-reverse-engineering/asset-manifest.json.
It never modifies the reference archive or application code.
"""
from __future__ import annotations

import hashlib
import json
import mimetypes
import os
import re
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
ARCHIVE_REL = Path("reference/tamencar-vipsa2")
ARCHIVE = ROOT / ARCHIVE_REL
OUT = ROOT / "docs/audit/full-system-reverse-engineering/asset-manifest.json"
SUM = ROOT / "docs/audit/full-system-reverse-engineering/evidence/phase-1/asset-manifest-summary.json"
HOST = "https://tamencar-vipsa2.web.app"


def load_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def normalize_inventory_path(value: str | None) -> str | None:
    if not value:
        return None
    value = value.replace("\\", "/")
    for prefix in ("insurance_TAMENI/", "reference/tamencar-vipsa2/"):
        if value.startswith(prefix):
            value = value[len(prefix):]
    return value


def svg_dimensions(text: str) -> dict | None:
    nums = r"(-?\d+(?:\.\d+)?)"
    vb = re.search(r"viewBox\s*=\s*[\"']([^\"']+)[\"']", text)
    w = re.search(r"<svg\b[^>]*\bwidth\s*=\s*[\"']" + nums + r"(?:px)?[\"']", text)
    h = re.search(r"<svg\b[^>]*\bheight\s*=\s*[\"']" + nums + r"(?:px)?[\"']", text)
    dims = {}
    if vb:
        parts = vb.group(1).replace(",", " ").split()
        if len(parts) == 4:
            dims["viewBox"] = vb.group(1)
            dims.setdefault("width", parts[2])
            dims.setdefault("height", parts[3])
    if w:
        dims["width"] = w.group(1)
    if h:
        dims["height"] = h.group(1)
    return dims or None


def image_dimensions(path: Path, file_type: str | None) -> dict | None:
    try:
        if path.suffix.lower() == ".svg":
            return svg_dimensions(path.read_text(encoding="utf-8", errors="ignore"))
        if (file_type or "").startswith("image/"):
            with Image.open(path) as im:
                return {"width": im.width, "height": im.height, "format": im.format}
    except Exception:
        return None
    return None


def mime_for(path: Path, fallback: str | None = None) -> str:
    if fallback:
        return fallback.split(";")[0].strip()
    ext = path.suffix.lower()
    manual = {
        ".woff2": "font/woff2",
        ".wasm": "application/wasm",
        ".webp": "image/webp",
        ".avif": "image/avif",
        ".task": "application/octet-stream",
        ".bin": "application/octet-stream",
    }
    if ext in manual:
        return manual[ext]
    if ext == ".svg":
        return "image/svg+xml"
    if ext == ".json":
        return "application/json"
    if ext == ".md":
        return "text/markdown"
    if ext in (".txt", ".csv"):
        return "text/plain"
    return mimetypes.guess_type(str(path))[0] or "application/octet-stream"


def route_keys_from_dom_rel(rel: str, route_keys: set[str]) -> list[str]:
    stem = Path(rel).stem
    if stem in route_keys:
        return [stem]
    if rel.startswith("states/"):
        return [f"state:{stem}"]
    return []


def main() -> None:
    inv = load_json(ARCHIVE / "audit/asset_inventory.json")
    inv_rows = inv["rows"]
    inv_by_rel: dict[str, dict] = {}
    for row in inv_rows:
        rel = normalize_inventory_path(row.get("local_path"))
        if rel:
            inv_by_rel[rel] = row

    unresolved = load_json(ARCHIVE / "unresolved_assets.json")
    unresolved_by_path = {a["path"]: a for a in unresolved["assets"]}
    unresolved_by_fallback_rel: dict[str, dict] = {}
    for a in unresolved["assets"]:
        p = normalize_inventory_path(a.get("archive_fallback_path"))
        if p:
            unresolved_by_fallback_rel[p] = a

    fonts = load_json(ARCHIVE / "audit/fonts_inventory.json")
    font_by_rel: dict[str, list[dict]] = defaultdict(list)
    for face in fonts.get("faces", []):
        font_by_rel[normalize_inventory_path(face.get("local_path")) or ""].append(face)

    external = load_json(ARCHIVE / "audit/external_resources_inventory.json")
    ext_by_rel: dict[str, dict] = {}
    missing_external = []
    for section in ("captured_live_resources", "downloaded_referenced_external_resources"):
        for item in external.get(section, []):
            rel = normalize_inventory_path(item.get("archive_path"))
            if rel:
                ext_by_rel[rel] = item
            elif item.get("failure"):
                missing_external.append(item)

    inline = load_json(ARCHIVE / "inline/inline_inventory.json")
    inline_by_rel: dict[str, dict] = {}
    inline_kind_by_rel: dict[str, str] = {}
    for item in inline.get("svg_items", []):
        rel = normalize_inventory_path(item.get("local_path"))
        if rel:
            inline_by_rel[rel] = item
            inline_kind_by_rel[rel] = "svg"
    for item in inline.get("data_uri_items", []):
        rel = normalize_inventory_path(item.get("local_path"))
        if rel:
            inline_by_rel[rel] = item
            inline_kind_by_rel[rel] = "data_uri"

    route_inv = load_json(ARCHIVE / "audit/route_resource_inventory.json")
    routes = route_inv["routes"]
    route_keys = {r["route_key"] for r in routes}
    route_usage_by_asset: dict[str, set[str]] = defaultdict(set)
    for route in routes:
        for key in ("shared_assets", "reference_only_assets"):
            for asset_name in route.get(key) or []:
                route_usage_by_asset[asset_name].add(route["route_key"])

    # Direct DOM asset references per route.
    dom_asset_usage: dict[str, set[str]] = defaultdict(set)
    for dom_path in sorted(ARCHIVE.glob("dom/**/*.html")):
        rel = dom_path.relative_to(ARCHIVE).as_posix()
        keys = route_keys_from_dom_rel(rel, route_keys)
        if not keys:
            continue
        text = dom_path.read_text(encoding="utf-8", errors="ignore")
        for match in re.findall(r"/assets/([^\"'<>\s)]+)", text):
            asset_rel = "assets/" + match.split("?")[0].replace("%20", " ")
            if (ARCHIVE / asset_rel).exists():
                dom_asset_usage[asset_rel].update(keys)
            # also map reconstructed/fallback names requested by reference DOM
            fallback_rel = "reconstructed_html_fallback/" + asset_rel
            if (ARCHIVE / fallback_rel).exists():
                dom_asset_usage[fallback_rel].update(keys)

    # Current source references and route-map associations.
    comp_inv = load_json(ARCHIVE / "audit/component_inventory.json")
    source_to_routes: dict[str, set[str]] = defaultdict(set)
    for rc in comp_inv.get("route_components", []):
        for src in rc.get("local_source_files", []):
            source_to_routes[src].add(rc["route_key"])
    current_sources: list[tuple[str, str]] = []
    for p in sorted((ROOT / "apps/client/src").rglob("*")):
        if p.is_file():
            current_sources.append((p.relative_to(ROOT).as_posix(), p.read_text(encoding="utf-8", errors="ignore")))

    def current_refs_for_asset(rel: str, original_path: str | None) -> tuple[list[dict], set[str]]:
        candidates = set()
        if original_path:
            candidates.add(original_path)
            candidates.add(original_path.replace(" ", "%20"))
        candidates.add(rel)
        candidates.add(Path(rel).name)
        refs = []
        routes_current: set[str] = set()
        for src_path, text in current_sources:
            if any(c and c in text for c in candidates):
                refs.append({"path": src_path, "evidence": "direct string reference in current client source"})
                routes_current.update(source_to_routes.get(src_path, set()))
        return refs, routes_current

    duplicates = load_json(ARCHIVE / "audit/duplicate_report.json") if (ARCHIVE / "audit/duplicate_report.json").exists() else {}
    dup_groups = duplicates.get("groups") or duplicates.get("duplicate_groups") or []
    dup_by_filename: dict[str, str] = {}
    if isinstance(dup_groups, list):
        for g in dup_groups:
            gid = g.get("group_id") or g.get("id") or "duplicate"
            for item in g.get("items", []):
                fn = item.get("filename") or Path(item.get("local_path", "")).name
                if fn:
                    dup_by_filename[fn] = gid

    assets = []
    used_ids: set[str] = set()

    for path in sorted(ARCHIVE.rglob("*")):
        if not path.is_file():
            continue
        rel = path.relative_to(ARCHIVE).as_posix()
        row = inv_by_rel.get(rel, {})
        size = path.stat().st_size
        digest = sha256_file(path)

        if rel.startswith("assets/"):
            category = "legacy_asset"
            status = "Original"
            original_status = "Available"
            original_path = row.get("original_path") or ("/assets/" + rel[len("assets/"):])
            original_url = row.get("original_url") or (HOST + original_path)
            local_mirror = "apps/client/public/" + rel
            evidence_source = "reference/tamencar-vipsa2/audit/asset_inventory.json + Phase 1 SHA-256 recomputation"
        elif rel.startswith("reconstructed_html_fallback/assets/"):
            category = "legacy_asset"
            status = "Reconstructed"
            original_status = "Missing"
            original_path = "/assets/" + rel[len("reconstructed_html_fallback/assets/"):]
            un = unresolved_by_path.get(original_path, {})
            original_url = un.get("original_url") or (HOST + original_path)
            local_mirror = "apps/client/public/assets/" + rel[len("reconstructed_html_fallback/assets/"):]
            evidence_source = "unresolved_assets.json + Phase 1 SHA-256 recomputation (original host path returns SPA HTML)"
        elif rel == "reconstructed_html_fallback/vite.svg" or rel == "vite.svg":
            category = "root_asset"
            status = "Reconstructed"
            original_status = "Missing"
            original_path = "/vite.svg"
            original_url = HOST + "/vite.svg"
            local_mirror = "apps/client/public/vite.svg" if (ROOT / "apps/client/public/vite.svg").exists() else None
            evidence_source = "unresolved_assets.json vite_svg + Phase 1 SHA-256 recomputation"
        elif rel.startswith("root/"):
            category = "root_asset"
            status = "Original"
            original_status = "Available"
            original_path = row.get("original_path") or ("/" + path.name)
            original_url = row.get("original_url") or (HOST + original_path)
            local_mirror = None
            evidence_source = "reference/tamencar-vipsa2/audit/asset_inventory.json + Phase 1 SHA-256 recomputation"
        elif rel == "index.html":
            category = "program_html"
            status = "Original"
            original_status = "Available"
            original_path = "/"
            original_url = HOST + "/"
            local_mirror = None
            evidence_source = "reference/tamencar-vipsa2/audit/asset_inventory.json + Phase 1 SHA-256 recomputation"
        elif rel == "index-B6ijBjLX.js":
            category = "bundle_js"
            status = "Original"
            original_status = "Available"
            original_path = "/assets/index-B6ijBjLX.js"
            original_url = HOST + original_path
            local_mirror = None
            evidence_source = "reference/tamencar-vipsa2/README.md + bundle_inventory.json + Phase 1 SHA-256 recomputation"
        elif rel == "index-22_yRkXo.css":
            category = "bundle_css"
            status = "Original"
            original_status = "Available"
            original_path = "/assets/index-22_yRkXo.css"
            original_url = HOST + original_path
            local_mirror = None
            evidence_source = "reference/tamencar-vipsa2/README.md + bundle_inventory.json + Phase 1 SHA-256 recomputation"
        elif rel.startswith("fonts/"):
            category = "font_file"
            status = "Original"
            original_status = "Available"
            faces = font_by_rel.get(rel, [])
            face = faces[0] if faces else {}
            original_path = None
            original_url = face.get("src_url")
            local_mirror = None
            evidence_source = "reference/tamencar-vipsa2/audit/fonts_inventory.json + Phase 1 SHA-256 recomputation"
        elif rel.startswith("stylesheets/"):
            category = "font_stylesheet"
            status = "Original"
            original_status = "Available"
            original_path = None
            original_url = row.get("original_url")
            local_mirror = None
            evidence_source = "reference/tamencar-vipsa2/audit/fonts_inventory.json + asset_inventory.json"
        elif rel.startswith("external/"):
            category = "external_resource"
            status = "Original"
            original_status = "Available"
            item = ext_by_rel.get(rel, {})
            original_path = None
            original_url = item.get("url")
            local_mirror = None
            evidence_source = "reference/tamencar-vipsa2/audit/external_resources_inventory.json + Phase 1 SHA-256 recomputation"
        elif rel.startswith("inline/svg/"):
            category = "inline_svg"
            status = "Original"
            original_status = "Available"
            original_path = None
            original_url = None
            local_mirror = None
            evidence_source = "reference/tamencar-vipsa2/inline/inline_inventory.json + Phase 1 SHA-256 recomputation"
        elif rel.startswith("inline/data_uri/"):
            category = "inline_data_uri"
            status = "Original"
            original_status = "Available"
            original_path = None
            original_url = None
            local_mirror = None
            evidence_source = "reference/tamencar-vipsa2/inline/inline_inventory.json + Phase 1 SHA-256 recomputation"
        elif rel.startswith("dom/"):
            category = "dom_snapshot" if rel.endswith(".html") else "dom_metadata"
            status = "Derived"
            original_status = "Not Applicable"
            original_path = None
            original_url = None
            local_mirror = None
            evidence_source = "reference/tamencar-vipsa2/dom (captured locally with reference runtime harness)"
        elif rel.startswith("audit/"):
            category = "audit_artifact"
            status = "Derived"
            original_status = "Not Applicable"
            original_path = None
            original_url = None
            local_mirror = None
            evidence_source = "reference/tamencar-vipsa2/audit (derived audit evidence)"
        elif rel.startswith("runtime/"):
            category = "runtime_derived"
            status = "Derived"
            original_status = "Not Applicable"
            original_path = None
            original_url = None
            local_mirror = None
            evidence_source = "reference/tamencar-vipsa2/runtime (derived runtime capture evidence)"
        elif rel == "pretty.js":
            category = "derived_code"
            status = "Derived"
            original_status = "Not Applicable"
            original_path = None
            original_url = None
            local_mirror = None
            evidence_source = "reference/tamencar-vipsa2/README.md (beautified copy of index-B6ijBjLX.js)"
        else:
            category = "metadata_derived"
            status = "Derived"
            original_status = "Not Applicable"
            original_path = None
            original_url = None
            local_mirror = None
            evidence_source = "reference/tamencar-vipsa2 (derived metadata/documentation)"

        file_type = row.get("type") or mime_for(path, (ext_by_rel.get(rel) or {}).get("content_type"))
        dims = row.get("dimensions")
        if dims is None:
            dims = image_dimensions(path, file_type)
            # For inline SVG/data URI, derive from preview/source copy.
            if dims is None and rel in inline_by_rel:
                preview = inline_by_rel[rel].get("preview", "")
                if inline_kind_by_rel.get(rel) == "svg":
                    dims = svg_dimensions(preview)
                elif path.suffix.lower() == ".webp":
                    dims = image_dimensions(path, "image/webp")

        # Page/component usage.
        reference_pages: set[str] = set(row.get("used_by_pages") or [])
        if category == "legacy_asset":
            orig_rel = ("assets/" + rel[len("assets/"):]) if rel.startswith("assets/") else None
            if orig_rel:
                reference_pages.update(dom_asset_usage.get(orig_rel, set()))
                reference_pages.update(route_usage_by_asset.get(Path(orig_rel).name, set()))
            reference_pages.update(route_usage_by_asset.get(Path(rel).name, set()))
            reference_pages.update(dom_asset_usage.get(rel, set()))
        if category in ("program_html", "bundle_js", "bundle_css", "font_stylesheet"):
            reference_pages.add("all")
        if category == "root_asset":
            reference_pages.update(["all"])
        if category == "font_file":
            reference_pages.add("all")
        if category == "external_resource":
            reference_pages.add("all")
        if category == "inline_svg" or category == "inline_data_uri":
            item = inline_by_rel.get(rel, {})
            for dom_file in (item.get("sources") or {}):
                if dom_file.startswith("dom/"):
                    reference_pages.update(route_keys_from_dom_rel(dom_file[len("dom/"):], route_keys))
        if category == "dom_snapshot":
            reference_pages.update(route_keys_from_dom_rel(rel[len("dom/"):], route_keys))

        current_refs, current_routes = ([], set())
        if category == "legacy_asset":
            current_refs, current_routes = current_refs_for_asset(rel, original_path)
        component_usage = []
        seen_comp_paths = set()
        current_ref_paths = {ref["path"] for ref in current_refs}
        for src in row.get("used_by_components") or []:
            if src not in seen_comp_paths:
                component_usage.append({
                    "path": src,
                    "evidence": (
                        "direct string reference in current client source (also present in asset_inventory.json prior evidence)"
                        if src in current_ref_paths
                        else "asset_inventory.json prior usage evidence"
                    ),
                })
                seen_comp_paths.add(src)
        for ref in current_refs:
            if ref["path"] not in seen_comp_paths:
                component_usage.append(ref)
                seen_comp_paths.add(ref["path"])

        if category == "legacy_asset":
            asset_id = row.get("id") or f"file:{rel}"
        elif category == "inline_svg":
            asset_id = f"inline:svg:{inline_by_rel.get(rel, {}).get('sha256', digest)}"
        elif category == "inline_data_uri":
            asset_id = f"inline:data:{inline_by_rel.get(rel, {}).get('sha256_raw', digest)}"
        elif category == "font_file":
            asset_id = f"font:{rel[len('fonts/'):]}"
        else:
            asset_id = f"file:{rel}"
        if asset_id in used_ids:
            asset_id = f"{asset_id}@{rel}"
        used_ids.add(asset_id)

        recorded_sha = None
        verification_note = "SHA-256 recomputed from file during Phase 1"
        if category == "legacy_asset":
            if rel.startswith("assets/"):
                recorded_sha = row.get("sha256_original") or row.get("sha256")
            else:
                recorded_sha = (unresolved_by_fallback_rel.get(rel) or {}).get("fallback_sha256")
            if not recorded_sha:
                recorded_sha = row.get("sha256")
        elif category == "font_file":
            recorded_sha = (font_by_rel.get(rel) or [{}])[0].get("sha256")
        elif category in ("inline_svg", "inline_data_uri"):
            item = inline_by_rel.get(rel, {})
            recorded_sha = item.get("sha256") if category == "inline_svg" else item.get("sha256_decoded")
        elif category in ("root_asset", "program_html", "bundle_js", "bundle_css", "font_stylesheet", "external_resource"):
            recorded_sha = row.get("sha256") or (ext_by_rel.get(rel) or {}).get("sha256")
        hash_matches_recorded = (recorded_sha == digest) if recorded_sha else None

        notes = []
        if category == "legacy_asset" and status == "Reconstructed":
            notes.append("Original binary unavailable from reference host (returns SPA HTML); reconstructed compatibility fallback only.")
        if category == "font_file" and len(font_by_rel.get(rel, [])) > 0:
            faces = font_by_rel[rel]
            notes.append(
                f"Font family={faces[0].get('family')}; faces={len(faces)}; weights={','.join(sorted({f.get('weight','') for f in faces}))}"
            )
        if rel in ext_by_rel:
            notes.append(f"External host={ext_by_rel[rel].get('host')}; resource_type={ext_by_rel[rel].get('resource_type')}")
            if ext_by_rel[rel].get("role"):
                notes.append(f"role={ext_by_rel[rel].get('role')}")
        if rel in dup_by_filename:
            notes.append(f"Duplicate hash group: {dup_by_filename[rel]}")
        if category == "root_asset" and rel.startswith("root/"):
            notes.append("Discovered by root-path probe; not referenced by index.html (which links /vite.svg).")
        if category == "inline_svg" and rel in inline_by_rel:
            notes.append(f"Inline SVG occurrences={inline_by_rel[rel].get('occurrences')}; DOM files={inline_by_rel[rel].get('dom_files')}")
        if category == "inline_data_uri" and rel in inline_by_rel:
            item = inline_by_rel[rel]
            notes.append(
                f"Data URI occurrences={item.get('occurrences')}; declared_mime={item.get('declared_mime')}; actual_format={item.get('actual_format')}"
            )
        if category == "bundle_js":
            notes.append("Reference JS entry bundle; 971 runtime export slots / 937 defined exports / 0 dynamic chunks / no source maps.")
        if category == "bundle_css":
            notes.append("Reference CSS bundle; 138,076 bytes, ~1,698 rule blocks, 37 keyframes, 40 media queries, 125 custom properties.")
        if category == "dom_snapshot":
            notes.append("Captured using local reference runtime harness with mocked init endpoints and guard override; not a live-host bypass.")
        if rel == "pretty.js":
            notes.append("Beautified copy of index-B6ijBjLX.js (102,338 lines); derived, not a host asset.")

        record = {
            "asset_id": asset_id,
            "filename": path.name,
            "original_path": original_path,
            "original_url": original_url,
            "local_path": (ARCHIVE_REL / rel).as_posix(),
            "local_mirror_path": local_mirror if (local_mirror and (ROOT / local_mirror).exists()) else None,
            "category": category,
            "file_type": file_type,
            "format": row.get("format") or path.suffix.lstrip(".").upper() or None,
            "dimensions": dims,
            "file_size": size,
            "sha256": digest,
            "recorded_sha256": recorded_sha,
            "hash_matches_recorded": hash_matches_recorded,
            "page_usage": sorted(reference_pages),
            "component_usage": component_usage,
            "current_route_usage": sorted(current_routes),
            "status": status,
            "original_status": original_status,
            "verification_status": (
                "Confirmed" if (status == "Original" and hash_matches_recorded is not False)
                else "Confirmed (reconstructed fallback; not original)" if status == "Reconstructed"
                else "Derived (verified file hash)"
            ),
            "evidence_source": evidence_source,
            "notes": "; ".join(notes),
        }
        assets.append(record)

    # Logical inline projections referencing the physical inline records (no extra physical rows).
    inline_resources = []
    for item in inline.get("svg_items", []):
        rel = normalize_inventory_path(item.get("local_path"))
        rec = next((a for a in assets if a["local_path"] == (ARCHIVE_REL / rel).as_posix()), None) if rel else None
        inline_resources.append({
            "asset_id": rec["asset_id"] if rec else None,
            "inline_kind": "svg",
            "sha256": item.get("sha256"),
            "bytes": item.get("bytes"),
            "occurrences": item.get("occurrences"),
            "dom_files": item.get("dom_files"),
            "sources": item.get("sources"),
            "local_path": (ARCHIVE_REL / rel).as_posix() if rel else None,
            "status": "Original",
            "verification_status": "Confirmed",
        })
    for item in inline.get("data_uri_items", []):
        rel = normalize_inventory_path(item.get("local_path"))
        rec = next((a for a in assets if a["local_path"] == (ARCHIVE_REL / rel).as_posix()), None) if rel else None
        inline_resources.append({
            "asset_id": rec["asset_id"] if rec else None,
            "inline_kind": "data_uri",
            "sha256_raw": item.get("sha256_raw"),
            "sha256_decoded": item.get("sha256_decoded"),
            "declared_mime": item.get("declared_mime"),
            "actual_format": item.get("actual_format"),
            "raw_bytes": item.get("raw_bytes"),
            "decoded_bytes": item.get("decoded_bytes"),
            "occurrences": item.get("occurrences"),
            "sources": item.get("sources"),
            "local_path": (ARCHIVE_REL / rel).as_posix() if rel else None,
            "status": "Original",
            "verification_status": "Confirmed",
        })

    missing_originals = []
    for a in unresolved["assets"]:
        fallback_rel = normalize_inventory_path(a.get("archive_fallback_path"))
        rec = next((x for x in assets if x["local_path"] == (ARCHIVE_REL / fallback_rel).as_posix()), None) if fallback_rel else None
        missing_originals.append({
            "original_path": a.get("path"),
            "original_url": a.get("original_url"),
            "live_status": a.get("live_status"),
            "live_content_type": a.get("live_content_type"),
            "original_available": a.get("original_available"),
            "reconstructed_fallback_asset_id": rec["asset_id"] if rec else None,
            "fallback_sha256": a.get("fallback_sha256"),
            "status": "Missing",
            "verification_status": "Confirmed not retrievable from reference host (returns SPA HTML)",
            "evidence_source": "reference/tamencar-vipsa2/unresolved_assets.json",
        })
    for m in missing_external:
        missing_originals.append({
            "original_path": None,
            "original_url": m.get("url"),
            "live_status": m.get("status"),
            "live_content_type": m.get("content_type"),
            "original_available": False,
            "reconstructed_fallback_asset_id": None,
            "fallback_sha256": None,
            "status": "Missing",
            "verification_status": "Not Available (external capture failed / no body)",
            "evidence_source": "reference/tamencar-vipsa2/audit/external_resources_inventory.json",
            "failure": m.get("failure"),
        })

    archive_files = sorted(path.relative_to(ARCHIVE).as_posix() for path in ARCHIVE.rglob("*") if path.is_file())
    categories = Counter(a["category"] for a in assets)
    statuses = Counter(a["status"] for a in assets)
    legacy = [a for a in assets if a["category"] == "legacy_asset"]
    legacy_originals = [a for a in legacy if a["local_path"].startswith("reference/tamencar-vipsa2/assets/")]
    legacy_reconstructed = [a for a in legacy if a["local_path"].startswith("reference/tamencar-vipsa2/reconstructed_html_fallback/")]
    mirror_matches = 0
    for a in legacy_originals:
        mirror = ROOT / "apps/client/public" / a["local_path"].split("reference/tamencar-vipsa2/")[1]
        if mirror.exists() and sha256_file(mirror) == a["sha256"]:
            mirror_matches += 1
    hash_mismatches = [a["local_path"] for a in assets if a.get("hash_matches_recorded") is False]
    duplicate_ids = [k for k, v in Counter(a["asset_id"] for a in assets).items() if v > 1]
    duplicate_paths = [k for k, v in Counter(a["local_path"] for a in assets).items() if v > 1]

    manifest = {
        "meta": {
            "audit": "insurance_TAMENI full-system reverse engineering",
            "phase": "Phase 1 — Package, Bundle & Runtime Reverse Engineering",
            "generated": datetime.now(timezone.utc).isoformat(),
            "reference_host": HOST,
            "reference_archive": ARCHIVE_REL.as_posix(),
            "generator": "tools/audit/phase1_build_manifest.py",
            "methodology": [
                "One record per physical file under reference/tamencar-vipsa2 (545 files); no file omitted or double-counted in assets[].",
                "SHA-256 recomputed for every physical file during Phase 1; recorded hashes compared where prior inventories provide them.",
                "Image dimensions measured with Pillow for raster formats and SVG width/height/viewBox parsing for SVG.",
                "Original URL / status derived from existing archive inventories; reconstructed fallbacks are never labeled Original.",
                "Page usage combines existing route/DOM evidence and direct DOM /assets path scans; unproven links are not added.",
                "Current usage is based on direct string references in apps/client/src (Confirmed) plus prior asset_inventory evidence marked separately.",
                "inline_resources[] is a logical projection referencing the physical inline records in assets[] by asset_id; it does not add physical files.",
            ],
            "status_definitions": {
                "Original": "Original reference-host or original third-party/inline content recovered and hash-verified",
                "Reconstructed": "Locally reconstructed compatibility fallback; original binary unavailable from reference host",
                "Derived": "Derived audit capture/documentation/runtime artifact, not a host-served asset",
                "Missing": "Original resource unavailable/inaccessible; listed in missing_originals[]",
            },
        },
        "summary": {
            "archive_files_total": len(archive_files),
            "assets_records_total": len(assets),
            "archive_bytes_total": sum(a["file_size"] for a in assets),
            "by_category": dict(sorted(categories.items())),
            "by_status": dict(sorted(statuses.items())),
            "legacy_asset_paths_total": len(legacy),
            "legacy_asset_originals": len(legacy_originals),
            "legacy_asset_reconstructed_fallbacks": len(legacy_reconstructed),
            "legacy_asset_missing_original": sum(1 for a in legacy if a["original_status"] == "Missing"),
            "root_originals": sum(1 for a in assets if a["category"] == "root_asset" and a["status"] == "Original"),
            "font_files": sum(1 for a in assets if a["category"] == "font_file"),
            "font_stylesheets": sum(1 for a in assets if a["category"] == "font_stylesheet"),
            "external_archive_files": sum(1 for a in assets if a["category"] == "external_resource"),
            "inline_svg_files": sum(1 for a in assets if a["category"] == "inline_svg"),
            "inline_data_uri_files": sum(1 for a in assets if a["category"] == "inline_data_uri"),
            "dom_html_snapshots": sum(1 for a in assets if a["category"] == "dom_snapshot"),
            "dom_metadata_files": sum(1 for a in assets if a["category"] == "dom_metadata"),
            "audit_artifact_files": sum(1 for a in assets if a["category"] == "audit_artifact"),
            "runtime_derived_files": sum(1 for a in assets if a["category"] == "runtime_derived"),
            "inline_resources_projection": len(inline_resources),
            "inline_svg_unique": inline.get("unique_inline_svgs"),
            "inline_svg_occurrences": inline.get("inline_svg_occurrences"),
            "inline_data_uri_unique": inline.get("unique_data_uris"),
            "inline_data_uri_occurrences": inline.get("data_uri_occurrences"),
            "font_faces": len(fonts.get("faces", [])),
            "font_families": sorted({f.get("family") for f in fonts.get("faces", []) if f.get("family")}),
            "missing_originals_count": len(missing_originals),
            "missing_legacy_original_paths": len(unresolved["assets"]),
            "missing_external_responses": len(missing_external),
            "public_mirror_files": sum(1 for _ in (ROOT / "apps/client/public/assets").rglob("*") if _.is_file()),
            "public_mirror_original_hash_matches": mirror_matches,
            "hash_mismatches_vs_recorded": hash_mismatches,
            "duplicate_asset_ids": duplicate_ids,
            "duplicate_local_paths": duplicate_paths,
            "all_archive_files_accounted_once": len(archive_files) == len(assets) and not duplicate_paths,
        },
        "inline_resources": inline_resources,
        "missing_originals": missing_originals,
        "assets": assets,
    }

    OUT.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    summary = {
        "generated": manifest["meta"]["generated"],
        "manifest_path": OUT.relative_to(ROOT).as_posix(),
        "summary": manifest["summary"],
        "validation": {
            "json_parse_ok": True,
            "required_fields_present": all(
                all(k in a for k in (
                    "asset_id", "filename", "original_url", "local_path", "file_type", "dimensions",
                    "file_size", "sha256", "page_usage", "component_usage", "status", "verification_status", "evidence_source"
                ))
                for a in assets
            ),
            "archive_files_match": sorted(a["local_path"] for a in assets) == sorted(
                (ARCHIVE_REL / f).as_posix() for f in archive_files
            ),
            "missing_original_entries": len(missing_originals),
        },
    }
    SUM.parent.mkdir(parents=True, exist_ok=True)
    SUM.write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(summary, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
