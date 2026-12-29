# tamencar-vipsa2 reference archive

Complete reference extraction and audit archive for `https://tamencar-vipsa2.web.app/` (fresh from-scratch audit on 2026-12-29). The reference is a Vite-built, heavily obfuscated single-bundle React SPA. Its original TypeScript/React source code is **not available**; this archive contains the original production artifacts plus clearly separated extracted/derived audit data and local fallback reconstructions.

## Archive layout and provenance

### Original host files (verbatim, SHA-256 verified)
- `index.html` — live HTML document (3,407 bytes; SHA-256 `b3578afd892225fee3e180a2fe26271577fb637e5ccbc742c2350bd40aeb5de0`).
- `index-B6ijBjLX.js` — production JS bundle (3,503,392 bytes; SHA-256 `703d97fefed68b125f2a84caf20a46cc0c20c0be0f801414671629e4e860ea6e`).
- `index-22_yRkXo.css` — production CSS bundle (138,076 bytes; SHA-256 `e8c40cf280ef3f1d78ae47872241b00d13c63113a04433184875895f979bea21`).
- `assets/` — **110 original binaries** downloaded fresh from the live host (61 PNG, 20 WebP, 14 JPG, 13 SVG, 2 GIF), with exact relative paths. All 110 SHA-256 hashes match both the previous archive and `apps/client/public/assets/`. See `asset_list_originals.txt`.
- `root/favicon.svg` and `root/robots.txt` — two additional original host files discovered by fresh root-path probing (`robots.txt` disallows major crawlers; `favicon.svg` is reachable but not referenced by the live document).
- `stylesheets/google-fonts/*.css` — 4 Google Fonts CSS stylesheets returned to the live page (Cairo, Readex Pro, Noto Kufi Arabic, IBM Plex Sans Arabic).
- `fonts/google/<family>/` — **40 unique WOFF2 files** (75 `@font-face` records, 1,764,104 bytes total) downloaded from the `fonts.gstatic.com` URLs in those stylesheets; all validated as WOFF2.
- `external/live_capture/` — 14 archived bodies of 15 captured third-party responses observed during the live crawl (Google reCAPTCHA scripts/CSS/font/logo, Google Fonts CSS/fonts, etc.). The one remaining response failed/aborted during capture and is documented in `audit/external_resources_inventory.json`.
- `external/referenced/` — 7 explicitly referenced external runtime resources downloaded fresh for completeness: Cloudflare Turnstile API script, `@mediapipe/tasks-vision@0.10.14` SIMD/non-SIMD wasm loaders + wasm files, MediaPipe face landmarker model, and jsDelivr package metadata.

### Reconstructed local compatibility files (NOT original binaries)
- `reconstructed_html_fallback/assets/` — 12 legacy `/assets/*` paths for which the **live reference host itself returns the SPA `index.html` (HTTP 200, text/html)** instead of an image. These files were reconstructed locally in a previous parity pass from equivalent reference assets/SVG conversions and are preserved only so the local rebuild renders images instead of broken images. They are excluded from `assets/` and flagged everywhere as reconstructed.
- `reconstructed_html_fallback/vite.svg` and top-level `vite.svg` — the live host also serves HTML for `/vite.svg`; the local replacement is a third-party Vite template favicon (1,497 bytes), not an original host file.
- `unresolved_assets.json` lists every unavailable legacy path with live status/content-type, fallback path, SHA-256 and provenance.

### Derived/extracted audit artifacts (not host files)
- `pretty.js` — beautified copy of `index-B6ijBjLX.js` (102,338 lines). The bundle remains obfuscated.
- `strings.json` (11,126 decoded strings), `arabic_strings.json`, `missing_arabic.json`.
- `runtime_data_modules.json`, `runtime_modules_full.json` (updated: preserves the earlier 590 filtered module values unchanged and adds metadata-only entries for all **937 defined exports** across 971 slots; legacy copy in `runtime/runtime_modules_values_legacy_590.json`), `runtime/runtime_exports_index.json` (full slot index, 34 undefined slots) and `runtime/exports_map_audit_helper.js` (audit harness helper, not an original file).
- `routes_probe.json`, `dom/`, and `audit/**` inventories/reports.
- `dom/` preserves the prior 36 canonical snapshots (`dom/*.html`, `_summary.json`) and adds 162 fresh reference DOM snapshots (`dom/ar/`, `dom/en/`, `dom/mobile/`, `dom/mobile_en/`, `dom/states/`) captured from the mounted reference bundle with seeded route salt/data, providers, and API mocks. Fresh captures cover desktop/mobile Arabic and English and login-flow state query variants (the reference renders the same login screen for those query variants; local rebuild adds additional state rendering).

## Key extraction results

