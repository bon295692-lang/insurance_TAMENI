# Full-System Reverse Engineering Audit — Initial Status Report & Phased Plan

**Project:** `insurance_TAMENI`  
**Audit started:** 2026-12-30  
**Current verified application baseline commit:** `8a15c9e21729c8059db07da16abd5aa68adfffd5` (local = remote `main` at the start of the audit; application code unchanged)
**Local audit commits:** `c6fb7c6` (Phase 0), `6ee7101` (Phase 1), plus Phase 1 closeout and Phase 2 local commits (see Git log; not pushed)
**Phases completed:** Phase 0 — Discovery & Evidence Collection; Phase 1 — Package, Bundle & Runtime Reverse Engineering (evidence complete; awaiting acceptance review before Phase 2)
**Audit status:** **IN PROGRESS — Phases 2–7 pending; no parity percentage is claimed yet**
**Code changes:** none in Phase 0 or Phase 1 (documentation/evidence/audit scripts only). No production changes. No push.

---

## 1. Initial status summary

### 1.1 Repository verification — Confirmed

- Remote `main` verified via `git ls-remote` and GitHub API: `8a15c9e` — matches local HEAD. `origin/main...HEAD` = `0 0`; working tree clean; 17 commits; no tags.
- Three apps (`client`, `admin`, `server`) + shared contracts package (`packages/contracts`) + two placeholder packages (`config`, `testing`), pnpm workspace with lockfile, Node 22, pnpm 10.34.10.
- Latest GitHub Actions run `52669403166` at `8a15c9e` is **success** (PostgreSQL service + migrations + typecheck + build + tests).
- Current automated tests: 111 passed (contracts 7, server 9, client 80, admin 15); typecheck, lint, build, Prisma validation and fresh-DB CI simulation passed in this session. These prove build/regression health, not reference parity.
- No production deployment target/workflow/environment exists; GitHub deployments and environments counts are 0. Production remains untouched.

### 1.2 Existing evidence — re-verified where possible

- Reference archive verifier re-run in Phase 0: exit 0, `pass_with_documented_unavailable_legacy_path`; only failed check is the documented unavailable original `/assets/bks/mada.png`.
- Reference bundle hashes recomputed and match archived README; public asset mirror has 110 exact original matches plus 12 flagged reconstructed fallbacks.
- Existing audit reports/evidence preserved untouched (19 files under `docs/audit/`).
- Fresh reference DOM captures in `reference/tamencar-vipsa2/dom/` were produced with a mounted reference runtime using mocks and a guard override in a local harness (per `dom/_summary.json`); they are treated as **Inferred** for live-host equivalence, not live-host-bypass evidence.

### 1.3 Preliminary quantitative inventory (Confirmed counts; deep analysis pending)

| Measure | Current verified finding |
|---|---|
| Reference bundles analyzed at inventory level | 1 JS bundle (`index-B6ijBjLX.js`, 3.5 MB), 1 CSS bundle (`index-22_yRkXo.css`, 138,076 bytes), 0 dynamic JS chunks, 0 usable source maps |
| Reference runtime module slots | 971 slots (0..970), 937 defined exports, 590 module values captured in prior runtime snapshot; module semantics still to be audited in Phase 1 |
| Reference assets | 122 legacy paths = 110 originals + 12 reconstructed fallbacks; 2 root original files; 40 WOFF2 fonts / 75 font-face records; 61 inline SVGs; 8 data URIs; 14 live-captured external resources + 7 referenced external downloads |
| Reference DOM snapshots | 198 files |
| Reference routes | 36 route keys (+ 38 decoys and 4 aliases documented); 6 routes are empty/guard placeholders in referenced captures |
| Current client | 78 source files; 32 view components; 9 shared component files; 19 page/route files; 42 route-map entries |
| Current admin | 33 source files; 17 page components; 20 `<Route path>` declarations |
| Current server | 29 source files; 5 controllers; 33 endpoint decorators |
| Backend reference endpoints | 8 endpoints documented in prior evidence: `/breinit`, `/api/user/init`, `/api/health`, `/api/chat/enabled`, `/api/vicinfomain/captcha`, `/api/vicinfomain/createRequest`, `/api/iam`, `/socket.io/`; success responses Not Verified due geo restriction |
| Current contracts | 10 source files under `packages/contracts/src` |

### 1.4 Critical open issue found in Discovery (Confirmed)

**Sensitive form data is currently stored and returned raw.** `apps/server/src/forms/forms.service.ts` writes `input.formData` directly to `FormSubmission` and returns it via admin retrieval; `redaction.ts` and `redactedFields` were removed in commit `036d171` at an earlier explicit request. This directly conflicts with the new audit requirement §10:

> prevent collecting or storing unnecessary authentication secrets and sensitive payment data; do not send them to Admin or store them merely to display them in cards.

