# Phase 3 Proposed Execution Plan

**Status:** Proposed only — **no Phase 3 work has been executed**.
**Inputs:** `phase2-engineering-gap-analysis.md`, `gap-register.md` / `evidence/phase-2/gap-register.json`
**Baseline:** application `8a15c9e`; Phase 1 closeout `2717dd4`
**Constraint reminder:** Phase 2 was audit-only. Any Phase 3 execution requires separate approval and must preserve rollback, security review and test gates.

---

## 1. Objective and guiding principles

Fix the launch-blocking security/privacy defects first, then harden authentication/RBAC/session, establish a single authoritative architecture and contract layer, and finally address accessibility/performance/maintainability under automated quality and security gates.

Principles:

1. **Contain before refactor.** Stop persistence/exposure of raw secrets, harden RBAC/export, and quarantine mock identity routes before broader architectural or UI work.
2. **Server authoritative, least privilege, default deny.** Client storage is never a security boundary; permissions are explicit per resource/action; unknown roles/endpoints are rejected.
3. **Classify and minimize sensitive data.** No PAN/CVV/OTP/PIN/password/face credential/receipt raw storage; tokenize/mask at ingestion and audit all sensitive access.
4. **Contract-first changes.** Every API/UI change updates shared schemas, OpenAPI, validation and tests in the same pull request.
5. **No drive-by scope.** Each work package has explicit gaps, files, acceptance criteria and required tests; no unapproved dependency upgrade/deploy.
6. **Evidence-gated exit.** A work package exits only when its acceptance tests are automated in CI, documentation is corrected, and `validate`/audit evidence is refreshed.
7. **Production uncertainty reduction.** Resolve `Unknown`/`Not Verified` items (GAP-042, GAP-016, GAP-019 accessibility/performance) with staging measurements before release sign-off.

---

## 2. Decisions required before/during Phase 3

| ID | Decision | Owner | Needed by | Impact if unresolved |
|---|---|---|---|---|
| D1 | Target customer architecture: implement real customer APIs in NestJS/providers, or ship a statically demo-only frontend without production onboarding? | Product + Tech Lead | Before WP3 build changes | GAP-001/GAP-003/GAP-023 scope and deployment shape |
| D2 | Production topology/environments (hosting, ingress/TLS, DB/Redis/S3, secret manager, CDN, observability) | Platform/Ops | Before WP2 infra changes and WP7 | GAP-042 stays Unknown; CSP/CORS/cookies/trustProxy cannot be finalized |
| D3 | Data classification, retention, anonymization and consent policy (PDPL/GDPR-like) | Security + Legal + Product | Before WP0 data migration and WP2 retention | Cannot finalize redaction schema, deletion/anonymization, DSAR |
| D4 | Admin English/LTR support requirement | Product/Design | Before WP4 | GAP-010 admin scope and translation budget |
| D5 | Dependency upgrade window/policy | Tech Lead | Before WP6 upgrades | GAP-016 remediation cannot be scheduled |
| D6 | Authoritative reference CSS/provenance for admin and client | Design + Tech Lead | Before WP4/WP5 | GAP-007/GAP-008 visual parity disputes |

---

## 3. Work packages

### WP0 — P0 containment and release freeze (Priority: P0)

**Gaps:** GAP-023, GAP-025, GAP-029, GAP-030
**Dependencies:** None. Requires D3 before legacy-data migration.
**Goal:** Eliminate immediate credential/payment/identity exposure and RBAC bypass; freeze production release until this work package exits.

**Tasks:**

1. **Quarantine sandbox customer routes (GAP-023).**
   - Exclude `apps/client/src/app/api/iam`, `api/user/init`, `api/vicinfomain/*` (and any demo `/breinit` behavior) from production builds via build-time flag/config; separate a test-only fixture server if parity fixtures are still needed.
   - Remove CAPTCHA answer/hint leakage and predictable CSRF token (`base64url(uuid)`); replace with cryptographically random server-issued tokens; if any sandbox remains for test, block it in production startup.
   - Do not implement real identity/PSP flows inside WP0; decide D1 and schedule adapter implementation in WP3.
