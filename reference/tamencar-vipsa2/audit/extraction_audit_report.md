# Final Extraction & Completeness Audit Report — tamencar-vipsa2

Date: 2026-12-29
Reference URL: https://tamencar-vipsa2.web.app/
Archive root: `insurance_TAMENI/reference/tamencar-vipsa2/` (~46 MB)
Verification script: `insurance_TAMENI/tools/audit/verify_reference_archive.py`

## 1. Executive summary

A fresh from-scratch extraction was run rather than relying on the previous 122-file set. It combined:
- a live browser crawl of the reference in desktop and mobile viewports (including language switch, scrolling, menu/modal interactions);
- a mounted-runtime crawl of all 36 salted routes plus loginflow state variants in desktop/mobile and Arabic/English, with interaction clicks and dynamic network capture;
- static scans of the bundle, CSS, HTML, extracted runtime data, and all captured DOM states;
- fresh download/validation of every candidate host path, every Google Fonts file, inline assets, root probe files, and explicitly referenced external runtime artifacts;
- SHA-256 comparisons against the previous archive and the local public mirror;
- an automated offline completeness/parity verification script.

Headline results:
- **110 original `/assets` binaries, 2 root host files, and 3 live program files (HTML/JS/CSS)** were extracted and SHA-256 verified, plus 40 unique WOFF2 font files, 4 Google Fonts CSS, 61 inline SVGs, 8 data URIs, and 21 archived external resource bodies (14 live-captured + 7 referenced-CDN downloads).
- **No new missing catalogue asset was discovered** beyond the archived 122 legacy `/assets` candidates, but the fresh crawl did discover:
  - 2 additional original host root files: `/favicon.svg` (9,522 bytes) and `/robots.txt` (1,014 bytes);
  - all 4 Google Fonts CSS responses and **40 unique WOFF2 files** (75 `@font-face` records, 1,764,104 bytes);
  - **61 unique inline SVGs** (1,950 occurrences) and **8 complete data URIs** (19 occurrences);
  - dynamic assets such as `/assets/motor-english-mobile2.png` loaded only during the `details` route, plus `ios-ar.png`/`android-ar.png` on NAFSE click, `call.gif` on phone-verification routes, `loader.gif`/`face.png` on Nafse states, and CSS-backed `smecover`/`motor_bg_ar` on healthcare step 1;
  - **7 referenced external runtime resources** (Turnstile API script, MediaPipe tasks-vision 0.10.14 wasm loader/SIMD/non-SIMD files, MediaPipe face_landmarker model, package metadata);
  - runtime-export metadata for **937 defined module exports across 971 slots** (clarifying the earlier 590-entry filtered archive; `runtime_modules_full.json` updated additively while preserving the 590 values).
- **110 / 122 legacy `/assets` paths yield original binaries** (all SHA-256 verified). **12 paths return the SPA HTML fallback on the live reference host itself**, so no original binary exists to extract; reconstructed local compatibility files are kept separate and clearly flagged.
- **83 / 84 = 98.81%** of assets observed in captured reference states/CSS/network/runtime have an **original** binary archived; the one missing original is `/assets/bks/mada.png` (reference returns HTML; local reconstructed fallback exists). Across all 122 legacy paths, original completion is **110 / 122 = 90.16%**; local reconstructed coverage is 122/122, with 12 files explicitly flagged as reconstructions.
- **0 uncatalogued dynamic `/assets` resources**, **0 HTML placeholders inside original binaries**, **0 corrupt validated files**, **0 local mirror mismatches**.
- Final project verification: typecheck, lint, unit tests (24 tests), production build, Playwright release check (0 browser errors), 36-route browser smoke (0 JS errors), and 122/122 local asset HTTP checks passed.

## 2. Totals discovered / extracted / failed

### Host `/assets/*` candidates (122 paths probed fresh)

| Outcome | Count | Details / reasons |
|---|---:|---|
| Discovered candidate paths | 122 | Union of prior archive paths, static literal paths, DOM/CSS/network captures; all probed fresh |
| Original binaries extracted | 110 | 61 PNG, 20 WebP, 14 JPG, 13 SVG, 2 GIF; SHA-256 match archive + local mirror |
| Failed original extraction | 12 | Live host returns HTTP 200 `text/html` SPA `index.html` for all 12; no original binary available; all PNG fallback reconstructions archived separately |
| Additional valid originals found beyond prior 122 | 0 | Fresh crawl found no new valid `/assets` path; all captured network assets were already in the 122-path set |
| Root-level files | 2 original | `/favicon.svg`, `/robots.txt` newly archived; other probed root paths (`favicon.ico`, `favicon.png`, `apple-touch-icon.png`, `manifest*.json/webmanifest`, `sitemap.xml`, `sw.js`, `service-worker.js`, source maps, `.well-known/security.txt`) all return SPA HTML (absent) |

