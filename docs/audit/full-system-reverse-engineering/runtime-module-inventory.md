# Runtime Module & Export Inventory — Phase 1

**Project:** `insurance_TAMENI`
**Phase:** 1 — Package, Bundle & Runtime Reverse Engineering
**Reference artifact:** `reference/tamencar-vipsa2/runtime_modules_full.json`, `runtime/runtime_exports_index.json`, `runtime/runtime_modules_values_legacy_590.json`, `pretty.js`, `index-B6ijBjLX.js`
**Application baseline commit:** `8a15c9e21729c8059db07da16abd5aa68adfffd5`
**Code changes:** none in this phase; audit-only.

> Status labels: **Confirmed** = directly observed in captured runtime/index metadata or captured values; **Inferred** = supported by keys/call evidence and surrounding stack evidence; **Unknown** = export surface documented but semantic role not determined; **Not Accessible** = not observable with available evidence. No original component names or function semantics are invented for minified modules.

## 1. Reconciliation summary — Confirmed

All numeric runtime slots `0..970` are covered exactly once **971 times**; the 937 defined slots are also recorded in a dedicated export registry.

| Measure | Count | Source |
|---|---:|---|
| Total export slots | **971** (`0..970`) | `runtime_modules_full.json._meta.exportSlots` + `runtime_exports_index.json` |
| Defined export slots | **937** | `runtime_exports_index.json.modules` |
| Undefined/absent slots | **34** | Slots absent from index and full capture (list in Appendix C) |
| Captured module values (legacy value entries) | **590** | `runtime_modules_full.json` entries with `val` and not metadata-only |
| Metadata-only entries | **347** | `runtime_modules_full.json` entries with `metadataOnly: true` |
| Has captured asset reference (`hasAsset`) | **19** slots | `hasAsset=true` slots listed in Appendix D |
| Export-key lists complete | **934 / 937** defined slots | Phase 1 reconciliation against keyCount/captured value keys |
| Export-key lists truncated | **3** slots: `0`, `1`, `598` | Archived index stores only first 30 keys (details in Appendix B) |
| Total documented property keys across 937 exports | **3,640** keys in `runtime-exports-937.json` | Captured value keys (or index keys where value unavailable/incomplete); conflicts handled explicitly |

**Defined type distribution (Confirmed):** object 445, function 305, string 111, number 45, boolean 25, symbol 6.
**TypeTag distribution (all defined, Confirmed):** Function 305, Object 277, Array 119, String 111, Number 45, Boolean 25, Null 16, Module 12, Symbol 6, RegExp 5, Set 5, Map 3, Promise 2, Uint8Array 2, WeakMap 2, Window 1, Navigator 1.
**Capture split:** 590 captured values = object 346, string 110, function 64, number 45, boolean 25; 347 metadata-only = function 241, object 99, symbol 6, string 1.

**Evidence files (authoritative detail):**
- `evidence/phase-1/runtime-slots-analysis.json` — every slot `0..970` with type/typeTag, key count, full/partial key list, capture flag, preview, role classification, confidence, evidence and relations.
- `evidence/phase-1/runtime-exports-937.json` — every one of the 937 defined slots with its export surface and status.
- `evidence/phase-1/runtime-module-summary.json` — aggregate counts and classification breakdown.
- `evidence/phase-1/runtime-snapshot-consistency.json` — documented differences between archived index and captured-value snapshots; cause Unknown where not proven.

---

## 2. Method and evidence limits

1. The reference JS (`index-B6ijBjLX.js`, 3,503,392 bytes, SHA-256 `703d97fe…0ea6e`) is a single obfuscated production bundle with a numeric export module VM. There are **0 dynamic JS chunks** and **0 usable source maps**; `.map` requests return SPA HTML (Confirmed).
2. Slot metadata comes from `runtime/runtime_exports_index.json`; captured values/call introspection come from `runtime_modules_full.json` and legacy value captures. Runtime snapshot evidence was produced by evaluating the mounted bundle in a browser harness in prior extraction; its provenance is archived but not re-executed in this phase.
3. Every defined slot is registered with its type/typeTag, property count/keys, call/arity/name metadata where present, and capture state. **Absence of information is preserved as Unknown**; no module name/function/component role is filled in by pattern matching unless direct evidence says so.
4. Roles marked **Confirmed** are direct value/surface facts (e.g., React API keys, MUI class-name tokens, route table maps, Arabic dictionary, literal URLs/asset paths, storage-key strings). Roles marked **Inferred** rely on recorded call results or cross-referenced stack evidence. All other slots are explicitly `export_surface_documented_semantic_unknown`.
5. Truncation: three slots (`0`, `1`, `598`) have only first 30 keys in the archived index; their full key lists cannot be reconstructed without re-running the captured runtime (not done here). `598` is a metadata-only Window object with `keyCount=3150`; only 30 keys were archived.
6. Snapshot differences are recorded without assuming causes: 91 slots have index keys absent from the captured JSON (88 omit `$$typeof`, slot 969 omits `nonce`, slots 690/950 have a different 36-path key set); 26 slots have index `type=function` with `full.kind=fn-object` representation. See `runtime-snapshot-consistency.json`; causes are **Unknown** where not proven.
7. Semantics of observed asset paths/URLs/dictionary entries do **not** prove page behavior or endpoint behavior; those are linked to evidence but not converted into invented business logic.

---

## 3. Semantic classification results

### 3.1 High-level outcome

| Classification | Defined slots | Interpretation |
|---|---:|---|
| **Role confirmed** (direct value/surface) | **162** | Type/value/library/route/dictionary/URL/key classification directly supported by captured data |
| **Role inferred** | **34** | Supported by recorded call behavior + cross-referenced stack evidence; exact original export/component name not captured |
| **Semantic role unknown — metadata only** | **313** | Export exists with metadata only; no captured value |
| **Semantic role unknown — captured opaque value** | **428** | Value captured, export surface recorded, but application role not proven |
| **Undefined slots** | **34** | Slot absent from runtime index/full capture |
| **Total** | **971** | — |

Equivalently for the **937 defined exports**: 162 confirmed role, 34 inferred role, 741 with semantic role unknown (export surface documented); plus 34 undefined slots. Thus **all 937 exports are registered at surface level**, while **196 defined slots have a role label beyond opaque surface** (162 Confirmed + 34 Inferred).

### 3.2 Role-bucket distribution (971 slots)

| Role bucket | Slots | What it contains |
|---|---:|---|
| `undefined` | 34 | Undefined runtime slots |
| `react_runtime` | 14 | Slots 0/1/2 (React 18.3.1, namespace, ReactDOM) + 11 inferred React helpers (`React error #321` sample calls) |
| `mui` | 52 | 26 MUI class-name maps, 2 MUI utility modules, 5 MUI theme objects, slot 171 style map, 16 inferred style-transform helpers, 2 inferred Emotion/MUI helpers |
| `routing` | 15 | Slots 684–695, 949–951: route lists/maps/salt/aliases/navigate helper |
| `translation_dictionary` | 1 | Slot 678 (373 Arabic→English entries) |
| `socket_engine` | 2 | Engine.IO parser 635 (Confirmed), transport map 617 (Inferred) |
| `external_url_constant` | 6 | Backend base URL (514/517), Mojaz URL (572), MediaPipe WASM/model URLs (862/863), Turnstile script URL (942) |
| `asset_or_ui_data_constant` | 23 | Asset path strings (15), asset-bearing arrays (4), data-URI constants (4) |
| `literal_storage_event_constant` | 52 | Storage/event/status keys, provider/site-key strings, base64 alphabet, null/base64/selector constants |
| `arabic_ui_copy_constant` | 23 | Captured Arabic UI/status messages (face/Nafath/login/verification copy) |
| `ui_class_constant` | 4 | Long Tailwind/className strings (health form inputs/selects) |
| `component_prop_list` | 4 | Component prop-name arrays; target component not explicitly labeled |
| `function_introspection_only` | 274 | Function exports with name/arity/sample call but no determined semantic role |
| `opaque_data` | 462 | Objects/arrays/primitives with captured values or metadata; semantics not determined |
| `opaque_string_constant` | 5 | Captured strings without determined usage |
| **Total** | **971** | — |

---

## 4. Confirmed and inferred runtime findings

### 4.1 React runtime (slots 0, 1, 2) — Confirmed

| Slot | Type / keys | Confirmed role | Evidence |
|---|---|---|---|
| 0 | object; 36 keys (30 archived) | React 18.3.1 runtime API surface (hooks/elements/context APIs) | Index keys; `_meta` runtime version `react=18.3.1`; dependency inventory |
| 1 | `[object Module]`; 37 keys (30 archived) | ES module namespace wrapper around React API (mirrors slot 0 + default) | Index keys/typeTag |
| 2 | object; captured value includes version | ReactDOM `18.3.1-next-f1338f8080-20240426` runtime | Captured value version + keys |

Additional React-related helper functions (slots 107, 186, 189, 197, 204, 575, 783, 787, 789, 962, 967) are **Inferred** because their recorded sample calls throw `Minified React error #321` (invalid hook call); their exact export names/API identities are not captured and are not invented.

### 4.2 Routing tables and helpers (slots 684–695, 949–951) — Confirmed tables, Inferred helper use

Captured runtime modules expose the entire reference route obfuscation table. The 36 route keys (slot 684) are:

```
home, details, service_bas, service_prem, service_plus, service_chek,
payment_success, success_message, birthdate, healthcare_step1, healthcare_step2,
healthcare_step3, healthcare_step4, editbooking, cancelbooking, invoice,
banktransfer, pay, otp, ipan, alinma, pinu, phone, phoneform, phoneverify1,
phonestc, phoneverify2, phonemobily, nafse, nafthpic, naflogin, nafotp,
rajlogin, cardblocked, otperror, loginflow
```

| Slot | Captured value shape | Confirmed / Inferred role | Notes |
|---:|---|---|---|
| 684 | array of 36 strings | Route-key list | Canonical order |
| 685 | array of 36 paths | Route path list (second 36-path array) | Distinct from the 684 route-key list |
| 686 | object 36 entries | Route-key → path map (36 entries) | Values are `/…` paths captured at this slot |
| 687 | object 36 entries | Path → numeric index map (36 entries) | Includes decoy entries per archived router evidence |
| 688 | string `bcare_route_salt` | LocalStorage salt-key constant | Matches `bundle_inventory.json` |
| 689 | object 36 entries | Route-key → path map (36 entries) | Distinct 36-path set from slot 686 |
| 690 | object 36 entries | Path → route-key lookup (36 entries) | Captured value has 36 keys; index key sample differs; cause Unknown; not merged |
| 950 | object 36 entries | Path → route-key lookup (36 entries) | Same captured value as 690; index key sample differs; cause Unknown; not merged |
| 691, 949 | Set (`{}` captured) | **Inferred** empty Set snapshots; purpose Unknown | Members not captured |
| 692 | array of 4 strings | Route alias keys: `start`, `renew`, `cartobuy`, `customcard` | — |
| 693 | object 4 entries | Alias path → key map: `/start`, `/renew`, `/cartobuy`, `/customcard` | — |
| 694 | Null (metadata-only) | Null export value | — |
| 695 | function `Mn` arity 1 | **Inferred** React Router `navigate`-context consumer candidate | Sample call: `Cannot destructure property 'navigate' of 'undefined'` |
| 951 | function `Ku` arity 1, sample call `ok` | **Inferred** route-related helper candidate returning `/` | Exact role not proven |

The archived bundle inventory additionally records 38 decoy paths and the router salt algorithm (dual 32-bit FNV over `salt|key|bcare`, base36 10 chars); that is recorded in `reference/tamencar-vipsa2/audit/bundle_inventory.json` and is not re-derived here.

**Snapshot discrepancies (Confirmed data differences; causes Unknown where not proven):** the archived `runtime_exports_index.json` key sample for slots 690/950 starts with `/1qt1crw1cy…`, while the captured values in `runtime_modules_full.json` map a different 36-path set starting with `/1eo167u1m3…`; the captured 690 and 950 values are identical to each other. Phase 1 retains the 36 captured-value keys and does **not** merge the two sets; the conflicts are flagged `index_keys_conflict: true`. The archive does not establish why the snapshots differ, so the cause is recorded as **Unknown** (no salt/session explanation is asserted). Separately, **88 slots** index a `$$typeof` key omitted from captured JSON and **slot 969** indexes `nonce` omitted from captured JSON; **26 slots** have index `type=function` while `full.kind=fn-object` with captured function properties (representation difference; no behavior inferred). All counts, slot IDs and handling are in `evidence/phase-1/runtime-snapshot-consistency.json`.

### 4.3 MUI / styling subsystem (52 slots)