2. **Redact sensitive form data at ingestion (GAP-029).**
   - Define field classification/Zod schemas for card, IAM, bank receipt, health, motor and general forms; reject/redact PAN/CVV/OTP/PIN/password/face/receipt raw values before persistence.
   - Fix `packages/contracts/src/form.ts` and `FormsService` so `formData` is bounded and schema-validated; store only approved masked metadata/hashes if operationally required.
   - Remove raw `formData` from `AdminService.listForms`/`getLead`/`exportTable` and mask/remove sensitive values in `FormDataCard`.
   - Write and execute a data migration/cleanup to delete or redact legacy sensitive DB rows; record evidence (do not silently retain).
   - Replace `forms-intake.integration.test.ts` raw-storage assertion with redaction assertions.
3. **Close RBAC export/raw-form bypass (GAP-025).**
   - Add explicit permissions per resource/table (e.g., `forms:read`, `forms:export`, `cards:read/export`, `admins:read/export`, `audit:read/export`, `visitors:*`) and enforce inside `exportTable` per table.
   - Restrict `GET /admin/forms` to an appropriate forms permission; ensure VIEWER/SUPPORT/AUDITOR cannot read PAN/CVV/PII or admin account data beyond role scope.
   - Require step-up/audit for exports and sensitive reads; update `AdminShell`/route guards to hide unauthorized actions only as defense-in-depth.
4. **Remove sensitive browser storage and JS-readable security cookies (GAP-030).**
   - Remove `taam_form_outbox` raw retry storage, `nafath-iam-session-v1`, `nafath_verification_code`, phone/national ID/health/motor/chat PII localStorage, and payment metadata storage; use memory for in-flight state and redacted server-side retry IDs where needed.
   - Convert local-route cookies to server-set `HttpOnly; Secure; SameSite` cookies or remove them; clear legacy keys/values on load with a one-time migration notice.
   - Add storage key/pattern denylist tests and browser flow checks.

**Required tests / acceptance:**

- Security test hitting mock auth endpoints against a production-configured build fails/404s; captcha no longer leaks answer; CSRF token is unpredictable.
- Integration fixtures assert raw PAN/CVV/OTP/PIN/password/face/receipt absent from DB, admin API responses, CSV export, logs and browser storage; masked/tokenized metadata matches policy.
- RBAC matrix test for all 5 roles × forms/export tables/visitors/cards/audit/admins: unauthorized combinations return 403 and authorized exports are audited.
- Migration test proves seeded legacy sensitive rows are purged/redacted.
- Playwright browser storage/cookie scan after payment/IAM/health/chat flows finds no sensitive patterns; no `HttpOnly` requirement needed for non-security cookies.
- **Exit gate:** All P0 gaps closed with automated tests passing; release branch blocked from production deploy until WP0 sign-off.

---

### WP1 — Admin authentication, session and RBAC hardening (Priority: P0/P1)

**Gaps:** GAP-024, GAP-026, GAP-027, GAP-028
**Dependencies:** WP0 (permission model and audit paths); D2 for proxy/secret settings.

**Tasks:**

- **Login defense (GAP-024):** add IP/account rate limiting and lockout/backoff; audit all login successes/failures including unknown usernames; unify password policy (minimum 12, maximum bounds, breached/compromised checks where feasible); encrypt TOTP secrets at rest; remove TOTP secret printing from default script output; implement TOTP replay prevention; add admin enrollment/reset flow so newly created admins can log in.
- **Authorization fixes (GAP-026):** allow every admin to change their own password with current-password verification + CSRF; separate account management permissions; reject invalid roles with 400 (no silent OPS_MANAGER default); make `AdminAuthGuard` default-deny unless an endpoint explicitly declares public/self policy; add permission-aware admin route guards/menu filtering using server-returned permissions.
- **Session lifecycle (GAP-027):** make `GET /admin/me` read-only; rotate CSRF only via explicit endpoint or multi-tab-safe token design; revoke other sessions on password change and provide logout-all/revoke-session endpoints; enforce idle/absolute timeout and prune expired sessions/audit records; add step-up/reauth policy for destructive/export/import actions and test it.
- **Visitor session stores (GAP-028):** rate-limit session creation; add bounded cleanup to memory store (dev only); harden Redis connect/error/reconnect/close/shutdown and concurrency; align or remove unused `VisitorSession` schema; remove/use dead `COOKIE_SECRET`/`CSRF_SECRET`; verify cookie signing needs and production cookie attributes.