This is recorded as a **P0 security review item**; no change was made during Discovery. Resolving it requires a product/security decision in Phase 6/remediation because the previous explicit instruction and the new rule conflict. No secrets were printed or inspected; this finding comes from source/test evidence.

Additional risks noted for Phase 6: production environment validation only rejects `SESSION_STORE=memory`, while default dev `COOKIE_SECRET`/`CSRF_SECRET` values are accepted if env vars are missing; health endpoint does not verify DB/Redis readiness; no production deploy target exists.

### 1.5 Limitations carried into the audit

- Reference backend live success responses are **Not Accessible** from this environment (SG → `403 geo_not_allowed`); no geo/CORS/Cloudflare bypass will be attempted. Authorized test environment is required for live backend verification.
- Six reference routes (`payment_success`, `healthcare_step3`, `healthcare_step4`, `editbooking`, `cancelbooking`, `banktransfer`) are guard-empty placeholders in reference captures; their full reference UI is **Unknown/Not Accessible**.
- One original asset (`/assets/bks/mada.png`, plus 11 other fallback paths) is unavailable from the reference host; marked **Missing/reconstructed**, never claimed original.
- No physical devices attached; responsive checks will be browser emulation unless hardware is provided.
- Prior visual SSIM and parity percentages have **not** been re-measured in this audit yet; all are **Not Verified** until Phase 3/5.

---

## 2. Phased execution plan (each phase = evidence + tests + independent local commit; no push without approval)

### Phase 0 — Discovery & Evidence Collection (COMPLETE in this turn)
- Verify local/remote state, working tree, package layout, lockfiles, git history, CI, existing audit/evidence inventory.
- Re-run reference archive verifier and asset-mirror hash check.
- Outputs: `repository-inventory.md`, `test-evidence.md`, `final-audit-report.md` (initial), `evidence/phase-0-discovery/discovery-snapshot.json`, `reference-archive-verification.txt`.
- Commit locally only; no app code changes.

### Phase 1 — Package, Bundle & Runtime Reverse Engineering (COMPLETE in this turn; awaiting acceptance review)
- Inventory every workspace package/lockfile dependency and every reference artifact: JS/CSS/runtime chunks/source maps/fonts/SVG/PNG/WebP/JPEG/JSON/config/HTML/dynamic imports/translations.
- Deep-analyze bundle behavior (971 slots, 937 exports; identify real modules, strings, translations, route tables, event names, API calls) without inventing component names where obfuscated source is unavailable.
- Verify all reference assets against live public host where accessible; create complete Asset Manifest with ID, filename, original URL, local path, type, dimensions, size, SHA-256, usage, status (Confirmed/Missing/Reconstructed).
- Outputs: `package-analysis.md`, `runtime-module-inventory.md`, `asset-manifest.json`, evidence under `evidence/phase-1/`.
- Phase 1 result: **completed** — 7 workspace directories examined (5 actual pnpm importers + 2 placeholders), 34 unique declared dependencies / 51 declarations, 656 lockfile snapshot entries; 971 runtime slots and 937 defined exports fully registered, 590 captured values / 347 metadata-only / 34 undefined; 545 archive file records SHA-256 verified in the asset manifest; CSS token/typography analysis and reference-string analysis completed; `tools/audit/verify_phase1.py` **77/77 checks PASS**; typecheck/lint/test **111 passed**; no app/package/reference changes. See §5 below for the 10-question Phase 1 report.
- Exit gate: asset counts reconcile 122 legacy paths + root/fonts/external/inline; every row has provenance and status; verification script passes — **met (see §5.2)**.

### Phase 2 — Route & Page Component Inventory
- Build Route Manifest covering reference 36 salted routes, aliases/decoys, current client 42 route-map entries + Next pages/API routes, admin routes, and state variants (loading/empty/error/guard/success/failure).
- Audit each page top-to-bottom: component order, layout, sizes, position/alignment, margins/padding/gaps, typography, colors/borders/radius/shadows/backgrounds, images/icons, interaction states, RTL/LTR, responsive behavior.
- Use real browser inspection (DOM, computed CSS, screenshots), not visual impression alone.
- Outputs: `route-manifest.json`, `page-component-inventory.md`, screenshot/DOM evidence under `evidence/phase-2/`.
- Exit gate: every route/component has source evidence, status, and known limitations; uncovered states explicitly marked.

### Phase 3 — Admin Dashboard Full Audit
- Audit all admin pages, shell/sidebar/topbar, cards/widgets, tables, filters/search, forms, modals/drawers, visitor details, submitted form cards, archive/exports/imports, logs, notifications, user management, permissions/RBAC, password+TOTP auth, empty/loading/error states, API connectivity.
- Test permissions only with authorized local test admin accounts; no Cloudflare Access/auth bypass.
- Re-run existing admin E2E/refinement/mobile/live proofs and extend to cover every page/interaction with evidence capture.
- Outputs: `admin-dashboard-inventory.md`, evidence screenshots/DOM/network logs.
- Exit gate: functional matrix and RBAC matrix documented; no unverified admin claims.

