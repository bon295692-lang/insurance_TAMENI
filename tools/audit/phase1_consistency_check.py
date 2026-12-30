#!/usr/bin/env python3
"""Phase 1 closeout consistency verifier: arithmetic, docs claims, snapshot conflicts, dependency audit and scope."""
from __future__ import annotations

import hashlib
import json
import subprocess
import sys
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DOCS = ROOT / "docs/audit/full-system-reverse-engineering"
EV = DOCS / "evidence/phase-1"
OUT = EV / "phase1-consistency-verification.json"


def load(p: Path):
    return json.loads(p.read_text(encoding="utf-8"))


def sha(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def main() -> int:
    checks = []
    errors = []

    def check(name, cond, detail=""):
        checks.append({"name": name, "passed": bool(cond), "detail": str(detail)})
        if not cond:
            errors.append(f"{name}: {detail}")

    # 1) Packages / lockfile
    pkg = load(EV / "package-dependency-analysis.json")
    decls = [d for p in pkg["packages"] for d in p["dependencies"].values()]
    unique_deps = {n for p in pkg["packages"] for n in p["dependencies"]}
    check("pkg_4_packages", len(pkg["packages"]) == 4)
    check("pkg_34_unique_51_declarations", len(unique_deps) == 34 and len(decls) == 51, f"{len(unique_deps)}/{len(decls)}")
    st = Counter(d["usage_status"] for d in decls)
    check("pkg_status_28_21_2", st == {"used_in_source": 28, "build_tool_or_peer": 21, "declared_unused_direct": 2}, dict(st))
    check("pkg_lock_656_6218", pkg["workspace"]["lockfile_package_snapshot_entries"] == 656 and pkg["workspace"]["lockfile_lines"] == 6218)
    check("pkg_declared_counts_12_14_21_4", [p["declared_dependency_count"] for p in pkg["packages"]] == [12, 14, 21, 4])

    # 2) CSS arithmetic + keyframes
    css = load(EV / "css-analysis.json")
    rc = css["reference_css"]
    cur = css["current_client_css_comparison"]["current_client_css"]
    comp = css["current_client_css_comparison"]
    check("css_ref_bytes_hash", rc["bytes"] == 138076 and rc["sha256"] == "e8c40cf280ef3f1d78ae47872241b00d13c63113a04433184875895f979bea21")
    check("css_ref_counts", len(rc["class_tokens"]) == 966 and rc["custom_properties_count"] == 125 and len(rc["keyframes"]) == 36 and rc["keyframes_occurrences"] == 37 and len(rc["media_queries"]) == 16 and rc["media_query_occurrences"] == 41, "ref counts")
    check("css_cur_counts", cur["bytes"] == 235143 and len(cur["class_tokens"]) == 1147 and cur["custom_properties_count"] == 128 and len(cur["keyframes"]) == 38 and cur["keyframes_occurrences"] == 40, "current counts")
    check("css_duplicates", rc["keyframe_duplicate_names"] == {"spin": 2} and cur["keyframe_duplicate_names"] == {"pulse": 2, "spin": 2}, f"ref={rc['keyframe_duplicate_names']} cur={cur['keyframe_duplicate_names']}")
    check("css_ref_coverage", comp["reference_class_tokens_present_in_current"] == 966 and comp["missing_reference_class_tokens"] == [] and comp["shared_custom_property_names"] == 125 and comp["missing_custom_property_names"] == [] and comp["shared_keyframes"] == 36 and comp["missing_reference_keyframes"] == [])
    check("css_extra_classes_181", comp["current_extra_class_tokens"] == 181)
    check("css_extra_keyframes_2_unique_3_blocks", comp["extra_current_keyframe_names"] == ["taam-loader-bar", "taam-spin"] and comp["extra_current_keyframe_occurrence_count"] == 3 and comp["extra_current_keyframe_occurrences_by_name"] == {"pulse": 1, "taam-spin": 1, "taam-loader-bar": 1} and comp["missing_reference_keyframe_occurrences_by_name"] == {}, f"{comp['extra_current_keyframe_names']} {comp['extra_current_keyframe_occurrence_count']}")
    check("css_admin_identity", css["admin_css_comparison"]["identical_admin_reference_to_helopeloha_decompiled"] if False else css["admin_css_comparison"]["identical_admin_reference_to_hellopeloha_decompiled"] is True and css["admin_css_comparison"]["identical_admin_reference_to_tamencar_vipsa2_css"] is False)

    # 3) Runtime arithmetic
    rsum = load(EV / "runtime-module-summary.json")
    slots = load(EV / "runtime-slots-analysis.json")["slots"]
    exports = load(EV / "runtime-exports-937.json")["exports"]
    check("runtime_slots", len(slots) == 971 and len({s['slot'] for s in slots}) == 971 and rsum["defined_slots"] == 937 and rsum["undefined_slots"] == 34)
    check("runtime_capture_metadata", rsum["value_captured_count"] == 590 and rsum["metadata_only_count"] == 347)
    check("runtime_semantic", rsum["semantic_status_counts"] == {"role_confirmed": 162, "export_surface_documented_semantic_unknown": 741, "role_inferred": 34, "undefined": 34})
    unk = [s for s in slots if s["semantic_status"] == "export_surface_documented_semantic_unknown"]
    check("runtime_unknown_741_313_428", len(unk) == 741 and sum(1 for s in unk if s["metadata_only"]) == 313 and sum(1 for s in unk if s["value_captured"]) == 428)
    check("runtime_buckets_sum", sum(rsum["role_bucket_counts"].values()) == 971 and len(rsum["role_bucket_counts"]) == 15)
    check("runtime_exports", len(exports) == 937 and len({e['slot'] for e in exports}) == 937 and sum(len(e['exports']) for e in exports) == 3640 and sum(1 for e in exports if e['exports']) == 414)
    check("runtime_truncated_conflicts", rsum["export_key_lists_truncated"] == [0, 1, 598] and rsum["index_key_conflicts"] == [690, 950])
    check("runtime_known_relations", len(rsum["has_asset_slots"]) == 19 and rsum["type_counts_defined"] == {"object": 445, "function": 305, "string": 111, "number": 45, "boolean": 25, "symbol": 6})

    # 4) Snapshot consistency
    snap = load(EV / "runtime-snapshot-consistency.json")
    check("snapshot_counts", snap["counts"]["index_defined_slots"] == 937 and snap["counts"]["full_captured_slots"] == 590 and snap["counts"]["legacy_values_slots"] == 590 and snap["counts"]["legacy_ids_equal_full_captured_ids"] is True and snap["counts"]["full_metadata_only_slots"] == 347)
    check("snapshot_conflicts_91_2_89_26", snap["counts"]["slots_with_index_key_not_in_captured_json"] == 91 and snap["counts"]["path_key_conflict_slots"] == 2 and snap["counts"]["slots_with_hidden_or_omitted_index_key"] == 89 and snap["counts"]["type_representation_difference_slots"] == 26, json.dumps(snap["counts"]))
    check("snapshot_omitted_keys_88_typeof_1_nonce", snap["omitted_index_keys_in_captured_json"]["by_key"] == {"$$typeof": 88, "nonce": 1} and len(snap["omitted_index_keys_in_captured_json"]["slots_with_dollar_dollar_typeof_omitted"]) == 88 and snap["omitted_index_keys_in_captured_json"]["slots_with_nonce_omitted"] == [969], str(snap["omitted_index_keys_in_captured_json"]["by_key"]))
    check("snapshot_path_conflicts_690_950_cause_unknown", [x["slot"] for x in snap["key_list_conflicts"]["path_set_conflicts"]] == [690, 950] and snap["key_list_conflicts"]["slots_690_950_captured_values_identical"] is True and snap["key_list_conflicts"]["slots_690_950_index_sample_keys_identical"] is True and "Unknown" in snap["key_list_conflicts"]["cause"] and all(x["cause"] == "Unknown" for x in snap["key_list_conflicts"]["path_set_conflicts"]))
    check("snapshot_registry_flags_match", snap["registry_handling_confirmation"]["matches_path_conflict_slots"] is True and snap["registry_handling_confirmation"]["slots_flagged_index_keys_conflict"] == [690, 950] and snap["registry_handling_confirmation"]["slots_flagged_truncated"] == [0, 1, 598])

    # 5) Assets
    manifest = load(DOCS / "asset-manifest.json")
    assets = manifest["assets"]
    cats = Counter(a["category"] for a in assets)
    statuses = Counter(a["status"] for a in assets)
    check("assets_545", len(assets) == 545 == manifest["summary"]["assets_records_total"] and len({a["asset_id"] for a in assets}) == 545 and len({a["local_path"] for a in assets}) == 545)
    check("assets_statuses", dict(statuses) == {"Original": 249, "Reconstructed": 14, "Derived": 282}, dict(statuses))
    check("assets_categories", cats == {"legacy_asset": 122, "root_asset": 4, "program_html": 1, "bundle_js": 1, "bundle_css": 1, "derived_code": 1, "font_file": 40, "font_stylesheet": 4, "external_resource": 21, "inline_svg": 61, "inline_data_uri": 8, "dom_snapshot": 198, "dom_metadata": 4, "audit_artifact": 63, "runtime_derived": 3, "metadata_derived": 13})
    check("assets_legacy_missing", len([a for a in assets if a["category"] == "legacy_asset"]) == 122 and sum(1 for a in assets if a["category"] == "legacy_asset" and a["status"] == "Original") == 110 and sum(1 for a in assets if a["category"] == "legacy_asset" and a["status"] == "Reconstructed") == 12 and len(manifest["missing_originals"]) == 13)
    check("assets_hashes_mirror", manifest["summary"]["hash_mismatches_vs_recorded"] == [] and manifest["summary"]["public_mirror_original_hash_matches"] == 110 and manifest["summary"]["font_faces"] == 75)

    # 6) Strings
    strings = load(EV / "reference-string-analysis.json")
    check("strings_counts", strings["decoded_string_count"] == 11126 and strings["arabic_string_count"] == 358 and strings["endpoint_like_strings"] == ["/socket.io"])

    # 7) Dependency security audit
    dep = load(EV / "dependency-security-audit.json")
    sev_sum = sum(dep["severity_counts"].values())
    check("dep_audit_counts", dep["advisory_count"] == 73 and sev_sum == 73 and dep["severity_counts"] == {"moderate": 37, "critical": 8, "high": 24, "low": 4}, f"n={dep['advisory_count']} sev={dep['severity_counts']}")
    check("dep_audit_snapshot_locked", dep["post_audit_integrity"]["lockfile_modified"] is False and dep["post_audit_integrity"]["pnpm_lock_sha256"] == sha(ROOT / "pnpm-lock.yaml") and dep["post_audit_integrity"]["package_json_sha256"] == sha(ROOT / "package.json"))
    check("dep_audit_not_remediated", "Not applied" in dep["remediation_status"] and "Not Verified" in dep["status"] and dep["command"] == "pnpm audit --json")

    # 8) Documentation arithmetic/claims consistency
    pkg_md = (DOCS / "package-analysis.md").read_text(encoding="utf-8")
    run_md = (DOCS / "runtime-module-inventory.md").read_text(encoding="utf-8")
    final_md = (DOCS / "final-audit-report.md").read_text(encoding="utf-8")
    test_md = (DOCS / "test-evidence.md").read_text(encoding="utf-8")
    check("doc_keyframes_corrected", "2 extra unique keyframes" in pkg_md and "3 extra definition blocks" in pkg_md and "taam-loader-bar" in pkg_md and "taam-spin" in pkg_md and "second `pulse`" in pkg_md and "3 extra keyframes" not in pkg_md)
    check("doc_no_stale_arithmetic", all(tok not in pkg_md + final_md for tok in ["3,698", "401 defined slots", "156 defined slots", "118 custom", "2,322?", "13 JSON", "TBD"]))
    check("doc_runtime_counts_present", all(tok in run_md for tok in ["3,640", "414 defined slots", "523", "162", "34", "741", "313", "428"]) and "not claimed as understood" in run_md)
    check("doc_runtime_no_speculation", all(tok not in run_md for tok in ["likely cause", "salt is stored", "different salted path table"]))
    check("doc_snapshot_counts_documented", "91" in run_md and "690" in run_md and "950" in run_md and "Unknown" in run_md and "runtime-snapshot-consistency.json" in run_md)
    check("doc_dependency_audit_documented", "73 advisories" in pkg_md and "4 low / 37 moderate / 24 high / 8 critical" in pkg_md and "Not Verified" in pkg_md and "dependency-security-audit.json" in pkg_md and "dependency-security-audit.json" in final_md)
    check("doc_phase1_closeout_present", "Phase 1 closeout" in final_md and "Phase 1 closeout" in test_md)
    # 971 appendix rows
    rows = [ln for ln in run_md.splitlines() if ln.startswith("| ") and ln.count("|") == 10 and ln.split("|")[1].strip().isdigit()]
    check("runtime_appendix_971_rows", len(rows) == 971, len(rows))

    # 9) Scope and reference integrity
    status = subprocess.run(["git", "status", "--porcelain=v1"], cwd=ROOT, capture_output=True, text=True, check=True).stdout.splitlines()
    changed = [ln[3:] for ln in status]
    forbidden = [p for p in changed if p.startswith(("apps/", "packages/", "reference/")) or p in ("pnpm-lock.yaml", "package.json")]
    check("scope_no_app_or_reference_changes", not forbidden, str(forbidden))
    expected_ref = {
        "index.html": "b3578afd892225fee3e180a2fe26271577fb637e5ccbc742c2350bd40aeb5de0",
        "index-B6ijBjLX.js": "703d97fefed68b125f2a84caf20a46cc0c20c0be0f801414671629e4e860ea6e",
        "index-22_yRkXo.css": "e8c40cf280ef3f1d78ae47872241b00d13c63113a04433184875895f979bea21",
    }
    check("reference_hashes_unchanged", all(sha(ROOT / "reference/tamencar-vipsa2" / fn) == h for fn, h in expected_ref.items()))
    # hash evidence files for traceability
    evidence_hashes = {p.name: sha(p) for p in sorted(EV.glob("*.json"))}
    result = {
        "generated": datetime.now(timezone.utc).isoformat(),
        "phase": "Phase 1 closeout verification",
        "overall_status": "PASS" if not errors else "FAIL",
        "checks_total": len(checks),
        "checks_passed": sum(1 for c in checks if c["passed"]),
        "checks_failed": sum(1 for c in checks if not c["passed"]),
        "errors": errors,
        "checks": checks,
        "evidence_sha256_at_verification": evidence_hashes,
    }
    OUT.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n")
    print(json.dumps({k: result[k] for k in ("phase", "overall_status", "checks_total", "checks_passed", "checks_failed", "errors")}, ensure_ascii=False, indent=2))
    return 0 if not errors else 1


if __name__ == "__main__":
    sys.exit(main())
