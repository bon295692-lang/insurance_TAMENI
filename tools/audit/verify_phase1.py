#!/usr/bin/env python3
"""Validate all Phase 1 audit evidence, manifests, runtime registries and docs (read-only except validation output)."""
from __future__ import annotations

import hashlib
import json
import subprocess
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ARCHIVE = ROOT / "reference/tamencar-vipsa2"
DOCS = ROOT / "docs/audit/full-system-reverse-engineering"
EV = DOCS / "evidence/phase-1"
OUT = EV / "phase1-validation.json"


def sha(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def load(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def main() -> int:
    checks = []
    errors = []

    def check(name: str, condition: bool, detail=""):
        checks.append({"name": name, "passed": bool(condition), "detail": detail})
        if not condition:
            errors.append(f"{name}: {detail}")

    # --- Asset manifest
    manifest = load(DOCS / "asset-manifest.json")
    assets = manifest["assets"]
    physical = sorted(p for p in ARCHIVE.rglob("*") if p.is_file())
    check("asset_manifest_545_records", len(assets) == 545 == manifest["summary"]["assets_records_total"], f"{len(assets)}")
    check("asset_manifest_archive_files_match", sorted(a["local_path"] for a in assets) == sorted(p.relative_to(ROOT).as_posix() for p in physical), f"archive={len(physical)}")
    check("asset_manifest_unique_ids", len({a["asset_id"] for a in assets}) == len(assets))
    check("asset_manifest_unique_paths", len({a["local_path"] for a in assets}) == len(assets))
    required_keys = ["asset_id", "filename", "original_url", "local_path", "file_type", "dimensions", "file_size", "sha256", "page_usage", "component_usage", "status", "verification_status", "evidence_source"]
    check("asset_manifest_required_fields", all(all(k in a for k in required_keys) for a in assets))
    hash_bad = []
    size_bad = []
    for a in assets:
        p = ROOT / a["local_path"]
        if sha(p) != a["sha256"]:
            hash_bad.append(a["local_path"])
        if p.stat().st_size != a["file_size"]:
            size_bad.append(a["local_path"])
    check("asset_manifest_all_sha256_recomputed_match", not hash_bad, f"bad={hash_bad[:5]}")
    check("asset_manifest_all_sizes_match", not size_bad, f"bad={size_bad[:5]}")
    check("asset_manifest_statuses_valid", {a["status"] for a in assets} <= {"Original", "Reconstructed", "Derived"}, str({a["status"] for a in assets}))
    check("asset_manifest_recorded_hash_matches", manifest["summary"]["hash_mismatches_vs_recorded"] == [])
    by_cat = Counter(a["category"] for a in assets)
    expected_cats = {
        "legacy_asset": 122, "root_asset": 4, "program_html": 1, "bundle_js": 1, "bundle_css": 1,
        "derived_code": 1, "font_file": 40, "font_stylesheet": 4, "external_resource": 21,
        "inline_svg": 61, "inline_data_uri": 8, "dom_snapshot": 198, "dom_metadata": 4,
        "audit_artifact": 63, "runtime_derived": 3, "metadata_derived": 13,
    }
    check("asset_manifest_category_counts", dict(by_cat) == expected_cats, str(dict(by_cat)))
    check("asset_manifest_category_sum", sum(by_cat.values()) == 545)
    check("asset_manifest_total_bytes", sum(a["file_size"] for a in assets) == manifest["summary"]["archive_bytes_total"] == 47350674, str(sum(a["file_size"] for a in assets)))
    by_status = Counter(a["status"] for a in assets)
    check("asset_manifest_status_counts", dict(by_status) == {"Original": 249, "Reconstructed": 14, "Derived": 282}, str(dict(by_status)))
    legacy = [a for a in assets if a["category"] == "legacy_asset"]
    check("asset_manifest_legacy_122_110_12", len(legacy) == 122 and sum(1 for a in legacy if a["status"] == "Original") == 110 and sum(1 for a in legacy if a["status"] == "Reconstructed") == 12)
    check("asset_manifest_legacy_missing_originals", sum(1 for a in legacy if a["original_status"] == "Missing") == 12)
    check("asset_manifest_legacy_dimensions_present", all(a["dimensions"] for a in legacy))
    check("asset_manifest_missing_originals_13", len(manifest["missing_originals"]) == 13 and sum(1 for x in manifest["missing_originals"] if x["status"] == "Missing") == 13)
    check("asset_manifest_missing_legacy_12_external_1", sum(1 for x in manifest["missing_originals"] if x["original_path"]) == 12 and sum(1 for x in manifest["missing_originals"] if not x["original_path"]) == 1)
    check("asset_manifest_inline_projection_69", len(manifest["inline_resources"]) == 69)
    inline_ids = {x["asset_id"] for x in manifest["inline_resources"]}
    check("asset_manifest_inline_projection_refs_valid", inline_ids <= {a["asset_id"] for a in assets})
    check("asset_manifest_inline_svg_61_data_8", sum(1 for x in manifest["inline_resources"] if x["inline_kind"] == "svg") == 61 and sum(1 for x in manifest["inline_resources"] if x["inline_kind"] == "data_uri") == 8)
    check("asset_manifest_font_faces_75", manifest["summary"]["font_faces"] == 75)
    mirror_orig = 0
    mirror_files = [p for p in (ROOT / "apps/client/public/assets").rglob("*") if p.is_file()]
    for a in legacy:
        if a["status"] == "Original":
            rel = a["local_path"].split("reference/tamencar-vipsa2/assets/")[1]
            mp = ROOT / "apps/client/public/assets" / rel
            if mp.exists() and sha(mp) == a["sha256"]:
                mirror_orig += 1
    check("asset_manifest_public_mirror_122_110", len(mirror_files) == 122 and mirror_orig == 110, f"files={len(mirror_files)} matches={mirror_orig}")
    check("asset_manifest_linkage_summary", manifest["summary"]["by_status"] == dict(by_status))
    # usage summary file
    usage = load(EV / "asset-usage-summary.json")
    check("asset_usage_summary_counts", usage["legacy_asset_linkage"]["total"] == 122 and usage["legacy_asset_linkage"]["page_usage_total"] == 64 and usage["legacy_asset_linkage"]["component_usage_total"] == 87 and usage["legacy_asset_linkage"]["neither"] == 34, str(usage["legacy_asset_linkage"]))

    # --- Runtime registries
    rsum = load(EV / "runtime-module-summary.json")
    rdoc = load(EV / "runtime-slots-analysis.json")
    slots = rdoc["slots"]
    exports = load(EV / "runtime-exports-937.json")["exports"]
    check("runtime_971_unique_slots", len(slots) == 971 and [s["slot"] for s in slots] == list(range(971)))
    check("runtime_937_defined_34_undefined", rsum["defined_slots"] == 937 and rsum["undefined_slots"] == 34 and sum(1 for s in slots if s["defined"]) == 937)
    known_undefined = [259, 260, 261, 262, 336, 337, 338, 339, 426, 427, 428, 429, 430, 431, 584, 595, 818, 819, 821, 826, 827, 829, 832, 833, 837, 838, 839, 841, 842, 843, 848, 851, 852, 858]
    check("runtime_undefined_ids", rsum["undefined_slot_ids"] == known_undefined, str(rsum["undefined_slot_ids"]))
    check("runtime_590_captured_347_metadata", rsum["value_captured_count"] == 590 and rsum["metadata_only_count"] == 347 and sum(1 for s in slots if s["value_captured"]) == 590 and sum(1 for s in slots if s["metadata_only"]) == 347)
    check("runtime_meta_reconciliation", rsum["export_slots_declared"] == 971 and rsum["defined_exports_declared"] == 937 and rsum["legacy_value_entries_declared"] == 590 and rsum["metadata_only_declared"] == 347)
    check("runtime_type_counts", rsum["type_counts_defined"] == {"object": 445, "function": 305, "string": 111, "number": 45, "boolean": 25, "symbol": 6}, str(rsum["type_counts_defined"]))
    check("runtime_export_registry_937_unique", len(exports) == 937 and len({e["slot"] for e in exports}) == 937)
    defined_ids = {s["slot"] for s in slots if s["defined"]}
    check("runtime_export_registry_matches_defined", {e["slot"] for e in exports} == defined_ids and not ({s["slot"] for s in slots if s["defined"]} - defined_ids))
    check("runtime_export_registry_keys_total", sum(len(e["exports"]) for e in exports) == 3640, str(sum(len(e["exports"]) for e in exports)))
    check("runtime_export_registry_slots_with_keys", sum(1 for e in exports if e["exports"]) == 414)
    check("runtime_truncated_keys_3", rsum["export_key_lists_truncated"] == [0, 1, 598], str(rsum["export_key_lists_truncated"]))
    check("runtime_key_conflicts_2", rsum["index_key_conflicts"] == [690, 950], str(rsum["index_key_conflicts"]))
    check("runtime_role_buckets_sum", sum(rsum["role_bucket_counts"].values()) == 971 and sum(rsum["semantic_status_counts"].values()) == 971)
    check("runtime_semantic_counts", rsum["semantic_status_counts"] == {"role_confirmed": 162, "export_surface_documented_semantic_unknown": 741, "role_inferred": 34, "undefined": 34}, str(rsum["semantic_status_counts"]))
    unknown = [s for s in slots if s["semantic_status"] == "export_surface_documented_semantic_unknown"]
    check("runtime_unknown_741_313_metadata_428_captured", len(unknown) == 741 and sum(1 for s in unknown if s["metadata_only"]) == 313 and sum(1 for s in unknown if s["value_captured"]) == 428)
    check("runtime_has_asset_19", len(rsum["has_asset_slots"]) == 19 and all(next(s for s in slots if s["slot"] == i)["has_asset"] for i in rsum["has_asset_slots"]))
    # Reference archive reconciliation
    full = load(ARCHIVE / "runtime_modules_full.json")
    meta = full["_meta"]
    idx = load(ARCHIVE / "runtime/runtime_exports_index.json")["modules"]
    check("reference_runtime_meta_matches", meta["exportSlots"] == 971 and meta["definedExports"] == 937 and meta["legacyValueEntriesPreserved"] == 590 and meta["metadataOnlyEntriesAdded"] == 347)
    check("runtime_defined_slots_match_index", defined_ids == {int(k) for k in idx})
    # route table and translation spot checks
    route_val = json.loads(full["684"]["val"])
    check("runtime_route_table_36", len(route_val) == 36 and route_val[0] == "home" and route_val[-1] == "loginflow")
    check("runtime_route_slot_exports_count", len(next(e for e in exports if e["slot"] == 684)["exports"]) == 36)
    trans_val = json.loads(full["678"]["val"])
    check("runtime_translation_373", len(trans_val) == 373 and len(next(e for e in exports if e["slot"] == 678)["exports"]) == 373)
    check("runtime_default_alias_4", len(json.loads(full["692"]["val"])) == 4 and len(json.loads(full["693"]["val"])) == 4)

    # --- Package/CSS evidence
    pkg = load(EV / "package-dependency-analysis.json")
    check("package_4_implemented_packages", len(pkg["packages"]) == 4 and [p["path"] for p in pkg["packages"]] == ["apps/client", "apps/admin", "apps/server", "packages/contracts"])
    decls = [d for p in pkg["packages"] for d in p["dependencies"].values()]
    check("package_34_unique_51_decls", len({n for p in pkg["packages"] for n in p["dependencies"]}) == 34 and len(decls) == 51, f"unique={len({n for p in pkg['packages'] for n in p['dependencies']})} decls={len(decls)}")
    check("package_status_split", {k: sum(1 for d in decls if d["usage_status"] == k) for k in ("used_in_source", "build_tool_or_peer", "declared_unused_direct")} == {"used_in_source": 28, "build_tool_or_peer": 21, "declared_unused_direct": 2})
    check("lockfile_656_snapshots", pkg["workspace"]["lockfile_package_snapshot_entries"] == 656 and pkg["workspace"]["lockfile_lines"] == 6218)
    check("package_client_contracts_unused", pkg["packages"][0]["dependencies"]["@insurance/contracts"]["usage_status"] == "declared_unused_direct")
    check("package_admin_lucide_unused", pkg["packages"][1]["dependencies"]["lucide-react"]["usage_status"] == "declared_unused_direct")
    css = load(EV / "css-analysis.json")
    rcss = css["reference_css"]
    check("css_reference_hash_size", rcss["bytes"] == 138076 and rcss["sha256"] == "e8c40cf280ef3f1d78ae47872241b00d13c63113a04433184875895f979bea21")
    check("css_reference_tokens", len(rcss["class_tokens"]) == 966 and rcss["custom_properties_count"] == 125 and len(rcss["keyframes"]) == 36 and rcss["keyframes_occurrences"] == 37 and len(rcss["media_queries"]) == 16 and rcss["media_query_occurrences"] == 41, str({k: rcss[k] for k in ("custom_properties_count", "keyframes_occurrences", "media_query_occurrences")}))
    comp = css["current_client_css_comparison"]
    check("css_current_coverage", comp["reference_class_tokens_present_in_current"] == 966 and comp["missing_reference_class_tokens"] == [] and comp["shared_custom_property_names"] == 125 and comp["missing_custom_property_names"] == [] and comp["shared_keyframes"] == 36 and comp["missing_reference_keyframes"] == [], str({k: comp[k] for k in ("reference_class_tokens_present_in_current", "shared_custom_property_names", "shared_keyframes")}))
    check("css_keyframe_arithmetic_corrected", comp.get("extra_current_keyframe_names") == ["taam-loader-bar", "taam-spin"] and comp.get("extra_current_keyframe_occurrence_count") == 3 and comp.get("extra_current_keyframe_occurrences_by_name") == {"pulse": 1, "taam-spin": 1, "taam-loader-bar": 1} and rcss.get("keyframe_duplicate_names") == {"spin": 2} and comp["current_client_css"].get("keyframe_duplicate_names") == {"pulse": 2, "spin": 2}, str(comp.get("extra_current_keyframe_occurrences_by_name")))
    check("css_admin_reference_mismatch", css["admin_css_comparison"]["identical_admin_reference_to_tamencar_vipsa2_css"] is False and css["admin_css_comparison"]["identical_admin_reference_to_hellopeloha_decompiled"] is True)
    strings = load(EV / "reference-string-analysis.json")
    check("strings_11126_358", strings["decoded_string_count"] == 11126 and strings["arabic_string_count"] == 358 and strings["endpoint_like_strings"] == ["/socket.io"], str({k: strings[k] for k in ("decoded_string_count", "arabic_string_count", "endpoint_like_strings")}))
    snap = load(EV / "runtime-snapshot-consistency.json")
    check("snapshot_consistency_evidence", snap["counts"] == {"index_defined_slots": 937, "full_captured_slots": 590, "legacy_values_slots": 590, "legacy_ids_equal_full_captured_ids": True, "full_metadata_only_slots": 347, "slots_with_index_key_not_in_captured_json": 91, "slots_with_captured_key_count_below_index_key_count": 89, "slots_with_hidden_or_omitted_index_key": 89, "type_representation_difference_slots": 26, "path_key_conflict_slots": 2}, str(snap["counts"]))
    check("snapshot_conflict_causes_unknown", "Unknown" in snap["key_list_conflicts"]["cause"] and all(x["cause"] == "Unknown" for x in snap["key_list_conflicts"]["path_set_conflicts"]) and snap["omitted_index_keys_in_captured_json"]["by_key"] == {"$$typeof": 88, "nonce": 1})
    dep_audit = load(EV / "dependency-security-audit.json")
    check("dependency_audit_evidence", dep_audit["advisory_count"] == 73 and dep_audit["severity_counts"] == {"moderate": 37, "critical": 8, "high": 24, "low": 4} and "Not Verified" in dep_audit["status"] and "Not applied" in dep_audit["remediation_status"], str(dep_audit["severity_counts"]))
    consistency = load(EV / "phase1-consistency-verification.json")
    check("phase1_closeout_consistency_pass", consistency["overall_status"] == "PASS" and consistency["checks_failed"] == 0 and consistency["checks_total"] >= 45, f"{consistency['checks_passed']}/{consistency['checks_total']}")

    # --- Docs completeness and links
    for fname in ["package-analysis.md", "runtime-module-inventory.md", "asset-manifest.json"]:
        p = DOCS / fname
        check(f"required_file_{fname}", p.exists() and p.stat().st_size > 1000, f"bytes={p.stat().st_size if p.exists() else 0}")
    runtime_md = (DOCS / "runtime-module-inventory.md").read_text(encoding="utf-8")
    table_rows = [ln for ln in runtime_md.splitlines() if ln.startswith("| ") and ln.split("|")[1].strip().isdigit()]
    # Appendix rows have 9 columns; exclude any other numeric-leading table rows by requiring 9 pipes.
    appendix_rows = [ln for ln in table_rows if ln.count("|") == 10]
    check("runtime_doc_appendix_971_rows", len(appendix_rows) == 971, f"rows={len(appendix_rows)}")
    check("runtime_doc_first_last_slots", any(ln.startswith("| 0 |") for ln in appendix_rows) and any(ln.startswith("| 970 |") for ln in appendix_rows))
    check("runtime_doc_has_conflict_and_truncation_notes", "index_keys_conflict" in runtime_md and "3/598" not in runtime_md and "B.1 Truncated" in runtime_md and "B.2 Captured" in runtime_md)
    pkg_md = (DOCS / "package-analysis.md").read_text(encoding="utf-8")
    check("package_doc_no_placeholders", "2,322?" not in pkg_md and "TBD" not in pkg_md and "Pending" not in pkg_md)
    check("phase1_closeout_docs_consistency", "2 extra unique keyframes" in pkg_md and "3 extra definition blocks" in pkg_md and "73 advisories" in pkg_md and "4 low / 37 moderate / 24 high / 8 critical" in pkg_md and "runtime-snapshot-consistency.json" in runtime_md and "not claimed as understood" in runtime_md and "likely cause" not in runtime_md and "Phase 1 closeout" in (DOCS / "final-audit-report.md").read_text(encoding="utf-8") and "Phase 1 closeout" in (DOCS / "test-evidence.md").read_text(encoding="utf-8"), "closeout docs assertions")
    # Check referenced event evidence files exist
    for fname in ["package-dependency-analysis.json", "css-analysis.json", "reference-string-analysis.json", "runtime-module-summary.json", "runtime-slots-analysis.json", "runtime-exports-937.json", "asset-manifest-summary.json", "asset-usage-summary.json"]:
        check(f"evidence_{fname}", (EV / fname).exists() and (EV / fname).stat().st_size > 100)

    # --- Reference archive bundle hashes unchanged
    expected_ref_hashes = {
        "index.html": "b3578afd892225fee3e180a2fe26271577fb637e5ccbc742c2350bd40aeb5de0",
        "index-B6ijBjLX.js": "703d97fefed68b125f2a84caf20a46cc0c20c0be0f801414671629e4e860ea6e",
        "index-22_yRkXo.css": "e8c40cf280ef3f1d78ae47872241b00d13c63113a04433184875895f979bea21",
    }
    for fn, h in expected_ref_hashes.items():
        check(f"reference_hash_{fn}", sha(ARCHIVE / fn) == h)

    # --- Git scope: no modifications to apps/packages/reference
    status = subprocess.run(["git", "status", "--porcelain=v1"], cwd=ROOT, capture_output=True, text=True, check=True).stdout.splitlines()
    changed = [ln[3:] for ln in status]
    forbidden = [p for p in changed if p.startswith(("apps/", "packages/", "reference/")) or p in ("pnpm-lock.yaml", "package.json")]
    check("git_no_app_package_reference_changes", not forbidden, str(forbidden))

    result = {
        "generated": __import__("datetime").datetime.now(__import__("datetime").timezone.utc).isoformat(),
        "phase": "Phase 1 — Package, Bundle & Runtime Reverse Engineering",
        "checks_total": len(checks),
        "checks_passed": sum(1 for c in checks if c["passed"]),
        "checks_failed": sum(1 for c in checks if not c["passed"]),
        "overall_status": "PASS" if not errors else "FAIL",
        "errors": errors,
        "checks": checks,
    }
    EV.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n")
    print(json.dumps({k: result[k] for k in ("phase", "checks_total", "checks_passed", "checks_failed", "overall_status", "errors")}, ensure_ascii=False, indent=2))
    return 0 if not errors else 1


if __name__ == "__main__":
    sys.exit(main())