- **26 MUI class-name maps (Confirmed):** slots `256` (TouchRipple), `271` (ButtonBase), `276` (IconButton), `293` (InputBase), `302` (Input/InputBase), `303` (InputBase/OutlinedInput), `304` (FilledInput/InputBase), `313` (Badge), `321` (Box), `324` (Button), `359` (Dialog), `368` (DialogTitle), `373` (Divider), `394` (FormHelperText), `399` (FormLabel), `414` (InputAdornment), `448` (ListItemIcon), `449` (ListItemText), `468` (MenuItem), `474` (NativeSelect), `491` (Select), `501` (Select), `705` (InputLabel/OutlinedInput/Select), `763`/`805`/`813` (input/form-label class combinations). Values contain `Mui…-…` class tokens; exact MUI package version is **Unknown**.
- **2 MUI utility modules (Confirmed):** `248`, `511` export utility keys (`createSvgIcon`, `setRef`, `useControlled`, `unstable_ClassNameGenerator`, etc.).
- **5 MUI theme objects (Confirmed):** `175`, `226`, `237`, `322` (direction `ltr`) and `970` (direction `rtl`), containing breakpoints/palette/spacing/shape/typography/transitions/zIndex.
- **Style-function mapping (Confirmed):** `171` exports 110 style-prop mappings with `themeKey`/`transform` metadata.
- **Inferred helpers:** 16 functions (136–149, 161, 162) whose sample calls read theme/style properties (`border`, `padding`, etc.) — MUI system style-transform candidates; 2 functions (120, 240) whose sample calls reference `__emotion_styles` — Emotion/MUI style helper candidates. Exact names are not invented.
- **Default MUI font-family string (Confirmed):** `216` (`"Roboto", "Helvetica", "Arial", sans-serif`).
- **4 component prop-name arrays (Confirmed data shape, target Unknown):** `272`, `354`, `492`, `506`.

### 4.4 Translation dictionary and strings

- **Slot 678 (Confirmed):** Arabic→English dictionary with **373 keys** (captured JSON object). Example keys include `التأمين → Taameeni`, `الصفحة الرئيسية → Home`, `المركبات → Vehicles`. This is a different artifact from the 358 Arabic strings in `strings.json`; both counts are documented separately.
- **Slot 514/517 (Confirmed):** backend base URL `https://doctamworkerme.mysemitgo.workers.dev` (with/without trailing slash).
- **Slot 572 (Confirmed):** `https://mojaz.com.sa/mojaz/`; **862/863 (Confirmed):** MediaPipe tasks-vision 0.10.14 WASM CDN and `face_landmarker.task` model URL; **942 (Confirmed):** Cloudflare Turnstile script URL.
- **Slots 515/516 (Confirmed values; integration role cross-referenced):** public reCAPTCHA v3 site key and Turnstile site key, matching the prior dependency inventory evidence. They are public client identifiers, not private secrets.
- **52 literal/storage/event/status constants (Confirmed values):** includes `bcare_route_salt`, `salama_api_session_token`, `salama_user_*`, `salama_client_uuid`, `salama_user_uuid`, `salama:uuid-updated`, `salama_network_provider`, `nafath-iam-session-v1`, `nafath-lab-*`, `nafath_face_b64`, `nafath_pin`, `invoiceValuesSnapshot:v1`, `invoiceOfferEndsAt:v2`, `formBlocklist:v1`, `form_blocklist_enabled`, `bcare_vehicle_inquiry`, `appLanguage`, `app-language-change`, `google-recaptcha-v3`, `cloudflare-turnstile`, `insurance_form_turnstile`, `vehicle.info.does.not.exist`, `invalid.recaptcha`, `popstate`, `startTransition`, base64 alphabet (slot 585), and DOM focusable-selector string (slot 352). Presence is Confirmed; actual usage is Inferred/Unknown unless later phases prove it.
- **23 Arabic UI copy/status constants (Confirmed values):** face/verification/loading/login messages; face-related strings include `فشل التحقق بالوجه`, `الوجه جاهز للالتقاط…`, `ضع وجهك داخل الإطار`, etc. Context grouping as face/Nafath is Inferred from wording and neighboring runtime evidence.
- **4 UI className constants (Confirmed values):** slots 907, 908, 909, 916 (health Hijri select/input Tailwind class strings; health-form context Inferred from class prefix/content).

### 4.5 Asset-bearing runtime slots (23 asset/UI-data constants + 19 hasAsset)

- **19 `hasAsset` slots (Confirmed):** `696,697,698,699,700,701,742,756,757,758,759,760,761,762,777,802,945,957,958`.
- **Asset path strings (15 slots):** `696–701` (insurer logos: walaa, altawneih, salamih, medgulf, alwataneh, takafl rajhi), `742` (giftsIcon), `756–762` (cards, cards-all, MASTERCARD, mada-with-border, apple2, madaa, visaa), `802` (face_scan_light). Each relates to an asset manifest record where the path matches.
- **Asset-bearing arrays (4 slots):** `777` mobile carrier logos list (6 carriers), `945` insurance option cards with icons (3), `957` promotional slider items (4), `958` product category image cards (4).
- **Data URI constants (4 slots):** `741`, `743`, `764`, `769`; slots 741/743/764 match extracted inline data-URI assets by raw/decoded SHA-256; 769 is a metadata-only string preview beginning with a data URI (not hashed/linked).
- Full per-slot relations are in `runtime-slots-analysis.json` (`related_assets`, `related_routes`, `related_services`).

### 4.6 Socket/Engine.IO modules — Confirmed/Inferred

- **Slot 635 (Confirmed):** exports include `PacketType`, `Encoder`, `Decoder`, `protocol` = 5 — engine.io-parser module.
- **Slot 617 (Inferred):** keys/values cover `websocket`, `polling`, `webtransport` transport implementations — Engine.IO transport layer candidate. Exact socket.io-client version is **Unknown** from bundle evidence.
- Other transport-adjacent primitives (e.g., `arraybuffer` string 599, base64 alphabet 585, `client` 654, `\x1e` record separator 592) are captured literals; their use is not assumed beyond literal evidence.

### 4.7 Unknown / opaque remainder

- **Opaque data (462 slots):** objects/arrays/numbers/booleans/symbols with captured values or metadata not sufficient to establish application roles. This includes DOM/global snapshots, numeric tables, arrays, and metadata-only objects. E.g., slot `598` is a `[object Window]` metadata snapshot with 3,150 keys (only 30 archived); slot `586` is a numeric data array; slots `949/691` empty Sets; numerous arrays/objects remain unassigned.
- **Function introspection only (274 slots):** 274 function exports (plus 31 other functions classified as inferred or React/MUI helpers) where minified name, arity, and sample call result are recorded; **no semantic role is inferred from a minified symbol**. Many are metadata-only because invoking them could throw; recorded throws are preserved.
- **Opaque strings (5 slots):** slots `24`, `649`, `652`, `653`, `655` (short/empty strings with undetermined usage).

### 4.8 Undefined slots (34) — Confirmed absent

`259, 260, 261, 262, 336, 337, 338, 339, 426, 427, 428, 429, 430, 431, 584, 595, 818, 819, 821, 826, 827, 829, 832, 833, 837, 838, 839, 841, 842, 843, 848, 851, 852, 858`.

---

## 5. Export-surface registration summary

- Every one of the **937 defined slots** has exactly one entry in `runtime-exports-937.json` and one row in `runtime-slots-analysis.json`.
- **414 defined slots** have one or more property keys (2,847 keys in the archived index sample; **3,640 keys** in the registry after using captured-value key lists and handling the 690/950 conflict); **523** are keyless/primitive/function exports without property lists (keyCount absent/0).
- Snapshot consistency evidence: **91 slots** have index keys absent from captured JSON (88 `$$typeof` + 1 `nonce` + 2 path-set conflicts at 690/950); **89 slots** have captured object key counts below index `keyCount`; **26 slots** are `function` vs `fn-object` representation differences; legacy 590 captured IDs match full captured IDs exactly. Causes are **Unknown** where not proven.
- The 937 records retain `type`, `type_tag`, `export_count`, keys (where available), `metadata_only`, `value_captured`, `serialized_len`, `arity`, `function_name`, `call_result`, and semantic status. No export has been dropped or duplicated.
- Long key lists are complete for **934/937**; only slots 0, 1 and 598 remain truncated in the archived data, with explicit `export_keys_truncated: true` flags.

---

## 6. Unresolved items / next evidence needed

1. Re-running the captured runtime with a controlled harness could recover full key lists for slots 0, 1, 598 and inspect metadata-only functions safely; this was **not** done in Phase 1 (no bundle execution).
2. Exact source names/components for 937 exports are **Not Accessible** without source maps/original source; `pretty.js` is beautified but still minified/obfuscated.
3. The 741 semantic-unknown slots (313 metadata-only + 428 opaque captured) require route/DOM/API cross-evidence in later phases; they are not claimed as understood modules.
4. Live backend response behavior and some runtime state-dependent modules remain **Not Verified/Not Accessible** (geo-blocked; guard-empty routes).
5. Slots 690/950 have different key sets between the archived index sample and captured value; **cause Unknown** (not proven by archive). Both raw archives are preserved and the conflict is not silently unified. Other documented snapshot differences: 88 `$$typeof` + 1 `nonce` omissions and 26 fn-object representation differences.
6. MUI/socket.io/lucide/Tailwind/Vite exact versions remain **Unknown** beyond evidence recorded in `package-analysis.md` (no package manifests inside reference archive).

---

## Appendix A — Full 971-slot registry (0..970)

Generated from `evidence/phase-1/runtime-slots-analysis.json`; every slot appears exactly once. `Keys` is the export-surface property count; `truncated` means the archived index had fewer keys than `keyCount`. Capture `value` = captured value preserved; `metadata` = metadata-only; `absent` = undefined slot. Full keys, previews, call results, evidence paths and relations are in the JSON registries.