**Required tests / acceptance:**

- Integration tests with Nest test application for: login throttling/lockout, audit on unknown user, TOTP replay rejection, encryption at rest, new admin enrollment, role validation, own-password change for every role, default-deny unknown route, permission-aware admin route/UI.
- Multi-tab CSRF test: two sessions/tabs can issue sequential/concurrent writes without invalidating each other; `/me` is side-effect free.
- Password change/logout-all revoke sessions immediately; idle timeout rejects; cleanup job prunes expired sessions.
- Redis failure/reconnect/shutdown tests and memory-store eviction/size test; session endpoint rate-limit test.

---

### WP2 — Security, privacy, platform and infrastructure hardening (Priority: P1)

**Gaps:** GAP-031, GAP-032, GAP-033, GAP-034, GAP-035, GAP-036
**Dependencies:** WP0 (redaction/permissions), WP1 (session/audit), WP3/GAP-004 for server-enforced settings and blocked-list behavior (coordinate ordering or deliver WP3.4 early).
**Requires:** D2 production topology, D3 retention/consent policy.

**Tasks:**

- **Environment and headers (GAP-031):** fail production startup on default/missing secrets, DB/Redis/URLs; scope `trustProxy` to trusted proxies; reduce body limits per endpoint; define/tune CSP, HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, CORS and cache headers for Next/admin/nginx; remove dead `CSRF_SECRET`; ensure signed/secure cookies where required.
- **Sensitive export/read controls (GAP-032):** neutralize CSV formula characters (`= + - @` and leading tab/CR) and add tests; mask redacted fields in admin UI/export; add step-up + audit logging for all sensitive reads/exports; avoid exporting sensitive/unneeded columns by default.
- **Privacy lifecycle (GAP-033):** design/implement retention periods and anonymization/soft-delete strategy compatible with FK constraints; transactional delete/anonymize visitor with related records; add DSAR export/delete endpoints with authorization, identity verification and audit; add consent version/capture; field-level encryption for MFA/PII where policy requires; remove raw hard-delete errors.
- **Server-side business controls (GAP-034):** enforce blocked IP/card/country/visitor rules and admin settings server-side; remove security-relevant localStorage checks; gate/disable demo env flags in production; validate trusted forwarded headers only.
- **Container/infra hardening (GAP-035):** separate dev/prod compose/manifests with secret management, no default credentials, pinned image digests, restricted ports and non-root/read-only containers; fix server image packaging (pnpm deploy or bundled dist with Prisma client/engines); add healthchecks and build/scan/smoke tests; configure ingress TLS/security/cache headers.
- **Observability and audit integrity (GAP-036):** split liveness/readiness (DB/Redis/storage checks with timeouts); structured error logging with request ID; metrics/tracing/alerting; transactional state+audit helper across admin mutations; audit reads/exports/failed logins with hashed IP; implement outbox worker or remove table; add graceful Redis shutdown and non-production-only error swallowing.

**Required tests / acceptance:**

- Production env schema fail-fast tests; HTTP header integration tests for client/admin/API; cookie attribute tests; trustProxy/oversize body tests.
- CSV injection unit tests (all dangerous prefixes); audit log assertion for reads/exports and transaction rollback tests; masking UI tests.
- DSAR authorization/delete/anonymization/retention-job integration tests with all related models; encryption migration test.
- Server-side block enforcement tests using forged client storage/IP headers; production demo-flag test.
- Docker build + container startup smoke test (server responds health/readiness with DB/Redis); image scan and manifest lint in CI; TLS/header check in staging.
- Readiness failure tests with DB/Redis down; graceful shutdown test; log/metrics smoke tests.

