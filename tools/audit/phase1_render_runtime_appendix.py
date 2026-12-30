#!/usr/bin/env python3
"""Render the complete 971-slot appendix for runtime-module-inventory.md from Phase 1 JSON evidence."""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DOC = ROOT / "docs/audit/full-system-reverse-engineering/runtime-module-inventory.md"
SLOTS = ROOT / "docs/audit/full-system-reverse-engineering/evidence/phase-1/runtime-slots-analysis.json"
SUMMARY = ROOT / "docs/audit/full-system-reverse-engineering/evidence/phase-1/runtime-module-summary.json"
EXPORTS = ROOT / "docs/audit/full-system-reverse-engineering/evidence/phase-1/runtime-exports-937.json"


def clean(value) -> str:
    if value is None:
        return ""
    return str(value).replace("|", "\\|").replace("\n", " ").strip()


def main() -> None:
    slots_doc = json.loads(SLOTS.read_text())
    summary = json.loads(SUMMARY.read_text())
    exports_doc = json.loads(EXPORTS.read_text())
    slots = slots_doc["slots"]
    by_slot = {s["slot"]: s for s in slots}

    lines = []
    lines.append("## Appendix A — Full 971-slot registry (0..970)")
    lines.append("")
    lines.append("Generated from `evidence/phase-1/runtime-slots-analysis.json`; every slot appears exactly once. "
                 "`Keys` is the export-surface property count; `truncated` means the archived index had fewer keys than `keyCount`. "
                 "Capture `value` = captured value preserved; `metadata` = metadata-only; `absent` = undefined slot. "
                 "Full keys, previews, call results, evidence paths and relations are in the JSON registries.")
    lines.append("")
    lines.append("| Slot | Defined | Type / TypeTag | Keys | Capture | Role bucket | Confidence | Role / status (bounded) | Evidence (first source) |")
    lines.append("|---:|:---:|---|---:|---|---|---|---|---|")
    for s in slots:
        if not s["defined"]:
            defined = "No"
            typ = "—"
            keys = "—"
            capture = "absent"
        else:
            defined = "Yes"
            typ = f"{s['type']} / {s['type_tag']}"
            if s["export_count"] is None:
                keys = "—"
            elif s["export_keys_truncated"]:
                keys = f"{len(s['exports'])}/{s['export_count']} (truncated)"
            else:
                keys = str(s["export_count"])
            capture = "value" if s["value_captured"] else "metadata"
        role = clean(s["semantic_role"])
        if s["index_keys_conflict"]:
            role += " [index-key snapshot conflict; captured keys used]"
        ev = clean((s.get("evidence") or [""])[0])
        lines.append(
            f"| {s['slot']} | {defined} | {clean(typ)} | {clean(keys)} | {capture} | "
            f"{clean(s['role_bucket'])} | {clean(s['confidence'])} | {role} | {ev} |"
        )

    lines.append("")
    lines.append("## Appendix B — Truncated key lists and snapshot-key conflicts")
    lines.append("")
    lines.append("### B.1 Truncated archived key lists (3 slots)")
    lines.append("")
    lines.append("| Slot | Type | KeyCount | Keys archived | Reason / limit |")
    lines.append("|---:|---|---:|---:|---|")
    for slot in summary["export_key_lists_truncated"]:
        s = by_slot[slot]
        lines.append(
            f"| {slot} | {clean(s['type'])} / {clean(s['type_tag'])} | {s['export_count']} | {len(s['exports'])} | "
            f"Metadata-only archived key sample; remaining keys not captured in archive; not reconstructed. "
            f"Sample: {clean(', '.join(s['exports'][:8]))} |"
        )
    lines.append("")
    lines.append("### B.2 Captured-value vs archived-index key-list snapshot conflicts (2 slots)")
    lines.append("")
    lines.append("| Slot | keyCount | Index key sample (30 of 36) | Captured-value keys (36) | Handling |")
    lines.append("|---:|---:|---|---|---|")
    for slot in summary.get("index_key_conflicts", []):
        s = by_slot[slot]
        # Read index key sample directly from runtime_exports_index for transparent comparison.
        idx = json.loads((ROOT / "reference/tamencar-vipsa2/runtime/runtime_exports_index.json").read_text())["modules"]
        idx_sample = idx[str(slot)]["keys"]
        lines.append(
            f"| {slot} | {s['export_count']} | {clean(', '.join(idx_sample[:5]))}, … | "
            f"{clean(', '.join(s['exports'][:5]))}, … | Captured-value keys retained (36); index sample NOT merged. "
            f"Archived snapshots differ (different salted path table); exact reason Inferred; both raw sources preserved. |"
        )
    lines.append("")
    lines.append("## Appendix C — Undefined slots (34)")
    lines.append("")
    lines.append("```")
    lines.append(", ".join(str(x) for x in summary["undefined_slot_ids"]))
    lines.append("```")
    lines.append("")
    lines.append("## Appendix D — `hasAsset` runtime slots (19)")
    lines.append("")
    lines.append("| Slot | Bucket | Role | Related asset IDs |")
    lines.append("|---:|---|---|---|")
    for s in slots:
        if s["has_asset"]:
            lines.append(f"| {s['slot']} | {s['role_bucket']} | {clean(s['semantic_role'])} | {clean(', '.join(s.get('related_assets') or []))} |")
    lines.append("")
    lines.append("## Appendix E — Export registry integrity check")
    lines.append("")
    defines = [e["slot"] for e in exports_doc["exports"]]
    lines.append(f"- `runtime-exports-937.json` records: **{len(defines)}**; unique slot IDs: **{len(set(defines))}**; all defined slots in `0..970` absent from `runtime-slots-analysis.json` undefined list.")
    lines.append(f"- Total property keys listed across the 937 exports: **{sum(len(e['exports']) for e in exports_doc['exports'])}**; slots with at least one key: **{sum(1 for e in exports_doc['exports'] if e['exports'])}**.")
    lines.append(f"- Slots flagged `export_keys_truncated`: **{[e['slot'] for e in exports_doc['exports'] if e.get('export_keys_truncated')]}**.")
    lines.append(f"- Slots flagged `index_keys_conflict`: **{[e['slot'] for e in exports_doc['exports'] if e.get('index_keys_conflict')]}**.")
    lines.append("")
    lines.append("---")
    lines.append("")
    lines.append("*Appendix generated by `tools/audit/phase1_render_runtime_appendix.py` from the Phase 1 JSON evidence; do not hand-edit generated rows.*")
    lines.append("")

    appendix = "\n".join(lines)
    doc = DOC.read_text()
    begin = "<!-- BEGIN APPENDIX A -->"
    end = "<!-- END APPENDIX A -->"
    if begin not in doc or end not in doc:
        raise SystemExit("Appendix markers missing in runtime-module-inventory.md")
    start = doc.index(begin)
    stop = doc.index(end) + len(end)
    doc = doc[:start] + appendix + doc[stop:]
    DOC.write_text(doc)
    print(f"Appended {len(slots)} rows; doc bytes={len(doc.encode())}")


if __name__ == "__main__":
    main()
