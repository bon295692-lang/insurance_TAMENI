# Full-System Reverse Engineering Audit — Initial Status Report & Phased Plan

**Project:** `insurance_TAMENI`  
**Audit started:** 2026-12-30  
**Current verified commit:** `8a15c9e21729c8059db07da16abd5aa68adfffd5` (local = remote `main`, clean working tree)  
**Phase completed:** Phase 0 — Discovery & Evidence Collection  
**Audit status:** **IN PROGRESS — not complete; no parity percentage is claimed yet**  
**Code changes:** none in Phase 0 (documentation/evidence only). No production changes. No push.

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

### Phase 1 — Package, Bundle & Runtime Reverse Engineering
- Inventory every workspace package/lockfile dependency and every reference artifact: JS/CSS/runtime chunks/source maps/fonts/SVG/PNG/WebP/JPEG/JSON/config/HTML/dynamic imports/translations.
- Deep-analyze bundle behavior (971 slots, 937 exports; identify real modules, strings, translations, route tables, event names, API calls) without inventing component names where obfuscated source is unavailable.
- Verify all reference assets against live public host where accessible; create complete Asset Manifest with ID, filename, original URL, local path, type, dimensions, size, SHA-256, usage, status (Confirmed/Missing/Reconstructed).
- Outputs: `package-analysis.md`, `runtime-module-inventory.md`, `asset-manifest.json`, evidence hashes/screenshots as needed.
- Exit gate: asset counts reconcile 122 legacy paths + root/fonts/external/inline; every row has provenance and status; verification script passes.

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
| `package-analysis.md` | 1 | Pending |
| `runtime-module-inventory.md` | 1 | Pending |
| `asset-manifest.json` | 1 | Pending |
| `route-manifest.json` | 2 | Pending |
| `page-component-inventory.md` | 2 | Pending |
| `admin-dashboard-inventory.md` | 3 | Pending |
| `dom-css-parity-report.md` | 5 | Pending |
| `responsive-audit.md` | 5 | Pending |
| `backend-endpoint-inventory.md` | 4 | Pending |
| `api-contract-parity.md` | 4 | Pending |
| `security-review.md` | 6 | Pending |
| `test-evidence.md` | 0→7 | Created (Phase 0; updated every phase) |
| `parity-scorecard.md` | 5→7 | Pending |
| `final-audit-report.md` | 0→7 | Created (initial Phase 0 status; finalized Phase 7) |

Evidence directory: `docs/audit/full-system-reverse-engineering/evidence/` (Phase 0 evidence created under `phase-0-discovery/`).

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

## 5. Immediate next step

Await confirmation to proceed with **Phase 1 — Package, Bundle & Runtime Reverse Engineering** (no substantive code changes yet; audit/evidence artifacts only). The Phase 0 commit is local only and not pushed, per the rule not to push without an approved deployment plan.
