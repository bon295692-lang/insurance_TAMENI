# Phase 2 Engineering Gap Analysis

**Repository:** `insurance_TAMENI` (workspace root)
**Application baseline:** `8a15c9e` (`main` / `origin/main`, unchanged, not pushed)
**Phase 1 closeout:** `2717dd4`
**Phase:** Phase 2 — audit-only engineering gap analysis across 14 requested areas
**Scope status:** Complete for static/source/build/test evidence. Runtime production behavior, penetration testing, browser accessibility/visual checks and dependency reachability were not executed (see §7).

---

## 1. Executive summary

Phase 2 audited the whole monorepo without modifying operational code, database schema, API contracts, authentication/RBAC, dependencies or the reference archive. The audit produced:

- **42 structured gaps** in `gap-register.json` / `gap-register.md`: **4 Critical, 20 High, 16 Medium, 2 Low**.
- Classification breakdown: **38 Confirmed, 1 Inferred, 1 Unknown, 2 Not Verified**, with additional per-gap classification notes where static facts are confirmed but runtime impact is not verified.
- Reproducible static audit script: `tools/audit/phase2_static_audit.py`.
- Build and test logs from the current tree (`pnpm build` exit 0; `pnpm test` exit 0, **111/111** tests passing).

### 1.1 Launch-blocking findings (P0 / Critical)

1. **Raw sensitive form data is persisted, returned and exported without redaction — GAP-029 (Confirmed).**
   `FormsService` stores `input.formData` verbatim in `FormSubmission.formData`; migration `0003` explicitly drops the earlier `redactedFields` column; admin forms list and CSV export return the raw JSON; `FormDataCard` renders it. Client code sends full card number/CVV/expiry/cardholder, IAM password/OTP/PIN/face parameters and bank receipt images through that pipeline. The existing integration test *asserts* raw `cardNumber`/`cvv`/`otpCode` persistence and the absence of `redactedFields`. This contradicts `docs/architecture.md` ("No card PAN/CVV storage", "No bank OTP/PIN or Nafath credentials") and `docs/status.md`.

2. **Sensitive payment, identity, medical and authentication data is stored in browser storage/readable cookies — GAP-030 (Confirmed).**
   `localStorage` holds the raw failed-submission outbox (`taam_form_outbox`, up to 20 entries), Nafath IAM session fields, verification codes/OTPs, phone/national ID, health declarations, motor/health application data, chat messages with identity/phone, and payment metadata. `local-routes.ts` sets non-HttpOnly, non-Secure cookies.

3. **Customer authentication, verification, OTP/PIN, face and CAPTCHA are simulated in public Next route handlers — GAP-023 (Confirmed static; production exposure Unknown).**
   `/api/iam`, `/api/user/init`, `/api/vicinfomain/captcha` and `/api/vicinfomain/createRequest` accept arbitrary credentials/OTPs/PINs, auto-confirm face verification, return the CAPTCHA answer in `hint` (default `1234`), and derive a predictable CSRF token from the user UUID. Whether a production deployment exposes these routes is Unknown because no production environment exists in the repository.

4. **RBAC bypass exposes raw forms, admin accounts and exports beyond role permissions — GAP-025 (Confirmed).**
   `GET /admin/export` only checks `settings:read` but can export `admins`, `forms`, `cards`, `visitors` and `audit`; `AUDITOR` and `OPS_MANAGER` have `settings:read`. `GET /admin/forms` only requires `leads:read`, which even `VIEWER` has, and returns raw PAN/CVV/OTP/PII.

### 1.2 Other high-impact engineering findings

- **Architecture split:** customer flows run against local Next mock handlers (`local-routes.ts`), while Nest exposes only session, form, quote, health and admin endpoints; there are no real WebSocket, webhook, worker, PSP or identity provider implementations (GAP-001/GAP-003).
- **Quote FK bug (Inferred):** fresh session visitor IDs are not persisted to `Visitor` before `QuoteRequest.create`, while a FK constraint references `Visitor` (GAP-002).
- **Admin settings/flags/import are disconnected:** blocked IPs/countries/cards, bank details, feature flags and CSV import do not affect runtime behavior (GAP-004).
- **API/contract drift:** OpenAPI documents 3 of 33 server endpoints; 7 admin mutations have no runtime body schema; client duplicates a 464-line contract layer (GAP-020/GAP-021).
- **Admin auth/session hardening:** no login throttling/lockout, plaintext TOTP secret, new admins cannot log in, `/admin/me` rotates CSRF on GET (breaking concurrent tabs), password change does not revoke sessions (GAP-024/GAP-027).
- **Security/privacy operations:** CSV formula injection, unlogged sensitive reads/exports, privacy deletion blocked by FK restrictions, default production secrets, missing CSP/security headers, and likely broken server container runtime image (GAP-031–GAP-036).
- **UI/accessibility:** 56 hardcoded `dir="rtl"` occurrences, 108 physical directional CSS properties vs 9 logical, only 3/55 TSX files using `t()` while ~671 Arabic literals remain, mismatched fonts between loaded/CSS/tokens, zoom disabled, non-focus-managed modals and 20 client/6 admin clickable `<div>`s (GAP-010/GAP-012–GAP-015).
- **Performance:** all main client routes ship 237 kB First Load JS and all 32 views are statically imported; admin emits a single 363 kB JS + 211 kB CSS bundle; CSS is 235 kB source / 163 kB built (GAP-018).
- **Testing/tooling:** 111 tests are mostly pure/contract tests; no controller/guard/RBAC integration matrix, component tests, browser E2E, coverage threshold, ESLint/Prettier or CI security/audit gates (GAP-037/GAP-038).