Format counts of the 110 original binaries: **PNG 61, WebP 20, JPG 14, SVG 13, GIF 2**. Adding 12 reconstructed PNG fallbacks gives 122 legacy paths (PNG 61 original + 12 reconstructed, WebP 20, JPG 14, SVG 13, GIF 2). No video/audio files were found in bundle/CSS/DOM/network captures; media count = 0.

Reference observation classes for the 122 paths:
- `observed_reference` (DOM/CSS/network/runtime/literal evidence): **83 original** + 1 unavailable fallback (`/assets/bks/mada.png`, used on `alinma` where the reference itself requests the path and receives HTML).
- `local_reconstruction_only_unobserved_in_reference_capture`: **14 valid originals** referenced only in local rebuilt source (kept as host originals).
- `host_archived_unobserved`: **13 valid originals** reachable on the host and archived but not observed in any captured state/corpus.
- `fallback_local_compatibility_unobserved_in_reference_capture`: **11 reconstructed fallback files** kept only for local compatibility.

### Fonts, CSS, inline, program, data, external

| Class | Count | Status / notes |
|---|---:|---|
| Google Fonts CSS responses | 4 | Archived verbatim (Cairo, Readex Pro, Noto Kufi Arabic, IBM Plex Sans Arabic) |
| `@font-face` records referenced | 75 | All 75 map to downloaded WOFF2 files |
| Unique WOFF2 files | 40 | 1,764,104 bytes total; all magic validated `wOF2`; 0 failed |
| Reference CSS bundle | 1 | 138,076 bytes; ~1,698 rule blocks, ~864 selectors, 37 keyframes, 40 media queries, 2 Google Fonts `@import`s, 125 unique custom properties, 0 `@font-face` inside bundle CSS, no SCSS source |
| Inline `<svg>` elements | 61 unique | 1,950 occurrences across 198 DOM snapshots; all saved and XML-validated |
| Data URIs | 8 complete unique | 19 occurrences: 7 SVG + 1 WebP; 1 incomplete protocol-prefix fragment ignored (not saved as asset) |
| JS bundle | 1 original | 3,503,392 bytes; SHA-256 `703d97fefed68b125f2a84caf20a46cc0c20c0be0f801414671629e4e860ea6e`; 0 dynamic JS chunks observed; no source maps (`.map` requests return HTML) |
| Runtime module slots/exports | 971 slots / 937 defined | 34 undefined slots; `runtime_modules_full.json` updated additively (590 preserved value entries + 347 metadata-only entries); full slot inventory in `runtime/runtime_exports_index.json`; legacy copy in `runtime/runtime_modules_values_legacy_590.json` |
| Data/string artifacts | 7 derived JSON artifacts | `strings.json` (11,126 strings), `arabic_strings.json`, `missing_arabic.json`, `runtime_modules_full.json`, `runtime_data_modules.json`, `routes_probe.json`, `runtime_exports_index.json` |
| DOM snapshots | 198 HTML files | 36 legacy canonical + 4×36 fresh ar/en/mobile/mobile_en + 18 state variants; 0-byte/23-byte guard placeholders documented |
| External live-capture responses | 15 observed / 14 archived bodies | 1 failed/aborted response recorded; includes Google Fonts, reCAPTCHA scripts/CSS/font/logo, etc. |
| External referenced runtime resources downloaded | 7 | Turnstile API JS (90,678 B), MediaPipe metadata, 2 wasm loaders + 2 wasm binaries, face_landmarker model (3,758,596 B); all SHA-256 recorded |

Central file inventory totals **202 rows**: 122 `/assets` rows (107 image + 13 icon + 2 animation), 1 `vite.svg` fallback icon, 2 root files, 40 font files, 4 stylesheet rows, 4 program rows, 7 data rows, 22 external-resource rows (15 live-captured + 7 referenced downloads). All rows carry filename, original path, type/format, bytes, source URL, local path, public mirror path where applicable, usage pages/components, extraction success, SHA-256, match status, dimensions, duplicate group, and provenance.

## 3. Libraries, dependencies, components