### Phase 4 — Backend, API Contracts & Data Model
- Build Backend Endpoint Inventory from actual current controllers/contracts plus reference evidence (`reference/tamencar-vipsa2/audit/backend/*`); classify every endpoint as Confirmed / Inferred / Unknown / Not Accessible / Not Verified.
- Document methods, request/response schemas, headers, cookies, session, CSRF, auth/RBAC, errors, retries, uploads/downloads, DB relations, Redis/S3 boundaries.
- Compare current `/api/v1` contracts and client API layer to reference contracts; do not invent unproven endpoints/responses.
- Outputs: `backend-endpoint-inventory.md`, `api-contract-parity.md`.
- Exit gate: each row has evidence path + classification; live-unverified items remain explicitly unverified.

### Phase 5 — DOM/CSS/Asset/Typography & Responsive Parity
- Compare reference vs current at DOM, computed CSS, asset, typography, route, functional, API, auth, error-state levels; create per-page/per-component Parity Scorecard.
- Run browser automation across at least 320/375/390/430/768/1024/1280/1440/1920 widths (plus existing landscape where relevant), checking horizontal overflow, clipping, ordering, overlap, scroll/sticky, mobile nav, JS errors, failed requests, hydration, loading stability.
- Distinguish emulation vs physical devices (no physical devices available).
- Outputs: `dom-css-parity-report.md`, `responsive-audit.md`, `parity-scorecard.md`, screenshots/DOM snapshots.
- Exit gate: every difference records reference evidence, current evidence, exact difference, required correction, test method, verification status.

### Phase 6 — Security Review & Remediation Planning
- Review session/CSRF, auth/RBAC/TOTP, Cloudflare access boundaries, sensitive form fields (passwords/OTP/PIN/CVV/banking/biometric), file uploads, retention, audit logs, export permissions, production config.
- Document the confirmed raw-sensitive-data storage conflict as P0; propose compliant remediation (avoid collecting/storing/displaying unnecessary secrets; do not simply re-enable redaction without approval — requires decision because of prior explicit removal instruction).
- Do not weaken existing protections; do not change auth/RBAC to ease tests.
- Outputs: `security-review.md`.
- Exit gate: findings with severity/evidence/status; remediation recommendations awaiting approval.

### Phase 7 — Final Synthesis, Scorecard & Delivery
- Reconcile all inventories, corrections, test evidence, gaps, limitations; answer the 12 final-report questions with evidence-backed counts/percentages; explicitly avoid 100% claims.
- Produce all 15 required files under `docs/audit/full-system-reverse-engineering/` plus organized evidence directory.
- Run full regression suite; independent local commit; push only per approved deployment plan.
- Exit gate: every claim traceable to evidence; remaining Unknown/Not Accessible/Not Verified items listed.

---

## 3. Mapping to required final output files

| Required file | Phase | Current state |
|---|---|---|
| `repository-inventory.md` | 0 | Created |
| `package-analysis.md` | 1 | **Created (Phase 1)** |
| `runtime-module-inventory.md` | 1 | **Created (Phase 1; Appendix A 971-slot table)** |
| `asset-manifest.json` | 1 | **Created (Phase 1; 545 file records)** |
| `route-manifest.json` | 2 | Pending |
| `page-component-inventory.md` | 2 | Pending |
| `admin-dashboard-inventory.md` | 3 | Pending |
| `dom-css-parity-report.md` | 5 | Pending |
| `responsive-audit.md` | 5 | Pending |
| `backend-endpoint-inventory.md` | 4 | Pending |
| `api-contract-parity.md` | 4 | Pending |
| `security-review.md` | 6 | Pending |
| `test-evidence.md` | 0→7 | Created (Phase 0; **updated Phase 1 with verification results**) |
| `parity-scorecard.md` | 5→7 | Pending |
| `final-audit-report.md` | 0→7 | Created (Phase 0 initial; **Phase 1 report added; finalized Phase 7**) |

Evidence directory: `docs/audit/full-system-reverse-engineering/evidence/` (Phase 0 under `phase-0-discovery/`; Phase 1 under `phase-1/`).

---

## 4. Preliminary answers to the final report questions

These are **initial, evidence-bounded answers**; final answers will be updated after Phases 1–7.