---

### WP3 — Architecture decision, data plane, contracts and validation (Priority: P1)

**Gaps:** GAP-001, GAP-002, GAP-003, GAP-004, GAP-005, GAP-006, GAP-020, GAP-021, GAP-022
**Dependencies:** D1/D2 decisions; WP0 containment/freeze; can start ADR + contracts in parallel with WP1/WP2.

**Tasks:**

- **Data-plane ADR and implementation (GAP-001/GAP-003):** record D1 decision; either implement authoritative Nest endpoints/adapters for customer flows (chat, quote/offers, payment/PSP webhook, verification, outbox worker) or explicitly ship demo-only mode with sandbox routes excluded in production and docs corrected. Define an endpoint ownership map (client → server/test adapter).
- **Quote visitor provisioning (GAP-002):** centralize Visitor ensure/upsert in a shared service/repository used by session, forms and quote writes; wrap visitor-owned writes transactionally; add fresh-session integration test.
- **Wire or retire admin settings/flags/import (GAP-004):** expose public settings/flags contract; consume in server/client runtime; enforce blocked lists server-side; sync bank details/quick replies; implement typed CSV import or rename/deny metadata-only import with clear UI copy.
- **Monolith/duplication refactor (GAP-005/GAP-006):** split `AdminService` into domain services/modules with thin controllers; add quote service; extract client provider/hooks and view boundaries; establish shared contract/transport/UI package plan and remove duplicate contract/icon/CSS sources; define architecture boundary lint and file-size thresholds.
- **API contract/OpenAPI governance (GAP-020):** update OpenAPI and/or generated contracts to cover all 33+ endpoints including admin with methods, auth/permissions, request/response schemas and error envelopes; unify/document error envelope; move client to shared contracts or documented versioned package; add schema drift CI check.
- **Validation (GAP-021):** add Zod schemas for all admin inputs/queries/params, bounded strings/arrays/settings per key, CSV size/row limits; validate responses or generate types for admin client; remove raw body coercion.
- **Transport/config (GAP-022):** centralize API URL/env validation with production fail-fast; define shared error envelope adapter; remove localhost fallbacks in production; add contract tests.

**Required tests / acceptance:**

- Fresh-visitor quote integration test; visitor provisioning regression tests across forms/quotes.
- Settings/flag change integration test proves behavior change; server-side block/CSV import tests.
- OpenAPI/contract drift CI check passes with 33/33 endpoint coverage; contract tests for request/response/error/auth/permissions per endpoint; malformed payload tests return 400/413.
- Client/admin error envelope parsing tests; production build/start config validation test.
- Architecture checks: boundary lint, file-size report, no duplicate schema for same endpoint; refactor regression suite.

---

### WP4 — Accessibility, RTL/LTR, typography and design system (Priority: P1/P2)

**Gaps:** GAP-007, GAP-009, GAP-010, GAP-011, GAP-012, GAP-013, GAP-014, GAP-015
**Dependencies:** D4 admin language scope, D6 reference CSS provenance; coordinate with WP2 CSP for inline style compatibility; WP5 consumes tokens/primitives.

**Tasks:**

- **Design tokens/primitives (GAP-007/GAP-009):** create shared versioned tokens and accessible primitives (Dialog, Button, Input, Toast, Icon wrapper), retire `designTokens.ts` duplication, resolve reference CSS provenance, add component tests/Storybook.
- **Direction/i18n (GAP-010):** replace physical CSS directional properties with logical properties; remove hardcoded `dir="rtl"` except controlled root; apply `t()` to all user-visible client strings with complete dictionary/fallback detection; implement admin language scope per D4 if required; test ar/en RTL/LTR layouts.
- **Responsive verification (GAP-011):** define supported viewport/orientation/touch-target matrix; standardize breakpoints; add Playwright viewport/overflow/visual regression suites at 320/375/768/1024/1440, portrait/landscape.
- **Typography (GAP-012):** choose per-surface font families; self-host woff2/next/font with `font-display` and fallback metrics; remove unused external Google Font link families; ensure zero external font requests in production; verify no layout shift/unchecked fallback.
- **Accessibility foundations (GAP-013–GAP-015):** remove zoom-disable viewport settings; implement focus trap/restore/Escape/aria-labelledby/describedby for modals and mobile menu `aria-expanded`/`controls`; convert clickable divs to semantic buttons/links; associate labels/aria names for all controls; add `type="button"` where needed; run axe/Lighthouse/keyboard/screen-reader/contrast/touch-target audits and add CI checks.