Observed reference stack (evidence in `audit/dependency_inventory.json`):
- React **18.3.1** (runtime export version evidence), react-dom **18.3.1-next-f1338f8080-20240426**.
- React Router **6.30.2** / `@remix-run/router` **1.23.1** (embedded license banners).
- React Router-based hash router with salt key `bcare_route_salt` (24 hex chars), dual 32-bit FNV over `salt|key|bcare`, base36 concatenation sliced to 10 chars; 36 route keys, 38 trap paths, 4 short aliases.
- `socket.io-client` + `engine.io` embedded client (chat/realtime), `@mui/material` components (MuiButton/MuiDialog/MuiDrawer/MuiSelect/MuiLinearProgress etc.), lucide icons (`lucide lucide-*` classes).
- `@mediapipe/tasks-vision` **0.10.14** (explicit CDN URL) and face_landmarker model URL; Cloudflare Turnstile explicit script/key; Google reCAPTCHA v3 site key `6LdBVyAtAAAAAGd0sLVB5wM2g-nFnvDCrZJyKGzE` (live script captured); Google Fonts.
- Styling: compiled utility CSS (Tailwind-style output) plus custom styles and CSS-in-JS/MUI classes; exact Tailwind version not provable from obfuscated bundle. Build tool inferred as Vite from `/assets` hashed entry naming and `/vite.svg` reference.
- Local reconstruction stack (separate): Next.js 15.4.6, React 19.1.0, TypeScript ^5.7.2, Tailwind ^3.4.17, PostCSS ^8.4.49, zod ^3.24.1. Versions differ from the reference; this is a reconstruction, not original source.

External providers observed/referenced: `tamencar-vipsa2.web.app`, `fonts.googleapis.com`, `fonts.gstatic.com`, `www.google.com`, `www.gstatic.com`, `challenges.cloudflare.com`, `cdn.jsdelivr.net`, `storage.googleapis.com`, `doctamworkerme.mysemitgo.workers.dev`, `mojaz.com.sa` (outbound link), `mui.com` (error link). The workers API base and `/breinit`, `/api/user/init` endpoints are referenced by the bundle/previous probes, but no successful live backend response was captured; harness mocks were used solely to mount routes. Outbound link targets (`mojaz.com.sa/mojaz/`, `mui.com/...`) are links, not downloaded assets.

Components: the reference ships one obfuscated production bundle; original React component files and exact module-to-component mapping are **not recoverable** and are not claimed. The local TypeScript/Next.js rebuild has 36 route-to-component mappings across 72 local source files, with 4 shared modules/global components (`components/ChatWidget.tsx`, `lib/mock-data.ts`, `lib/payment.ts`, `app/globals.css`). `audit/component_inventory.json` records local files, hashes, and direct asset references; `audit/route_resource_inventory.json` maps all 36 routes to reference assets, local page sources, local DOM assets, and reference/local-only differences.

## 4. Routes, DOM states, and dynamic resources

- 36 salted routes verified; fresh captures cover desktop Arabic/English, mobile Arabic/English, plus loginflow state query variants (`login`, `otp`, `pin`, `getreadyface`, `face`, `requests`). Legacy 36-route DOM snapshots preserved.
- 30/36 routes rendered non-empty DOM in fresh seeded capture. Six routes rendered empty guard placeholders: `payment_success` (0 bytes), `healthcare_step3`, `healthcare_step4`, `editbooking`, `cancelbooking`, `banktransfer` (23-byte `<div class="app"></div>`). `invoice` and `pay` rendered the home fallback DOM in the seeded state; route network capture on `pay` also observed payment card assets (`apple2-DCsBAHzw.webp`, `cards-DEvwsDKR.webp`, `cards-all-BF_GftTO.png`, `mada-with-border-CettaOB4.png`), mapped as reference-only route resources.
- 19/36 routes have direct reference asset references totaling 145 route-asset relations. Highest: `pay` 27, `home` 23, `invoice` 23, `service_bas` 19, `service_prem` 19. Key dynamic observations: `details` -> `motor-english-mobile2.png`; `nafse` -> `nfico.webp`, `face.png`, `loader.gif`, `ios-ar.png`, `android-ar.png`; `nafotp` -> `loader.gif`; `phonestc`/`phonemobily` -> `call.gif`; `healthcare_step1` -> `smecover-8X3IR4Xr.png` and `motor_bg_ar-B_gVnE6q.png` (CSS `.mobile-hero`/`.mobile-hero2`); `pinu` -> `bks/atm-logo.png`; `alinma` -> fallback `bks/mada.png`.
- Local DOM comparison: all 36 routes mapped; most shared assets match; reference-only assets are 4 pay assets, 2 NAFSE modal images, `motor-english-mobile2.png` (details), and `smecover` (healthcare step 1); zero local-only mismatches in captured local DOM.

