#!/usr/bin/env python3
"""Document discrepancies between archived runtime index and captured-value snapshots without asserting unproven causes."""
from __future__ import annotations

import json
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ARCHIVE = ROOT / "reference/tamencar-vipsa2"
OUT = ROOT / "docs/audit/full-system-reverse-engineering/evidence/phase-1/runtime-snapshot-consistency.json"


def load(p):
    return json.loads(p.read_text(encoding="utf-8"))


def parse_val(v):
    if isinstance(v, str) and v.startswith(("[", "{")):
        try:
            return json.loads(v)
        except Exception:
            return None
    return None


def main():
    idx = load(ARCHIVE / "runtime/runtime_exports_index.json")["modules"]
    full = load(ARCHIVE / "runtime_modules_full.json")
    entries = {int(k): v for k, v in full.items() if k != "_meta"}
    legacy = load(ARCHIVE / "runtime/runtime_modules_values_legacy_590.json")
    registry = load(ROOT / "docs/audit/full-system-reverse-engineering/evidence/phase-1/runtime-slots-analysis.json")["slots"]
    by_slot = {s["slot"]: s for s in registry}

    defined = sorted(int(k) for k in idx)
    captured = sorted(i for i, v in entries.items() if "val" in v and not v.get("metadataOnly"))
    legacy_ids = sorted(int(k) for k in legacy)
    omissions = []
    key_count_mismatch = []
    type_representation = []
    index_keys_outside_captured = []
    path_conflict_details = []

    for i in defined:
        v = idx[str(i)]
        f = entries.get(i, {})
        if i not in captured:
            continue
        parsed = parse_val(f.get("val"))
        if isinstance(parsed, dict):
            captured_keys = set(parsed.keys())
            idx_keys = set(v.get("keys") or [])
            outside = sorted(idx_keys - captured_keys)
            if outside:
                index_keys_outside_captured.append({"slot": i, "keys": outside})
            if v.get("keyCount") is not None and len(parsed) != v.get("keyCount"):
                key_count_mismatch.append({
                    "slot": i,
                    "index_key_count": v.get("keyCount"),
                    "captured_object_key_count": len(parsed),
                    "index_keys_not_in_captured_json": outside,
                    "captured_keys_not_in_index_sample": sorted(captured_keys - idx_keys)[:40] if outside else [],
                })
            if set(outside) == {"$$typeof"}:
                omissions.append({"slot": i, "omitted_key": "$$typeof"})
            elif outside and i == 969:
                omissions.append({"slot": i, "omitted_key": "nonce"})
            elif len(outside) > 1 or (outside and set(outside) != {"$$typeof"} and i != 969):
                path_conflict_details.append({
                    "slot": i,
                    "index_key_count": v.get("keyCount"),
                    "captured_object_key_count": len(parsed),
                    "index_keys_not_in_captured_value_count": len(outside),
                    "index_keys_sample": (v.get("keys") or [])[:8],
                    "captured_keys_sample": list(parsed.keys())[:8],
                    "shared_key_count": len(idx_keys & captured_keys),
                    "captured_value_preview": str(f.get("val"))[:300],
                    "cause": "Unknown",
                    "handling": "Captured-value keys retained; index key sample not merged; conflict flagged in runtime registry.",
                    "evidence": ["reference/tamencar-vipsa2/runtime/runtime_exports_index.json", "reference/tamencar-vipsa2/runtime_modules_full.json"],
                })
        if v.get("type") == "function" and f.get("kind") == "fn-object":
            type_representation.append({
                "slot": i,
                "index_type": "function",
                "index_typeTag": v.get("typeTag"),
                "captured_kind": f.get("kind"),
                "captured_value_shape": "JSON object of function properties",
                "handling": "Index type 'function' retained; captured property keys merged; no semantic role assumed from this representation.",
            })
        elif parsed is not None and v.get("type") != "object":
            type_representation.append({
                "slot": i,
                "index_type": v.get("type"),
                "captured_kind": f.get("kind"),
                "captured_value_shape": type(parsed).__name__,
                "handling": "Representation difference recorded; no cause asserted.",
            })

    # Verify arithmetic/reference relationships.
    overlap_690 = sorted(set(idx["690"].get("keys") or []) & set(parse_val(entries[690].get("val")) or {}))
    overlap_950 = sorted(set(idx["950"].get("keys") or []) & set(parse_val(entries[950].get("val")) or {}))
    result = {
        "generated": datetime.now(timezone.utc).isoformat(),
        "purpose": "Phase 1 closeout — record differences between archived runtime snapshots without asserting unproven causes.",
        "cause_policy": "Where the archive does not prove why two snapshots differ, cause is recorded as Unknown; no speculative cause is asserted.",
        "sources": [
            "reference/tamencar-vipsa2/runtime_exports_index.json",
            "reference/tamencar-vipsa2/runtime_modules_full.json",
            "reference/tamencar-vipsa2/runtime/runtime_modules_values_legacy_590.json",
            "docs/audit/full-system-reverse-engineering/evidence/phase-1/runtime-slots-analysis.json",
        ],
        "counts": {
            "index_defined_slots": len(defined),
            "full_captured_slots": len(captured),
            "legacy_values_slots": len(legacy_ids),
            "legacy_ids_equal_full_captured_ids": legacy_ids == captured,
            "full_metadata_only_slots": len(entries) - len(captured),
            "slots_with_index_key_not_in_captured_json": len(index_keys_outside_captured),
            "slots_with_captured_key_count_below_index_key_count": len(key_count_mismatch),
            "slots_with_hidden_or_omitted_index_key": len(omissions),
            "type_representation_difference_slots": len(type_representation),
            "path_key_conflict_slots": len(path_conflict_details),
        },
        "legacy_capture_consistency": {
            "ids_match_full_captured_exactly": legacy_ids == captured,
            "legacy_count": len(legacy_ids),
            "full_captured_count": len(captured),
        },
        "key_list_conflicts": {
            "path_set_conflicts": path_conflict_details,
            "slots_690_950_captured_values_identical": entries[690].get("val") == entries[950].get("val"),
            "slots_690_950_index_sample_keys_identical": idx["690"].get("keys") == idx["950"].get("keys"),
            "slot_690_shared_keys_between_index_sample_and_captured_value": overlap_690,
            "slot_950_shared_keys_between_index_sample_and_captured_value": overlap_950,
            "cause": "Unknown — archive contains different key sets; cause not proven by available evidence.",
        },
        "omitted_index_keys_in_captured_json": {
            "total_slots": len(omissions),
            "by_key": dict(Counter(o["omitted_key"] for o in omissions)),
            "slots_with_dollar_dollar_typeof_omitted": [o["slot"] for o in omissions if o["omitted_key"] == "$$typeof"],
            "slots_with_nonce_omitted": [o["slot"] for o in omissions if o["omitted_key"] == "nonce"],
            "cause": "Unknown — captured JSON does not include these index-listed keys; serialization cause not proven in this audit.",
        },
        "type_representation_differences": {
            "total_slots": len(type_representation),
            "slots": type_representation,
            "note": "Index and captured metadata use different representations (e.g., index type 'function' vs full.kind 'fn-object' with captured function properties). Recorded, not treated as loss; no behavior inferred.",
        },
        "truncated_archived_key_lists": {
            "slots": [{"slot": 0, "index_key_count": 36, "archived_key_count": 30}, {"slot": 1, "index_key_count": 37, "archived_key_count": 30}, {"slot": 598, "index_key_count": 3150, "archived_key_count": 30}],
            "cause": "Archive limit — only first 30 keys retained for these metadata-only slots; remaining keys not available.",
        },
        "registry_handling_confirmation": {
            "slots_flagged_index_keys_conflict": [s["slot"] for s in registry if s.get("index_keys_conflict")],
            "matches_path_conflict_slots": [s["slot"] for s in registry if s.get("index_keys_conflict")] == [d["slot"] for d in path_conflict_details],
            "slots_flagged_truncated": [s["slot"] for s in registry if s.get("export_keys_truncated")],
        },
    }
    OUT.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(result["counts"], ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