**Required tests / acceptance:**

- Component tests for Dialog/Menu focus trap, Escape, restore, ARIA; E2E keyboard navigation tests.
- Axe/Lighthouse accessibility scans pass agreed critical/serious rules on key client/admin pages; zero clickable divs without keyboard equivalent; zero inputs without accessible name; zero missing button types.
- i18n lint reports no missing keys/untranslated visible literals in covered flows; Playwright ar/en RTL/LTR visual snapshots; font-family consistency test and browser network test for no external fonts.
- Viewport matrix Playwright tests pass with no horizontal overflow or clipped critical controls.

---

### WP5 — Performance, bundle and asset optimization (Priority: P1/P2)

**Gaps:** GAP-008, GAP-018, GAP-019
**Dependencies:** WP4 design tokens/primitives/CSS consolidation; WP3 mock/sandbox route decision affects removal of `mock-data.ts`; WP2 nginx caching/headers.

**Tasks:**

- **CSS/asset cleanup (GAP-008):** purge unused CSS/reference rules with documented exceptions; add CSS size/used-class budgets; fail build on unresolved CSS `url()` assets; add missing admin assets or remove references; add browser failed-request smoke test.
- **Bundle splitting (GAP-018):** use `next/dynamic`/route-level splitting for client views; lazy-load admin pages; move demo/mock data out of production bundle; add bundle analyzer and size-budget CI gate; track route JS/CSS gzip sizes.
- **Asset/media optimization (GAP-019):** migrate content `<img>` to `next/image`/responsive formats with dimensions/alt; lazy-load below-fold images; self-hosted fonts (from WP4); configure nginx immutable caching/compression; measure Lighthouse/Core Web Vitals in staging/CI lab.

**Required tests / acceptance:**

- Asset-resolver/build warning test fails on missing assets; visual smoke test asserts zero failed network requests on admin pages.
- Route bundle budget CI gate with agreed kB/gzip thresholds; analyzer report; production bundle check confirms demo mock data/server sandboxes absent.
- Lighthouse/CWV budget on representative client/admin routes; image dimensions/lazy-load lint; cache/compression/header smoke test.

---

### WP6 — Testing, CI, documentation and dependency hygiene (Priority: P1/P2)

**Gaps:** GAP-016, GAP-017, GAP-037, GAP-038, GAP-039
**Dependencies:** Runs across WP0–WP5; dependency upgrade needs D5 approval; test harness for WP0 can start first.

**Tasks:**

- **Test pyramid and security tests (GAP-037):** add Nest test-app integration tests for controllers/guards/CSRF/RBAC matrix/export/session/health; redaction migration tests; component tests; Playwright E2E/axe for core flows; add coverage config/thresholds; ensure no test asserts insecure behavior; update docs counts.
- **Tooling/CI/docs (GAP-038):** install/configure ESLint (TS/React/accessibility/import rules), Stylelint/Prettier, format scripts; update CI to lint/format/typecheck/test/coverage/audit/asset/bundle checks; add error boundaries/loading/not-found; correct README/status/architecture/OpenAPI security claims; add docs freshness checks.
- **Dependency remediation (GAP-016/GAP-017):** triage 73 advisories by reachability; upgrade Next, React Router, Vitest/Nest CLI/Prisma/tsup/Zod in controlled batches with full regression; add OSV/pnpm audit with threshold; remove unused `@insurance/contracts` client dep and `lucide-react` admin dep; document version/override/update policy and enable Dependabot/Renovate.
- **Code hygiene (GAP-039):** replace explicit `any` with typed event maps/guards; remove dead config/models (`CSRF_SECRET` usage resolved, `VisitorSession`, unused fields) after decisions; standardize invariant errors/HTTP exceptions and promise handling; add complexity/floating-promise lint rules and refactor hotspots incrementally.