## 5. Duplicates, corrupt files, missing assets

- **Duplicates**: 23 exact SHA-256 groups documented in `audit/duplicate_report.json`; 8 groups are duplicates among original `/assets` files (e.g. top-level hashed insurer logo aliases vs `photos/*`, `bks/visa.png` vs `visa.png`). Others involve reconstructed fallback aliases or archived external copies (Google font duplicate captures, external Google CSS duplicates). No files were deleted; distinct original paths preserved.
- **Corrupt/invalid**: 0 invalid binaries/JSON among checked file resources; all original assets PIL/magic validated; 61 inline SVG XML-valid; 8 data URI decoded payloads valid (one reference payload declared `image/png` is actually `RIFF...WEBP`; preserved and documented as a reference mime mismatch). 1 incomplete `data:image/svg+xml;charset=utf-8,` protocol fragment in JS was intentionally not saved as a fake asset.
- **Missing used assets**: 1 observed reference asset has no extractable original — `/assets/bks/mada.png` (reference returns HTML; local reconstructed fallback exists and matches its DOM usage). 11 additional legacy paths with no original are unobserved in captured reference states (kept reconstructed only for local compatibility).
- **No fake originals**: `/assets/` contains only original binaries; 12 reconstructed files are under `reconstructed_html_fallback/assets/`; all inventories flag `extraction_success: false` and provenance text.

## 6. Completion percentage and remaining differences

- **Observed reference used assets:** 84 paths (83 original + 1 unavailable original). Original completion: **83/84 = 98.81%**. Rendered-path coverage with local reconstruction: 84/84 = 100%, but only 83 are original binaries.
- **All 122 legacy paths:** original completion **110/122 = 90.16%**; local coverage 122/122 with 12 reconstructions.
- **No uncatalogued dynamic asset** in network captures: 65 unique `/assets` URLs across captures all resolve to inventory entries; 0 unknown paths after parsing all 198 DOM snapshots + CSS + network captures.
- **Remaining differences / reasons:**
  1. 12 legacy `/assets` paths return HTML on the live host; original binaries do not exist there (98.81% original completion of observed used assets). `/assets/bks/mada.png` is the only one observed used by the reference DOM (`alinma`); 11 others are local legacy paths only. Reason: reference deployment is missing those binaries; cannot be fixed by extraction.
  2. Original source code/source maps are unavailable: no `.map` files, single heavily obfuscated production bundle. Component/source mapping is inferred from DOM/runtime behavior; local implementation is a separate Next.js/TS rebuild, not original source.
  3. Guarded/empty reference states: six routes render empty placeholders and two payment routes render home fallback in the captured seeded state; reference UI for those states cannot be fully extracted without additional backend/auth state. Local rebuild implements them separately (inferred/reconstructed behavior). Reason: reference route guards/backend state requirements.
  4. External dynamic/runtime resources: `doctamworkerme.mysemitgo.workers.dev` API responses were not successfully captured live (endpoints documented; harness mocks used); one reCAPTCHA `clr` response aborted (recorded); third-party CDNs (reCAPTCHA/Turnstile/MediaPipe) may change content over time. 7 explicitly referenced external artifacts downloaded and archived; outbound links not treated as assets.
  5. Element/media gaps: no audio/video files or CSS/SCSS source files exist in the reference corpus; PWA manifest/service worker/source maps all return SPA HTML (absent).

## 7. Automated completeness verification