### 1.3 Positive controls observed

- Admin session tokens are stored as SHA-256 hashes; CSRF comparisons use `timingSafeEqual`; admin session cookies are `HttpOnly`, `SameSite=strict`, `Secure` in production; visitor cookies are `HttpOnly`, `SameSite=lax`, `Secure` in production.
- Password hashing uses Node `scrypt` with per-password salt; TOTP implementation has RFC HOTP tests.
- CORS uses explicit `CLIENT_URL`/`ADMIN_URL` allowlists with credentials, not wildcard.
- Fastify logger redacts `cookie`, `authorization` and `set-cookie`; Prisma queries are parameterized; Zod validation exists on selected endpoints (login, lead update, offer, flag, quote, form).
- Admin audit logging covers many mutations; build, typecheck and 111 tests pass at baseline.

---

## 2. Scope, constraints and methodology

### 2.1 Constraints honored

- **No changes** to operational/client/admin/server code under `apps/`, shared contracts under `packages/`, Prisma schema/migrations, API contracts/OpenAPI, auth/RBAC configuration, `reference/`, root manifests or `pnpm-lock.yaml`.
- **No dependency install/update/delete**, no deployment, no push.
- **No database mutations** performed for audit experiments; the existing test suite was run with the local PostgreSQL instance and `SESSION_STORE=memory`, as in Phase 1. Existing tests create their own test rows in the local test DB.
- Phase 2 deliverables are audit documentation, evidence JSON/logs and audit scripts only. Local commits stay on `main`; the remote baseline `8a15c9e` remains untouched.

### 2.2 Inputs and methods

1. **Static source/config/schema analysis:** inventory of git-tracked files, controllers/routes/guards, Prisma schema/migrations, CSS/media queries/fonts, storage APIs, Docker/nginx/CI config, package scripts.
2. **Build measurement:** `NEXT_TELEMETRY_DISABLED=1 pnpm build` run with real pnpm 10.34.10; Next route sizes, Vite chunks, CSS/gzip bytes and build warnings captured to `evidence/phase-2/build-output.log`.
3. **Test execution:** `SESSION_STORE=memory DATABASE_URL=postgresql://postgres@127.0.0.1:55432/insurance pnpm test`; all four suites logged to `evidence/phase-2/test-output.log`.
4. **Phase 1 evidence reuse:** CSS/reference analysis, dependency advisory snapshot (`pnpm audit --json`, read-only), runtime inventory and reference archive verification.
5. **Targeted verification checks:** cross-surface counts (API calls, CSRF use, labels/buttons/clickable elements, font families, media queries, i18n usage) and dependency trace of settings/feature flags.

### 2.3 Classification definitions

| Label | Meaning in this audit |
|---|---|
| **Confirmed** | Directly evidenced in tracked source/config/schema/build output and reproduced by static scan or test run. Runtime consequences are stated separately when not exercised. |
| **Inferred** | A specific behavior follows from confirmed code/schema/config, but the runtime event was not executed (for example FK failure, container runtime symlink failure). |
| **Unknown** | Required evidence does not exist in the repository or audit scope (for example production topology). |
| **Not Verified** | An assertion or quality attribute requires runtime/dynamic testing that was not performed (penetration test, axe/contrast, Lighthouse/CWV, vulnerability reachability). Advisory or static counts may still be Confirmed. |

---

## 3. Baseline, build and test evidence

### 3.1 Repository baseline and size

| Surface | Files in `src` | Notable facts |
|---|---:|---|
| `apps/client/src` | 78 (55 TSX, 22 TS, 1 CSS) | 32 views, 7 Next route handlers, 42-route reference map, `globals.css` 10,748 lines |
| `apps/admin/src` | 33 (17 page components) | 20 route declarations, 3 global CSS files, single Vite bundle |
| `apps/server/src` | 29 | 5 controllers, 7 modules, 33 HTTP endpoints |
| `packages/contracts/src` | 10 | 37 shared schemas |

`packages/config` and `packages/testing` are README-only placeholders.

### 3.2 Build results (`pnpm build`, exit 0)

**Client (Next.js 15.4.6, standalone output):**