**Required tests / acceptance:**

- CI pipeline fails on lint/format/typecheck/unit/API integration/component/E2E/axe/coverage drop/security audit/asset/bundle budget; coverage thresholds achieved for critical modules.
- All critical/high advisories have patched upgrade, documented accepted risk/owner/expiry, or non-exploitable suppression; lockfile install/build/tests pass; no unused direct dependency.
- Docs claims verified against tests/endpoint inventory; error boundary component tests; no explicit `any` in critical modules; dead config decision recorded.

---

### WP7 — Maintainability, scalability and production readiness (Priority: P2)

**Gaps:** GAP-040, GAP-041, GAP-042
**Dependencies:** WP2 infrastructure, WP3 data/contracts, WP6 CI/observability tests; D2 production topology.

**Tasks:**

- **Pagination/query performance (GAP-040):** implement cursor pagination + totals/nextCursor on every list endpoint and admin UI; fix `listForms` merge-slice omission and chat latest-message ordering; avoid deep per-row nested reads; review/add indexes on Visitor status/lastSeenAt/city/country and QuoteRequest createdAt/status using query plans.
- **Placeholder/shared platform packages (GAP-041):** populate `packages/config`/`packages/testing` or remove them; add shared UI/client packages if justified; define per-surface build/release pipelines/environments/migrations/rollback/versioning per ADR 0001.
- **Production readiness evidence (GAP-042):** produce IaC/deployment topology/environment matrix/runbooks; staging matching production with secret management/TLS/ingress/CDN; backup-restore drill; observability dashboards/alerts; resolve Unknown items and run smoke/security/load/CWV checks.

**Required tests / acceptance:**

- Pagination/search integration tests with fixtures exceeding page size; chat ordering test; EXPLAIN/performance tests and latency targets.
- CI deployment manifest/placeholder detection; staging deployment smoke/security-header/TLS scan; backup-restore and load test evidence.
- All `Unknown`/`Not Verified` items either resolved with evidence or explicitly accepted with owner/expiry in risk register.

---

## 4. Sequencing and gates

| Wave | Work packages | Parallelism | Gate to next wave |
|---|---|---|---|
| **Wave 0 — Containment** | WP0, plus test harness from WP6 | WP0 tasks can parallelize within one team; WP6 CI skeleton starts early | P0 gaps closed; no raw secrets stored/in browser/exported; RBAC export/forms closed; sandbox routes excluded; production deploy frozen |
| **Wave 1 — Hardening & foundations** | WP1, WP2, WP3 (ADR/contracts first; WP3.4 settings early for WP2) | WP1/WP3 parallel; WP2 infra tasks after D2; coordinate GAP-034 with GAP-004 | Admin auth/session/RBAC hardened; production config/headers/CSV/privacy lifecycle fixed; target architecture/contracts implemented; 33/33 endpoint validation |
| **Wave 2 — Experience & performance** | WP4, WP5, WP6 gates | WP4 tokens/accessibility parallel with WP5 after token decisions; WP6 increments each sprint | Accessibility/RTL/fonts/viewport gates pass; bundle/CWV budgets pass; lint/format/security/coverage/E2E CI green |
| **Wave 3 — Scale & production readiness** | WP7, residual WP6, final verification | WP7 after WP2/WP3/WP6 | Pagination/indexes; packages/deploy pipelines/staging; GAP-042 Unknown items resolved; final production readiness review and release approval |

**Cross-package dependency rules:**