1. **All packages examined?** Not yet — Phase 0 inventoried packages/manifests and existing archives; deep package-by-package analysis is Phase 1. Current found: 4 implemented workspace packages + 2 placeholder packages.
2. **Bundles/modules analyzed?** At inventory level: 1 reference JS bundle, 1 CSS bundle, 971 module slots / 937 defined exports / 590 captured module values. Full semantic analysis pending Phase 1.
3. **Assets extracted/matched?** 122 legacy paths (110 originals + 12 reconstructed fallbacks), 2 root originals, 40 fonts, 61 inline SVGs, 8 data URIs; current public mirror matches 110/110 originals. Live-host re-download/reconciliation pending Phase 1.
4. **Routes discovered/tested?** Reference: 36 routes; current client: 42 route-map entries and 19 page/route files; admin: 20 `<Route>` declarations / 17 pages. Full browser testing pending Phases 2/5.
5. **Components documented?** Current source counts: 32 client views, 9 shared client components, 17 admin pages; full component interaction/visual documentation pending.
6. **All pages match reference?** **No claim yet**; prior evidence shows known mismatches/guard-empty routes and prior verdict "literal 1:1 not achieved"; full re-measurement pending.
7. **All admin functions work?** Previous admin E2E/refinement/mobile/live proofs passed at prior commits; full re-verification against current commit is Phase 3; not claimed complete yet.
8. **All API contracts match?** Not yet verified; reference live success responses remain Not Verified due geo restriction; contract comparison is Phase 4.
9. **Missing/different items?** Confirmed so far: 12 reconstructed fallback assets (including `/assets/bks/mada.png` original unavailable), 6 guard-empty reference routes, missing authorized live backend environment, no production deployment target; plus prior audit's documented P0 security gaps and current raw-sensitive-data conflict. Full register pending.
10. **Tests not executable?** Production/live reference backend success tests (geo-blocked), physical-device tests (no hardware), production deployment/connection checks (no target/credentials), some reference states inaccessible.
11. **Remaining security risks?** Confirmed P0 raw sensitive form data stored/returned to admin; production env accepts default cookie/CSRF secrets; health endpoint lacks readiness checks; full review pending Phase 6. Also previous security audit lists P0 gaps (rate limit/step-up, PSP/Nafath/OIDC adapters, etc.).
12. **Evidence-supported parity percentage?** **Not calculated / not claimed yet.** Previous audit had historical scorecard figures, but they are Not Verified against `8a15c9e`; final supported percentage will be produced only after Phases 1–7 with per-route/per-component evidence.

---

## 5. Phase 1 report — Package, Bundle & Runtime Reverse Engineering (completed)

**Deliverables:** `package-analysis.md`, `runtime-module-inventory.md`, `asset-manifest.json`; evidence under `evidence/phase-1/`; updated `test-evidence.md`, `final-audit-report.md`. **Commit:** independent local commit with exact message `docs(audit): complete phase 1 package and runtime reverse engineering`; **not pushed**. **Application code, API contracts, auth, RBAC, DB and reference archive:** unchanged.

### 5.1 Answers to the 10 Phase 1 questions