- All main app routes measured at **237 kB First Load JS**: `/`, `/[...slug]`, `/account`, `/checkout`, `/insurance/health`, `/insurance/motor`, `/legal/privacy`, `/payment/return`, `/quote/health`, `/quote/motor`, `/support`.
- `/_not-found` and API routes: 100 kB; `/status/[ref]`: 144 kB; shared JS: **100 kB**.
- `PageRenderer.tsx` statically imports all 32 view components.
- Built CSS: `apps/client/.next/static/css/f2a8f01f12ad7b69.css` — **163,370 bytes** (gzip **33,006**), built from 235,143-byte `globals.css`.
- Largest JS chunk: 420,498 bytes raw / 92,540 gzip.
- 13 static pages emitted.

**Admin (Vite):**

- Single JS asset: **363,188 bytes** (gzip 104,956).
- Single CSS asset: **211,407 bytes** (gzip 39,198).
- All 17 page components are statically imported in `App.tsx`.
- Build warnings: `/assets/motor_bg_ar.png` and `/assets/smecover.png` referenced in CSS are unresolved and absent from `apps/admin/public/assets` (which contains only `madaa-BuWw8utV.png`, `sa.svg`, `visaa-ChDn8RQp.png`).

**Contracts:** CJS 12.46 KB, ESM 8.26 KB, DTS 22.34 KB.

### 3.3 Test results (`pnpm test`, exit 0)

| Suite | Tests passed |
|---|---:|
| Client | 80 |
| Admin | 15 |
| Server | 9 (including 2 conditional DB integration cases) |
| Contracts | 7 |
| **Total** | **111** |

18 test files. No coverage config/report, component tests, browser E2E suite or controller/guard/RBAC integration tests exist. The DB integration test `forms-intake.integration.test.ts` explicitly asserts raw sensitive persistence (GAP-029/GAP-037).

### 3.4 Phase 2 evidence files

All paths below are relative to `docs/audit/full-system-reverse-engineering/`:

| Evidence file | Contents |
|---|---|
| `evidence/phase-2/codebase-inventory.json` | File counts, routes, controllers/endpoints, test case inventory, docs claims |
| `evidence/phase-2/api-contracts-audit.json` | Server endpoints, Next handlers, shared/local schemas, admin client calls, validation gaps, OpenAPI/error envelopes |
| `evidence/phase-2/ui-design-accessibility-audit.json` | CSS/media/font/token data, typography loading, responsive/RTL/i18n metrics, accessibility static counts, modal/asset evidence |
| `evidence/phase-2/security-privacy-audit.json` | Raw form pipeline, mock auth, RBAC/auth/session/hardening, privacy lifecycle, dependency advisories, positive controls, Not Verified list |
| `evidence/phase-2/performance-bundle-audit.json` | Build log hash, route/chunk/CSS sizes, eager imports, bundle context |
| `evidence/phase-2/testing-quality-audit.json` | Test suites/run, coverage/tooling gaps, maintainability metrics |
| `evidence/phase-2/gap-register.json` | Canonical 42-gap register with all required fields |
| `evidence/phase-2/build-output.log`, `test-output.log` | Raw command outputs used for metrics |
| `gap-register.md` | Human-readable canonical register |
| `phase3-execution-plan.md` | Proposed Phase 3 plan (audit-only, not executed) |

---

## 4. Architecture: documented vs. actual

| Concern | Documented (`README.md`, `docs/architecture.md`) | As-built evidence | Gap |
|---|---|---|---|
| Customer API | Next client plus NestJS API | Client uses Next local mock handlers (`local-routes.ts`, `/breinit`, `/api/iam`, `/api/vicinfomain/*`); Nest only receives visitor session + form submissions/quotes | GAP-001 |
| Identity / Nafath / CAPTCHA | Provider adapters in Nest | Simulated in Next `/api/iam` and captcha route; no server identity endpoints | GAP-023 |
| Chat | WebSocket / realtime | Client `socket.ts` local simulator; admin reads/writes DB only; no public chat API | GAP-003 |
| Payments / verification / policies | PSP, SMS, verification providers | No provider adapters/endpoints; models mostly unused; payment data sent as raw form submission | GAP-003, GAP-029 |
| Workers / webhooks / outbox | Nest WebSocket, webhooks, workers | No worker process/gateway/webhook controller; `Outbox` table unused | GAP-003 |
| Admin settings/flags | Operational controls | CRUD only; no runtime consumer for blocked lists/feature flags; CSV import is metadata-only | GAP-004 |
| Sessions | VisitorSession model + stores | Visitor sessions in memory/Redis; Prisma `VisitorSession` unused; `CSRF_SECRET` unused | GAP-028 |

### 4.1 Data flow summary