`python3 insurance_TAMENI/tools/audit/verify_reference_archive.py` produced `audit/completeness_audit.json` with overall status **`pass_with_documented_unavailable_legacy_path`** and 15 checks:
- PASS — `original_assets_integrity`: {"expected": 110, "verified": 110, "failures": []}
- PASS — `reconstructed_fallback_provenance`: {"fallback_asset_paths": 12, "plus_vite_fallback": 1, "failures": [], "note": "Reference host returns HTTP 200 text/html SPA fallback for these paths; local reconstructed compatibility files are clearly separated and flagged, not counted as original binaries."
- PASS — `root_original_files_integrity`: {"root_files": ["/favicon.svg", "/robots.txt"], "failures": []}
- PASS — `central_inventory_covers_all_probed_legacy_paths`: {"probed_asset_paths": 122, "inventory_asset_rows": 122, "missing_from_inventory": [], "extra_in_inventory": []}
- PASS — `all_reference_asset_references_catalogued`: {"dom_files_scanned": 198, "network_capture_asset_urls": 65, "unknown_uncatalogued_asset_paths": {}}
- PASS — `fonts_archive_integrity`: {"font_face_records": 75, "unique_font_files": 40, "font_css_files": 4, "failures": [], "css_hashes_match": true}
- PASS — `inline_assets_integrity`: {"unique_inline_svgs": 61, "inline_svg_occurrences": 1950, "unique_data_uris": 8, "data_uri_occurrences": 19, "ignored_partial_fragments": 1, "failures": []}
- PASS — `duplicates_documented_not_deleted`: {"duplicate_groups": 23, "original_asset_duplicate_groups": 8, "note": "Exact SHA-256 groups only; every referenced path remains present."}
- PASS — `route_resource_coverage`: {"routes": 36, "rendered_routes": 30, "reference_guard_empty_routes": ["payment_success", "healthcare_step3", "healthcare_step4", "editbooking", "cancelbooking", "banktransfer"], "routes_with_missing_original_assets": ["alinma"]}
- PASS — `local_mirror_and_source_refs_consistent`: {"local_public_asset_files": 122, "originals_matching": 110, "fallback_matching": 12, "mirror_failures": [], "unresolved_local_source_asset_refs": []}
- PASS — `external_resources_inventory`: {"captured_live_external_responses": 15, "with_archived_bodies": 14, "failed_without_body": 1, "downloaded_referenced_external_resources": 7, "referenced_domains": 8, "failures": []}
- PASS — `archive_json_valid`: {"json_files": 34, "invalid": []}
- PASS — `program_files_integrity`: {"program_rows": 4, "files": ["index.html", "index-B6ijBjLX.js", "index-22_yRkXo.css", "pretty.js"], "failures": []}
- FAIL/DOCUMENTED — `used_reference_assets_original_completion`: {"observed_reference_assets": 84, "originals_available": 83, "missing_originals_with_documented_html_fallback": ["/assets/bks/mada.png"], "observed_original_completion_percent": 98.81, "all_122_legacy_paths_original_completion_percent": 90.16, "local_reconstru
- PASS — `no_html_placeholders_under_archive_assets`: {"files_scanned": 110, "html_placeholders": []}

The sole non-passing check is the intentional, documented `used_reference_assets_original_completion` (83/84 originals; `/assets/bks/mada.png` unavailable on the reference host). Everything else passed, including originals integrity, fallback provenance, root files, central inventory completeness, reference reference-resolution (0 uncatalogued paths), local mirror consistency (122 files: 110 originals + 12 reconstructs matching), fonts (40 unique valid WOFF2), inline assets (61 SVG + 8 data URI), duplicate documentation, route coverage, JSON validation, program hashes, external archived hashes, and no HTTP HTML placeholders under original assets.

## 8. Build, test, and browser results (final pass)

- `pnpm typecheck` — PASS (contracts, admin, client, server).
- `pnpm lint` — PASS (all packages).
- `pnpm test` — PASS: contracts 4 tests, client 12 tests, admin 3 tests, server 5 tests (24 total).
- `pnpm build` — PASS (Next.js production build, client routes generated).
- Restarted fresh production server on port 3000 (`next start`); `GET /` HTTP 200.
- Playwright `release_check.js` — PASS, all assertions including aliases, salted routes, details flows, IPAN modal/confirm, chat FAB, loginflow query, **0 browser console/page errors**.
- Playwright `smoke_ours_routes.js` — PASS across all 36 routes, **0 JS errors**.
- Local asset HTTP check — 122/122 `/assets/*` requests returned HTTP 200, valid non-HTML binary, SHA-256 matched `apps/client/public/assets/`; `/vite.svg` returned 200 `image/svg+xml` (1,497 bytes).

## 9. Compliance and provenance notes

- Previous archive files and prior audit docs were preserved; no reference file was deleted without documentation.
- 110 original host asset binaries are separated from 12 reconstructed local compatibility fallbacks; top-level `vite.svg` is flagged as reconstructed (reference serves HTML).
- Inferred/reconstructed vs original distinctions are explicit in `manifest.json`, `README.md`, `unresolved_assets.json`, `asset_inventory.*`, `completeness_audit.*`, and this report.
- The local parity implementation remains intact and verified; reference extraction reports do not claim original source code where only the obfuscated bundle exists.