- Do not remove `sessionStorage`/cookies or alter auth cookies before WP1/visitor session contract is finalized.
- Do not implement global CSP (WP2) before identifying inline styles/scripts from reference CSS/Next (WP4/WP5) unless nonces/hashes are ready; coordinate CSP rollout in report-only → enforce.
- Do not delete `mock-data.ts`/sandbox code until D1 and WP3 route map are approved; WP0 excludes them from production build meanwhile.
- Do not upgrade dependencies (WP6/GAP-016) before WP0 security tests exist, so upgrade regressions can be detected.
- Any database migration (redaction cleanup, anonymization/retention, indexes, TOTP encryption) requires backup/rollback plan, staged execution and data-migration tests; Phase 2 made none.

---

## 5. Traceability matrix (all 42 gaps)

| Gap | WP | Gap | WP | Gap | WP |
|---|---|---|---|---|---|
| GAP-001 | WP3 | GAP-015 | WP4 | GAP-029 | WP0 |
| GAP-002 | WP3 | GAP-016 | WP6 | GAP-030 | WP0 |
| GAP-003 | WP3 | GAP-017 | WP6 | GAP-031 | WP2 |
| GAP-004 | WP3 | GAP-018 | WP5 | GAP-032 | WP2 |
| GAP-005 | WP3 | GAP-019 | WP5 | GAP-033 | WP2 |
| GAP-006 | WP3 | GAP-020 | WP3 | GAP-034 | WP2 |
| GAP-007 | WP4 | GAP-021 | WP3 | GAP-035 | WP2 |
| GAP-008 | WP5 | GAP-022 | WP3 | GAP-036 | WP2 |
| GAP-009 | WP4 | GAP-023 | WP0 | GAP-037 | WP6 |
| GAP-010 | WP4 | GAP-024 | WP1 | GAP-038 | WP6 |
| GAP-011 | WP4 | GAP-025 | WP0 | GAP-039 | WP6 |
| GAP-012 | WP4 | GAP-026 | WP1 | GAP-040 | WP7 |
| GAP-013 | WP4 | GAP-027 | WP1 | GAP-041 | WP7 |
| GAP-014 | WP4 | GAP-028 | WP1 | GAP-042 | WP7 |

---

## 6. Definition of done for Phase 3

- [ ] Every P0/P1 gap has a linked change with automated acceptance tests and no open P0.
- [ ] Security/privacy tests prove no raw PAN/CVV/OTP/PIN/password/face/receipt in DB, APIs, exports/logs or browser storage; RBAC matrix passes all role/table/action combinations; sandbox auth excluded from production.
- [ ] Admin auth/session: throttling/lockout, encrypted TOTP with enrollment/replay protection, default-deny guard, CSRF-safe multi-tab, revocation/idle timeout/step-up, hardened session stores.
- [ ] Production config fails fast on defaults; CSP/security headers verified; data retention/deletion/DSAR implemented; CSV formula injection fixed and sensitive reads/exports audited; container images build/start non-root with Prisma connectivity.
- [ ] Architecture/API: D1 decision implemented; fresh-visitor quote works; settings/flags/import wired or retired; OpenAPI/contracts cover every endpoint; all inputs validated; shared contracts/client transport adopted or documented.
- [ ] Accessibility/RTL/fonts/responsive: zoom enabled; focus-managed dialogs/menus; semantic controls/labels; axe/Lighthouse/keyboard/viewport tests pass; ar/en direction and font consistency pass.
- [ ] Performance: route-level splitting, bundle/CSS/image budgets, no unresolved assets, CWV measured and accepted.
- [ ] Testing/CI/deps/docs: coverage thresholds, API integration/component/E2E/axe tests, lint/format/audit/asset/bundle gates; advisories triaged/remediated with owner/expiry; docs match implementation; error boundaries present.
- [ ] Scalability/production: cursor pagination/indexes; placeholder packages resolved; deployment/IaC/staging/backup/observability evidence; GAP-042 Unknown items closed or formally accepted.

---

*End of proposed plan. No files outside audit documentation/scripts/evidence were modified in Phase 2, and no Phase 3 task has been started.*