- **Customer browser → Next local routes:** user init, cookie-based demo state, CAPTCHA, vehicle data, IAM login/OTP/PIN/face simulation; returns synthetic user info/CSRF token in JSON and sets JS-readable cookies.
- **Customer browser → Nest `/api/v1`:** POST/GET `/session` (visitor UUID + CSRF token), POST `/form-submissions` with raw `formData`, POST `/quote-requests`.
- **Admin browser → Nest `/api/v1/admin/*`:** bearer admin session + CSRF header for writes; reads raw forms/visitors/cards/leads, exports CSV.
- **Server → PostgreSQL:** Prisma; form data persisted raw; quote request directly references visitor; audit logs written after many mutations.
- **Missing path:** browser → real identity/payment/chat/verification providers; server → worker outbox.

---

## 5. Findings by area

Every finding below maps to a structured entry in `gap-register.md` containing description, evidence, affected paths, impact, root cause, proposed solution, acceptance criteria and required tests.

### 5.1 Application Architecture — GAP-001 to GAP-004

- **GAP-001 (High, Confirmed):** Dual customer data plane split between Next local mock routes and Nest. Only visitor session/form submissions connect to Nest; quote/IAM/vehicle/chat/payment are local. Impact: no centralized enforcement/audit and risk of exposing sandbox behavior in production.
- **GAP-002 (High, Inferred):** New session creates only a random UUID in the session store; `QuoteController` calls `prisma.quoteRequest.create({ visitorId })` without upserting `Visitor`, while migration `0001` defines `QuoteRequest_visitorId_fkey`. Unlike `FormsService`, quote creation does not provision the visitor. Expected runtime: FK error/500 for a fresh visitor; not executed to avoid DB mutation.
- **GAP-003 (High, Confirmed):** Missing backend integration surfaces for chat, payments, verification, policy/application creation, providers and workers; `Outbox`, `Policy`, `VerificationRequest`, `PaymentAttempt` are unused/read-only; client realtime is simulated. Documentation claims are not implemented.
- **GAP-004 (High, Confirmed):** Admin site settings and feature flags are stored/read only by admin CRUD; no server or client behavior consumes `blockedCards`, `blockedIps`, `allowedCountries`, `bankTransferDetails` or flags. CSV import only writes `lastCsvImport` metadata and sample rows; it never imports records.

### 5.2 Separation of Concerns — GAP-005, GAP-006

- **GAP-005 (High, Confirmed):** Large multi-domain modules: `AdminService` 864 lines, `AdminController` 285 lines, `QuoteController` direct Prisma (no service), client `AppProvider` 725 lines, pages 700–1,211 lines, `local-routes` 547 lines. Business logic, validation, persistence and presentation are mixed; transaction/audit behavior varies per method.
- **GAP-006 (Medium, Confirmed):** Duplicated contracts/transport/UI: client has 464-line `contracts.ts` (38 schemas) and `protocol.ts` while declaring but not importing `@insurance/contracts`; admin has its own fetch/error parser; error envelopes differ from Nest; duplicated icon sets/CSS/mock data/state logic.

### 5.3 UI & Design System — GAP-007 to GAP-009

- **GAP-007 (Medium, Confirmed):** Competing design sources: client Tailwind + 235 KB `globals.css` with multiple font families; admin imports `reference.css` (177,035 bytes), `admin-theme.css` (28,931 bytes) and `styles.css` (1,393 bytes), plus hardcoded `designTokens.ts` declaring hellopeloha.cc provenance. Phase 1 hash showed admin `reference.css` matches hellopeloha decompiled CSS rather than the tamencar-vipsa2 reference bundle (`e8c40...`). No shared token package.
- **GAP-008 (Medium, Confirmed):** CSS bloat and missing assets: client CSS has 93 `!important` declarations; admin 36 `!important` in theme; Phase 1 found 181 extra class tokens and 553/966 reference classes unobserved in static snapshots. Admin build warns about two missing CSS background assets. No CSS budget or asset existence check.
- **GAP-009 (Medium, Confirmed):** Duplicated/inconsistent primitives: client `Modal` vs admin `AdminModal` differ in keyboard/focus behavior; icons duplicated across three files; admin has 7 buttons missing `type`; no shared component library/Storybook/component tests.

### 5.4 Responsive Design + RTL/LTR — GAP-010, GAP-011

- **GAP-010 (High, Confirmed):** Language toggle changes root `dir`/`lang`, but 56 hardcoded `dir="rtl"` instances remain (including `Header.tsx` nav); 108 physical directional CSS properties vs 9 logical; only 3/55 client TSX files use `t()` (54 calls) while ~671 Arabic literals remain and `translate()` falls back to the Arabic input; admin has no language toggle and hardcodes RTL in HTML/AdminShell/AdminModal. English/LTR layout is therefore structurally incomplete.
- **GAP-011 (Medium, Not Verified):** Static media queries are numerous/inconsistent (68 client blocks/19 unique; 47 admin reference blocks; 19 admin-theme blocks; 16 breakpoint values). No Phase 2 browser viewport, orientation, overflow or touch-target verification was run; responsive quality is Not Verified.