1. **How many packages were analyzed?** All **7 workspace directories** were examined: repository root `insurance-platform`; 4 implemented pnpm packages/apps (`apps/client`, `apps/admin`, `apps/server`, `packages/contracts`); and 2 README-only placeholder directories (`packages/config`, `packages/testing`, no `package.json`, not lockfile importers). All 4 implemented packages' manifests, source imports, configs, scripts and entry points were analyzed.
2. **What libraries/dependencies were found per app?** **34 unique declared dependency names / 51 declarations** across the 4 implemented packages: client 12 declarations (Next 15.4.6, React/ReactDOM 19.1.0, Zod 3.24.1 + build/type tools; `@insurance/contracts` declared but no direct import); admin 14 (React 19.1.0, React Router DOM 6.30.6, Vite 6.4.6, `lucide-react` 0.468.0 declared but unused/no import, contracts type-only + build tools); server 21 (NestJS 11.2.15, Fastify 5.12.10 + cookie/cors/helmet, Prisma 6.19.3, ioredis 5.11.1, dotenv 16.6.1, Zod 3.24.1, reflect-metadata, rxjs peer + CLI/tools); contracts 4 (Zod 3.24.1, tsup 8.5.1, TypeScript 5.9.3, Vitest 2.1.9). Lockfile: 6,218 lines, 656 snapshot entries; duplicates are transitive variants; no direct conflict. Full per-dependency tables are in `package-analysis.md` §3 and `evidence/phase-1/package-dependency-analysis.json`.
3. **How many functions/modules were identified in the reference bundle?** The bundle has **971 numeric runtime slots / 937 defined exports**; **305 defined slots are function-type** exports. Of those, **31 functions** have an evidence-backed inferred helper role (11 React error-#321 helpers, 16 MUI style-transform candidates, 2 Emotion/MUI style helpers, 2 routing/navigate-related helpers), while **274 functions** are recorded only by minified name/arity/sample call/introspection result with semantic role **Unknown**. No original function names or behaviors were invented; every defined export is registered in `evidence/phase-1/runtime-exports-937.json` and Appendix A of `runtime-module-inventory.md`.
4. **How many modules were semantically analyzed vs still unknown?** All **971 slots** are documented. For the **937 defined exports**: **162** have a confirmed role at value/surface/library/route/dictionary/constant level, **34** have an Inferred role, and **741** remain semantic-unknown (313 metadata-only + 428 captured opaque values); the remaining **34 slots are undefined/absent**. Thus surface coverage is 937/937, but deep semantic understanding is explicitly bounded and not claimed for 741 exports.
5. **How many original assets were matched?** The manifest contains **545 physical archive records** (47,350,674 bytes), each SHA-256 recomputed. **249 records are Original** (includes 110 original legacy binaries, 2 original root files, host HTML/JS/CSS, 40 fonts, 4 font stylesheets, 21 external files, 61 inline SVGs + 8 data URIs). The **122 legacy `/assets` paths** = **110 originals + 12 reconstructed fallbacks**; all **110/110** original legacy files match the current `apps/client/public/assets` mirror byte-for-byte. Fonts: 40 WOFF2 files / 75 font-face records / 4 families; inline: 61 unique SVGs (1,950 occurrences), 8 data URIs (19 occurrences); external: 21 archive files (14 live-captured + 7 referenced downloads).
6. **What is missing or reconstructed?** **12 legacy original binaries** were unavailable from the reference host (returned SPA HTML 200 `text/html`) and exist only as **Reconstructed fallbacks**: `/assets/alinma_bank_logo.png`, `/assets/bks/alinma.png`, `/assets/bks/mada.png`, `/assets/bks/visa-secure.png`, `/assets/mojaz.png`, `/assets/mutakamela.png`, `/assets/nfico.png`, `/assets/photos/alsagr.png`, `/assets/photos/arabian_shield.png`, `/assets/photos/rajhi.png`, `/assets/photos/tawuniya.png`, `/assets/photos/wataniya.png`. That is **12 legacy reconstructed + 2 reconstructed `vite.svg` copies = 14 Reconstructed physical records**; **13 logical Missing originals** in `missing_originals` (the 12 legacy paths + 1 failed external live capture with no body: Google reCAPTCHA `clr` URL, `net::ERR_ABORTED`). Reconstructed files are never labeled Original.
7. **How were assets linked to pages/components?** Using provable evidence only: **64** legacy assets link to at least one reference route (route/DOM evidence), **87** link to current client source files via direct string references (plus prior-inventory evidence marked separately), **63** have both links, and **34** have neither (24 component-only, 1 route-only, 34 neither); top routes are `pay` (27), `home` (23), `invoice` (23), `service_bas`/`service_prem` (19 each); top current files are `lib/mock-data.ts` (53), `lib/payment.ts` (12), `views/DetailsPage.tsx`/`PhoneFlowPages.tsx` (8 each). All **61/61** inline SVGs have DOM route-source usage evidence; 1 of 8 data URIs has DOM route-source evidence (others only derived extraction sources); fonts/stylesheets/external resources link to `all`/role metadata; DOM snapshots map to their route/state; derived audit/runtime files have no page usage. Exact per-asset links are in `asset-manifest.json` (`page_usage`, `component_usage`, `current_route_usage`) and `evidence/phase-1/asset-usage-summary.json`.
8. **What are the differences between reference and current?** Confirmed static/package-level differences: reference uses **React 18.3.1 / ReactDOM 18.3.1-next-f1338f8080-20240426**, a **single Vite production JS bundle** (971 slots, 0 chunks, no source maps), React Router **6.30.2** + `@remix-run/router` 1.23.1, MUI class/theme/style modules, engine.io/socket.io modules, MediaPipe 0.10.14, reCAPTCHA v3 and Turnstile integration, lucide icons, 4 Google Font families; current uses **React/ReactDOM 19.1.0**, Next.js 15.4.6 client + Vite 6.4.6 admin + Nest 11/Fastify 5/Prisma 6 server, React Router DOM 6.30.6 in admin (custom route map in client), **no MUI**, **no socket.io** (local simulated event layer), **unused `lucide-react`**, **no MediaPipe/reCAPTCHA/Turnstile dependencies**, Zod in current (not observed as a reference library), only Readex Pro + Cairo loaded in client `<head>` (only Readex Pro in admin) while Noto Kufi Arabic/IBM Plex Sans Arabic are referenced in CSS/Tailwind. CSS: reference bundle 138,076 bytes / 966 classes / 125 unique custom properties / 36 unique keyframes (37 definition blocks, `spin` duplicated); current client CSS contains **all 966 classes + all 125 properties + all 36 unique keyframe names**, 38 unique keyframe names / 40 definition blocks (2 extra unique names `taam-loader-bar`, `taam-spin`; 3 extra definition blocks including duplicate `pulse`), plus 181 extra class tokens; only **1/16** media-query condition strings are exactly shared; computed/responsive parity is **Not Verified** (Phase 5). Admin `reference.css` is byte-identical to the hellopeloha decompiled CSS, **not** the tamencar-vipsa2 CSS. Current/administrative design parity is not claimed; route/page parity remains later phases.
9. **What needs more evidence?** (a) 741 semantic-unknown runtime slots (not recovered/understood); (b) runtime snapshot limits/conflicts: 3 truncated key lists (0, 1, 598), 91 slots with index keys absent from captured JSON (88 `$$typeof`, 1 `nonce`, 2 path-set conflicts at 690/950), 26 type-representation differences — causes **Unknown** where not proven; (c) dependency security: `pnpm audit` reported 73 advisories (4 low / 37 moderate / 24 high / 8 critical) against the current lockfile; reachability/exploitability is **Not Verified** and no remediation was applied; (d) exact reference library versions for MUI/socket.io/lucide/Tailwind/Vite (Unknown); (e) live reference backend success responses (Not Accessible: geo `403 geo_not_allowed`; no bypass); (f) 6 guard-empty routes (`payment_success`, `healthcare_step3`, `healthcare_step4`, `editbooking`, `cancelbooking`, `banktransfer`) with 23-byte placeholders; (g) 12 missing legacy originals + 1 failed external capture; (h) 553/966 CSS classes not observed in static DOM snapshots and full computed/responsive parity; (i) current source references/visual behavior of declared-but-unused dependencies; (j) reference endpoint behavior/contracts and full security review in later phases.
10. **Did all Phase 1 acceptance criteria pass?** **Yes**, with limitations recorded (see table below). All required outputs exist; JSON is automatically validated; verifiers/tests pass; evidence links and unresolved lists are present; no app/package/reference files changed.

### 5.2 Phase 1 acceptance checklist

| Acceptance criterion | Evidence | Result |
|---|---|---|
| Inspect all packages and dependencies | 7 dirs, 4 implemented packages, 34 unique deps / 51 declarations, 656 lockfile entries; `package-analysis.md` §2–3; `package-dependency-analysis.json` | **PASS** |
| Document all 971 runtime slots | `runtime-module-inventory.md` Appendix A = 971 rows; `runtime-slots-analysis.json`; verifier check | **PASS** |
| Register all 937 exports without assuming semantics | `runtime-exports-937.json` = 937 records; 162 confirmed role / 34 inferred / 741 unknown (313 metadata + 428 opaque); 34 undefined | **PASS** |
| Document all 122 legacy assets + fonts/inline/external | `asset-manifest.json` categories: 122 legacy (110 original/12 reconstructed), 40 fonts, 4 stylesheets, 61 inline SVG, 8 data URI, 21 external, 198 DOM | **PASS** |
| Reconcile counts without duplication or loss | 545/545 physical files, unique IDs/paths, category/status totals sum to 545; `verify_phase1.py` checks | **PASS** |
| Validate JSON automatically | `verify_phase1.py` parses all evidence JSON; 77/77 checks pass | **PASS** |
| Run relevant verifiers/tests | `verify_reference_archive.py` exit 0 (known `/assets/bks/mada.png` original limitation); `verify_phase1.py` exit 0; `pnpm typecheck` exit 0; `pnpm lint` exit 0; `pnpm test` **111 passed** (0 skipped) against local dev PostgreSQL | **PASS** |
| Link findings to evidence | Every JSON slot/asset record has evidence/fields; docs link evidence files and commit/hashes; `evidence/phase-1/` contains 10 JSON evidence files | **PASS** |
| List unresolved items | `runtime-module-inventory.md` §6; `package-analysis.md` §8; this report Q9 | **PASS** |
| Do not modify app/API/auth/RBAC/DB/reference files | Git scope check in `verify_phase1.py`; docs/tools only | **PASS** |
| Independent local commit with exact message; no push | Phase 1 local commit created after validation; exact message `docs(audit): complete phase 1 package and runtime reverse engineering`; no push | **PASS** |

### 5.3 Phase 1 closeout verification (conditional approval items)

**Status: PASS** — Phase 1 closeout corrections are committed in a separate local commit (see Git log; **not pushed**). No operational code, database/Prisma schema, API contract, auth/RBAC, dependency lockfile, or reference archive file was changed.

| Closeout item | Verification result | Evidence |
|---|---|---|
| Correct arithmetic inconsistencies, especially extra keyframes | **Corrected & Confirmed:** reference CSS has 36 unique keyframe names / 37 definition blocks (`spin` duplicated); current client CSS has 38 unique names / 40 blocks (`pulse` and `spin` duplicated). Extra vs reference = **2 extra unique keyframes** (`taam-loader-bar`, `taam-spin`) and **3 extra definition blocks** (those two + a second `pulse`). The earlier "3 extra keyframes" wording was corrected. | `evidence/phase-1/css-analysis.json`; `package-analysis.md` §6.2; `evidence/phase-1/phase1-consistency-verification.json` |
| Document snapshot conflicts without assuming unproven causes | **Documented & Confirmed data differences; causes Unknown:** 91 slots have index keys absent from captured JSON (88 `$$typeof`, slot 969 `nonce`, 2 path-set conflicts at slots 690/950); 89 slots have captured key counts below index `keyCount`; 26 slots have index `type=function` with `full.kind=fn-object`; legacy 590 captured IDs equal full captured IDs. Slots 690/950 retain captured-value keys and are not merged with the differing index sample; no salt/session cause is asserted. | `evidence/phase-1/runtime-snapshot-consistency.json`; `runtime-module-inventory.md` §4.2, §5, Appendix B |
| Verify statistical consistency between reports and evidence | **PASS:** `tools/audit/phase1_consistency_check.py` recomputes package, CSS, runtime, snapshot, asset, string, dependency-audit and documentation assertions; **45/45 checks passed**. | `evidence/phase-1/phase1-consistency-verification.json` |
| Document dependency security audit or mark Not Verified | **Confirmed advisory snapshot; exploitability Not Verified:** read-only `pnpm audit --json` reported **73 advisories** = **4 low / 37 moderate / 24 high / 8 critical** (663 dependencies); exit code 1 due findings, JSON parsed; affected declared roots include client Next (45), server Vitest (16), admin React Router (4), server Nest CLI (4), server Prisma (2), contracts tsup (1), client Zod (1). No install/update/delete performed; lockfile SHA-256 unchanged. Reachability/exploitability is **Not Verified**; remediation is deferred to an approved phase. | `evidence/phase-1/dependency-security-audit.json`; `package-analysis.md` §3.6, §8 |
| Confirm no unintended operational-code or archive changes | **PASS:** `git status` / `git diff` scope checker confirms changes are limited to audit docs/evidence/tools; reference bundle hashes unchanged; baseline operational code remains `8a15c9e`. | `evidence/phase-1/phase1-consistency-verification.json`; `evidence/phase-1/phase1-validation.json` |
| Unknown modules not treated as recovered/understood | **PASS:** 741 defined exports remain explicitly semantic-unknown (313 metadata-only + 428 captured opaque values); 162 confirmed role / 34 inferred / 34 undefined unchanged; docs state they are not claimed as understood/recovered. | `runtime-module-inventory.md` §3, §6; `runtime-module-summary.json` |
| Re-run validators after closeout edits | **PASS:** `verify_phase1.py` expanded closeout checks and `phase1_consistency_check.py` both exit 0; `verify_reference_archive.py` exit 0 with only the documented `/assets/bks/mada.png` original limitation; typecheck/lint/tests previously unchanged at 111 passed and no operational code changed. | `evidence/phase-1/verification-summary.json`, `evidence/phase-1/phase1-consistency-verification.json` |

## 6. Phase 2 report — Engineering Gap Analysis across 14 areas (completed)

**Status: COMPLETE — audit-only.** Phase 2 analyzed application architecture, separation of concerns, UI/design system, responsive + RTL/LTR, typography/font loading, accessibility, dependency management, performance/bundle, API/shared contracts, authentication/authorization, RBAC/session, security/privacy, code quality/testing and maintainability/scalability. It is committed as a separate local commit (see Git log; **not pushed**). No operational code, database/Prisma schema, API contract, auth/RBAC, dependency manifest/lockfile or reference archive file was changed.

**Deliverables:**

| Deliverable | Path | Contents |
|---|---|---|
| Engineering gap analysis report | `phase2-engineering-gap-analysis.md` | Executive summary, methodology, build/test baseline, architecture comparison, findings across all 14 areas, confidence/Not Verified matrix, Phase 3 summary |
| Canonical gap register | `gap-register.md`, `evidence/phase-2/gap-register.json` | 42 gaps: 4 Critical, 20 High, 16 Medium, 2 Low; each with description, evidence, affected paths, impact, root cause, proposed solution, acceptance criteria, required tests, dependencies and classification |
| Proposed Phase 3 plan | `phase3-execution-plan.md` | WP0–WP7 prioritized work packages, decisions, dependencies, acceptance criteria, required tests, sequencing gates, traceability matrix; not executed |
| Static audit tool + evidence | `tools/audit/phase2_static_audit.py`; `evidence/phase-2/*.json`, `build-output.log`, `test-output.log` | Codebase inventory, API contracts, UI/design/accessibility, security/privacy, performance/bundle, testing/quality evidence |
| Phase 2 validator | `tools/audit/verify_phase2.py`; `evidence/phase-2/phase2-validation.json` | Reproducible consistency/scope/evidence validation |

### 6.1 Key Phase 2 conclusions

1. **Four Critical gaps (P0):** raw PAN/CVV/OTP/PIN/password/face/receipt form data persisted/returned/exported without redaction (GAP-029); sensitive payment/auth/identity/medical data stored in browser localStorage/readable cookies (GAP-030); simulated customer IAM/CAPTCHA/OTP/PIN/face auth in public Next route handlers (GAP-023; production exposure Unknown); RBAC export/forms permission bypass exposing raw forms/admin accounts (GAP-025). These require containment before any production release.
2. **Architecture split and drift:** customer data plane uses Next local sandbox routes while Nest exposes 33 endpoints (28 admin, 5 controllers); no real WebSocket/webhook/worker/PSP/identity provider exists; fresh-visitor quote likely fails FK (GAP-002, Inferred); admin settings/flags/import do not affect runtime (GAP-004).
3. **Contracts/validation:** OpenAPI documents 3 of 33 endpoints; client duplicates 38 schemas instead of importing the 37 shared schemas; 7 admin mutations have no runtime Zod body validation; error envelopes and API URL defaults diverge (GAP-020–GAP-022).
4. **Admin auth/RBAC/session:** login lacks rate limit/lockout, TOTP secrets plaintext/new admins cannot enroll, `change-password` requires `admins:manage` (only SUPERADMIN), invalid role defaults to OPS_MANAGER, `/admin/me` rotates CSRF on GET, password change does not revoke sessions, admin UI is not permission-aware (GAP-024/GAP-026/GAP-027).
5. **Security/privacy/platform:** CSV formula injection and unlogged sensitive exports/reads; hard-delete visitor fails under FK `Restrict`; default production secrets, CSP disabled, trustProxy true, missing Next/nginx headers; container hardening/image risks; static health endpoint and non-transactional audit writes (GAP-031–GAP-036).
6. **UI/accessibility/RTL/fonts/performance:** 56 hardcoded `dir="rtl"`, 108 physical vs 9 logical CSS properties, only 3/55 TSX files using `t()` (~671 Arabic literals), zoom disabled, non-focus-managed modals/drawers, 20 client/6 admin clickable `<div>`s, mismatched fonts (client loads Readex Pro+Cairo; Tailwind declares IBM Plex Sans Arabic; admin loads Readex Pro only), 237 kB First Load JS across main client routes with all 32 views statically imported, admin single 363 kB JS/211 kB CSS bundle (GAP-007–GAP-019).
7. **Dependencies/testing/quality:** 73 advisories (4 low/37 moderate/24 high/8 critical; reachability Not Verified); 2 unused direct dependencies; 111 passing tests are mostly pure/contract with no component/E2E/RBAC/export integration matrix and one test asserts raw sensitive storage; lint is `tsc` only with no ESLint/Prettier; docs contain stale/false security and feature claims (GAP-016/GAP-017/GAP-037/GAP-038).
8. **Scalability/production readiness:** admin list APIs truncate/unpaginated (chat returns oldest 200 messages; forms merge-slice can omit newer records); missing indexes; placeholder packages; GAP-042 production topology/runtime remains **Unknown** (no production deployment/IaC/telemetry evidence).

### 6.2 Phase 2 evidence baseline and confidence

- **Build:** `NEXT_TELEMETRY_DISABLED=1 pnpm build` exit 0; client CSS 163,370 bytes (33,006 gzip), admin JS 363,188 bytes (104,956 gzip) / CSS 211,407 bytes (39,198 gzip); 2 unresolved admin CSS asset warnings.
- **Tests:** `SESSION_STORE=memory DATABASE_URL=postgresql://postgres@127.0.0.1:55432/insurance pnpm test` exit 0; **111/111** (client 80, admin 15, server 9, contracts 7); 18 test files.
- **Counts:** 42 gaps classified **38 Confirmed / 1 Inferred / 1 Unknown / 2 Not Verified** (plus classification notes where static facts are confirmed but runtime impact is not verified).
- **Not Verified / Inferred / Unknown:** runtime exploitability/penetration, axe/contrast/keyboard behavior, responsive/LTR browser visuals, Core Web Vitals, dependency reachability, Docker image runtime and exact production exposure remain Not Verified/Inferred/Unknown as detailed in `phase2-engineering-gap-analysis.md` §7. No test was treated as proof of runtime behavior not exercised.

### 6.3 Phase 2 validation

- `python3 tools/audit/verify_phase2.py` **PASS: 108/108 checks passed, exit 0**; validates evidence/JSON invariants, gap-register completeness/dependencies, Phase 2 documentation, build/test log hashes and audit-only scope; result is written to `evidence/phase-2/phase2-validation.json`.
- Phase 1 regressions remain passing unchanged: `phase1_consistency_check.py` **45/45 PASS**; `verify_phase1.py` **83/83 PASS**; `verify_reference_archive.py` **exit 0** with only the documented `/assets/bks/mada.png` original limitation. Phase 1 evidence files were preserved unchanged (timestamp-only rerun changes restored).

## 7. Immediate next step

Phase 2 is complete pending review. Phase 3 execution is **not started**; see `phase3-execution-plan.md` for the proposed prioritized plan requiring separate approval. The Phase 0, Phase 1, Phase 1 closeout and Phase 2 commits are local only and not pushed, per the rule not to push without an approved deployment plan.