| Area | Result |
|---|---|
| Legacy `/assets/*` paths probed | 122 candidates = 110 original binaries + 12 HTML-fallback unavailable originals |
| Original asset formats | 61 PNG, 20 WebP, 14 JPG, 13 SVG, 2 GIF |
| Reference asset usage evidence | 84 assets observed in captured reference states/CSS/network/runtime (`83 original + 1 unavailable fallback`); 14 valid originals referenced only by local rebuild source; 13 valid host originals unobserved in captured states; 11 reconstructed fallbacks unobserved in captured reference states (kept for local compatibility) |
| Used-asset original completion | **83 / 84 = 98.81%** observed original binaries available. Local reconstruction coverage is 84/84 rendered paths, with the 1 missing original flagged reconstructed. Across all 122 legacy paths, 110/122 = 90.16% original binaries available. |
| Fonts | 4 Google Fonts CSS, 75 face records, 40 unique WOFF2 files (all valid) |
| Inline resources | 61 unique inline SVG elements (1,950 occurrences across DOM snapshots), 8 complete data URIs (19 occurrences; 4 CSS SVGs, 1 Alinma inline SVG, 3 runtime data URIs including a WebP mislabeled `image/png` in the reference). 1 incomplete protocol-prefix fragment ignored. |
| CSS | 138,076 bytes, ~1,698 rule blocks / ~864 selector commas, 37 `@keyframes`, 40 media queries, 2 Google Fonts `@import`s, 125 unique custom properties, 0 `@font-face` in bundle CSS (fonts are remote/in imported CSS). No SCSS source exists. |
| JS/runtime | 1 JS bundle (`index-B6ijBjLX.js`), 0 dynamic JS chunks observed, no source maps (live `.map` requests return HTML), 937 defined module exports out of 971 slots, React 18.3.1 / react-dom 18.3.1-next-f1338f8080-20240426, React Router 6.30.2 / @remix-run/router 1.23.1, React Router, MUI, socket.io-client/engine.io, lucide icons, MediaPipe tasks-vision 0.10.14 references, Google reCAPTCHA v3 and Cloudflare Turnstile references. |
| Routes | 36 salted route keys (plus 38 decoy paths and 4 short aliases), 30 rendered in fresh captured guard state; 6 are empty guard placeholders (`payment_success`, `healthcare_step3`, `healthcare_step4`, `editbooking`, `cancelbooking`, `banktransfer`); `invoice`/`pay` rendered the home fallback DOM in the seeded state while payment assets were observed in route network capture. Documented per route in `audit/route_resource_inventory.json`. |
| Local components | 36 route-to-local-component mappings, 72 local source files scanned, 4 shared modules/global components (`ChatWidget.tsx`, `mock-data.ts`, `payment.ts`, `globals.css`); local stack is Next.js 15.4.6 / React 19.1.0, a separate reconstruction. |

## Inventories and reports

All machine-readable audit artifacts are under `audit/` and `inline/`:
- `audit/asset_inventory.json` / `.csv` / `.md` — central file-based inventory (202 rows) with filename, original path, type/format, bytes, original source URL, local archive path, public mirror path, pages/components, extraction success, SHA-256 (archive/live/local), reference & local match status, dimensions, duplicates, provenance.
- `audit/fonts_inventory.json` / `.csv` — 75 face records and 40 unique files.
- `audit/css_inventory.json`, `audit/css_keyframes.json`, `audit/css_selectors.json` — CSS structure, keyframes, selectors, media queries, URLs.
- `audit/bundle_inventory.json`, `audit/dependency_inventory.json`, `audit/external_resources_inventory.json` / `.csv` — program/runtime files, dependency evidence, external providers/URLs.
- `audit/dom_inventory.json`, `dom/reference_route_state_summary.json` — all 198 DOM snapshot files by state with hashes/asset refs.
- `audit/route_resource_inventory.json` / `.csv` — all 36 routes: route token, reference assets, guard/empty status, local page sources, local DOM assets, reference-only/local-only/shared differences, missing-original flags.
- `audit/component_inventory.json` — local route components, shared components, direct local asset refs; clearly notes reference component source is unavailable.
- `audit/duplicate_report.json` — 23 exact SHA-256 duplicate groups (8 original-asset duplicates; other groups involve reconstructed aliases or archived external copies). No files were deleted; distinct paths preserved.
- `audit/corrupt_check_report.json` — 0 invalid binaries/file JSON among checked resources; fallback reconstructions validated and flagged.
- `audit/completeness_audit.json` / `.md` — automated verification results (`tools/audit/verify_reference_archive.py`).
- `audit/extraction_audit_report.md` — final narrative report: counts, failures/reasons, remaining differences, verification/build/browser results.

## Verification

From the repository workspace root:

```bash
python3 insurance_TAMENI/tools/audit/verify_reference_archive.py
```

Expected result: `overall_status = pass_with_documented_unavailable_legacy_path`; the only non-passing check is `used_reference_assets_original_completion` because the reference host itself cannot serve an original binary for `/assets/bks/mada.png` (and 11 other legacy paths). All 110 originals, 2 root files, 40 font files, 61 inline SVGs, 8 data URIs, 198 DOM references, and local mirror checks pass; 0 uncatalogued dynamic `/assets` references; 0 HTML placeholders in original binaries.

## Local parity notes

The salted hash router (dual 32-bit FNV over `salt|key|bcare`, base36 slice 10, salt key `bcare_route_salt`), 36 route keys, 38 decoys, aliases and page markup/data live in `apps/client/src/lib/routes.ts` and `apps/client/src/views/`. Local mirror `apps/client/public/assets/` retains all 122 files: 110 exact originals + 12 flagged reconstructed compatibility files. The local rebuild is not claimed to be original reference source.

## Backend reverse-engineering audit

- `docs/audit/backend-reverse-engineering-audit.md` — Arabic report for `https://doctamworkerme.mysemitgo.workers.dev` (`/breinit`) with evidence archive under `audit/backend/`. Live probes were non-destructive GET/HEAD/OPTIONS only; from the test environment (SG) the service returns `403 geo_not_allowed` before routing, while CORS preflight behavior and current client requests (`GET /breinit`, intercepted `POST /api/user/init`) were observed safely. No source code, DB bindings, or hidden components were fabricated.