### 5.5 Typography + Font Loading — GAP-012

- **GAP-012 (Medium, Confirmed):** Loaded fonts do not match declared fonts. Client layout loads Readex Pro + Cairo from Google Fonts; Tailwind declares IBM Plex Sans Arabic; CSS references Readex Pro, Noto Kufi Arabic, IBM Plex Sans Arabic and Cairo. Admin loads only Readex Pro but Tailwind/styles/tokens specify Noto Kufi Arabic and IBM Plex Sans Arabic. No `@font-face`/`next/font` self-hosting; external render-blocking stylesheets have privacy/reliability implications.

### 5.6 Accessibility — GAP-013 to GAP-015

- **GAP-013 (High, Confirmed):** Customer root viewport sets `maximumScale: 1` and `userScalable: false`, disabling pinch zoom (WCAG 1.4.4 failure) across every page.
- **GAP-014 (High, Confirmed static):** Client `Modal` has `role="dialog"`/`aria-modal` but no Escape handling, focus trap, initial focus or restore; Header mobile menu lacks `aria-expanded`/`aria-controls`/Escape/focus management; admin `AdminModal` handles Escape but lacks focus trap/restore. Runtime screen-reader behavior Not Verified.
- **GAP-015 (High, Confirmed static):** 20 client and 6 admin clickable `<div>`s, zero `tabIndex` mentions (client) and one keyboard handler mention (admin), 69 client / 46 admin form controls against 58/13 labels, 7 admin buttons without `type`, placeholder-only inputs in chat/admin settings/account creation. No axe/Lighthouse/keyboard/contrast automation. Runtime contrast/AX names/touch targets Not Verified.

### 5.7 Dependency Management — GAP-016, GAP-017

- **GAP-016 (High, Not Verified):** Read-only `pnpm audit --json` snapshot: **73 advisories** — 4 low / 37 moderate / 24 high / 8 critical across 663 dependencies. Affected declared roots: Next 45, Vitest 16, react-router-dom 4, `@nestjs/cli` 4, Prisma 2, tsup 1, zod 1. No remediation applied; exploitability/reachability Not Verified; CI has no audit step.
- **GAP-017 (Low, Confirmed):** Declared-unused direct dependencies: `apps/client @insurance/contracts`, `apps/admin lucide-react`; root has caret ranges plus a `zod` override; no Dependabot/Renovate/changeset policy.

### 5.8 Performance & Bundle Optimization — GAP-018, GAP-019

- **GAP-018 (High, Confirmed):** Client routes all main flows at 237 kB First Load JS (shared 100 kB); `PageRenderer` imports 32 views statically; `mock-data.ts` is 1,436 lines imported by 16 views; CSS 235 KB source / 163 KB built; admin single bundle 363 KB JS + 211 KB CSS with all 17 pages eager. No dynamic imports, bundle analyzer or size budget.
- **GAP-019 (Medium, Confirmed static / Not Verified runtime):** 65 client `<img>` and 0 `next/image`; 8 admin `<img>`; external Google Fonts; nginx admin config has no cache-control/compression/CSP/HSTS; two missing CSS background assets. No Lighthouse/Core Web Vitals was run; runtime CWV/caching are Not Verified.

### 5.9 API & Shared Contracts — GAP-020 to GAP-022

- **GAP-020 (High, Confirmed):** OpenAPI has 3 paths vs 33 server endpoints (9.1% coverage). Shared package has 37 schemas, client has a separate 38-schema contract layer and does not import the shared package. Many endpoints return raw Prisma objects; no generated response types or schema validation. Error envelope is nested (`{error:{code,message,requestId}}`) on Nest vs top-level `error` expectation in client reference API; admin casts `as T`.
- **GAP-021 (High, Confirmed):** 7 admin mutations use plain `@Body()`/String coercion without Zod: visitor PATCH, chat message POST, chat thread PATCH, settings PATCH, create admin, change password, CSV import. Settings accept arbitrary JSON; chat/message/password lengths and CSV row limits are not bounded beyond global body limit.
- **GAP-022 (Medium, Confirmed):** Base URL defaults differ: client form submission falls back to `http://localhost:4000`; admin API falls back to same; Next local routes use relative `/api/*`; `.env` exposes multiple URL variables; error parsing differs across surfaces. No shared transport/config validation.

### 5.10 Authentication & Authorization — GAP-023, GAP-024

- **GAP-023 (Critical, Confirmed static / production exposure Unknown):** Mock identity/CAPTCHA/vehicle endpoints described in §1.1; cookies lack `HttpOnly`/`Secure`; CSRF token is predictable (`base64url(uuid)`); captcha returns answer and accepts `1234`; IAM login accepts any non-empty username/password except username `fail` or password `0000`, OTP accepts any 4–6 digits except all zeros, PIN accepts any 4 digits except `0000`, and face/unknown actions auto-confirm. No real OIDC/Nafath/PSP adapter exists.
- **GAP-024 (High, Confirmed):** Admin login has no rate limit/lockout; failed-login audit only for existing usernames; TOTP ±1 window without replay prevention; `totpSecret` plaintext in DB; `create-admin.ts` prints TOTP secret/URI; new admins created via API receive no TOTP secret so cannot log in; password schema minimum 8 at login vs 12 at create/change, no max.