| Slot | Defined | Type / TypeTag | Keys | Capture | Role bucket | Confidence | Role / status (bounded) | Evidence (first source) |
|---:|:---:|---|---:|---|---|---|---|---|
| 0 | Yes | object / [object Object] | 30/36 (truncated) | metadata | react_runtime | Confirmed | React 18.3.1 runtime API surface (React hook/element APIs; runtime metadata records version 18.3.1) | runtime/runtime_exports_index.json slot 0 keys (createElement, useState, ...) |
| 1 | Yes | object / [object Module] | 30/37 (truncated) | metadata | react_runtime | Confirmed | ES module namespace wrapper around React API (keys mirror slot 0 plus default) | runtime/runtime_exports_index.json slot 1 keys + typeTag [object Module] |
| 2 | Yes | object / [object Object] | 12 | value | react_runtime | Confirmed | ReactDOM 18.3.1-next-f1338f8080-20240426 runtime (captured value includes version and root/render APIs) | runtime_modules_full.json slot 2 captured value version |
| 3 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 3 captured string |
| 4 | Yes | object / [object RegExp] | 0 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 4 captured_value |
| 5 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 5 captured_value |
| 6 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 6 captured_value |
| 7 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 7 captured_value |
| 8 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 8 captured_value |
| 9 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 9 captured_value |
| 10 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 10 function metadata/call result |
| 11 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 11 function metadata/call result |
| 12 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 12 function metadata/call result |
| 13 | Yes | object / [object Array] | 4 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 13 captured array |
| 14 | Yes | object / [object Array] | 5 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 14 captured array |
| 15 | Yes | object / [object Object] | 8 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 15 metadata_only |
| 16 | Yes | object / [object Object] | 8 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 16 metadata_only |
| 17 | Yes | object / [object Object] | 8 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 17 metadata_only |
| 18 | Yes | object / [object Object] | 8 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 18 metadata_only |
| 19 | Yes | object / [object Object] | 8 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 19 metadata_only |
| 20 | Yes | object / [object Object] | 8 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 20 metadata_only |
| 21 | Yes | object / [object Object] | 6 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 21 captured_value |
| 22 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 22 function metadata/call result |
| 23 | Yes | object / [object Object] | 0 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 23 captured_value |
| 24 | Yes | string / [object String] | 0 | value | opaque_string_constant | Unknown | String constant (exact usage not determined) | runtime_modules_full.json slot 24 captured string |
| 25 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 25 captured string |
| 26 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 26 function metadata/call result |
| 27 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 27 function metadata/call result |
| 28 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 28 function metadata/call result |
| 29 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 29 function metadata/call result |
| 30 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 30 function metadata/call result |
| 31 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 31 function metadata/call result |
| 32 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 32 captured_value |
| 33 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 33 function metadata/call result |
| 34 | Yes | object / [object Array] | 2 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 34 captured array |
| 35 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 35 captured_value |
| 36 | Yes | object / [object Array] | 2 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 36 captured array |
| 37 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 37 captured_value |
| 38 | Yes | object / [object Array] | 2 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 38 captured array |
| 39 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 39 captured_value |
| 40 | Yes | object / [object Array] | 4 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 40 captured array |
| 41 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 41 captured_value |
| 42 | Yes | object / [object Array] | 4 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 42 captured array |
| 43 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 43 captured_value |
| 44 | Yes | object / [object Array] | 1 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 44 captured array |
| 45 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 45 captured_value |
| 46 | Yes | object / [object Array] | 1 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 46 captured array |
| 47 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 47 captured_value |
| 48 | Yes | object / [object Array] | 3 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 48 captured array |
| 49 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 49 captured_value |
| 50 | Yes | object / [object Array] | 2 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 50 captured array |
| 51 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 51 captured_value |
| 52 | Yes | object / [object Array] | 2 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 52 captured array |
| 53 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 53 captured_value |
| 54 | Yes | object / [object Array] | 3 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 54 captured array |
| 55 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 55 captured_value |
| 56 | Yes | object / [object Array] | 6 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 56 captured array |
| 57 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 57 captured_value |
| 58 | Yes | object / [object Array] | 2 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 58 captured array |
| 59 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 59 captured_value |
| 60 | Yes | object / [object Array] | 2 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 60 captured array |
| 61 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 61 captured_value |
| 62 | Yes | object / [object Array] | 3 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 62 captured array |
| 63 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 63 captured_value |
| 64 | Yes | object / [object Array] | 4 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 64 captured array |
| 65 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 65 captured_value |
| 66 | Yes | object / [object Array] | 2 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 66 captured array |
| 67 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 67 captured_value |
| 68 | Yes | object / [object Array] | 3 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 68 captured array |
| 69 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 69 captured_value |
| 70 | Yes | object / [object Array] | 2 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 70 captured array |
| 71 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 71 captured_value |
| 72 | Yes | object / [object Array] | 1 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 72 captured array |
| 73 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 73 captured_value |
| 74 | Yes | object / [object Array] | 2 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 74 captured array |
| 75 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 75 captured_value |
| 76 | Yes | object / [object Array] | 3 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 76 captured array |
| 77 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 77 captured_value |
| 78 | Yes | object / [object Array] | 6 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 78 captured array |
| 79 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 79 captured_value |
| 80 | Yes | object / [object Array] | 3 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 80 captured array |
| 81 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 81 captured_value |
| 82 | Yes | object / [object Array] | 1 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 82 captured array |
| 83 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 83 captured_value |
| 84 | Yes | object / [object Array] | 3 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 84 captured array |
| 85 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 85 captured_value |
| 86 | Yes | object / [object Array] | 4 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 86 captured array |
| 87 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 87 captured_value |
| 88 | Yes | object / [object Array] | 2 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 88 captured array |
| 89 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 89 captured_value |
| 90 | Yes | object / [object Array] | 1 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 90 captured array |
| 91 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 91 captured_value |
| 92 | Yes | object / [object Array] | 9 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 92 captured array |
| 93 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 93 captured_value |
| 94 | Yes | object / [object Array] | 1 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 94 captured array |
| 95 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 95 captured_value |
| 96 | Yes | object / [object Array] | 5 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 96 captured array |
| 97 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 97 captured_value |
| 98 | Yes | object / [object Array] | 2 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 98 captured array |
| 99 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 99 captured_value |
| 100 | Yes | object / [object Array] | 4 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 100 captured array |
| 101 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 101 captured_value |
| 102 | Yes | object / [object Array] | 2 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 102 captured array |
| 103 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 103 captured_value |
| 104 | Yes | object / [object Array] | 2 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 104 captured array |
| 105 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 105 captured_value |
| 106 | Yes | object / [object Object] | 8 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 106 metadata_only |
| 107 | Yes | function / [object Function] | 0 | metadata | react_runtime | Inferred | React runtime helper (sample call throws Minified React error #321 on invalid hook usage) | runtime_exports_index.json slot 107 function metadata/call result |
| 108 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 108 captured_value |
| 109 | Yes | object / [object Object] | 5 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 109 captured_value |
| 110 | Yes | object / [object Object] | 6 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 110 captured_value |
| 111 | Yes | object / [object Object] | 5 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 111 captured_value |
| 112 | Yes | object / [object Object] | 5 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 112 captured_value |
| 113 | Yes | object / [object Object] | 6 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 113 captured_value |
| 114 | Yes | object / [object Object] | 5 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 114 captured_value |
| 115 | Yes | object / [object Object] | 14 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 115 captured_value |
| 116 | Yes | object / [object Module] | 1 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 116 captured_value |
| 117 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 117 captured string |
| 118 | Yes | object / [object Module] | 1 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 118 captured_value |
| 119 | Yes | object / [object Map] | 0 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 119 captured_value |
| 120 | Yes | function / [object Function] | 0 | metadata | mui | Inferred | Emotion/MUI style helper (sample call reads __emotion_styles) | runtime_exports_index.json slot 120 function metadata/call result |
| 121 | Yes | object / [object Array] | 0 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 121 captured array |
| 122 | Yes | object / [object Module] | 8 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 122 metadata_only |
| 123 | Yes | object / [object Module] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 123 captured_value |
| 124 | Yes | object / [object Array] | 3 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 124 captured array |
| 125 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 125 function metadata/call result |
| 126 | Yes | object / [object Object] | 1 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 126 captured_value |
| 127 | Yes | object / [object Object] | 5 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 127 captured_value |
| 128 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 128 captured_value |
| 129 | Yes | object / [object Module] | 1 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 129 captured_value |
| 130 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 130 captured_value |
| 131 | Yes | object / [object Object] | 6 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 131 captured_value |
| 132 | Yes | object / [object Object] | 4 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 132 captured_value |
| 133 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 133 function metadata/call result |
| 134 | Yes | object / [object Array] | 20 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 134 captured array |
| 135 | Yes | object / [object Array] | 20 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 135 captured array |
| 136 | Yes | function / [object Function] | 0 | metadata | mui | Inferred | MUI system style-transform helper (sample call reads style theme prop) | runtime_exports_index.json slot 136 function metadata/call result |
| 137 | Yes | function / [object Function] | 0 | metadata | mui | Inferred | MUI system style-transform helper (sample call reads style theme prop) | runtime_exports_index.json slot 137 function metadata/call result |
| 138 | Yes | function / [object Function] | 0 | metadata | mui | Inferred | MUI system style-transform helper (sample call reads style theme prop) | runtime_exports_index.json slot 138 function metadata/call result |
| 139 | Yes | function / [object Function] | 0 | metadata | mui | Inferred | MUI system style-transform helper (sample call reads style theme prop) | runtime_exports_index.json slot 139 function metadata/call result |
| 140 | Yes | function / [object Function] | 0 | metadata | mui | Inferred | MUI system style-transform helper (sample call reads style theme prop) | runtime_exports_index.json slot 140 function metadata/call result |
| 141 | Yes | function / [object Function] | 0 | metadata | mui | Inferred | MUI system style-transform helper (sample call reads style theme prop) | runtime_exports_index.json slot 141 function metadata/call result |
| 142 | Yes | function / [object Function] | 0 | metadata | mui | Inferred | MUI system style-transform helper (sample call reads style theme prop) | runtime_exports_index.json slot 142 function metadata/call result |
| 143 | Yes | function / [object Function] | 0 | metadata | mui | Inferred | MUI system style-transform helper (sample call reads style theme prop) | runtime_exports_index.json slot 143 function metadata/call result |
| 144 | Yes | function / [object Function] | 0 | metadata | mui | Inferred | MUI system style-transform helper (sample call reads style theme prop) | runtime_exports_index.json slot 144 function metadata/call result |
| 145 | Yes | function / [object Function] | 0 | metadata | mui | Inferred | MUI system style-transform helper (sample call reads style theme prop) | runtime_exports_index.json slot 145 function metadata/call result |
| 146 | Yes | function / [object Function] | 0 | metadata | mui | Inferred | MUI system style-transform helper (sample call reads style theme prop) | runtime_exports_index.json slot 146 function metadata/call result |
| 147 | Yes | function / [object Function] | 0 | metadata | mui | Inferred | MUI system style-transform helper (sample call reads style theme prop) | runtime_exports_index.json slot 147 function metadata/call result |
| 148 | Yes | function / [object Function] | 0 | metadata | mui | Inferred | MUI system style-transform helper (sample call reads style theme prop) | runtime_exports_index.json slot 148 function metadata/call result |
| 149 | Yes | function / [object Function] | 0 | metadata | mui | Inferred | MUI system style-transform helper (sample call reads style theme prop) | runtime_exports_index.json slot 149 function metadata/call result |
| 150 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 150 function metadata/call result |
| 151 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 151 function metadata/call result |
| 152 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 152 function metadata/call result |
| 153 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 153 function metadata/call result |
| 154 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 154 function metadata/call result |
| 155 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 155 function metadata/call result |
| 156 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 156 function metadata/call result |
| 157 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 157 function metadata/call result |
| 158 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 158 function metadata/call result |
| 159 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 159 function metadata/call result |
| 160 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 160 function metadata/call result |
| 161 | Yes | function / [object Function] | 0 | metadata | mui | Inferred | MUI system style-transform helper (sample call reads style theme prop) | runtime_exports_index.json slot 161 function metadata/call result |
| 162 | Yes | function / [object Function] | 0 | metadata | mui | Inferred | MUI system style-transform helper (sample call reads style theme prop) | runtime_exports_index.json slot 162 function metadata/call result |
| 163 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 163 function metadata/call result |
| 164 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 164 function metadata/call result |
| 165 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 165 function metadata/call result |
| 166 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 166 function metadata/call result |
| 167 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 167 function metadata/call result |
| 168 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 168 function metadata/call result |
| 169 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 169 function metadata/call result |
| 170 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 170 function metadata/call result |
| 171 | Yes | object / [object Object] | 110 | value | mui | Confirmed | MUI system style-function mapping (110 style props with themeKey/transform metadata) | runtime_modules_full.json slot 171 captured object |
| 172 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 172 function metadata/call result |
| 173 | Yes | object / [object Array] | 4 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 173 captured array |
| 174 | Yes | object / [object Module] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 174 captured_value |
| 175 | Yes | object / [object Object] | 9 | value | mui | Confirmed | MUI theme configuration object (direction=ltr; palette/breakpoints/spacing/shape/typography keys) | runtime_modules_full.json slot 175 captured object keys |
| 176 | Yes | object / [object Array] | 1 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 176 captured array |
| 177 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 177 function metadata/call result |
| 178 | Yes | object / [object Module] | 4 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 178 captured_value |
| 179 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 179 function metadata/call result |
| 180 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 180 function metadata/call result |
| 181 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 181 captured_value |
| 182 | Yes | object / [object Array] | 2 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 182 captured array |
| 183 | Yes | object / [object Object] | 12 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 183 captured_value |
| 184 | Yes | object / [object RegExp] | 0 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 184 captured_value |
| 185 | Yes | object / [object Module] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 185 captured_value |
| 186 | Yes | function / [object Function] | 0 | metadata | react_runtime | Inferred | React runtime helper (sample call throws Minified React error #321 on invalid hook usage) | runtime_exports_index.json slot 186 function metadata/call result |
| 187 | Yes | object / [object Module] | 1 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 187 captured_value |
| 188 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 188 captured_value |
| 189 | Yes | function / [object Function] | 0 | metadata | react_runtime | Inferred | React runtime helper (sample call throws Minified React error #321 on invalid hook usage) | runtime_exports_index.json slot 189 function metadata/call result |
| 190 | Yes | object / [object Object] | 0 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 190 captured_value |
| 191 | Yes | object / [object Array] | 0 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 191 captured array |
| 192 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 192 function metadata/call result |
| 193 | Yes | boolean / [object Boolean] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 193 captured_value |
| 194 | Yes | boolean / [object Boolean] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 194 captured_value |
| 195 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 195 captured_value |
| 196 | Yes | object / [object Object] | 13 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 196 captured_value |
| 197 | Yes | function / [object Function] | 0 | metadata | react_runtime | Inferred | React runtime helper (sample call throws Minified React error #321 on invalid hook usage) | runtime_exports_index.json slot 197 function metadata/call result |
| 198 | Yes | object / [object Array] | 4 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 198 captured array |
| 199 | Yes | object / [object Object] | 8 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 199 metadata_only |
| 200 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 200 function metadata/call result |
| 201 | Yes | symbol / [object Symbol] | 0 | metadata | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 201 metadata_only |
| 202 | Yes | object / [object Array] | 1 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 202 captured array |
| 203 | Yes | object / [object Object] | 8 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 203 metadata_only |
| 204 | Yes | function / [object Function] | 0 | metadata | react_runtime | Inferred | React runtime helper (sample call throws Minified React error #321 on invalid hook usage) | runtime_exports_index.json slot 204 function metadata/call result |
| 205 | Yes | object / [object Object] | 8 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 205 metadata_only |
| 206 | Yes | object / [object Object] | 0 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 206 captured_value |
| 207 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 207 function metadata/call result |
| 208 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 208 function metadata/call result |
| 209 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 209 function metadata/call result |
| 210 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 210 function metadata/call result |
| 211 | Yes | object / [object Array] | 3 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 211 captured array |
| 212 | Yes | object / [object Object] | 4 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 212 captured_value |
| 213 | Yes | object / [object Object] | 4 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 213 captured_value |
| 214 | Yes | object / [object Array] | 9 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 214 captured array |
| 215 | Yes | object / [object Object] | 1 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 215 captured_value |
| 216 | Yes | string / [object String] | 0 | value | mui | Confirmed | MUI default font-family string constant (Roboto/Helvetica/Arial) | runtime/runtime_exports_index.json slot 216 preview |
| 217 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 217 captured_value |
| 218 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 218 captured_value |
| 219 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 219 captured_value |
| 220 | Yes | object / [object Array] | 25 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 220 captured array |
| 221 | Yes | object / [object Array] | 3 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 221 captured array |
| 222 | Yes | object / [object Object] | 4 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 222 captured_value |
| 223 | Yes | object / [object Object] | 7 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 223 captured_value |
| 224 | Yes | object / [object Object] | 8 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 224 captured_value |
| 225 | Yes | object / [object Array] | 7 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 225 captured array |
| 226 | Yes | object / [object Object] | 14 | value | mui | Confirmed | MUI theme configuration object (direction=ltr; palette/breakpoints/spacing/shape/typography keys) | runtime_modules_full.json slot 226 captured object keys |
| 227 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 227 function metadata/call result |
| 228 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 228 function metadata/call result |
| 229 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 229 function metadata/call result |
| 230 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 230 function metadata/call result |
| 231 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 231 function metadata/call result |
| 232 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 232 function metadata/call result |
| 233 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 233 function metadata/call result |
| 234 | Yes | object / [object Array] | 1 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 234 captured array |
| 235 | Yes | object / [object Array] | 1 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 235 captured array |
| 236 | Yes | object / [object Array] | 5 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 236 captured array |
| 237 | Yes | object / [object Object] | 9 | value | mui | Confirmed | MUI theme configuration object (direction=ltr; palette/breakpoints/spacing/shape/typography keys) | runtime_modules_full.json slot 237 captured object keys |
| 238 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 238 function metadata/call result |
| 239 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 239 function metadata/call result |
| 240 | Yes | function / [object Function] | 0 | metadata | mui | Inferred | Emotion/MUI style helper (sample call reads __emotion_styles) | runtime_exports_index.json slot 240 function metadata/call result |
| 241 | Yes | object / [object Array] | 1 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 241 captured array |
| 242 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 242 function metadata/call result |
| 243 | Yes | object / [object Array] | 9 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 243 captured array |
| 244 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 244 function metadata/call result |
| 245 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 245 metadata_only |
| 246 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 246 captured_value |
| 247 | Yes | object / [object Object] | 1 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 247 captured_value |
| 248 | Yes | object / [object Module] | 18 | value | mui | Confirmed | MUI utility exports (createSvgIcon, refs, event hooks, class-name generator, etc.) | runtime_exports_index.json slot 248 keys |
| 249 | Yes | object / [object Object] | 1 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 249 captured_value |
| 250 | Yes | object / [object Object] | 8 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 250 metadata_only |
| 251 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 251 function metadata/call result |
| 252 | Yes | object / [object Array] | 5 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 252 captured array |
| 253 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 253 function metadata/call result |
| 254 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 254 metadata_only |
| 255 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 255 captured_value |
| 256 | Yes | object / [object Object] | 7 | value | mui | Confirmed | MUI component class-name map (MuiTouchRipple) | runtime_modules_full.json slot 256 captured value contains Mui class tokens |
| 257 | Yes | object / [object Array] | 3 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 257 captured array |
| 258 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 258 function metadata/call result |
| 259 | No | — | — | absent | undefined | Confirmed | Undefined runtime export slot (no module/export captured at this numeric slot) | runtime/runtime_exports_index.json: slot absent |
| 260 | No | — | — | absent | undefined | Confirmed | Undefined runtime export slot (no module/export captured at this numeric slot) | runtime/runtime_exports_index.json: slot absent |
| 261 | No | — | — | absent | undefined | Confirmed | Undefined runtime export slot (no module/export captured at this numeric slot) | runtime/runtime_exports_index.json: slot absent |
| 262 | No | — | — | absent | undefined | Confirmed | Undefined runtime export slot (no module/export captured at this numeric slot) | runtime/runtime_exports_index.json: slot absent |
| 263 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 263 captured_value |
| 264 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 264 captured_value |
| 265 | Yes | object / [object Object] | 4 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 265 captured_value |
| 266 | Yes | object / [object Object] | 4 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 266 captured_value |
| 267 | Yes | object / [object Object] | 4 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 267 captured_value |
| 268 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 268 metadata_only |
| 269 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 269 metadata_only |
| 270 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 270 captured_value |
| 271 | Yes | object / [object Object] | 3 | value | mui | Confirmed | MUI component class-name map (MuiButtonBase) | runtime_modules_full.json slot 271 captured value contains Mui class tokens |
| 272 | Yes | object / [object Array] | 29 | value | component_prop_list | Confirmed | Component prop-name list array (data shape confirmed; target component not explicitly labeled) | runtime_modules_full.json slot 272 captured array of prop names |
| 273 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 273 function metadata/call result |
| 274 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 274 metadata_only |
| 275 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 275 captured_value |
| 276 | Yes | object / [object Object] | 14 | value | mui | Confirmed | MUI component class-name map (MuiIconButton) | runtime_modules_full.json slot 276 captured value contains Mui class tokens |
| 277 | Yes | object / [object Array] | 7 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 277 captured array |
| 278 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 278 function metadata/call result |
| 279 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 279 metadata_only |
| 280 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 280 captured_value |
| 281 | Yes | object / [object Array] | 8 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 281 captured array |
| 282 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 282 function metadata/call result |
| 283 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 283 metadata_only |
| 284 | Yes | object / [object Object] | 11 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 284 captured_value |
| 285 | Yes | object / [object Object] | 5 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 285 captured_value |
| 286 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 286 function metadata/call result |
| 287 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 287 captured_value |
| 288 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 288 captured_value |
| 289 | Yes | object / [object Array] | 5 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 289 captured array |
| 290 | Yes | object / [object Object] | 1 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 290 captured_value |
| 291 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 291 captured_value |
| 292 | Yes | object / [object Object] | 8 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 292 metadata_only |
| 293 | Yes | object / [object Object] | 20 | value | mui | Confirmed | MUI component class-name map (MuiInputBase) | runtime_modules_full.json slot 293 captured value contains Mui class tokens |
| 294 | Yes | object / [object Array] | 38 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 294 captured array |
| 295 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 295 function metadata/call result |
| 296 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 296 function metadata/call result |
| 297 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 297 function metadata/call result |
| 298 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 298 metadata_only |
| 299 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 299 metadata_only |
| 300 | Yes | object / [object Object] | 6 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 300 captured_value |
| 301 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 301 captured_value |
| 302 | Yes | object / [object Object] | 21 | value | mui | Confirmed | MUI component class-name map (MuiInput, MuiInputBase) | runtime_modules_full.json slot 302 captured value contains Mui class tokens |
| 303 | Yes | object / [object Object] | 21 | value | mui | Confirmed | MUI component class-name map (MuiInputBase, MuiOutlinedInput) | runtime_modules_full.json slot 303 captured value contains Mui class tokens |
| 304 | Yes | object / [object Object] | 21 | value | mui | Confirmed | MUI component class-name map (MuiFilledInput, MuiInputBase) | runtime_modules_full.json slot 304 captured value contains Mui class tokens |
| 305 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 305 captured_value |
| 306 | Yes | object / [object Array] | 14 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 306 captured array |
| 307 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 307 captured_value |
| 308 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 308 captured_value |
| 309 | Yes | object / [object Array] | 11 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 309 captured array |
| 310 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 310 function metadata/call result |
| 311 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 311 metadata_only |
| 312 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 312 captured_value |
| 313 | Yes | object / [object Object] | 25 | value | mui | Confirmed | MUI component class-name map (MuiBadge) | runtime_modules_full.json slot 313 captured value contains Mui class tokens |
| 314 | Yes | object / [object Array] | 16 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 314 captured array |
| 315 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 315 captured_value |
| 316 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 316 captured_value |
| 317 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 317 function metadata/call result |
| 318 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 318 metadata_only |
| 319 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 319 metadata_only |
| 320 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 320 captured_value |
| 321 | Yes | object / [object Object] | 1 | value | mui | Confirmed | MUI component class-name map (MuiBox) | runtime_modules_full.json slot 321 captured value contains Mui class tokens |
| 322 | Yes | object / [object Object] | 14 | value | mui | Confirmed | MUI theme configuration object (direction=ltr; palette/breakpoints/spacing/shape/typography keys) | runtime_modules_full.json slot 322 captured object keys |
| 323 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 323 captured_value |
| 324 | Yes | object / [object Object] | 54 | value | mui | Confirmed | MUI component class-name map (MuiButton) | runtime_modules_full.json slot 324 captured value contains Mui class tokens |
| 325 | Yes | object / [object Object] | 8 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 325 metadata_only |
| 326 | Yes | object / [object Object] | 8 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 326 metadata_only |
| 327 | Yes | object / [object Array] | 14 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 327 captured array |
| 328 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 328 function metadata/call result |
| 329 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 329 function metadata/call result |
| 330 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 330 metadata_only |
| 331 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 331 metadata_only |
| 332 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 332 metadata_only |
| 333 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 333 captured_value |
| 334 | Yes | object / [object Array] | 8 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 334 captured array |
| 335 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 335 function metadata/call result |
| 336 | No | — | — | absent | undefined | Confirmed | Undefined runtime export slot (no module/export captured at this numeric slot) | runtime/runtime_exports_index.json: slot absent |
| 337 | No | — | — | absent | undefined | Confirmed | Undefined runtime export slot (no module/export captured at this numeric slot) | runtime/runtime_exports_index.json: slot absent |
| 338 | No | — | — | absent | undefined | Confirmed | Undefined runtime export slot (no module/export captured at this numeric slot) | runtime/runtime_exports_index.json: slot absent |
| 339 | No | — | — | absent | undefined | Confirmed | Undefined runtime export slot (no module/export captured at this numeric slot) | runtime/runtime_exports_index.json: slot absent |
| 340 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 340 captured_value |
| 341 | Yes | object / [object Object] | 4 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 341 captured_value |
| 342 | Yes | object / [object Object] | 4 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 342 captured_value |
| 343 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 343 function metadata/call result |
| 344 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 344 metadata_only |
| 345 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 345 metadata_only |
| 346 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 346 metadata_only |
| 347 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 347 captured_value |
| 348 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 348 function metadata/call result |
| 349 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 349 function metadata/call result |
| 350 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 350 function metadata/call result |
| 351 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 351 function metadata/call result |
| 352 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | DOM selector string constant (focusable-element selector list) | runtime/runtime_exports_index.json slot 352 preview |
| 353 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 353 captured_value |
| 354 | Yes | object / [object Array] | 26 | value | component_prop_list | Confirmed | Component prop-name list array (data shape confirmed; target component not explicitly labeled) | runtime_modules_full.json slot 354 captured array of prop names |
| 355 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 355 function metadata/call result |
| 356 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 356 metadata_only |
| 357 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 357 metadata_only |
| 358 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 358 captured_value |
| 359 | Yes | object / [object Object] | 15 | value | mui | Confirmed | MUI component class-name map (MuiDialog) | runtime_modules_full.json slot 359 captured value contains Mui class tokens |
| 360 | Yes | object / [object Object] | 8 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 360 metadata_only |
| 361 | Yes | object / [object Array] | 20 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 361 captured array |
| 362 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 362 metadata_only |
| 363 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 363 function metadata/call result |
| 364 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 364 metadata_only |
| 365 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 365 metadata_only |
| 366 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 366 metadata_only |
| 367 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 367 captured_value |
| 368 | Yes | object / [object Object] | 1 | value | mui | Confirmed | MUI component class-name map (MuiDialogTitle) | runtime_modules_full.json slot 368 captured value contains Mui class tokens |
| 369 | Yes | object / [object Array] | 2 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 369 captured array |
| 370 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 370 function metadata/call result |
| 371 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 371 metadata_only |
| 372 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 372 captured_value |
| 373 | Yes | object / [object Object] | 14 | value | mui | Confirmed | MUI component class-name map (MuiDivider) | runtime_modules_full.json slot 373 captured value contains Mui class tokens |
| 374 | Yes | object / [object Array] | 16 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 374 captured array |
| 375 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 375 captured_value |
| 376 | Yes | object / [object Array] | 1 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 376 captured array |
| 377 | Yes | object / [object Array] | 14 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 377 captured array |
| 378 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 378 function metadata/call result |
| 379 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 379 function metadata/call result |
| 380 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 380 metadata_only |
| 381 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 381 metadata_only |
| 382 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 382 metadata_only |
| 383 | Yes | object / [object Object] | 4 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 383 captured_value |
| 384 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 384 captured_value |
| 385 | Yes | object / [object Array] | 10 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 385 captured array |
| 386 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 386 function metadata/call result |
| 387 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 387 metadata_only |
| 388 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 388 metadata_only |
| 389 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 389 captured_value |
| 390 | Yes | object / [object Array] | 13 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 390 captured array |
| 391 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 391 function metadata/call result |
| 392 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 392 metadata_only |
| 393 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 393 captured_value |
| 394 | Yes | object / [object Object] | 9 | value | mui | Confirmed | MUI component class-name map (MuiFormHelperText) | runtime_modules_full.json slot 394 captured value contains Mui class tokens |
| 395 | Yes | object / [object Array] | 10 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 395 captured array |
| 396 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 396 function metadata/call result |
| 397 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 397 metadata_only |
| 398 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 398 captured_value |
| 399 | Yes | object / [object Object] | 8 | value | mui | Confirmed | MUI component class-name map (MuiFormLabel) | runtime_modules_full.json slot 399 captured value contains Mui class tokens |
| 400 | Yes | object / [object Array] | 9 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 400 captured array |
| 401 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 401 function metadata/call result |
| 402 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 402 metadata_only |
| 403 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 403 metadata_only |
| 404 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 404 captured_value |
| 405 | Yes | object / [object Array] | 14 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 405 captured array |
| 406 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 406 captured_value |
| 407 | Yes | boolean / [object Boolean] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 407 captured_value |
| 408 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 408 captured_value |
| 409 | Yes | object / [object Array] | 9 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 409 captured array |
| 410 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 410 function metadata/call result |
| 411 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 411 metadata_only |
| 412 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 412 metadata_only |
| 413 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 413 captured_value |
| 414 | Yes | object / [object Object] | 9 | value | mui | Confirmed | MUI component class-name map (MuiInputAdornment) | runtime_modules_full.json slot 414 captured value contains Mui class tokens |
| 415 | Yes | object / [object Array] | 7 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 415 captured array |
| 416 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 416 function metadata/call result |
| 417 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 417 function metadata/call result |
| 418 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 418 metadata_only |
| 419 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 419 captured_value |
| 420 | Yes | object / [object Array] | 5 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 420 captured array |
| 421 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 421 function metadata/call result |
| 422 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 422 metadata_only |
| 423 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 423 captured_value |
| 424 | Yes | object / [object Array] | 5 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 424 captured array |
| 425 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 425 function metadata/call result |
| 426 | No | — | — | absent | undefined | Confirmed | Undefined runtime export slot (no module/export captured at this numeric slot) | runtime/runtime_exports_index.json: slot absent |
| 427 | No | — | — | absent | undefined | Confirmed | Undefined runtime export slot (no module/export captured at this numeric slot) | runtime/runtime_exports_index.json: slot absent |
| 428 | No | — | — | absent | undefined | Confirmed | Undefined runtime export slot (no module/export captured at this numeric slot) | runtime/runtime_exports_index.json: slot absent |
| 429 | No | — | — | absent | undefined | Confirmed | Undefined runtime export slot (no module/export captured at this numeric slot) | runtime/runtime_exports_index.json: slot absent |
| 430 | No | — | — | absent | undefined | Confirmed | Undefined runtime export slot (no module/export captured at this numeric slot) | runtime/runtime_exports_index.json: slot absent |
| 431 | No | — | — | absent | undefined | Confirmed | Undefined runtime export slot (no module/export captured at this numeric slot) | runtime/runtime_exports_index.json: slot absent |
| 432 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 432 captured_value |
| 433 | Yes | object / [object Object] | 4 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 433 captured_value |
| 434 | Yes | object / [object Object] | 4 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 434 captured_value |
| 435 | Yes | object / [object Object] | 4 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 435 captured_value |
| 436 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 436 function metadata/call result |
| 437 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 437 function metadata/call result |
| 438 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 438 metadata_only |
| 439 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 439 metadata_only |
| 440 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 440 metadata_only |
| 441 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 441 metadata_only |
| 442 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 442 captured_value |
| 443 | Yes | object / [object Object] | 8 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 443 metadata_only |
| 444 | Yes | object / [object Array] | 6 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 444 captured array |
| 445 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 445 function metadata/call result |
| 446 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 446 metadata_only |
| 447 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 447 captured_value |
| 448 | Yes | object / [object Object] | 2 | value | mui | Confirmed | MUI component class-name map (MuiListItemIcon) | runtime_modules_full.json slot 448 captured value contains Mui class tokens |
| 449 | Yes | object / [object Object] | 6 | value | mui | Confirmed | MUI component class-name map (MuiListItemText) | runtime_modules_full.json slot 449 captured value contains Mui class tokens |
| 450 | Yes | object / [object Array] | 9 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 450 captured array |
| 451 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 451 captured_value |
| 452 | Yes | object / [object Array] | 1 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 452 captured array |
| 453 | Yes | object / [object Array] | 19 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 453 captured array |
| 454 | Yes | object / [object Array] | 1 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 454 captured array |
| 455 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 455 function metadata/call result |
| 456 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 456 metadata_only |
| 457 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 457 metadata_only |
| 458 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 458 captured_value |
| 459 | Yes | object / [object Array] | 1 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 459 captured array |
| 460 | Yes | object / [object Array] | 14 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 460 captured array |
| 461 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 461 captured_value |
| 462 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 462 captured_value |
| 463 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 463 function metadata/call result |
| 464 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 464 metadata_only |
| 465 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 465 metadata_only |
| 466 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 466 metadata_only |
| 467 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 467 captured_value |
| 468 | Yes | object / [object Object] | 7 | value | mui | Confirmed | MUI component class-name map (MuiMenuItem) | runtime_modules_full.json slot 468 captured value contains Mui class tokens |
| 469 | Yes | object / [object Array] | 9 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 469 captured array |
| 470 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 470 function metadata/call result |
| 471 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 471 function metadata/call result |
| 472 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 472 metadata_only |
| 473 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 473 captured_value |
| 474 | Yes | object / [object Object] | 14 | value | mui | Confirmed | MUI component class-name map (MuiNativeSelect) | runtime_modules_full.json slot 474 captured value contains Mui class tokens |
| 475 | Yes | object / [object Array] | 6 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 475 captured array |
| 476 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 476 function metadata/call result |
| 477 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 477 function metadata/call result |
| 478 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 478 metadata_only |
| 479 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 479 function metadata/call result |
| 480 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 480 metadata_only |
| 481 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 481 captured_value |
| 482 | Yes | object / [object Array] | 5 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 482 captured array |
| 483 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 483 metadata_only |
| 484 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 484 metadata_only |
| 485 | Yes | object / [object Array] | 8 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 485 captured array |
| 486 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 486 function metadata/call result |
| 487 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 487 metadata_only |
| 488 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 488 metadata_only |
| 489 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 489 metadata_only |
| 490 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 490 captured_value |
| 491 | Yes | object / [object Object] | 15 | value | mui | Confirmed | MUI component class-name map (MuiSelect) | runtime_modules_full.json slot 491 captured value contains Mui class tokens |
| 492 | Yes | object / [object Array] | 30 | value | component_prop_list | Confirmed | Component prop-name list array (data shape confirmed; target component not explicitly labeled) | runtime_modules_full.json slot 492 captured array of prop names |
| 493 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 493 metadata_only |
| 494 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 494 metadata_only |
| 495 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 495 metadata_only |
| 496 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 496 function metadata/call result |
| 497 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 497 captured_value |
| 498 | Yes | object / [object Array] | 21 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 498 captured array |
| 499 | Yes | object / [object Array] | 1 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 499 captured array |
| 500 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 500 function metadata/call result |
| 501 | Yes | object / [object Object] | 4 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 501 captured_value |
| 502 | Yes | object / [object Object] | 10 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 502 metadata_only |
| 503 | Yes | object / [object Object] | 10 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 503 metadata_only |
| 504 | Yes | object / [object Object] | 10 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 504 metadata_only |
| 505 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 505 captured_value |
| 506 | Yes | object / [object Array] | 32 | value | component_prop_list | Confirmed | Component prop-name list array (data shape confirmed; target component not explicitly labeled) | runtime_modules_full.json slot 506 captured array of prop names |
| 507 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 507 captured_value |
| 508 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 508 function metadata/call result |
| 509 | Yes | object / [object Object] | 9 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 509 metadata_only |
| 510 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 510 captured_value |
| 511 | Yes | object / [object Object] | 18 | value | mui | Confirmed | MUI utility exports (createSvgIcon, refs, event hooks, class-name generator, etc.) | runtime_exports_index.json slot 511 keys |
| 512 | Yes | object / [object Object] | 0 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 512 captured_value |
| 513 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 513 function metadata/call result |
| 514 | Yes | string / [object String] | 0 | value | external_url_constant | Confirmed | External URL constant | runtime_modules_full.json slot 514 captured URL string |
| 515 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | Google reCAPTCHA v3 public site-key string constant (matches live script render key in dependency evidence) | runtime/runtime_exports_index.json slot 515 preview |
| 516 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | Cloudflare Turnstile public site-key string constant (matches Turnstile script evidence) | runtime/runtime_exports_index.json slot 516 preview |
| 517 | Yes | string / [object String] | 0 | value | external_url_constant | Confirmed | External URL constant | runtime_modules_full.json slot 517 captured URL string |
| 518 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 518 captured string |
| 519 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 519 captured string |
| 520 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 520 captured string |
| 521 | Yes | object / [object Promise] | 0 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 521 captured_value |
| 522 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 522 function metadata/call result |
| 523 | Yes | boolean / [object Boolean] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 523 captured_value |
| 524 | Yes | object / [object Promise] | 0 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 524 captured_value |
| 525 | Yes | object / [object Null] | 0 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 525 metadata_only |
| 526 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 526 captured string |
| 527 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 527 captured string |
| 528 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 528 captured string |
| 529 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 529 captured string |
| 530 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 530 captured string |
| 531 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 531 captured string |
| 532 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 532 captured string |
| 533 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 533 captured string |
| 534 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 534 captured string |
| 535 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 535 captured string |
| 536 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 536 captured string |
| 537 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 537 captured string |
| 538 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 538 captured string |
| 539 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 539 function metadata/call result |
| 540 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 540 function metadata/call result |
| 541 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 541 function metadata/call result |
| 542 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 542 function metadata/call result |
| 543 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 543 function metadata/call result |
| 544 | Yes | object / [object Null] | 0 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 544 metadata_only |
| 545 | Yes | boolean / [object Boolean] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 545 captured_value |
| 546 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 546 function metadata/call result |
| 547 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 547 function metadata/call result |
| 548 | Yes | object / [object Null] | 0 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 548 metadata_only |
| 549 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 549 function metadata/call result |
| 550 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 550 captured string |
| 551 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 551 function metadata/call result |
| 552 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 552 function metadata/call result |
| 553 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 553 function metadata/call result |
| 554 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 554 function metadata/call result |
| 555 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 555 function metadata/call result |
| 556 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 556 function metadata/call result |
| 557 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 557 function metadata/call result |
| 558 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 558 function metadata/call result |
| 559 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 559 function metadata/call result |
| 560 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 560 function metadata/call result |
| 561 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 561 function metadata/call result |
| 562 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 562 function metadata/call result |
| 563 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 563 function metadata/call result |
| 564 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 564 function metadata/call result |
| 565 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 565 function metadata/call result |
| 566 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 566 function metadata/call result |
| 567 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 567 function metadata/call result |
| 568 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 568 function metadata/call result |
| 569 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 569 function metadata/call result |
| 570 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 570 captured string |
| 571 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 571 captured string |
| 572 | Yes | string / [object String] | 0 | value | external_url_constant | Confirmed | External URL constant | runtime_modules_full.json slot 572 captured URL string |
| 573 | Yes | object / [object Array] | 13 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 573 captured array |
| 574 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 574 function metadata/call result |
| 575 | Yes | function / [object Function] | 0 | metadata | react_runtime | Inferred | React runtime helper (sample call throws Minified React error #321 on invalid hook usage) | runtime_exports_index.json slot 575 function metadata/call result |
| 576 | Yes | object / [object Object] | 7 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 576 captured_value |
| 577 | Yes | object / [object Object] | 7 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 577 captured_value |
| 578 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 578 captured_value |
| 579 | Yes | boolean / [object Boolean] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 579 captured_value |
| 580 | Yes | boolean / [object Boolean] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 580 captured_value |
| 581 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 581 function metadata/call result |
| 582 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 582 function metadata/call result |
| 583 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 583 function metadata/call result |
| 584 | No | — | — | absent | undefined | Confirmed | Undefined runtime export slot (no module/export captured at this numeric slot) | runtime/runtime_exports_index.json: slot absent |
| 585 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | Base64 alphabet string constant | runtime/runtime_exports_index.json slot 585 preview |
| 586 | Yes | object / [object Uint8Array] | 256 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 586 captured_value |
| 587 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 587 function metadata/call result |
| 588 | Yes | boolean / [object Boolean] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 588 captured_value |
| 589 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 589 function metadata/call result |
| 590 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 590 function metadata/call result |
| 591 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 591 function metadata/call result |
| 592 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 592 captured string |
| 593 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 593 function metadata/call result |
| 594 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 594 function metadata/call result |
| 595 | No | — | — | absent | undefined | Confirmed | Undefined runtime export slot (no module/export captured at this numeric slot) | runtime/runtime_exports_index.json: slot absent |
| 596 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 596 captured_value |
| 597 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 597 function metadata/call result |
| 598 | Yes | object / [object Window] | 30/3150 (truncated) | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 598 metadata_only |
| 599 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 599 captured string |
| 600 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 600 function metadata/call result |
| 601 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 601 function metadata/call result |
| 602 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 602 captured_value |
| 603 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 603 function metadata/call result |
| 604 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 604 function metadata/call result |
| 605 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 605 function metadata/call result |
| 606 | Yes | boolean / [object Boolean] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 606 captured_value |
| 607 | Yes | boolean / [object Boolean] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 607 captured_value |
| 608 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 608 function metadata/call result |
| 609 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 609 function metadata/call result |
| 610 | Yes | boolean / [object Boolean] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 610 captured_value |
| 611 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 611 function metadata/call result |
| 612 | Yes | boolean / [object Boolean] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 612 captured_value |
| 613 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 613 function metadata/call result |
| 614 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 614 function metadata/call result |
| 615 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 615 function metadata/call result |
| 616 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 616 function metadata/call result |
| 617 | Yes | object / [object Object] | 3 | value | socket_engine | Inferred | Engine.IO transport implementations map (websocket, polling, webtransport) | runtime_modules_full.json slot 617 keys/values |
| 618 | Yes | object / [object RegExp] | 0 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 618 captured_value |
| 619 | Yes | object / [object Array] | 14 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 619 captured array |
| 620 | Yes | boolean / [object Boolean] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 620 captured_value |
| 621 | Yes | object / [object Array] | 0 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 621 captured array |
| 622 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 622 function metadata/call result |
| 623 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 623 function metadata/call result |
| 624 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 624 function metadata/call result |
| 625 | Yes | boolean / [object Boolean] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 625 captured_value |
| 626 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 626 function metadata/call result |
| 627 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 627 function metadata/call result |
| 628 | Yes | boolean / [object Boolean] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 628 captured_value |
| 629 | Yes | boolean / [object Boolean] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 629 captured_value |
| 630 | Yes | object / [object Array] | 6 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 630 captured array |
| 631 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 631 captured_value |
| 632 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 632 function metadata/call result |
| 633 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 633 function metadata/call result |
| 634 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 634 function metadata/call result |
| 635 | Yes | object / [object Module] | 4 | value | socket_engine | Confirmed | engine.io-parser module (PacketType, Encoder, Decoder, protocol=5) | runtime_modules_full.json slot 635 captured keys/values |
| 636 | Yes | object / [object Object] | 6 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 636 captured_value |
| 637 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 637 function metadata/call result |
| 638 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 638 function metadata/call result |
| 639 | Yes | object / [object Object] | 0 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 639 captured_value |
| 640 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 640 function metadata/call result |
| 641 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 641 captured_value |
| 642 | Yes | object / [object Null] | 0 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 642 metadata_only |
| 643 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 643 function metadata/call result |
| 644 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 644 function metadata/call result |
| 645 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 645 function metadata/call result |
| 646 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 646 function metadata/call result |
| 647 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 647 function metadata/call result |
| 648 | Yes | object / [object Null] | 0 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 648 metadata_only |
| 649 | Yes | string / [object String] | 0 | value | opaque_string_constant | Unknown | String constant (exact usage not determined) | runtime_modules_full.json slot 649 captured string |
| 650 | Yes | boolean / [object Boolean] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 650 captured_value |
| 651 | Yes | object / [object Null] | 0 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 651 metadata_only |
| 652 | Yes | string / [object String] | 0 | value | opaque_string_constant | Unknown | String constant (exact usage not determined) | runtime_modules_full.json slot 652 captured string |
| 653 | Yes | string / [object String] | 0 | value | opaque_string_constant | Unknown | String constant (exact usage not determined) | runtime_modules_full.json slot 653 captured string |
| 654 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 654 captured string |
| 655 | Yes | string / [object String] | 0 | value | opaque_string_constant | Unknown | String constant (exact usage not determined) | runtime_modules_full.json slot 655 captured string |
| 656 | Yes | object / [object Null] | 0 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 656 metadata_only |
| 657 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 657 captured_value |
| 658 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 658 captured_value |
| 659 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 659 captured_value |
| 660 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 660 captured_value |
| 661 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 661 function metadata/call result |
| 662 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 662 function metadata/call result |
| 663 | Yes | object / [object Null] | 0 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 663 metadata_only |
| 664 | Yes | object / [object Null] | 0 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 664 metadata_only |
| 665 | Yes | object / [object Null] | 0 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 665 metadata_only |
| 666 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 666 function metadata/call result |
| 667 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 667 function metadata/call result |
| 668 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 668 function metadata/call result |
| 669 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 669 function metadata/call result |
| 670 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 670 function metadata/call result |
| 671 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 671 function metadata/call result |
| 672 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 672 function metadata/call result |
| 673 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 673 function metadata/call result |
| 674 | Yes | object / [object Set] | 0 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 674 captured_value |
| 675 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 675 function metadata/call result |
| 676 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 676 captured string |
| 677 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 677 captured string |
| 678 | Yes | object / [object Object] | 373 | value | translation_dictionary | Confirmed | Arabic -> English translation dictionary (373 entries; Arabic UI keys mapped to English strings) | runtime_modules_full.json slot 678 captured object (373 keys) |
| 679 | Yes | object / [object Array] | 4 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 679 captured array |
| 680 | Yes | object / [object WeakMap] | 0 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 680 captured_value |
| 681 | Yes | object / [object WeakMap] | 0 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 681 captured_value |
| 682 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 682 captured string |
| 683 | Yes | object / [object Set] | 0 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 683 captured_value |
| 684 | Yes | object / [object Array] | 36 | value | routing | Confirmed | Reference route-key list (36 canonical route keys in order) | runtime_modules_full.json slot 684 captured value (36 strings) |
| 685 | Yes | object / [object Array] | 36 | value | routing | Confirmed | Route path list (36 paths; legacy/alternate salted path table) | runtime_modules_full.json slot 685 captured value (36 path strings) |
| 686 | Yes | object / [object Object] | 36 | value | routing | Confirmed | Route-key -> legacy salted path map (36 entries) | runtime_modules_full.json slot 686 captured object keys |
| 687 | Yes | object / [object Object] | 36 | value | routing | Confirmed | Salted path -> numeric index map (36 keys, includes decoy alias entries) | runtime_modules_full.json slot 687 captured object |
| 688 | Yes | string / [object String] | 0 | value | routing | Confirmed | LocalStorage route-salt key constant ('bcare_route_salt') | runtime_modules_full.json slot 688 captured string |
| 689 | Yes | object / [object Object] | 36 | value | routing | Confirmed | Route-key -> salted path map (36 entries; current salt table) | runtime_modules_full.json slot 689 captured object keys |
| 690 | Yes | object / [object Object] | 36 | value | routing | Confirmed | Salted path -> route-key lookup map (36 entries) [index-key snapshot conflict; captured keys used] | runtime_modules_full.json slot 690 captured object mapping |
| 691 | Yes | object / [object Set] | 0 | value | routing | Inferred | Empty Set value snapshot (members not captured; semantic purpose unknown) | runtime/runtime_exports_index.json typeTag [object Set] |
| 692 | Yes | object / [object Array] | 4 | value | routing | Confirmed | Route alias key list (start, renew, cartobuy, customcard) | runtime_modules_full.json slot 692 captured array |
| 693 | Yes | object / [object Object] | 4 | value | routing | Confirmed | Route alias path -> key map (/start, /renew, /cartobuy, /customcard) | runtime_modules_full.json slot 693 captured object |
| 694 | Yes | object / [object Null] | 0 | metadata | routing | Confirmed | Null export value (metadata only) | runtime/runtime_exports_index.json typeTag [object Null] |
| 695 | Yes | function / [object Function] | 0 | metadata | routing | Inferred | Function that destructures 'navigate' on invocation (React Router context consumer candidate; exact export name not captured) | runtime/runtime_exports_index.json call result: Cannot destructure property 'navigate' of 'undefined' |
| 696 | Yes | string / [object String] | 0 | value | asset_or_ui_data_constant | Confirmed | Asset path string constant (/assets/walaa-CxGFC8id.jpg) | runtime_modules_full.json slot 696 captured string |
| 697 | Yes | string / [object String] | 0 | value | asset_or_ui_data_constant | Confirmed | Asset path string constant (/assets/altawneih-DahdIMEz.jpg) | runtime_modules_full.json slot 697 captured string |
| 698 | Yes | string / [object String] | 0 | value | asset_or_ui_data_constant | Confirmed | Asset path string constant (/assets/salamih-vy3h9_Y7.webp) | runtime_modules_full.json slot 698 captured string |
| 699 | Yes | string / [object String] | 0 | value | asset_or_ui_data_constant | Confirmed | Asset path string constant (/assets/medgulf-sn3wnMCj.png) | runtime_modules_full.json slot 699 captured string |
| 700 | Yes | string / [object String] | 0 | value | asset_or_ui_data_constant | Confirmed | Asset path string constant (/assets/alwataneh-DTZZErG2.png) | runtime_modules_full.json slot 700 captured string |
| 701 | Yes | string / [object String] | 0 | value | asset_or_ui_data_constant | Confirmed | Asset path string constant (/assets/takafl rajhi-D8y0-MAU.jpg) | runtime_modules_full.json slot 701 captured string |
| 702 | Yes | object / [object Map] | 0 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 702 captured_value |
| 703 | Yes | object / [object Set] | 0 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 703 captured_value |
| 704 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 704 captured string |
| 705 | Yes | object / [object Object] | 6 | value | mui | Confirmed | MUI component class-name map (MuiInputLabel, MuiOutlinedInput, MuiSelect) | runtime_modules_full.json slot 705 captured value contains Mui class tokens |
| 706 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 706 function metadata/call result |
| 707 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 707 function metadata/call result |
| 708 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 708 function metadata/call result |
| 709 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 709 function metadata/call result |
| 710 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 710 function metadata/call result |
| 711 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 711 captured_value |
| 712 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 712 function metadata/call result |
| 713 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 713 function metadata/call result |
| 714 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 714 function metadata/call result |
| 715 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 715 function metadata/call result |
| 716 | Yes | object / [object Object] | 20 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 716 captured_value |
| 717 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 717 function metadata/call result |
| 718 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 718 function metadata/call result |
| 719 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 719 function metadata/call result |
| 720 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 720 captured_value |
| 721 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 721 function metadata/call result |
| 722 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 722 function metadata/call result |
| 723 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 723 function metadata/call result |
| 724 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 724 captured string |
| 725 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 725 captured_value |
| 726 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 726 captured_value |
| 727 | Yes | object / [object Null] | 0 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 727 metadata_only |
| 728 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 728 function metadata/call result |
| 729 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 729 function metadata/call result |
| 730 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 730 function metadata/call result |
| 731 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 731 function metadata/call result |
| 732 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 732 function metadata/call result |
| 733 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 733 function metadata/call result |
| 734 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 734 function metadata/call result |
| 735 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 735 function metadata/call result |
| 736 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 736 function metadata/call result |
| 737 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 737 function metadata/call result |
| 738 | Yes | object / [object Object] | 1 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 738 captured_value |
| 739 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 739 captured_value |
| 740 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 740 captured_value |
| 741 | Yes | string / [object String] | 0 | value | asset_or_ui_data_constant | Confirmed | Embedded data URI image constant | runtime_modules_full.json slot 741 captured data URI string |
| 742 | Yes | string / [object String] | 0 | value | asset_or_ui_data_constant | Confirmed | Asset path string constant (/assets/giftsIcon-CyOIDjPY.svg) | runtime_modules_full.json slot 742 captured string |
| 743 | Yes | string / [object String] | 0 | value | asset_or_ui_data_constant | Confirmed | Embedded data URI image constant | runtime_modules_full.json slot 743 captured data URI string |
| 744 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 744 captured string |
| 745 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 745 captured_value |
| 746 | Yes | object / [object Array] | 8 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 746 captured array |
| 747 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 747 function metadata/call result |
| 748 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 748 function metadata/call result |
| 749 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 749 function metadata/call result |
| 750 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 750 function metadata/call result |
| 751 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 751 function metadata/call result |
| 752 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 752 captured string |
| 753 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 753 captured string |
| 754 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 754 captured string |
| 755 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 755 captured_value |
| 756 | Yes | string / [object String] | 0 | value | asset_or_ui_data_constant | Confirmed | Asset path string constant (/assets/cards-DEvwsDKR.webp) | runtime_modules_full.json slot 756 captured string |
| 757 | Yes | string / [object String] | 0 | value | asset_or_ui_data_constant | Confirmed | Asset path string constant (/assets/cards-all-BF_GftTO.png) | runtime_modules_full.json slot 757 captured string |
| 758 | Yes | string / [object String] | 0 | value | asset_or_ui_data_constant | Confirmed | Asset path string constant (/assets/MASTERCARD-c-cbvoz1.png) | runtime_modules_full.json slot 758 captured string |
| 759 | Yes | string / [object String] | 0 | value | asset_or_ui_data_constant | Confirmed | Asset path string constant (/assets/mada-with-border-CettaOB4.png) | runtime_modules_full.json slot 759 captured string |
| 760 | Yes | string / [object String] | 0 | value | asset_or_ui_data_constant | Confirmed | Asset path string constant (/assets/apple2-DCsBAHzw.webp) | runtime_modules_full.json slot 760 captured string |
| 761 | Yes | string / [object String] | 0 | value | asset_or_ui_data_constant | Confirmed | Asset path string constant (/assets/madaa-BuWw8utV.png) | runtime_modules_full.json slot 761 captured string |
| 762 | Yes | string / [object String] | 0 | value | asset_or_ui_data_constant | Confirmed | Asset path string constant (/assets/visaa-ChDn8RQp.png) | runtime_modules_full.json slot 762 captured string |
| 763 | Yes | object / [object Object] | 4 | value | mui | Confirmed | MUI component class-name map (MuiFormHelperText, MuiInputLabel, MuiOutlinedInput) | runtime_modules_full.json slot 763 captured value contains Mui class tokens |
| 764 | Yes | string / [object String] | 0 | value | asset_or_ui_data_constant | Confirmed | Embedded data URI image constant | runtime_modules_full.json slot 764 captured data URI string |
| 765 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 765 function metadata/call result |
| 766 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 766 function metadata/call result |
| 767 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 767 function metadata/call result |
| 768 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 768 function metadata/call result |
| 769 | Yes | string / [object String] | 0 | metadata | asset_or_ui_data_constant | Confirmed | Embedded data URI image constant (metadata-only index preview) | runtime/runtime_exports_index.json slot 769 preview begins data: |
| 770 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 770 captured_value |
| 771 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 771 captured_value |
| 772 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 772 captured_value |
| 773 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 773 function metadata/call result |
| 774 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 774 function metadata/call result |
| 775 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 775 function metadata/call result |
| 776 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 776 captured string |
| 777 | Yes | object / [object Array] | 6 | value | asset_or_ui_data_constant | Confirmed | Mobile carrier logo list (6 carriers with asset paths) | runtime_modules_full.json slot 777 captured array |
| 778 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 778 function metadata/call result |
| 779 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 779 function metadata/call result |
| 780 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 780 function metadata/call result |
| 781 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 781 function metadata/call result |
| 782 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 782 function metadata/call result |
| 783 | Yes | function / [object Function] | 0 | metadata | react_runtime | Inferred | React runtime helper (sample call throws Minified React error #321 on invalid hook usage) | runtime_exports_index.json slot 783 function metadata/call result |
| 784 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 784 function metadata/call result |
| 785 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 785 function metadata/call result |
| 786 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 786 function metadata/call result |
| 787 | Yes | function / [object Function] | 0 | metadata | react_runtime | Inferred | React runtime helper (sample call throws Minified React error #321 on invalid hook usage) | runtime_exports_index.json slot 787 function metadata/call result |
| 788 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 788 function metadata/call result |
| 789 | Yes | function / [object Function] | 0 | metadata | react_runtime | Inferred | React runtime helper (sample call throws Minified React error #321 on invalid hook usage) | runtime_exports_index.json slot 789 function metadata/call result |
| 790 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 790 function metadata/call result |
| 791 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 791 function metadata/call result |
| 792 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 792 function metadata/call result |
| 793 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 793 function metadata/call result |
| 794 | Yes | string / [object String] | 0 | value | arabic_ui_copy_constant | Confirmed | Arabic UI copy/status string constant | runtime_modules_full.json slot 794 captured Arabic string |
| 795 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 795 captured string |
| 796 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 796 captured string |
| 797 | Yes | boolean / [object Boolean] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 797 captured_value |
| 798 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 798 captured_value |
| 799 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 799 captured_value |
| 800 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 800 captured_value |
| 801 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 801 captured string |
| 802 | Yes | string / [object String] | 0 | value | asset_or_ui_data_constant | Confirmed | Asset path string constant (/assets/face_scan_light-DjgwpVbJ.png) | runtime_modules_full.json slot 802 captured string |
| 803 | Yes | object / [object Map] | 0 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 803 captured_value |
| 804 | Yes | string / [object String] | 0 | value | arabic_ui_copy_constant | Confirmed | Arabic UI copy/status string constant | runtime_modules_full.json slot 804 captured Arabic string |
| 805 | Yes | object / [object Object] | 5 | value | mui | Confirmed | MUI component class-name map (MuiFormLabel, MuiInputLabel, MuiOutlinedInput) | runtime_modules_full.json slot 805 captured value contains Mui class tokens |
| 806 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 806 captured_value |
| 807 | Yes | string / [object String] | 0 | value | arabic_ui_copy_constant | Confirmed | Arabic UI copy/status string constant | runtime_modules_full.json slot 807 captured Arabic string |
| 808 | Yes | string / [object String] | 0 | value | arabic_ui_copy_constant | Confirmed | Arabic UI copy/status string constant | runtime_modules_full.json slot 808 captured Arabic string |
| 809 | Yes | string / [object String] | 0 | value | arabic_ui_copy_constant | Confirmed | Arabic UI copy/status string constant | runtime_modules_full.json slot 809 captured Arabic string |
| 810 | Yes | string / [object String] | 0 | value | arabic_ui_copy_constant | Confirmed | Arabic UI copy/status string constant | runtime_modules_full.json slot 810 captured Arabic string |
| 811 | Yes | string / [object String] | 0 | value | arabic_ui_copy_constant | Confirmed | Arabic UI copy/status string constant | runtime_modules_full.json slot 811 captured Arabic string |
| 812 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 812 captured string |
| 813 | Yes | object / [object Object] | 5 | value | mui | Confirmed | MUI component class-name map (MuiFormLabel, MuiInputLabel, MuiOutlinedInput) | runtime_modules_full.json slot 813 captured value contains Mui class tokens |
| 814 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 814 function metadata/call result |
| 815 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 815 function metadata/call result |
| 816 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 816 function metadata/call result |
| 817 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 817 function metadata/call result |
| 818 | No | — | — | absent | undefined | Confirmed | Undefined runtime export slot (no module/export captured at this numeric slot) | runtime/runtime_exports_index.json: slot absent |
| 819 | No | — | — | absent | undefined | Confirmed | Undefined runtime export slot (no module/export captured at this numeric slot) | runtime/runtime_exports_index.json: slot absent |
| 820 | Yes | boolean / [object Boolean] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 820 captured_value |
| 821 | No | — | — | absent | undefined | Confirmed | Undefined runtime export slot (no module/export captured at this numeric slot) | runtime/runtime_exports_index.json: slot absent |
| 822 | Yes | boolean / [object Boolean] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 822 captured_value |
| 823 | Yes | object / [object Navigator] | 0 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 823 captured_value |
| 824 | Yes | object / [object RegExp] | 0 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 824 captured_value |
| 825 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 825 captured_value |
| 826 | No | — | — | absent | undefined | Confirmed | Undefined runtime export slot (no module/export captured at this numeric slot) | runtime/runtime_exports_index.json: slot absent |
| 827 | No | — | — | absent | undefined | Confirmed | Undefined runtime export slot (no module/export captured at this numeric slot) | runtime/runtime_exports_index.json: slot absent |
| 828 | Yes | boolean / [object Boolean] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 828 captured_value |
| 829 | No | — | — | absent | undefined | Confirmed | Undefined runtime export slot (no module/export captured at this numeric slot) | runtime/runtime_exports_index.json: slot absent |
| 830 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 830 captured_value |
| 831 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 831 captured_value |
| 832 | No | — | — | absent | undefined | Confirmed | Undefined runtime export slot (no module/export captured at this numeric slot) | runtime/runtime_exports_index.json: slot absent |
| 833 | No | — | — | absent | undefined | Confirmed | Undefined runtime export slot (no module/export captured at this numeric slot) | runtime/runtime_exports_index.json: slot absent |
| 834 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 834 function metadata/call result |
| 835 | Yes | object / [object Array] | 0 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 835 captured array |
| 836 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 836 function metadata/call result |
| 837 | No | — | — | absent | undefined | Confirmed | Undefined runtime export slot (no module/export captured at this numeric slot) | runtime/runtime_exports_index.json: slot absent |
| 838 | No | — | — | absent | undefined | Confirmed | Undefined runtime export slot (no module/export captured at this numeric slot) | runtime/runtime_exports_index.json: slot absent |
| 839 | No | — | — | absent | undefined | Confirmed | Undefined runtime export slot (no module/export captured at this numeric slot) | runtime/runtime_exports_index.json: slot absent |
| 840 | Yes | object / [object RegExp] | 0 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 840 captured_value |
| 841 | No | — | — | absent | undefined | Confirmed | Undefined runtime export slot (no module/export captured at this numeric slot) | runtime/runtime_exports_index.json: slot absent |
| 842 | No | — | — | absent | undefined | Confirmed | Undefined runtime export slot (no module/export captured at this numeric slot) | runtime/runtime_exports_index.json: slot absent |
| 843 | No | — | — | absent | undefined | Confirmed | Undefined runtime export slot (no module/export captured at this numeric slot) | runtime/runtime_exports_index.json: slot absent |
| 844 | Yes | object / [object Object] | 0 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 844 captured_value |
| 845 | Yes | boolean / [object Boolean] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 845 captured_value |
| 846 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 846 function metadata/call result |
| 847 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 847 function metadata/call result |
| 848 | No | — | — | absent | undefined | Confirmed | Undefined runtime export slot (no module/export captured at this numeric slot) | runtime/runtime_exports_index.json: slot absent |
| 849 | Yes | symbol / [object Symbol] | 0 | metadata | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 849 metadata_only |
| 850 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 850 function metadata/call result |
| 851 | No | — | — | absent | undefined | Confirmed | Undefined runtime export slot (no module/export captured at this numeric slot) | runtime/runtime_exports_index.json: slot absent |
| 852 | No | — | — | absent | undefined | Confirmed | Undefined runtime export slot (no module/export captured at this numeric slot) | runtime/runtime_exports_index.json: slot absent |
| 853 | Yes | symbol / [object Symbol] | 0 | metadata | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 853 metadata_only |
| 854 | Yes | symbol / [object Symbol] | 0 | metadata | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 854 metadata_only |
| 855 | Yes | symbol / [object Symbol] | 0 | metadata | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 855 metadata_only |
| 856 | Yes | symbol / [object Symbol] | 0 | metadata | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 856 metadata_only |
| 857 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 857 function metadata/call result |
| 858 | No | — | — | absent | undefined | Confirmed | Undefined runtime export slot (no module/export captured at this numeric slot) | runtime/runtime_exports_index.json: slot absent |
| 859 | Yes | object / [object Uint8Array] | 31 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 859 captured_value |
| 860 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 860 function metadata/call result |
| 861 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 861 function metadata/call result |
| 862 | Yes | string / [object String] | 0 | value | external_url_constant | Confirmed | External URL constant | runtime_modules_full.json slot 862 captured URL string |
| 863 | Yes | string / [object String] | 0 | value | external_url_constant | Confirmed | External URL constant | runtime_modules_full.json slot 863 captured URL string |
| 864 | Yes | object / [object Object] | 7 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 864 captured_value |
| 865 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 865 captured string |
| 866 | Yes | object / [object Null] | 0 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 866 metadata_only |
| 867 | Yes | object / [object Null] | 0 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 867 metadata_only |
| 868 | Yes | object / [object Null] | 0 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 868 metadata_only |
| 869 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 869 captured_value |
| 870 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 870 captured string |
| 871 | Yes | boolean / [object Boolean] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 871 captured_value |
| 872 | Yes | boolean / [object Boolean] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 872 captured_value |
| 873 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 873 captured_value |
| 874 | Yes | string / [object String] | 0 | value | arabic_ui_copy_constant | Confirmed | Arabic UI copy/status string constant | runtime_modules_full.json slot 874 captured Arabic string |
| 875 | Yes | string / [object String] | 0 | value | arabic_ui_copy_constant | Confirmed | Arabic UI copy/status string constant | runtime_modules_full.json slot 875 captured Arabic string |
| 876 | Yes | string / [object String] | 0 | value | arabic_ui_copy_constant | Confirmed | Arabic UI copy/status string constant | runtime_modules_full.json slot 876 captured Arabic string |
| 877 | Yes | string / [object String] | 0 | value | arabic_ui_copy_constant | Confirmed | Arabic UI copy/status string constant | runtime_modules_full.json slot 877 captured Arabic string |
| 878 | Yes | string / [object String] | 0 | value | arabic_ui_copy_constant | Confirmed | Arabic UI copy/status string constant | runtime_modules_full.json slot 878 captured Arabic string |
| 879 | Yes | string / [object String] | 0 | value | arabic_ui_copy_constant | Confirmed | Arabic UI copy/status string constant | runtime_modules_full.json slot 879 captured Arabic string |
| 880 | Yes | string / [object String] | 0 | value | arabic_ui_copy_constant | Confirmed | Arabic UI copy/status string constant | runtime_modules_full.json slot 880 captured Arabic string |
| 881 | Yes | object / [object Object] | 7 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 881 captured_value |
| 882 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 882 function metadata/call result |
| 883 | Yes | string / [object String] | 0 | value | arabic_ui_copy_constant | Confirmed | Arabic UI copy/status string constant | runtime_modules_full.json slot 883 captured Arabic string |
| 884 | Yes | string / [object String] | 0 | value | arabic_ui_copy_constant | Confirmed | Arabic UI copy/status string constant | runtime_modules_full.json slot 884 captured Arabic string |
| 885 | Yes | string / [object String] | 0 | value | arabic_ui_copy_constant | Confirmed | Arabic UI copy/status string constant | runtime_modules_full.json slot 885 captured Arabic string |
| 886 | Yes | string / [object String] | 0 | value | arabic_ui_copy_constant | Confirmed | Arabic UI copy/status string constant | runtime_modules_full.json slot 886 captured Arabic string |
| 887 | Yes | string / [object String] | 0 | value | arabic_ui_copy_constant | Confirmed | Arabic UI copy/status string constant | runtime_modules_full.json slot 887 captured Arabic string |
| 888 | Yes | string / [object String] | 0 | value | arabic_ui_copy_constant | Confirmed | Arabic UI copy/status string constant | runtime_modules_full.json slot 888 captured Arabic string |
| 889 | Yes | string / [object String] | 0 | value | arabic_ui_copy_constant | Confirmed | Arabic UI copy/status string constant | runtime_modules_full.json slot 889 captured Arabic string |
| 890 | Yes | string / [object String] | 0 | value | arabic_ui_copy_constant | Confirmed | Arabic UI copy/status string constant | runtime_modules_full.json slot 890 captured Arabic string |
| 891 | Yes | string / [object String] | 0 | value | arabic_ui_copy_constant | Confirmed | Arabic UI copy/status string constant | runtime_modules_full.json slot 891 captured Arabic string |
| 892 | Yes | object / [object Array] | 5 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 892 captured array |
| 893 | Yes | object / [object Object] | 4 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 893 captured_value |
| 894 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 894 captured_value |
| 895 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 895 captured_value |
| 896 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 896 captured string |
| 897 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 897 captured string |
| 898 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 898 captured_value |
| 899 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 899 captured string |
| 900 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 900 captured string |
| 901 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 901 captured_value |
| 902 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 902 captured string |
| 903 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 903 captured string |
| 904 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 904 captured_value |
| 905 | Yes | number / [object Number] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 905 captured_value |
| 906 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 906 function metadata/call result |
| 907 | Yes | string / [object String] | 0 | value | ui_class_constant | Confirmed | UI className string constant (health form input/select styling) | runtime/runtime_exports_index.json slot 907 preview |
| 908 | Yes | string / [object String] | 0 | value | ui_class_constant | Confirmed | UI className string constant (health form input/select styling) | runtime/runtime_exports_index.json slot 908 preview |
| 909 | Yes | string / [object String] | 0 | value | ui_class_constant | Confirmed | UI className string constant (health form input/select styling) | runtime/runtime_exports_index.json slot 909 preview |
| 910 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 910 function metadata/call result |
| 911 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 911 function metadata/call result |
| 912 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 912 function metadata/call result |
| 913 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 913 function metadata/call result |
| 914 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 914 function metadata/call result |
| 915 | Yes | object / [object Array] | 12 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 915 captured array |
| 916 | Yes | string / [object String] | 0 | value | ui_class_constant | Confirmed | UI className string constant (health form input/select styling) | runtime/runtime_exports_index.json slot 916 preview |
| 917 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 917 function metadata/call result |
| 918 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 918 function metadata/call result |
| 919 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 919 function metadata/call result |
| 920 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 920 function metadata/call result |
| 921 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 921 function metadata/call result |
| 922 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 922 function metadata/call result |
| 923 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 923 function metadata/call result |
| 924 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 924 function metadata/call result |
| 925 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 925 function metadata/call result |
| 926 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 926 function metadata/call result |
| 927 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 927 function metadata/call result |
| 928 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 928 function metadata/call result |
| 929 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 929 function metadata/call result |
| 930 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 930 function metadata/call result |
| 931 | Yes | object / [object Object] | 1 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 931 captured_value |
| 932 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 932 captured_value |
| 933 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 933 captured_value |
| 934 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 934 captured_value |
| 935 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 935 captured_value |
| 936 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 936 captured_value |
| 937 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 937 captured_value |
| 938 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 938 captured_value |
| 939 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 939 captured_value |
| 940 | Yes | object / [object Object] | 2 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 940 captured_value |
| 941 | Yes | string / [object String] | 0 | value | literal_storage_event_constant | Confirmed | String constant (client storage key / event name / literal) | runtime_modules_full.json slot 941 captured string |
| 942 | Yes | string / [object String] | 0 | value | external_url_constant | Confirmed | External URL constant | runtime_modules_full.json slot 942 captured URL string |
| 943 | Yes | object / [object Null] | 0 | metadata | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 943 metadata_only |
| 944 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 944 function metadata/call result |
| 945 | Yes | object / [object Array] | 3 | value | asset_or_ui_data_constant | Confirmed | Vehicle insurance option cards with icon asset paths (3 entries) | runtime_modules_full.json slot 945 captured array |
| 946 | Yes | object / [object Object] | 3 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 946 captured_value |
| 947 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 947 function metadata/call result |
| 948 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 948 function metadata/call result |
| 949 | Yes | object / [object Set] | 0 | value | routing | Inferred | Empty Set value snapshot (members not captured; semantic purpose unknown) | runtime/runtime_exports_index.json typeTag [object Set] |
| 950 | Yes | object / [object Object] | 36 | value | routing | Confirmed | Salted path -> route-key lookup map (36 entries) [index-key snapshot conflict; captured keys used] | runtime_modules_full.json slot 950 captured object mapping |
| 951 | Yes | function / [object Function] | 0 | value | routing | Inferred | Function with sample call returning '/' (route-related helper candidate; exact role not proven) | runtime/runtime_exports_index.json function call result 'ok' |
| 952 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 952 function metadata/call result |
| 953 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 953 function metadata/call result |
| 954 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 954 function metadata/call result |
| 955 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 955 function metadata/call result |
| 956 | Yes | object / [object Array] | 6 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 956 captured array |
| 957 | Yes | object / [object Array] | 4 | value | asset_or_ui_data_constant | Confirmed | Promotional slider items with alt text and asset paths (4 entries) | runtime_modules_full.json slot 957 captured array |
| 958 | Yes | object / [object Array] | 4 | value | asset_or_ui_data_constant | Confirmed | Product category image cards with asset paths (4 entries) | runtime_modules_full.json slot 958 captured array |
| 959 | Yes | object / [object Array] | 3 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 959 captured array |
| 960 | Yes | object / [object Array] | 3 | value | opaque_data | Unknown | Array/data-table export (captured value; semantic role not determined) | runtime_modules_full.json slot 960 captured array |
| 961 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 961 function metadata/call result |
| 962 | Yes | function / [object Function] | 0 | metadata | react_runtime | Inferred | React runtime helper (sample call throws Minified React error #321 on invalid hook usage) | runtime_exports_index.json slot 962 function metadata/call result |
| 963 | Yes | function / [object Function] | 0 | metadata | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 963 function metadata/call result |
| 964 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 964 function metadata/call result |
| 965 | Yes | function / [object Function] | 0 | value | function_introspection_only | Unknown | Function export (name/arity/introspection call recorded; semantic role not determined) | runtime_exports_index.json slot 965 function metadata/call result |
| 966 | Yes | boolean / [object Boolean] | 0 | value | opaque_data | Unknown | Primitive/symbol export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 966 captured_value |
| 967 | Yes | function / [object Function] | 0 | metadata | react_runtime | Inferred | React runtime helper (sample call throws Minified React error #321 on invalid hook usage) | runtime_exports_index.json slot 967 function metadata/call result |
| 968 | Yes | object / [object Object] | 1 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 968 captured_value |
| 969 | Yes | object / [object Object] | 6 | value | opaque_data | Unknown | Object export (captured value or metadata; semantic role not determined) | runtime_modules_full.json slot 969 captured_value |
| 970 | Yes | object / [object Object] | 14 | value | mui | Confirmed | MUI theme configuration object (direction=rtl; palette/breakpoints/spacing/shape/typography keys) | runtime_modules_full.json slot 970 captured object keys |

## Appendix B — Truncated key lists and snapshot-key conflicts

### B.1 Truncated archived key lists (3 slots)

| Slot | Type | KeyCount | Keys archived | Reason / limit |
|---:|---|---:|---:|---|
| 0 | object / [object Object] | 36 | 30 | Metadata-only archived key sample; remaining keys not captured in archive; not reconstructed. Sample: Children, Component, Fragment, Profiler, PureComponent, StrictMode, Suspense, __SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED |
| 1 | object / [object Module] | 37 | 30 | Metadata-only archived key sample; remaining keys not captured in archive; not reconstructed. Sample: default, Children, Component, Fragment, Profiler, PureComponent, StrictMode, Suspense |
| 598 | object / [object Window] | 3150 | 30 | Metadata-only archived key sample; remaining keys not captured in archive; not reconstructed. Sample: window, self, document, name, location, customElements, history, navigation |

### B.2 Captured-value vs archived-index key-list snapshot conflicts (2 slots)

| Slot | keyCount | Index key sample (30 of 36) | Captured-value keys (36) | Handling |
|---:|---:|---|---|---|
| 690 | 36 | /, /1qt1crw1cy, /7yj7a81ity, /1lrfgn8aj3, /b649mw1i48, … | /, /1eo167u1m3, /1nu3o1ys3z, /1vosivmcin, /1kah2hi1r9, … | Captured-value keys retained (36); index sample NOT merged. Archived snapshots differ; cause Unknown (not proven); both raw sources preserved. |
| 950 | 36 | /, /1qt1crw1cy, /7yj7a81ity, /1lrfgn8aj3, /b649mw1i48, … | /, /1eo167u1m3, /1nu3o1ys3z, /1vosivmcin, /1kah2hi1r9, … | Captured-value keys retained (36); index sample NOT merged. Archived snapshots differ; cause Unknown (not proven); both raw sources preserved. |

## Appendix C — Undefined slots (34)

```
259, 260, 261, 262, 336, 337, 338, 339, 426, 427, 428, 429, 430, 431, 584, 595, 818, 819, 821, 826, 827, 829, 832, 833, 837, 838, 839, 841, 842, 843, 848, 851, 852, 858
```

## Appendix D — `hasAsset` runtime slots (19)

| Slot | Bucket | Role | Related asset IDs |
|---:|---|---|---|
| 696 | asset_or_ui_data_constant | Asset path string constant (/assets/walaa-CxGFC8id.jpg) | asset:walaa-CxGFC8id.jpg |
| 697 | asset_or_ui_data_constant | Asset path string constant (/assets/altawneih-DahdIMEz.jpg) | asset:altawneih-DahdIMEz.jpg |
| 698 | asset_or_ui_data_constant | Asset path string constant (/assets/salamih-vy3h9_Y7.webp) | asset:salamih-vy3h9_Y7.webp |
| 699 | asset_or_ui_data_constant | Asset path string constant (/assets/medgulf-sn3wnMCj.png) | asset:medgulf-sn3wnMCj.png |
| 700 | asset_or_ui_data_constant | Asset path string constant (/assets/alwataneh-DTZZErG2.png) | asset:alwataneh-DTZZErG2.png |
| 701 | asset_or_ui_data_constant | Asset path string constant (/assets/takafl rajhi-D8y0-MAU.jpg) | asset:takafl rajhi-D8y0-MAU.jpg |
| 742 | asset_or_ui_data_constant | Asset path string constant (/assets/giftsIcon-CyOIDjPY.svg) | asset:giftsIcon-CyOIDjPY.svg |
| 756 | asset_or_ui_data_constant | Asset path string constant (/assets/cards-DEvwsDKR.webp) | asset:cards-DEvwsDKR.webp |
| 757 | asset_or_ui_data_constant | Asset path string constant (/assets/cards-all-BF_GftTO.png) | asset:cards-all-BF_GftTO.png |
| 758 | asset_or_ui_data_constant | Asset path string constant (/assets/MASTERCARD-c-cbvoz1.png) | asset:MASTERCARD-c-cbvoz1.png |
| 759 | asset_or_ui_data_constant | Asset path string constant (/assets/mada-with-border-CettaOB4.png) | asset:mada-with-border-CettaOB4.png |
| 760 | asset_or_ui_data_constant | Asset path string constant (/assets/apple2-DCsBAHzw.webp) | asset:apple2-DCsBAHzw.webp |
| 761 | asset_or_ui_data_constant | Asset path string constant (/assets/madaa-BuWw8utV.png) | asset:madaa-BuWw8utV.png |
| 762 | asset_or_ui_data_constant | Asset path string constant (/assets/visaa-ChDn8RQp.png) | asset:visaa-ChDn8RQp.png |
| 777 | asset_or_ui_data_constant | Mobile carrier logo list (6 carriers with asset paths) | asset:mobily.png, asset:redbull.png, asset:salam.png, asset:stc.png, asset:virgin.png, asset:zain.png |
| 802 | asset_or_ui_data_constant | Asset path string constant (/assets/face_scan_light-DjgwpVbJ.png) | asset:face_scan_light-DjgwpVbJ.png |
| 945 | asset_or_ui_data_constant | Vehicle insurance option cards with icon asset paths (3 entries) | asset:custom.svg, asset:new.svg |
| 957 | asset_or_ui_data_constant | Promotional slider items with alt text and asset paths (4 entries) | asset:ehsan-mobile-ar-BTfZb8Eu.webp, asset:fantasy-mobile-ar-nDd4_-ci.webp, asset:tameeni-hero-ar-DszFcSgK.webp, asset:tameeni-offers-ar-HpawujAW.webp |
| 958 | asset_or_ui_data_constant | Product category image cards with asset paths (4 entries) | asset:doctor-DvAxE_rX.jpg, asset:handshake-DxAXnCW1.jpg, asset:hero-BX9n69Vx.jpg |

## Appendix E — Export registry integrity check

- `runtime-exports-937.json` records: **937**; unique slot IDs: **937**; all defined slots in `0..970` absent from `runtime-slots-analysis.json` undefined list.
- Total property keys listed across the 937 exports: **3640**; slots with at least one key: **414**.
- Slots flagged `export_keys_truncated`: **[0, 1, 598]**.
- Slots flagged `index_keys_conflict`: **[690, 950]**.

---

*Appendix generated by `tools/audit/phase1_render_runtime_appendix.py` from the Phase 1 JSON evidence; do not hand-edit generated rows.*
