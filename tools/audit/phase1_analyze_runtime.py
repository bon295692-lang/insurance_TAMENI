#!/usr/bin/env python3
"""Phase 1 runtime slot/export analyzer (audit-only, read-only on reference archive)."""
from __future__ import annotations

import base64
import hashlib
import json
import re
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ARCHIVE = ROOT / "reference/tamencar-vipsa2"
OUT_DIR = ROOT / "docs/audit/full-system-reverse-engineering/evidence/phase-1"
SLOTS_OUT = OUT_DIR / "runtime-slots-analysis.json"
SUMMARY_OUT = OUT_DIR / "runtime-module-summary.json"
EXPORTS_OUT = OUT_DIR / "runtime-exports-937.json"

MUI_PREFIX_RE = re.compile(r"Mui[A-Za-z0-9_]+")


def load(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def parse_val(full_entry: dict):
    if "val" not in full_entry:
        return None
    val = full_entry["val"]
    if isinstance(val, str) and val.startswith(("[", "{")):
        try:
            return json.loads(val)
        except Exception:
            return None
    return None


def data_uri_hashes(value: str):
    if not isinstance(value, str) or not value.startswith("data:"):
        return None
    try:
        header, payload = value.split(",", 1)
        is_b64 = ";base64" in header
        raw_bytes = value.encode("utf-8")
        decoded = base64.b64decode(payload) if is_b64 else __import__("urllib.parse").parse.unquote_to_bytes(payload)
        return {
            "sha256_raw": hashlib.sha256(raw_bytes).hexdigest(),
            "sha256_decoded": hashlib.sha256(decoded).hexdigest(),
            "decoded_bytes": len(decoded),
        }
    except Exception:
        return None


def main() -> None:
    full = load(ARCHIVE / "runtime_modules_full.json")
    meta = full.get("_meta", {})
    entries = {int(k): v for k, v in full.items() if k != "_meta"}
    idx = load(ARCHIVE / "runtime/runtime_exports_index.json")["modules"]
    manifest = load(ROOT / "docs/audit/full-system-reverse-engineering/asset-manifest.json")
    asset_by_original = {}
    for a in manifest["assets"]:
        if a.get("original_path"):
            asset_by_original[a["original_path"]] = a["asset_id"]
    inline_by_sha = {}
    for ir in manifest.get("inline_resources", []):
        for k in ("sha256", "sha256_raw", "sha256_decoded"):
            if ir.get(k):
                inline_by_sha[ir[k]] = ir["asset_id"]

    route_keys = []
    route_key_path = entries.get(684, {}).get("val")
    if route_key_path:
        try:
            route_keys = json.loads(route_key_path)
        except Exception:
            pass
    route_set = set(route_keys)

    slots = []
    undefined_ids = []
    counts = Counter()
    conf_counts = Counter()

    def add(slot, defined, full_entry, idx_entry):
        keys = (idx_entry or {}).get("keys") or []
        key_count = (idx_entry or {}).get("keyCount", len(keys))
        type_name = (idx_entry or {}).get("type")
        type_tag = (idx_entry or {}).get("typeTag")
        metadata_only = bool(full_entry.get("metadataOnly")) if full_entry else False
        value_captured = bool(full_entry and "val" in full_entry and not metadata_only)
        raw_val = full_entry.get("val") if value_captured else None
        parsed = parse_val(full_entry) if value_captured else None
        full_export_keys = list(keys)
        keys_complete = (key_count is None) or (len(keys) >= key_count)
        index_keys_conflict = False
        if value_captured and isinstance(parsed, dict):
            parsed_keys = list(parsed.keys())
            if key_count is not None and len(parsed_keys) >= key_count:
                # Captured value supplies a complete key set. Do not union index keys from a
                # potentially different evaluation snapshot (observed for route maps 690/950).
                full_export_keys = parsed_keys
                index_keys_conflict = bool(keys) and not set(keys).issubset(set(parsed_keys))
            else:
                merged_keys = list(keys)
                for k in parsed_keys:
                    if k not in merged_keys:
                        merged_keys.append(k)
                full_export_keys = merged_keys
            keys_complete = key_count is None or len(full_export_keys) >= key_count
        elif value_captured and isinstance(parsed, list):
            full_export_keys = [str(i) for i in range(len(parsed))]
            keys_complete = key_count is None or len(full_export_keys) >= key_count
        preview = (idx_entry or {}).get("preview") or (full_entry or {}).get("preview")
        if preview is None and isinstance(raw_val, str):
            preview = raw_val[:300]

        role = None
        confidence = "Unknown"
        evidence = []
        related_slots: list[int] = []
        related_routes: list[str] = []
        related_assets: list[str] = []
        related_services: list[str] = []
        export_surface_status = (
            "undefined" if idx_entry is None
            else "captured_value" if value_captured
            else "metadata_only"
        )

        if idx_entry is None:
            confidence = "Confirmed"
            role = "Undefined runtime export slot (no module/export captured at this numeric slot)"
            confidence = "Confirmed"
            evidence = ["runtime/runtime_exports_index.json: slot absent", "runtime_modules_full.json: slot absent"]
            semantic_status = "undefined"
        else:
            # Specific evidence-backed identifications.
            if slot == 0:
                role = "React 18.3.1 runtime API surface (React hook/element APIs; runtime metadata records version 18.3.1)"
                confidence = "Confirmed"
                related_slots = [1, 2]
                evidence = [
                    "runtime/runtime_exports_index.json slot 0 keys (createElement, useState, ...)",
                    "runtime_modules_full.json _meta.versions.react=18.3.1",
                    "bundle_inventory.json libraries_evidence",
                ]
            elif slot == 1:
                role = "ES module namespace wrapper around React API (keys mirror slot 0 plus default)"
                confidence = "Confirmed"
                related_slots = [0]
                evidence = ["runtime/runtime_exports_index.json slot 1 keys + typeTag [object Module]"]
            elif slot == 2:
                role = "ReactDOM 18.3.1-next-f1338f8080-20240426 runtime (captured value includes version and root/render APIs)"
                confidence = "Confirmed"
                related_slots = [0]
                evidence = ["runtime_modules_full.json slot 2 captured value version", "runtime_exports_index keys"]
            elif slot == 684 and route_set:
                role = "Reference route-key list (36 canonical route keys in order)"
                confidence = "Confirmed"
                related_routes = route_keys
                evidence = ["runtime_modules_full.json slot 684 captured value (36 strings)"]
            elif slot == 685:
                role = "Route path list (36 paths; legacy/alternate salted path table)"
                confidence = "Confirmed"
                evidence = ["runtime_modules_full.json slot 685 captured value (36 path strings)"]
            elif slot == 686 and parsed:
                role = "Route-key -> legacy salted path map (36 entries)"
                confidence = "Confirmed"
                related_routes = [k for k in parsed if k in route_set]
                evidence = ["runtime_modules_full.json slot 686 captured object keys"]
            elif slot == 687 and parsed:
                role = "Salted path -> numeric index map (36 keys, includes decoy alias entries)"
                confidence = "Confirmed"
                evidence = ["runtime_modules_full.json slot 687 captured object"]
            elif slot == 688:
                role = "LocalStorage route-salt key constant ('bcare_route_salt')"
                confidence = "Confirmed"
                evidence = ["runtime_modules_full.json slot 688 captured string", "bundle_inventory.json router_algorithm.salt_key"]
            elif slot == 689 and parsed:
                role = "Route-key -> salted path map (36 entries; current salt table)"
                confidence = "Confirmed"
                related_routes = [k for k in parsed if k in route_set]
                evidence = ["runtime_modules_full.json slot 689 captured object keys"]
            elif slot in (690, 950) and parsed:
                role = "Salted path -> route-key lookup map (36 entries)"
                confidence = "Confirmed"
                related_routes = [v for v in parsed.values() if v in route_set]
                evidence = [f"runtime_modules_full.json slot {slot} captured object mapping"]
            elif slot in (691, 949):
                role = "Empty Set value snapshot (members not captured; semantic purpose unknown)"
                confidence = "Inferred"
                evidence = ["runtime/runtime_exports_index.json typeTag [object Set]", "runtime_modules_full.json val {}"]
            elif slot == 692 and parsed:
                role = "Route alias key list (start, renew, cartobuy, customcard)"
                confidence = "Confirmed"
                evidence = ["runtime_modules_full.json slot 692 captured array"]
            elif slot == 693 and parsed:
                role = "Route alias path -> key map (/start, /renew, /cartobuy, /customcard)"
                confidence = "Confirmed"
                evidence = ["runtime_modules_full.json slot 693 captured object"]
            elif slot == 694:
                role = "Null export value (metadata only)"
                confidence = "Confirmed"
                evidence = ["runtime/runtime_exports_index.json typeTag [object Null]"]
            elif slot == 695:
                role = "Function that destructures 'navigate' on invocation (React Router context consumer candidate; exact export name not captured)"
                confidence = "Inferred"
                evidence = ["runtime/runtime_exports_index.json call result: Cannot destructure property 'navigate' of 'undefined'", "bundle_inventory.json libraries_evidence React Router 6.30.2"]
            elif slot == 951:
                role = "Function with sample call returning '/' (route-related helper candidate; exact role not proven)"
                confidence = "Inferred"
                evidence = ["runtime/runtime_exports_index.json function call result 'ok'", "runtime_modules_full.json val '/'"]
            elif slot == 678:
                role = "Arabic -> English translation dictionary (373 entries; Arabic UI keys mapped to English strings)"
                confidence = "Confirmed"
                related_routes = ["all reference client routes (UI copy)"]
                evidence = ["runtime_modules_full.json slot 678 captured object (373 keys)", "runtime_exports_index keyCount=373"]
            elif raw_val and re.search(r"Mui[A-Za-z0-9]+-", str(raw_val)):
                prefixes = sorted(set(re.findall(r"Mui[A-Za-z0-9]+(?=-)", str(raw_val))))
                role = f"MUI component class-name map ({', '.join(prefixes[:6])}{', ...' if len(prefixes) > 6 else ''})"
                confidence = "Confirmed"
                evidence = [f"runtime_modules_full.json slot {slot} captured value contains Mui class tokens"]
            elif slot in (175, 226, 237, 322, 970):
                try:
                    theme = parsed if isinstance(parsed, dict) else {}
                    direction = theme.get("direction", "unknown")
                except Exception:
                    direction = "unknown"
                role = f"MUI theme configuration object (direction={direction}; palette/breakpoints/spacing/shape/typography keys)"
                confidence = "Confirmed"
                evidence = [f"runtime_modules_full.json slot {slot} captured object keys"]
            elif slot == 171:
                role = "MUI system style-function mapping (110 style props with themeKey/transform metadata)"
                confidence = "Confirmed"
                evidence = ["runtime_modules_full.json slot 171 captured object"]
            elif slot in (248, 511):
                role = "MUI utility exports (createSvgIcon, refs, event hooks, class-name generator, etc.)"
                confidence = "Confirmed"
                evidence = [f"runtime_exports_index.json slot {slot} keys"]
            elif slot in (272, 354, 492, 506):
                role = "Component prop-name list array (data shape confirmed; target component not explicitly labeled)"
                confidence = "Confirmed"
                evidence = [f"runtime_modules_full.json slot {slot} captured array of prop names"]
            elif slot == 635:
                role = "engine.io-parser module (PacketType, Encoder, Decoder, protocol=5)"
                confidence = "Confirmed"
                related_slots = [617]
                evidence = ["runtime_modules_full.json slot 635 captured keys/values"]
            elif slot == 617:
                role = "Engine.IO transport implementations map (websocket, polling, webtransport)"
                confidence = "Inferred"
                related_slots = [635]
                evidence = ["runtime_modules_full.json slot 617 keys/values", "bundle_inventory.json socket.io/engine.io evidence"]
            elif slot == 216:
                role = "MUI default font-family string constant (Roboto/Helvetica/Arial)"
                confidence = "Confirmed"
                evidence = ["runtime/runtime_exports_index.json slot 216 preview"]
            elif slot == 515:
                role = "Google reCAPTCHA v3 public site-key string constant (matches live script render key in dependency evidence)"
                confidence = "Confirmed"
                related_services = ["Google reCAPTCHA v3"]
                evidence = ["runtime/runtime_exports_index.json slot 515 preview", "audit/dependency_inventory.json live reCAPTCHA script URL evidence"]
            elif slot == 516:
                role = "Cloudflare Turnstile public site-key string constant (matches Turnstile script evidence)"
                confidence = "Confirmed"
                related_services = ["Cloudflare Turnstile"]
                evidence = ["runtime/runtime_exports_index.json slot 516 preview", "audit/dependency_inventory.json Turnstile URL evidence"]
            elif slot == 352:
                role = "DOM selector string constant (focusable-element selector list)"
                confidence = "Confirmed"
                evidence = ["runtime/runtime_exports_index.json slot 352 preview"]
            elif slot == 585:
                role = "Base64 alphabet string constant"
                confidence = "Confirmed"
                evidence = ["runtime/runtime_exports_index.json slot 585 preview"]
            elif type_name == "string" and isinstance(raw_val, str) and raw_val.startswith("/assets/"):
                asset_path = raw_val.replace("%20", " ")
                role = f"Asset path string constant ({asset_path})"
                confidence = "Confirmed"
                related_assets = [asset_by_original.get(asset_path)] if asset_by_original.get(asset_path) else []
                evidence = [f"runtime_modules_full.json slot {slot} captured string"]
            elif type_name == "string" and isinstance(raw_val, str) and raw_val.startswith("data:"):
                role = "Embedded data URI image constant"
                confidence = "Confirmed"
                h = data_uri_hashes(raw_val)
                if h:
                    for key in ("sha256_raw", "sha256_decoded"):
                        if h.get(key) in inline_by_sha:
                            related_assets.append(inline_by_sha[h[key]])
                evidence = [f"runtime_modules_full.json slot {slot} captured data URI string"]
            elif slot in (777, 945, 957, 958):
                arr = parsed if isinstance(parsed, list) else []
                label = {
                    777: "Mobile carrier logo list (6 carriers with asset paths)",
                    945: "Vehicle insurance option cards with icon asset paths (3 entries)",
                    957: "Promotional slider items with alt text and asset paths (4 entries)",
                    958: "Product category image cards with asset paths (4 entries)",
                }[slot]
                role = label
                confidence = "Confirmed"
                found_assets = re.findall(r"/assets/[^\"']+", json.dumps(arr, ensure_ascii=False))
                related_assets = sorted({asset_by_original.get(p.replace("%20", " ")) for p in found_assets if asset_by_original.get(p.replace("%20", " "))})
                evidence = [f"runtime_modules_full.json slot {slot} captured array"]
            elif type_name == "string" and isinstance(raw_val, str) and (raw_val.startswith("http://") or raw_val.startswith("https://")):
                role = "External URL constant"
                confidence = "Confirmed"
                related_services = [raw_val]
                evidence = [f"runtime_modules_full.json slot {slot} captured URL string"]
            elif type_name == "string" and isinstance(raw_val, str) and (
                raw_val in {"popstate", "startTransition", "$$material", "arraybuffer", "client", "none", "CPU", "ar", "123456", "\x1e"}
                or raw_val in {"google-recaptcha-v3", "cloudflare-turnstile", "insurance_form_turnstile"}
                or raw_val.startswith("salama_")
                or raw_val.startswith("salama:")
                or raw_val.startswith("nafath")
                or raw_val.startswith("bcare_")
                or raw_val.startswith("invoice")
                or raw_val.startswith("formBlock")
                or raw_val.startswith("form_block")
                or raw_val in {"appLanguage", "app-language-change", "vehicle.info.does.not.exist", "invalid.recaptcha"}
            ):
                role = "String constant (client storage key / event name / literal)"
                confidence = "Confirmed"
                evidence = [f"runtime_modules_full.json slot {slot} captured string"]
            elif type_name == "string" and isinstance(raw_val, str) and ("health-hijri-select" in raw_val or "rounded-lg border" in raw_val):
                role = "UI className string constant (health form input/select styling)"
                confidence = "Confirmed"
                related_routes = ["healthcare_step1", "healthcare_step2"]
                evidence = [f"runtime/runtime_exports_index.json slot {slot} preview"]
            elif type_name == "string" and isinstance(raw_val, str) and re.search(r"[\u0600-\u06FF]", raw_val):
                role = "Arabic UI copy/status string constant"
                confidence = "Confirmed"
                if any(w in raw_val for w in ("الوجه", "الكاميرا", "الوميض", "التحقق بالوجه")):
                    related_routes = ["nafthpic"]
                    related_slots = [874, 875, 876, 877, 878, 879, 880, 883, 884, 885, 886, 887, 888, 889, 890, 891]
                evidence = [f"runtime_modules_full.json slot {slot} captured Arabic string"]
            elif type_name == "string" and isinstance(preview, str) and preview.startswith("data:"):
                role = "Embedded data URI image constant (metadata-only index preview)"
                confidence = "Confirmed"
                evidence = [f"runtime/runtime_exports_index.json slot {slot} preview begins data:"]
            elif type_name == "string" and isinstance(raw_val, str):
                role = "String constant (exact usage not determined)"
                confidence = "Unknown"
                evidence = [f"runtime_modules_full.json slot {slot} captured string"]
            elif type_name == "function":
                role = "Function export (name/arity/introspection call recorded; semantic role not determined)"
                confidence = "Unknown"
                evidence = [f"runtime_exports_index.json slot {slot} function metadata/call result"]
                call = str((idx_entry or {}).get("call") or "")
                if "React error" in call:
                    role = "React runtime helper (sample call throws Minified React error #321 on invalid hook usage)"
                    confidence = "Inferred"
                elif "__emotion_styles" in call:
                    role = "Emotion/MUI style helper (sample call reads __emotion_styles)"
                    confidence = "Inferred"
                elif re.search(r"reading '(border|borderTop|padding|gap|outline|color|bgcolor|margin)", call):
                    role = "MUI system style-transform helper (sample call reads style theme prop)"
                    confidence = "Inferred"
                    related_slots = [171]
            elif type_name == "object" and type_tag == "[object Array]":
                role = "Array/data-table export (captured value; semantic role not determined)"
                confidence = "Unknown"
                evidence = [f"runtime_modules_full.json slot {slot} captured array"]
            elif type_name == "object":
                role = "Object export (captured value or metadata; semantic role not determined)"
                confidence = "Unknown"
                evidence = [f"runtime_modules_full.json slot {slot} {export_surface_status}"]
            else:
                role = "Primitive/symbol export (captured value or metadata; semantic role not determined)"
                confidence = "Unknown"
                evidence = [f"runtime_modules_full.json slot {slot} {export_surface_status}"]

            semantic_status = (
                "role_confirmed" if confidence == "Confirmed" and not str(role).startswith(("String constant (exact", "Array/data-table", "Object export", "Primitive/symbol", "Function export"))
                else "role_inferred" if confidence == "Inferred"
                else "export_surface_documented_semantic_unknown"
            )

        counts["total_slots"] += 1
        conf_counts[semantic_status] += 1
        if value_captured:
            counts["value_captured"] += 1
        if metadata_only:
            counts["metadata_only"] += 1
        if related_assets:
            related_assets = sorted(set(x for x in related_assets if x))

        rec = {
            "slot": slot,
            "defined": idx_entry is not None,
            "exists": bool((idx_entry or {}).get("exists", idx_entry is not None)),
            "export_surface_status": export_surface_status,
            "value_captured": value_captured,
            "metadata_only": metadata_only,
            "type": type_name,
            "type_tag": type_tag,
            "export_count": key_count,
            "exports": full_export_keys,
            "export_keys_complete": keys_complete,
            "export_keys_truncated": not keys_complete,
            "index_keys_conflict": index_keys_conflict,
            "serialized_len": (idx_entry or {}).get("serializedLen"),
            "has_asset": bool((idx_entry or {}).get("hasAsset")),
            "arity": (idx_entry or {}).get("arity"),
            "function_name": (idx_entry or {}).get("name"),
            "call_result": (idx_entry or {}).get("call"),
            "length": (idx_entry or {}).get("length"),
            "preview": (preview[:500] if isinstance(preview, str) else preview),
            "captured_value_preview": (str(raw_val)[:800] if raw_val is not None else None),
            "semantic_status": semantic_status,
            "semantic_role": role,
            "confidence": confidence,
            "evidence": evidence,
            "related_slots": related_slots,
            "related_routes": related_routes,
            "related_assets": related_assets,
            "related_services": related_services,
        }
        role = rec["semantic_role"]
        if not rec["defined"]:
            bucket = "undefined"
        elif slot in (0, 1, 2):
            bucket = "react_runtime"
        elif slot in (684, 685, 686, 687, 688, 689, 690, 691, 692, 693, 694, 695, 949, 950, 951):
            bucket = "routing"
        elif role.startswith("MUI"):
            bucket = "mui"
        elif slot in (617, 635):
            bucket = "socket_engine"
        elif slot == 678:
            bucket = "translation_dictionary"
        elif role.startswith("External URL"):
            bucket = "external_url_constant"
        elif role.startswith(("Asset path", "Embedded data URI", "Mobile carrier", "Vehicle insurance", "Promotional slider", "Product category")):
            bucket = "asset_or_ui_data_constant"
        elif role.startswith(("String constant (client storage", "Null export", "Base64", "Google reCAPTCHA", "Cloudflare Turnstile", "DOM selector")):
            bucket = "literal_storage_event_constant"
        elif role.startswith("UI className"):
            bucket = "ui_class_constant"
        elif role.startswith("Arabic UI copy"):
            bucket = "arabic_ui_copy_constant"
        elif role.startswith("React runtime helper"):
            bucket = "react_runtime"
        elif role.startswith("Emotion/MUI"):
            bucket = "mui"
        elif role.startswith("Component prop-name"):
            bucket = "component_prop_list"
        elif role.startswith("Function"):
            bucket = "function_introspection_only"
        elif role.startswith(("Array/data-table", "Object export", "Primitive/symbol", "Empty Set")):
            bucket = "opaque_data"
        elif role.startswith("String constant (exact"):
            bucket = "opaque_string_constant"
        else:
            bucket = "other"
        rec["role_bucket"] = bucket
        counts[f"bucket:{bucket}"] += 1
        slots.append(rec)

    for slot in range(0, int(meta.get("exportSlots", 971))):
        add(slot, slot in idx, entries.get(slot), idx.get(str(slot)))

    undefined_count = sum(1 for s in slots if not s["defined"])
    summary = {
        "generated": datetime.now(timezone.utc).isoformat(),
        "source_meta": meta,
        "total_slots_covered": len(slots),
        "defined_slots": sum(1 for s in slots if s["defined"]),
        "undefined_slots": undefined_count,
        "export_slots_declared": meta.get("exportSlots"),
        "defined_exports_declared": meta.get("definedExports"),
        "legacy_value_entries_declared": meta.get("legacyValueEntriesPreserved"),
        "metadata_only_declared": meta.get("metadataOnlyEntriesAdded"),
        "value_captured_count": counts.get("value_captured", 0),
        "metadata_only_count": counts.get("metadata_only", 0),
        "semantic_status_counts": dict(conf_counts),
        "role_bucket_counts": {k.split(":", 1)[1]: v for k, v in sorted(counts.items()) if k.startswith("bucket:")},
        "confidence_counts": dict(Counter(s["confidence"] for s in slots)),
        "type_counts_defined": dict(Counter(s["type"] for s in slots if s["defined"])),
        "has_asset_slots": [s["slot"] for s in slots if s["has_asset"]],
        "export_key_lists_complete": sum(1 for s in slots if s["defined"] and s["export_keys_complete"]),
        "export_key_lists_truncated": [s["slot"] for s in slots if s["defined"] and s["export_keys_truncated"]],
        "index_key_conflicts": [s["slot"] for s in slots if s["index_keys_conflict"]],
        "undefined_slot_ids": [s["slot"] for s in slots if not s["defined"]],
        "route_module_slots": [684, 685, 686, 687, 688, 689, 690, 691, 692, 693, 694, 695, 949, 950, 951],
        "notes": [
            "All 971 numeric slots (0..970) are represented; 34 are undefined/absent in the runtime index.",
            "All 937 defined slots record their export surface (keys/type/typeTag/arity/name/call metadata) without inventing semantics for opaque modules.",
            "Only roles supported by direct runtime evidence are marked Confirmed or Inferred; everything else is explicitly semantic-unknown.",
            f"{counts.get('metadata_only', 0)} metadata-only entries and captured opaque values are documented as export-surface evidence, not as understood application logic.",
        ],
    }
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    SLOTS_OUT.write_text(json.dumps({"meta": summary, "slots": slots}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    SUMMARY_OUT.write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    exports_registry = {
        "meta": {
            "generated": summary["generated"],
            "defined_exports": sum(1 for s in slots if s["defined"]),
            "total_slots": len(slots),
            "definition": "One record per defined runtime export slot with full captured export keys, type/typeTag, capture status and semantic classification; no function semantics inferred beyond recorded evidence.",
        },
        "exports": [
            {
                "slot": s["slot"],
                "type": s["type"],
                "type_tag": s["type_tag"],
                "export_count": s["export_count"],
                "exports": s["exports"],
                "export_keys_complete": s["export_keys_complete"],
                "export_keys_truncated": s["export_keys_truncated"],
                "index_keys_conflict": s["index_keys_conflict"],
                "metadata_only": s["metadata_only"],
                "value_captured": s["value_captured"],
                "serialized_len": s["serialized_len"],
                "arity": s["arity"],
                "function_name": s["function_name"],
                "call_result": s["call_result"],
                "semantic_status": s["semantic_status"],
                "semantic_role": s["semantic_role"],
                "confidence": s["confidence"],
                "role_bucket": s["role_bucket"],
            }
            for s in slots if s["defined"]
        ],
    }
    EXPORTS_OUT.write_text(json.dumps(exports_registry, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(summary, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