### 5.11 RBAC & Session Management — GAP-025 to GAP-028

- **GAP-025 (Critical, Confirmed):** Export gated only by `settings:read` while tables include admins/forms/cards/visitors/audit; forms read requires `leads:read` held by VIEWER and returns raw PAN/CVV/PII; no table-level permission check or export audit; `AdminShell`/UI nav not permission-aware.
- **GAP-026 (High, Confirmed):** `POST /admin/change-password` requires `admins:manage` (only SUPERADMIN), blocking others from changing their own password; invalid role silently defaults to `OPS_MANAGER`; admin UI wraps routes only in `RequireAuth`, shows all menu items to all roles, and role label conflates roles; `AdminAuthGuard` checks permission only when metadata exists (no default-deny).
- **GAP-027 (High, Confirmed):** `GET /admin/me` rotates CSRF on every call, invalidating other tabs' writes; password change does not revoke sessions; logout revokes only current session; no logout-all/revocation endpoint; sessions/audit not pruned; no idle timeout/step-up for sensitive actions.
- **GAP-028 (Medium, Confirmed static):** Session endpoints unauthenticated/unthrottled create unbounded sessions; memory store lazy eviction only; Redis store lazyConnect with no error listener/close; `VisitorSession` table unused; `COOKIE_SECRET` not used for signing; `CSRF_SECRET` unused. Redis race/DoS impact Inferred/Not Verified.

### 5.12 Security & Privacy — GAP-029 to GAP-036

- **GAP-029 (Critical, Confirmed):** Raw sensitive form pipeline detailed in §1.1. Server `MAX_FORM_DATA_BYTES` 8 MiB; `FormSubmission.formData` JSON; migration `0002` introduced `redactedFields`, migration `0003` removed it; admin list/export/lead detail expose raw payload; `FormDataCard` renders card/OTP/PIN/face/receipt fields; integration test codifies raw storage; docs claims contradicted.
- **GAP-030 (Critical, Confirmed):** Browser storage of outbox/IAM/session/OTP/PIN/identity/phone/health/chat/payment data plus JS-readable cookies; details in §1.1 and register.
- **GAP-031 (High, Confirmed):** Production env accepts default `COOKIE_SECRET`/`CSRF_SECRET`/DB/Redis/URLs; only memory-store production guard; `trustProxy: true`; 10 MiB body limit; Helmet CSP disabled; Next has no security headers; nginx admin lacks CSP/HSTS/Permissions-Policy/caching; client/admin API URL localhost fallbacks; `CSRF_SECRET` dead config.
- **GAP-032 (High, Confirmed):** `escapeCell` in `admin-csv.ts` does not neutralize `= + - @` formulas; export includes raw sensitive data and high-privilege tables with no audit/step-up; sensitive admin reads/exports not audit-logged; `FormDataCard` renders raw values unmasked.
- **GAP-033 (High, Confirmed static; runtime delete error Inferred):** Visitor delete hard-deletes `Visitor` while child relations use `onDelete: Restrict`, so visitors with forms/quotes/chat/application/policies cannot be deleted; no anonymization, DSAR export/delete, retention job, consent versioning or field-level encryption; health privacy consent is client-side only.
- **GAP-034 (Medium, Confirmed):** Client-side localStorage/cookie block flags (`userBlocked`, `taam_blocked_payments`, blocked prefixes) and `DEMO_*` env flags control behavior client-side; server does not enforce blocked cards/IPs/countries or settings.
- **GAP-035 (Medium, Confirmed static; image runtime Inferred):** Compose defaults `postgres/postgres`, `minioadmin`, exposes DB/Redis/MinIO ports, uses `minio:latest`; Dockerfiles run as root; server runtime copies only `apps/server/node_modules` symlinks into pnpm store without store/Prisma packaging (likely broken image—Inferred, not built); nginx lacks headers/cache; no production deploy pipeline.
- **GAP-036 (Medium, Confirmed):** Health endpoint static (no DB/Redis/S3 checks); Prisma swallows DB connect errors outside production; Redis lifecycle lacks error listener/close; many write+audit operations are non-transactional; failed-login audit only existing admin; `AuditLog.ipHash` unused; 500 filter does not log; no metrics/tracing/outbox worker; graceful shutdown absent.

### 5.13 Code Quality & Testing — GAP-037 to GAP-039

- **GAP-037 (High, Confirmed):** 111 tests: 80 client, 15 admin, 9 server, 7 contracts; 18 files. Mostly pure/contract tests; one conditional DB integration suite that asserts insecure raw storage. No component/E2E tests in scripts, no controller/guard/RBAC/export/session/health integration tests, no coverage threshold/config. CI lacks lint/security/coverage/E2E stages.
- **GAP-038 (Medium, Confirmed):** All lint scripts are `tsc --noEmit`; no ESLint/Stylelint/Prettier configs; root `format` invokes missing per-package `format` scripts; CI covers install/build/migrate/typecheck/test only. Docs drift: README claims WebSocket/webhooks/workers; `docs/status.md` has stale test counts (contracts 4/server 5/client 12/admin 7) and false no-sensitive-data claim; OpenAPI 3/33; no client/admin error boundaries.
- **GAP-039 (Medium, Confirmed):** Strict TS enabled but 8 `any` word occurrences (7 explicit type usages in client `socket.ts`/`types.ts` plus one prose mention in the form contract comment) and untyped JSON shaping; dead config/models (`CSRF_SECRET`, `VisitorSession`, partial Outbox/Document, `Message.redacted` unused, unused dep); inconsistent error throwing (`throw new Error` for invariants) and unhandled promises; no complexity/architecture lint rules.

### 5.14 Maintainability & Scalability — GAP-040 to GAP-042

- **GAP-040 (Medium, Confirmed):** Admin list APIs truncate without cursor pagination: `listVisitors` max 200 with deep nested reads (`quoteRequests` + applications/payments + latest form per visitor); `listForms` merges two `take` queries then slices (can omit newer records); `listChatThreads` fetches messages order asc `take 200` (oldest 200, not latest); `listCards` take 300; `getLead` unbounded includes. Missing indexes on Visitor status/lastSeenAt/city/country and QuoteRequest createdAt; search uses `contains`/insensitive.
- **GAP-041 (Low, Confirmed):** `packages/config` and `packages/testing` are placeholders; no shared UI/client/config package, CI/CD deployment workflows, release/versioning strategy or production deployment target despite ADR 0001 requiring three independently deployable surfaces.
- **GAP-042 (Medium, Unknown):** No production IaC/deployment topology, secret manager, backup/DR, observability or staging evidence exists in the repository, and Phase 2 did not access external environments. Production exposure of sandbox routes, advisory reachability, container runtime, edge headers/TLS/cache, Core Web Vitals and data residency/retention remain Unknown.

---

## 6. Cross-cutting themes

1. **Trust boundary is inverted:** sensitive data collection/verification happens in client/local route handlers, while the server trusts and persists raw values; admin read permissions are broader than the data classification allows.
2. **Documentation is ahead of implementation and contradicts security tests:** README/architecture/status claim providers, workers, WebSocket, CI counts and "no PAN/CVV/OTP/PIN/identity leaves browser"; code and tests prove otherwise. Phase 3 must treat docs as release-gated assertions.
3. **Dual architecture and disconnected control plane:** Next mock routes vs Nest API; admin settings/flags/import write-only; Prisma models/outbox mostly unused. This prevents end-to-end ownership and makes operations believe controls are active.
4. **Contract drift and missing runtime validation:** shared contracts exist but client duplicates them; OpenAPI covers 3/33 endpoints; 7 admin mutations lack schemas; client casts responses. Security fixes must land with contract tests.
5. **Testing/CI does not protect the risk surface:** 111 passing tests do not test auth guards, RBAC tables, redaction, CSRF/session lifecycle, accessibility, browser storage, asset resolution or performance. One test asserts the P0 behavior.
6. **UI parity shortcuts became debt:** giant copied CSS, mixed fonts/tokens, hardcoded RTL, eager imports, missing assets and duplicated primitives increase bundle size and accessibility defects.
7. **Operational/security hardening deferred:** default secrets, trustProxy, CSP disabled, no audit of reads/exports, no retention/anonymization, static health, minimal container hardening.

---

## 7. Evidence confidence, limitations and Not Verified items

| Topic | Status in Phase 2 | Why / evidence needed |
|---|---|---|
| Raw sensitive form storage/return/export, browser storage, mock auth code, RBAC permissions, schema/FK definitions, CSRF rotation, validation gaps, CSS/fonts/i18n/accessibility markup, build sizes, test counts | **Confirmed static** | Source, schema, build, test logs and static audit scripts |
| Quote FK failure for fresh visitor | **Inferred** | Code/schema/constraint confirmed; runtime path not executed to avoid DB mutation |
| Visitor deletion FK failure with related rows | **Confirmed static / runtime Inferred** | `onDelete: Restrict` in schema; exact Prisma error not executed |
| Redis session failure/leak and session DoS | **Inferred / Not Verified** | Store code reviewed; no Redis failure/load test |
| Server Docker image runtime failure | **Inferred** | Symlink layout inspected; image not built/run |
| Production exposure of Next sandbox routes | **Unknown** | No production deployment target/config in repo |
| Production topology, TLS/headers, backups, data residency | **Unknown** | No production access/IaC/runbook (GAP-042) |
| Dependency advisory exploitability/reachability | **Not Verified** | Advisory snapshot confirmed; no reachability analysis/pen test; remediation not applied |
| Accessibility runtime (axe, contrast, keyboard, screen reader, touch targets) | **Not Verified** | Static markup/ARIA scan only; no browser/axe run |
| Responsive/visual parity and RTL/LTR browser behavior | **Not Verified** | Static CSS/media scan only; no viewport visual regression |
| Core Web Vitals / Lighthouse / CDN caching | **Not Verified** | Build-time bundle metrics only; no Lighthouse/network measurement |
| Runtime auth/session/RBAC penetration testing | **Not Verified** | Static review; no live exploit attempts |
| Privacy-law compliance | **Not Verified** | No legal/data-protection assessment performed |

### 7.1 Phase 2 constraints compliance

- Operational source/manifests/lockfile/reference/DB schema remain untouched; only `docs/audit/...`, `tools/audit/phase2_*.py`, and Phase 2 evidence were created/updated.
- No dependency install/update/delete; Phase 1 read-only audit output reused.
- No push/deploy; local commit only.
- No production or external environment accessed.

---

## 8. Phase 3 proposed execution plan (summary)

The detailed plan is in `phase3-execution-plan.md`. It is proposed only; no Phase 3 work was executed.

| Work package | Priority | Gaps | Depends on | Exit criteria (summary) |
|---|---|---|---|---|
| WP0 — P0 containment & release freeze | P0 | GAP-023, GAP-025, GAP-029, GAP-030 | none | Sandbox routes excluded from production; raw secrets absent from DB/API/export/browser storage; export/forms permission matrix fixed; regression/security tests pass |
| WP1 — Admin auth/session & RBAC hardening | P0/P1 | GAP-024, GAP-026, GAP-027, GAP-028 | WP0 | Throttling/lockout/TOTP enrollment/replay protection; password policy; own-password change; default-deny guard; session revocation/CSRF-safe multi-tab; session store hardening |
| WP2 — Security/privacy platform & infra | P1 | GAP-031, GAP-032, GAP-033, GAP-034, GAP-035, GAP-036 | WP0, WP1 | Non-default prod config/headers/CSP; CSV neutralization/audit; deletion/anonymization/retention; server-enforced blocks; hardened non-root images that build/start; readiness/logging/audit |
| WP3 — Architecture decision & contracts/validation | P1 | GAP-001, GAP-002, GAP-003, GAP-004, GAP-020, GAP-021, GAP-022 | WP0 | Target data-plane decision implemented; Visitor provisioning fixed; settings/flags/import wired or explicitly removed; OpenAPI/contracts cover 33 endpoints; validation on all inputs; shared transport |
| WP4 — Accessibility, RTL/LTR, typography, design system | P1/P2 | GAP-007, GAP-009, GAP-010, GAP-011, GAP-012, GAP-013, GAP-014, GAP-015 | WP2 (CSP may affect inline styles) | Zoom enabled; accessible dialogs/menus; semantic controls/labels; axe/Lighthouse/keyboard checks; complete English/RTL toggle; font consistency/self-host; shared tokens/primitives |
| WP5 — Performance & bundle | P1/P2 | GAP-008, GAP-018, GAP-019 | WP4 for CSS/token consolidation | Route splitting/lazy loading; budgets enforced; images optimized; CSS/assets cleaned; CWV measured |
| WP6 — Testing, CI & documentation | P1/P2 | GAP-016, GAP-017, GAP-037, GAP-038, GAP-039 | WP0–WP5 ongoing | API/guard/RBAC/redaction/component/E2E/axe tests; coverage/audit/lint/format gates; docs corrected and validated; error boundaries; dead code removed |
| WP7 — Scalability, platform & production readiness | P2 | GAP-040, GAP-041, GAP-042 | WP2, WP3, WP6 | Pagination/indexes; packages filled or removed; deployment/IaC/staging/observability/backup evidence; Unknown items resolved |

**Sequencing principle:** WP0 containment first (stop data/credential exposure and close immediate RBAC/sandbox bypass), then WP1 admin security/session, then WP2 privacy/platform and WP3 architecture/contracts (can run partly in parallel once WP0 decisions are fixed), followed by WP4/WP5 UI/performance, with WP6 testing/CI gates added incrementally and enforced before each wave exits; WP7 production-readiness closes remaining Unknown items.

**Gate before any production release:** no P0 gap open; all P1 gaps either fixed or documented accepted risk with owner; automated tests cover each acceptance criterion; production environment review resolves GAP-042 Unknown items.

---

*Canonical issue details, evidence paths, impact, root cause, solutions, acceptance criteria and required tests: see `gap-register.md` / `evidence/phase-2/gap-register.json`. Detailed Stage 3 sequencing and exit gates: see `phase3-execution-plan.md`.*
