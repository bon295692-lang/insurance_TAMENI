# Phase 2 Gap Register

**Phase:** Phase 2 — Application Architecture, UI, Performance & Security Gap Analysis
**Mode:** audit-only (no operational code, DB/Prisma, contract, auth/RBAC, dependency or reference changes)
**Baseline:** application code `8a15c9e`; evidence in `docs/audit/full-system-reverse-engineering/evidence/phase-2/`

Severity: Critical/High/Medium/Low. Classification: Confirmed / Inferred / Unknown / Not Verified (with classification note where static evidence is confirmed but runtime impact is not verified).

**Total gaps:** 42 (Critical: 4, High: 20, Medium: 16, Low: 2)

## Gap index

| ID | Area | Severity | Classification | Title |
|---|---|---|---|---|
| GAP-001 | Application Architecture | High | Confirmed | Split customer data plane: Next.js local sandbox API vs NestJS API |
| GAP-002 | Application Architecture | High | Inferred | Quote request creation can fail for a fresh visitor because Visitor row is not provisioned |
| GAP-003 | Application Architecture | High | Confirmed | Missing backend integration surfaces for documented chat, payments, verification, providers and workers |
| GAP-004 | Application Architecture | High | Confirmed | Admin site settings, feature flags and CSV import are not wired to runtime behavior |
| GAP-005 | Separation of Concerns | High | Confirmed | Monolithic service/controller/UI modules mix business logic, transport, persistence and presentation |
| GAP-006 | Separation of Concerns | Medium | Confirmed | Duplicated contracts, transport, validation, state and design assets across surfaces |
| GAP-007 | UI & Design System | Medium | Confirmed | Fragmented design tokens and competing CSS sources |
| GAP-008 | UI & Design System | Medium | Confirmed | Global CSS bloat, unused classes and missing admin assets |
| GAP-009 | UI & Design System | Medium | Confirmed | Duplicated and inconsistent UI primitives (modals, icons, forms) |
| GAP-010 | Responsive Design + RTL/LTR | High | Confirmed | Incomplete LTR/English support and hardcoded RTL/physical CSS |
| GAP-011 | Responsive Design + RTL/LTR | Medium | Not Verified | No current runtime responsive/visual verification and inconsistent breakpoints |
| GAP-012 | Typography + Font Loading | Medium | Confirmed | Font roles mismatch between loaded fonts, CSS and design tokens; third-party blocking font load |
| GAP-013 | Accessibility | High | Confirmed | Pinch zoom disabled on customer app |
| GAP-014 | Accessibility | High | Confirmed | Modal, drawer and menu lack complete keyboard/focus management |
| GAP-015 | Accessibility | High | Confirmed | Non-semantic clickables, unlabeled inputs and missing button types; no automated a11y checks |
| GAP-016 | Dependency Management | High | Not Verified | 73 known dependency advisories (8 critical / 24 high) with no remediation or CI audit |
| GAP-017 | Dependency Management | Low | Confirmed | Unused direct dependencies and weak dependency hygiene |
| GAP-018 | Performance & Bundle Optimization | High | Confirmed | Large eager client/admin bundles with no route-level splitting or budget |
| GAP-019 | Performance & Bundle Optimization | Medium | Confirmed | Unoptimized images, external fonts and static-asset caching gaps; Core Web Vitals Not Verified |
| GAP-020 | API & Shared Contracts | High | Confirmed | OpenAPI and shared-contract coverage drifts; client owns a duplicate contract layer |
| GAP-021 | API & Shared Contracts | High | Confirmed | Missing request validation and response validation on admin APIs |
| GAP-022 | API & Shared Contracts | Medium | Confirmed | Inconsistent API base URLs and error contracts across surfaces |
| GAP-023 | Authentication & Authorization | Critical | Confirmed | Customer authentication/verification is simulated in public Next route handlers |
| GAP-024 | Authentication & Authorization | High | Confirmed | Admin authentication hardening, TOTP enrollment and secret handling gaps |
| GAP-025 | RBAC & Session Management | Critical | Confirmed | RBAC scope bypass: export and raw form reads exceed role permissions |
| GAP-026 | RBAC & Session Management | High | Confirmed | Password-change permission dead-end, invalid role default and UI route/nav authorization gaps |
| GAP-027 | RBAC & Session Management | High | Confirmed | Admin session lifecycle: CSRF rotation on GET, no revocation on password change, no logout-all/idle timeout/step-up |
| GAP-028 | RBAC & Session Management | Medium | Confirmed | Visitor session store and token/CSRF configuration weaknesses |
| GAP-029 | Security & Privacy | Critical | Confirmed | Raw PAN/CVV/OTP/PIN/password/face/receipt/PII stored, returned, exported without redaction |
| GAP-030 | Security & Privacy | Critical | Confirmed | Sensitive credentials, OTP/PIN, identity and health data stored in browser storage/readable cookies |
| GAP-031 | Security & Privacy | High | Confirmed | Production config, secrets, headers and trust-proxy hardening gaps |
| GAP-032 | Security & Privacy | High | Confirmed | CSV formula injection and unlogged sensitive export/read paths |
| GAP-033 | Security & Privacy | High | Confirmed | Privacy lifecycle gaps: visitor deletion blocked, no anonymization/DSAR/retention policy |
| GAP-034 | Security & Privacy | Medium | Confirmed | Security/business controls trust client-side localStorage and demo environment flags |
| GAP-035 | Security & Privacy | Medium | Confirmed | Container/infrastructure hardening and deployment image risks |
| GAP-036 | Security & Privacy | Medium | Confirmed | Observability, audit integrity and readiness gaps |
| GAP-037 | Code Quality & Testing | High | Confirmed | Test coverage lacks component/E2E/API auth-RBAC coverage; tests codify insecure raw storage |
| GAP-038 | Code Quality & Testing | Medium | Confirmed | Tooling, CI and documentation quality gaps (lint is tsc only; no formatter; stale/false docs) |
| GAP-039 | Code Quality & Testing | Medium | Confirmed | Code quality hotspots: loose any types, dead code/config and scattered error handling |
| GAP-040 | Maintainability & Scalability | Medium | Confirmed | Admin list APIs truncate/unpaginated and database indexes/query shapes do not scale |
| GAP-041 | Maintainability & Scalability | Low | Confirmed | Placeholder packages and missing shared platform/deployment scaffolding limit scalability |
| GAP-042 | Maintainability & Scalability | Medium | Unknown | Production topology, runtime state and operational controls are not assessable from the repository |

## GAP-001 — Split customer data plane: Next.js local sandbox API vs NestJS API

- **Area:** Application Architecture
- **Severity / Phase 3 priority:** High
- **Classification:** Confirmed — Source routes and absence of server controllers are Confirmed. Runtime production exposure is Unknown because the repository contains no production deployment target/configuration.
- **Dependencies:** None

**Description:** The customer app uses Next route handlers under /api/*, /breinit and /api/iam as its primary data plane, implemented in local-routes.ts with deterministic mock vehicle/identity/chat/captcha behavior. The NestJS server exposes /api/v1 session/form/quote/health/admin endpoints; the client only calls Nest for visitor session and form submissions (form-submissions.ts), leaving quote requests, IAM/Nafath, vehicle lookup, chat, payment and verification unconnected to Nest.

**Evidence:**
- apps/client/src/lib/api/local-routes.ts (mock handlers for breinit, user init, chat, captcha, vehicle, IAM)
- apps/client/src/lib/api/protocol.ts:43-52 (customer reference endpoint map)
- apps/client/src/lib/form-submissions.ts:7-9, 236-246 (only Nest session/form bridge)
- apps/server/src/*/*.controller.ts (33 endpoints; no customer IAM/vehicle/chat/payment/verification controllers)
- evidence/phase-2/api-contracts-audit.json → server.endpoints, client_surface.next_route_handlers

**Affected file paths:** `apps/client/src/lib/api/local-routes.ts`, `apps/client/src/lib/api/protocol.ts`, `apps/client/src/lib/form-submissions.ts`, `apps/server/src`

**Impact:** Two incompatible backends and auth/data models coexist; customer-facing verification, quote, chat and payment behavior is simulated locally and cannot be enforced, audited or operated centrally. Deployment of the Next standalone image exposes sandbox endpoints.

**Root cause:** Parity work ported reference-client behavior into Next route handlers and local mock data before server domain modules/providers existed; no architecture decision retired or gated the sandbox implementation.

**Proposed solution:** Decide the target production architecture in Phase 3: either implement real customer API/domain adapters in NestJS and point the client to them, or explicitly feature-flag/remove sandbox routes from production builds while preserving a test-only fixture server. Introduce a shared customer API client and route inventory.

**Acceptance criteria:**
- [ ] A single authoritative customer API base is configured per environment and all customer write/read flows use it (or sandbox routes are statically excluded from production build).
- [ ] No mock credential/verification/caption behavior is reachable in production configuration.
- [ ] Endpoint inventory and contract tests map every client call to a server endpoint or an explicit test-only adapter.

**Required tests:**
- Production-build route inventory test asserting no sandbox route files are emitted when sandbox mode is disabled.
- Contract/integration tests for each customer flow against the selected authoritative backend.
- Configuration test for production API URL and CORS origin.

## GAP-002 — Quote request creation can fail for a fresh visitor because Visitor row is not provisioned

- **Area:** Application Architecture
- **Severity / Phase 3 priority:** High
- **Classification:** Inferred — Static code + schema FK evidence is Confirmed; actual runtime failure is Inferred because the Phase 2 audit did not mutate the database to execute this path.
- **Dependencies:** None

**Description:** SessionService creates a random visitorId in the session store without creating a Prisma Visitor row. POST /api/v1/quote-requests directly creates QuoteRequest with that visitorId, while the migration defines QuoteRequest.visitorId as a foreign key to Visitor (ON DELETE RESTRICT). Unlike FormsService, QuoteController has no Visitor upsert. A fresh visitor submitting a quote without first submitting a form should hit a foreign-key/Prisma error.

**Evidence:**
- apps/server/src/session/session.service.ts:12-28 (randomUUID visitorId stored only in session store)
- apps/server/src/quote/quote.controller.ts:28-35 (prisma.quoteRequest.create with visitorId; no upsert)
- apps/server/src/forms/forms.service.ts:32-36 (contrast: FormsService upserts Visitor)
- apps/server/prisma/migrations/0001_init/migration.sql:343 (QuoteRequest_visitorId_fkey REFERENCES Visitor)
- apps/server/prisma/schema.prisma:104-115 (QuoteRequest relation)

**Affected file paths:** `apps/server/src/session/session.service.ts`, `apps/server/src/quote/quote.controller.ts`, `apps/server/prisma/schema.prisma`

**Impact:** First-time users can receive a 500/foreign-key error when requesting a quote; quote flow reliability and data integrity depend on an unrelated prior form submission.

**Root cause:** Domain provisioning of Visitor was added to FormsService but not centralized in SessionService or QuoteService.

**Proposed solution:** Create/ensure Visitor in one service boundary (e.g. SessionService or a VisitorRepository) before any visitor-owned write, and wrap visitor-dependent writes transactionally. Add a migration check and integration test using a fresh session.

**Acceptance criteria:**
- [ ] Fresh visitor POST /api/v1/quote-requests succeeds and creates exactly one Visitor + one QuoteRequest.
- [ ] No foreign-key error for fresh visitor in integration/API test.
- [ ] Visitor provisioning is shared by forms, quotes and future visitor-owned resources.

**Required tests:**
- Integration test: fresh session → quote request succeeds; repeat quote reuses visitor.
- Prisma migration/constraint test for visitor ownership.

## GAP-003 — Missing backend integration surfaces for documented chat, payments, verification, providers and workers

- **Area:** Application Architecture
- **Severity / Phase 3 priority:** High
- **Classification:** Confirmed
- **Dependencies:** GAP-001, GAP-020

**Description:** Architecture/README describe WebSocket, webhooks and workers, and docs/status describes post-parity provider backlog; actual server has no WebSocket gateway, webhook controller, payment/verification/application/policy creation endpoints, provider adapters or worker/outbox consumer. Admin chat reads ChatThread/Message tables but no API creates threads/messages from the client; the client RealtimeClient is a local simulator. PaymentAttempt/VerificationRequest/Policy/Outbox are read-only or unused.

**Evidence:**
- apps/server/src (only 5 controllers: admin, forms, health, quote, session)
- apps/client/src/lib/socket.ts:15-331 (local RealtimeClient simulator; emits local replies)
- apps/server/src/admin/admin.service.ts:526-588 (admin-only chat reads/sends/deletes; no public chat endpoint)
- apps/server/prisma/schema.prisma (Outbox, Policy, VerificationRequest, Document, PaymentEvent models)
- README.md and docs/architecture.md (WebSocket/webhook/worker/PSP/Nafath/SMS provider claims)
- evidence/phase-2/codebase-inventory.json → server; security-privacy-audit.json → data_flow_notes

**Affected file paths:** `apps/server/src`, `apps/client/src/lib/socket.ts`, `apps/server/prisma/schema.prisma`, `README.md`, `docs/architecture.md`

**Impact:** Customer chat, payment, policy issuance and verification are not operational end-to-end; admin screens can show seeded/empty data while client interactions stay local. Claims of provider/worker integration are misleading for release planning.

**Root cause:** Repository is an incremental P1 foundation + admin slice; local simulators were used for reference parity instead of server domain implementations.

**Proposed solution:** Phase 3 should explicitly scope an operational MVP: implement real server endpoints/adapters for chat, quote offers, payment/PSP webhook, verification and outbox worker, or document and gate these as non-production demo features. Remove misleading claims from README/status.

**Acceptance criteria:**
- [ ] Each customer-visible flow has an authoritative server endpoint or is explicitly marked demo-only and disabled in production config.
- [ ] Chat messages sent by customer appear in admin ChatThread through the documented API; payment/verification status transitions are server-authoritative.
- [ ] Docs accurately reflect implemented endpoints and provider status; outbox worker has a runnable deployable or is removed.

**Required tests:**
- End-to-end API tests for chat, payment webhook/status, verification status and outbox processing.
- Contract tests comparing client requests/responses with server schemas for each flow.
- Documentation lint/review check against endpoint inventory.

## GAP-004 — Admin site settings, feature flags and CSV import are not wired to runtime behavior

- **Area:** Application Architecture
- **Severity / Phase 3 priority:** High
- **Classification:** Confirmed
- **Dependencies:** GAP-001, GAP-020

**Description:** Server exposes admin CRUD for SiteSetting/FeatureFlag and CSV export/import, but no customer/API code reads SiteSetting or FeatureFlag for behavior. Client bank-transfer details, blocked-card prefixes and chat flag come from local constants, demo env flags or localStorage. importTable parses CSV and only writes lastCsvImport metadata/sample; it never inserts/updates target tables. blockedIps, allowedCountries and blockedCards are stored but not enforced anywhere.

**Evidence:**
- apps/server/src/admin/admin.service.ts:13-38 (DEFAULT_SITE_SETTINGS incl blockedIps/allowedCountries/blockedCards/quickReplies)
- apps/server/src/admin/admin.service.ts:628-661 (only admin get/set SiteSetting)
- apps/server/src/admin/admin.service.ts:818-839 (importTable only calls setSiteSetting('lastCsvImport', ...))
- apps/client/src/lib/api/local-routes.ts:85-150 (demo env flags produce user init settings)
- apps/client/src/views/BankTransferPage.tsx:53-63 (localStorage/local mock details)
- apps/client/src/views/PaymentPage.tsx:125-128 (local blocked prefixes)
- grep of apps/server/src for blockedCards/blockedIps/allowedCountries/featureFlag/siteSetting shows no runtime consumer outside admin CRUD

**Affected file paths:** `apps/server/src/admin/admin.service.ts`, `apps/client/src/lib/api/local-routes.ts`, `apps/client/src/views/BankTransferPage.tsx`, `apps/client/src/views/PaymentPage.tsx`

**Impact:** Admins believe settings/flags/imports take effect, but customer behavior is unaffected; operational controls (blocked IPs/cards/countries, bank details, chat flags, quick replies) are inert. CSV import reports rows imported while persisting none.

**Root cause:** Admin slice added persistence CRUD before a public settings/feature-flag consumption layer and before import mapping logic was built; client reference parity kept local demo sources.

**Proposed solution:** Define a public settings/flags contract consumed by server/client, enforce blocked lists server-side, sync bank details/quick replies through API, and either implement typed CSV import or remove/rename import as metadata-only. Add audit/validation.

**Acceptance criteria:**
- [ ] Updating a setting/flag changes the corresponding customer behavior after a documented cache refresh; blocked IP/card/country enforcement is server-side.
- [ ] CSV import either persists validated rows or is explicitly rejected/renamed; response never claims imported rows without persistence.
- [ ] Client has no divergent hardcoded bank details/blocked lists for production behavior.

**Required tests:**
- Integration tests: admin updates setting → public/customer behavior changes; blocked IP/card rejected; import inserts rows or returns not-supported.
- Contract tests for public settings/flags endpoint.

## GAP-005 — Monolithic service/controller/UI modules mix business logic, transport, persistence and presentation

- **Area:** Separation of Concerns
- **Severity / Phase 3 priority:** High
- **Classification:** Confirmed
- **Dependencies:** GAP-025, GAP-029

**Description:** AdminService (864 lines) combines login, dashboard, leads, offers, feature flags, visitor queries/search, forms merging, chat, cards, settings, admin accounts, password changes, CSV export/import and audit. AdminController (285 lines) contains paging checks and inline body typing/coercion. QuoteController directly calls Prisma without a service. Client AppProvider (725 lines) mixes routing, storage, identity, socket simulation, chat and payment guard; several views exceed 700 lines (NafathPages 1,211; LoginFlowPage 995; PaymentPage 866; ServicePage 801; DetailsStartForm 730).

**Evidence:**
- apps/server/src/admin/admin.service.ts (864 lines; all domains)
- apps/server/src/admin/admin.controller.ts (285 lines)
- apps/server/src/quote/quote.controller.ts:13-45 (direct Prisma)
- apps/client/src/components/providers/AppProvider.tsx (725 lines)
- apps/client/src/views/NafathPages.tsx (1,211 lines), LoginFlowPage.tsx (995), PaymentPage.tsx (866), ServicePage.tsx (801), DetailsStartForm.tsx (730)
- evidence/phase-2/codebase-inventory.json → client/admin/server large_files

**Affected file paths:** `apps/server/src/admin/admin.service.ts`, `apps/server/src/admin/admin.controller.ts`, `apps/server/src/quote/quote.controller.ts`, `apps/client/src/components/providers/AppProvider.tsx`, `apps/client/src/views`

**Impact:** Changes to one domain require understanding/testing a large shared module; coupling raises regression risk, makes unit testing guards/services hard, and encourages inconsistent validation/transactions.

**Root cause:** Feature delivery was optimized for a small admin slice and parity porting rather than domain modules; no architecture enforcement (lint boundaries, module structure).

**Proposed solution:** Split AdminService into domain services/modules (auth, leads, visitors, forms, chat, payments/cards, settings, admin accounts, import/export) with thin controllers and shared validation/audit helpers; extract client AppProvider responsibilities into focused hooks/stores and lazy-load route views.

**Acceptance criteria:**
- [ ] No single service file exceeds an agreed threshold (e.g. 400 lines) without documented exception; domain modules own their persistence/validation/audit.
- [ ] Controllers only adapt HTTP/auth/validation and call domain services; Quote has a service layer.
- [ ] Client global provider exposes only truly cross-cutting state; view/domain hooks own feature state.

**Required tests:**
- Unit tests per extracted service/domain module.
- Architecture boundary check/lint in CI (import/dependency rules and file-size report).
- Regression tests for all existing admin endpoints after refactor.

## GAP-006 — Duplicated contracts, transport, validation, state and design assets across surfaces

- **Area:** Separation of Concerns
- **Severity / Phase 3 priority:** Medium
- **Classification:** Confirmed
- **Dependencies:** None

**Description:** Client has its own 464-line contracts.ts (38 local schemas) and protocol.ts instead of @insurance/contracts; apps/client declares @insurance/contracts but never imports it. Admin has a separate 39-line apiFetch with its own error parsing; server has ProblemDetailsFilter. Local storage/state logic, mock data (1,436 lines), CSS (client 235KB, admin 207KB across 3 files), icons (client Icons + LucideIcons, admin AdminIcons) and modals are duplicated across client/admin.

**Evidence:**
- apps/client/src/lib/api/contracts.ts (464 lines, 38 schemas) vs packages/contracts/src (10 files, 37 schemas)
- apps/client/package.json declares @insurance/contracts; grep finds no client src import
- apps/admin/src/lib/api.ts:1-39; apps/server/src/common/problem-details.filter.ts:1-52
- apps/admin/src/components/AdminIcons.tsx vs apps/client/src/components/ui/Icons.tsx / LucideIcons.tsx
- apps/admin/src/main.tsx:4-6 imports 3 global CSS files; apps/client/src/app/layout.tsx:5 imports globals.css
- evidence/phase-2/ui-design-accessibility-audit.json → design_system

**Affected file paths:** `apps/client/src/lib/api/contracts.ts`, `apps/server/src/common/problem-details.filter.ts`, `apps/admin/src/lib/api.ts`, `apps/client/src/components/ui`, `apps/admin/src/components/AdminIcons.tsx`

**Impact:** Contract/behavior drift occurs silently; duplicate UI/CSS increases bundle size and makes global changes inconsistent; unused dependency is installed without benefit.

**Root cause:** Reference-protocol client was built independently from the Nest/contracts stack; no shared API client/UI package was extracted.

**Proposed solution:** Use packages/contracts as the single schema source (or create a documented customer protocol package), extract shared transport/error envelope and shared UI/design tokens package where feasible, and remove duplicated assets/dependencies.

**Acceptance criteria:**
- [ ] No surface defines a duplicate request/response schema for the same endpoint; type/schema drift is caught by CI.
- [ ] Shared API client handles both Nest problem-details envelopes and documented customer errors; shared UI primitives have one implementation.
- [ ] Unused dependency removed after approval; bundle duplicate CSS reduced.

**Required tests:**
- Schema parity tests between client/admin/server payloads.
- Contract tests for error envelope parsing across surfaces.

## GAP-007 — Fragmented design tokens and competing CSS sources

- **Area:** UI & Design System
- **Severity / Phase 3 priority:** Medium
- **Classification:** Confirmed
- **Dependencies:** None

**Description:** Client styling is a mix of Tailwind config, 235KB globals.css with many reference/Tailwind utility rules and multiple font families; admin styling is 177KB reference.css + 28.9KB admin-theme.css + 1.4KB styles.css + Tailwind + hardcoded designTokens.ts. designTokens.ts declares source hellopeloha.cc and color/typography/spacing values independent of the client; no shared design-token package exists. Admin reference.css is byte-identical to the decompiled hellopeloha CSS rather than the tamencar-vipsa2 reference bundle (Phase 1 hash comparison).

**Evidence:**
- apps/client/tailwind.config.ts and apps/client/src/app/globals.css (font/color utilities and reference rules)
- apps/admin/src/main.tsx:4-6 (three global CSS imports)
- apps/admin/src/lib/designTokens.ts:1-5 (source hellopeloha.cc), 6-75 (tokens)
- apps/admin/src/reference.css (177,035 bytes; hash differs from Phase 1 tamencar-vipsa2 CSS hash e8c40c...)
- evidence/phase-2/ui-design-accessibility-audit.json → design_system.css_files

**Affected file paths:** `apps/client/tailwind.config.ts`, `apps/client/src/app/globals.css`, `apps/admin/src/lib/designTokens.ts`, `apps/admin/src/reference.css`, `apps/admin/src/admin-theme.css`, `apps/admin/src/styles.css`

**Impact:** Visual inconsistency, high override/!important counts, uncontrolled CSS growth and provenance ambiguity (hellopeloha vs tamencar-vipsa2) make UI changes and parity verification unreliable.

**Root cause:** Admin redesign extracted a different reference CSS and hardcoded tokens; client parity imported reference CSS/Tailwind separately; no token pipeline/Storybook.

**Proposed solution:** Create a shared token source (CSS variables/design-tokens package) with documented reference provenance, migrate both surfaces to semantic tokens, and establish stylelint/visual regression; resolve which reference is authoritative for each surface.

**Acceptance criteria:**
- [ ] Both apps import the same versioned token source; designTokens.ts is generated/validated or retired.
- [ ] Duplicate CSS sources are reduced, !important overrides tracked/eliminated, and reference provenance is documented.
- [ ] Visual regression suite covers representative states for client and admin.

**Required tests:**
- Token parity unit test; stylelint CI; visual regression snapshots with approved baselines.

## GAP-008 — Global CSS bloat, unused classes and missing admin assets

- **Area:** UI & Design System
- **Severity / Phase 3 priority:** Medium
- **Classification:** Confirmed
- **Dependencies:** GAP-007

**Description:** Client globals.css is 235,143 bytes (10,748 lines; 163,370 bytes built CSS / 33,006 gzip) and includes 181 extra class tokens beyond the 966 reference classes; Phase 1 found 553/966 reference classes not observed in static DOM snapshots. Admin build warns that /assets/motor_bg_ar.png and /assets/smecover.png referenced by CSS do not resolve; admin public/assets contains only 3 files (madaa, sa.svg, visaa). All CSS is global and eagerly loaded; no purge/coverage gate.

**Evidence:**
- apps/client/src/app/globals.css (235,143 bytes; 10,748 lines)
- evidence/phase-1/css-analysis.json (reference coverage 966 classes, 181 extra; Phase 1 DOM observation 553 unobserved)
- evidence/phase-2/ui-design-accessibility-audit.json → design_components.admin_build_unresolved_css_assets
- evidence/phase-2/build-output.log (unresolved asset warnings)
- apps/admin/public/assets (3 files)
- apps/admin/src/reference.css (177,035 bytes)

**Affected file paths:** `apps/client/src/app/globals.css`, `apps/admin/src/reference.css`, `apps/admin/src/admin-theme.css`, `apps/admin/public/assets`

**Impact:** Every page ships large unused CSS; admin pages render broken background images; visual parity claims cannot be verified by token coverage alone; maintenance and cache efficiency suffer.

**Root cause:** Reference CSS was copied wholesale as a parity shortcut; unused Tailwind/reference classes were not purged or audited; admin public assets were not copied when reference CSS was extracted.

**Proposed solution:** Set CSS budgets and purge/treeshake unused styles; add asset existence check to CI; align admin asset manifest with reference CSS; add visual regression/browser checks for missing assets.

**Acceptance criteria:**
- [ ] CI fails on unresolved CSS url() assets and CSS size budget regression.
- [ ] Unused class ratio measured and reduced with documented exceptions (reference-only rules tracked).
- [ ] Admin pages load required images successfully in browser smoke test.

**Required tests:**
- CSS asset resolver test / build warning treated as error.
- Visual smoke test checking failed network requests on admin pages.
- CSS size and used-class budget check.

## GAP-009 — Duplicated and inconsistent UI primitives (modals, icons, forms)

- **Area:** UI & Design System
- **Severity / Phase 3 priority:** Medium
- **Classification:** Confirmed
- **Dependencies:** None

**Description:** Client Modal and admin AdminModal have different keyboard/focus behavior; icons exist in client Icons.tsx, LucideIcons.tsx and admin AdminIcons.tsx; admin pages repeat local form/button patterns with 7 buttons missing type; no shared component library, Storybook or component tests exist. Admin account creation form uses placeholder-only inputs, while login uses properly associated labels.

**Evidence:**
- apps/client/src/components/ui/Modal.tsx:22-43 vs apps/admin/src/components/AdminUI.tsx:77-142
- apps/client/src/components/ui/Icons.tsx, LucideIcons.tsx; apps/admin/src/components/AdminIcons.tsx
- apps/admin/src/pages/AdminsPage.tsx (create-admin form placeholder-only inputs)
- apps/admin/src/pages/LoginPage.tsx:39-68 (associated labels contrast)
- evidence/phase-2/ui-design-accessibility-audit.json → design_components, accessibility.admin.button_tags_without_type

**Affected file paths:** `apps/client/src/components/ui/Modal.tsx`, `apps/admin/src/components/AdminUI.tsx`, `apps/client/src/components/ui/Icons.tsx`, `apps/admin/src/components/AdminIcons.tsx`

**Impact:** Inconsistent accessibility/behavior, duplicated maintenance, and no reusable tested primitives; fixes must be repeated per surface.

**Root cause:** Each surface grew independently during parity/admin redesign; no shared UI package was established.

**Proposed solution:** Extract shared accessible primitives (Dialog, Button, Input, Toast, Icon wrapper) with documented variants or standardize per-surface primitives; add component tests and visual/accessibility checks.

**Acceptance criteria:**
- [ ] One modal/dialog implementation or identical focus/Escape/ARIA behavior; buttons default type=button outside forms.
- [ ] Shared form controls accept label/error/description props with associated ids.
- [ ] Component tests cover keyboard and focus behavior.

**Required tests:**
- Component tests for Modal/Button/Input/A11y roles and focus trap.
- Visual snapshot tests.

## GAP-010 — Incomplete LTR/English support and hardcoded RTL/physical CSS

- **Area:** Responsive Design + RTL/LTR
- **Severity / Phase 3 priority:** High
- **Classification:** Confirmed — Static code/CSS/i18n evidence Confirmed. Browser visual behavior in English/LTR is Not Verified in Phase 2.
- **Dependencies:** GAP-007, GAP-012

**Description:** Client declares a language toggle that changes document direction/lang, but 56 hardcoded dir="rtl" occurrences remain, Header forces dir="rtl", and CSS uses 108 physical left/right declarations vs 9 logical directional properties. Only 3 of 55 client TSX files call t() (54 calls) while ~671 Arabic literals remain and i18n fallback returns Arabic when missing. Admin has no language switch and hardcodes RTL in index.html and AdminModal; admin design is Arabic-only.

**Evidence:**
- apps/client/src/components/providers/AppProvider.tsx:420-445 (toggleLanguage updates documentElement dir/lang)
- apps/client/src/components/layout/Header.tsx:47 (nav dir="rtl")
- apps/client/src/app/layout.tsx:40 (<html lang="ar" dir="rtl">)
- grep: 56 dir="rtl" occurrences client; 108 left/right property declarations vs 9 logical in client CSS (evidence/phase-2/ui-design-accessibility-audit.json → responsive_rtl)
- apps/client/src/lib/i18n.ts:1-388 (379 keys, translate fallback returns original Arabic at 385-387)
- apps/admin/index.html:2 (<html lang="ar" dir="rtl">); apps/admin/src/components/AdminUI.tsx:119 (dir="rtl")

**Affected file paths:** `apps/client/src/components/layout/Header.tsx`, `apps/client/src/components/providers/AppProvider.tsx`, `apps/client/src/app/layout.tsx`, `apps/client/src/lib/i18n.ts`, `apps/client/src/app/globals.css`, `apps/admin/index.html`, `apps/admin/src/components/AdminUI.tsx`

**Impact:** English/LTR mode produces broken RTL-oriented layouts and untranslated Arabic; bilingual/accessibility requirements are not met even though a toggle exists; admin cannot serve English users.

**Root cause:** Reference UI was Arabic-first with hardcoded dir attributes and physical CSS; i18n dictionary was only applied to a small subset of components; admin scope was defined Arabic-only.

**Proposed solution:** Adopt logical CSS properties and direction-agnostic components; remove hardcoded dir="rtl" except document root; complete string extraction and translation coverage for client; define whether admin must support English and implement document lang/dir + translations if required.

**Acceptance criteria:**
- [ ] Switching client language changes root lang/dir and all layouts use logical properties/no forced RTL ancestors; English mode has no untranslated visible strings in covered flows.
- [ ] Automated i18n coverage check reports no missing keys and no untranslated literals in feature views.
- [ ] Admin language scope is documented and, if required, implemented with equivalent RTL/LTR tests.

**Required tests:**
- Playwright RTL/LTR layout regression (key pages, overflow, alignment, menus).
- i18n extraction/untranslated-string lint.
- Visual snapshots in ar and en directions.

## GAP-011 — No current runtime responsive/visual verification and inconsistent breakpoints

- **Area:** Responsive Design + RTL/LTR
- **Severity / Phase 3 priority:** Medium
- **Classification:** Not Verified
- **Dependencies:** GAP-010, GAP-015

**Description:** Static CSS contains 68 client media blocks (19 unique), 47 admin reference media blocks (17 unique) and 19 admin-theme blocks, with breakpoint values 320/340/360/380/511/550/639/640/767/768/769/900/968/1024/1280/1536; Tailwind classes add 43 responsive utility usages in admin. Fixed/multi-column layouts and touch targets exist but no Phase 2 browser viewport tests, orientation tests, or visual regression were run; prior admin-redesign screenshots exist in docs/audit but do not cover client flows/current changes.

**Evidence:**
- evidence/phase-2/ui-design-accessibility-audit.json → responsive_rtl media counts, admin theme media queries
- apps/client/src/app/layout.tsx:30-36 (viewport lacks viewportFit; zoom disabled)
- apps/admin/index.html:5 (viewport-fit=cover)
- apps/client/src/app/globals.css; apps/admin/src/reference.css; apps/admin/src/admin-theme.css
- apps/admin/tests contains only pure utility tests; no browser/e2e test script

**Affected file paths:** `apps/client/src/app/globals.css`, `apps/admin/src/reference.css`, `apps/admin/src/admin-theme.css`, `apps/admin/src/index.html`

**Impact:** Overflow, overlapping controls, unusable tap targets and broken mobile/landscape layouts may exist undetected; responsive quality cannot be released on static evidence.

**Root cause:** Breakpoint rules were copied from multiple references/Tailwind defaults without a responsive design spec or automated viewport suite.

**Proposed solution:** Define supported viewport/orientation matrix and touch-target minimums; standardize breakpoints; add Playwright visual/responsive tests at mobile/tablet/desktop and RTL/LTR; include screenshots in CI artifacts.

**Acceptance criteria:**
- [ ] Approved viewport matrix passes with no horizontal overflow/clipped critical controls.
- [ ] Interactive touch targets meet agreed minimum size; keyboard/mobile navigation works.
- [ ] Visual regression suite fails on unintended layout changes.

**Required tests:**
- Playwright viewport matrix tests (320/375/768/1024/1440 widths, landscape/portrait).
- Overflow/screenshot assertions and manual accessibility spot check.

## GAP-012 — Font roles mismatch between loaded fonts, CSS and design tokens; third-party blocking font load

- **Area:** Typography + Font Loading
- **Severity / Phase 3 priority:** Medium
- **Classification:** Confirmed
- **Dependencies:** GAP-007

**Description:** Client HTML loads Readex Pro and Cairo from Google Fonts, Tailwind declares IBM Plex Sans Arabic, and globals.css references Readex Pro, Noto Kufi Arabic, IBM Plex Sans Arabic and Cairo in different rules. Admin HTML loads only Readex Pro while Tailwind/styles/admin reference.css and designTokens specify Noto Kufi Arabic and IBM Plex Sans Arabic. No next/font or self-hosted @font-face files exist; external stylesheets are render-blocking and require third-party connections.

**Evidence:**
- apps/client/src/app/layout.tsx:47-56 (Google Fonts Readex Pro + Cairo links)
- apps/client/tailwind.config.ts:18-20 (IBM Plex Sans Arabic)
- apps/client/src/app/globals.css font-family declarations (Readex Pro, Noto Kufi Arabic, IBM Plex Sans Arabic, Cairo)
- apps/admin/index.html:11-14 (Google Fonts Readex Pro only)
- apps/admin/tailwind.config.ts:19-21 (Noto Kufi Arabic); apps/admin/src/styles.css:1-3
- apps/admin/src/lib/designTokens.ts:35-38 (Noto Kufi/IBM Plex declaration)
- evidence/phase-2/ui-design-accessibility-audit.json → typography

**Affected file paths:** `apps/client/src/app/layout.tsx`, `apps/client/tailwind.config.ts`, `apps/client/src/app/globals.css`, `apps/admin/index.html`, `apps/admin/tailwind.config.ts`, `apps/admin/src/styles.css`, `apps/admin/src/designTokens.ts`

**Impact:** Browsers fall back to system/incorrect fonts, causing visual inconsistency and layout shifts; production may lose font access/privacy compliance; CSP/font self-hosting requirements are blocked.

**Root cause:** Reference/admin CSS extracted multiple historical font choices; index/layout links were added independently and no font-loading policy/test exists.

**Proposed solution:** Choose a per-surface font token set, load only those families via next/font or self-hosted woff2 with font-display and fallback metrics, remove unused families/declarations, and add preconnect/self-host caching; update test to enforce font consistency.

**Acceptance criteria:**
- [ ] Each surface loads exactly the families declared by its token/CSS configuration (or intentional fallbacks documented); no unused font requests.
- [ ] No third-party font request required in production; first render has acceptable fallback metrics and no invisible-text failure.
- [ ] Font loading is covered by automated check/visual regression.

**Required tests:**
- Test scanning index/layout/config/CSS font families for consistency.
- Browser network test asserting no external font requests in production build and font loads successfully.
- Visual regression across Arabic/English text.

## GAP-013 — Pinch zoom disabled on customer app

- **Area:** Accessibility
- **Severity / Phase 3 priority:** High
- **Classification:** Confirmed
- **Dependencies:** None

**Description:** Root layout exports viewport with maximumScale: 1 and userScalable: false, preventing users from pinch-zooming content. This is a WCAG 1.4.4 failure on the main customer surface.

**Evidence:**
- apps/client/src/app/layout.tsx:30-36 (width, initialScale, maximumScale: 1, userScalable: false)
- apps/client/src/app/layout.tsx:40 (html lang/dir)

**Affected file paths:** `apps/client/src/app/layout.tsx`

**Impact:** Low-vision and mobile users cannot magnify content, creating a legal/accessibility blocker across every customer page.

**Root cause:** Viewport settings were set for fixed mobile appearance rather than accessibility; no a11y review gate exists.

**Proposed solution:** Remove userScalable: false and maximumScale < 5; set an accessible viewport (width=device-width, initial-scale=1, viewportFit=cover as appropriate) and test zoom on mobile.

**Acceptance criteria:**
- [ ] Viewport meta allows user zoom (no user-scalable=no, maximum-scale >=5).
- [ ] Content remains usable at 200% zoom and mobile pinch-zoom.

**Required tests:**
- Static test asserting viewport config; Playwright 200% zoom/text resize test.

## GAP-014 — Modal, drawer and menu lack complete keyboard/focus management

- **Area:** Accessibility
- **Severity / Phase 3 priority:** High
- **Classification:** Confirmed
- **Dependencies:** GAP-009, GAP-015

**Description:** Client Modal renders role=dialog/aria-modal but has no keydown/Escape handler, focus trap, initial focus or focus restore; Header mobile menu has no Escape/focus management/aria-expanded/aria-controls and forces dir=rtl; AdminModal handles Escape but has no focus trap, initial focus or restore. Modal backdrops close on click in admin/Service/BankTransfer overlays; some dialogs lack role/aria labels (e.g., ServicePage detail modal has role dialog but no aria-label/trap).

**Evidence:**
- apps/client/src/components/ui/Modal.tsx:22-43 (no keydown/focus code)
- apps/client/src/components/layout/Header.tsx:52-60, 91-175 (menu button/drawer, no aria-expanded/controls, no Escape/focus management)
- apps/admin/src/components/AdminUI.tsx:94-140 (Escape listener, no focus trap/restore)
- apps/client/src/views/ServicePage.tsx:502-520 (role dialog overlay without aria-label/focus trap)
- evidence/phase-2/ui-design-accessibility-audit.json → accessibility.client_modal_keyboard_handling/admin_modal_keyboard_handling/client_header_drawer_keyboard

**Affected file paths:** `apps/client/src/components/ui/Modal.tsx`, `apps/client/src/components/layout/Header.tsx`, `apps/admin/src/components/AdminUI.tsx`, `apps/client/src/views/ServicePage.tsx`

**Impact:** Keyboard and screen-reader users can move focus behind open dialogs, cannot reliably close them with Escape, and lose place on close; WCAG 2.4.3/2.1.1/4.1.2 risk across core flows.

**Root cause:** Ad-hoc overlay implementations were built without an accessible dialog primitive or focus-management utility.

**Proposed solution:** Implement a shared accessible dialog/menu pattern: tablist focus trap, initial focus, restore on close, Escape/overlay close rules, aria-labelledby/describedby, aria-expanded/controls for menus; audit every overlay. Add component/a11y tests.

**Acceptance criteria:**
- [ ] All overlays trap Tab within dialog, move focus inside on open, restore focus on close, close on Escape when dismissible, and expose accessible name/description.
- [ ] Mobile menu button exposes aria-expanded/aria-controls and drawer has dialog semantics + keyboard navigation.
- [ ] No keyboard focus can reach background content while modal open.

**Required tests:**
- Component tests (Testing Library/jsdom or Playwright) for focus loop, Escape, restore, aria attributes.
- Playwright keyboard smoke tests across client/admin overlays.

## GAP-015 — Non-semantic clickables, unlabeled inputs and missing button types; no automated a11y checks

- **Area:** Accessibility
- **Severity / Phase 3 priority:** High
- **Classification:** Confirmed — Static patterns are Confirmed. Runtime screen-reader/AX tree, contrast and touch-target checks are Not Verified.
- **Dependencies:** GAP-009

**Description:** Static scan finds 20 clickable <div> elements in client and 6 in admin (several overlays/rows) with 0 client and 1 admin keyboard handler mentions/tabIndex; 7 admin <button> elements lack type; placeholder-only inputs exist (e.g. ChatWidget draft/name/ID/phone; AdminsPage new-admin fields; SettingsPage inputs); 69 client and 46 admin input/select/textarea tags vs 58/13 label tags. No axe/Lighthouse/keyboard/screen-reader test exists. Contrast, focus order, touch-target size and screen-reader names are Not Verified at runtime.

**Evidence:**
- static scan evidence in evidence/phase-2/ui-design-accessibility-audit.json → accessibility (20 client/6 admin clickable divs; 7 admin buttons without type; 69/46 controls; 58/13 labels; tabindex 0; keyboard handler mentions 2/1)
- apps/client/src/components/ChatWidget.tsx:155-190, 220-230 (placeholder-only inputs)
- apps/admin/src/pages/AdminsPage.tsx (create-admin form inputs without labels/ids)
- apps/admin/src/pages/SettingsPage.tsx (placeholder-only key/reason inputs)
- apps/client/src/views/BankTransferPage.tsx:350-351, 390-391; apps/admin/src/pages/ArchivePage.tsx:109-112, 128

**Affected file paths:** `apps/client/src/components/ChatWidget.tsx`, `apps/admin/src/pages/AdminsPage.tsx`, `apps/admin/src/pages/SettingsPage.tsx`, `apps/client/src/views/BankTransferPage.tsx`, `apps/admin/src/pages/ArchivePage.tsx`, `apps/client/src/views/ServicePage.tsx`

**Impact:** Keyboard-only and assistive-technology users cannot activate div-based controls or identify unlabeled fields; accidental form submits occur with missing button types; automated accessibility quality is unknown.

**Root cause:** Inline handlers and copied mockup markup bypassed semantic elements/label associations; no component library or lint/a11y gate.

**Proposed solution:** Replace clickable divs with buttons/links or add role/tabIndex/onKeyDown (prefer semantic elements); associate every label with id/htmlFor or aria-label; add type=button to non-submit buttons; run axe/Lighthouse and add lint rule; perform manual keyboard/screen-reader/contrast audit.

**Acceptance criteria:**
- [ ] Zero non-semantic clickable elements without keyboard equivalent; zero buttons missing type; all inputs have accessible names.
- [ ] Automated axe/Lighthouse accessibility checks pass agreed critical/serious rules on key pages.
- [ ] Manual keyboard-only and screen-reader spot checks pass for core flows.

**Required tests:**
- Playwright + axe scans on key client/admin pages; static lint for clickable div/button type/labels.
- Keyboard navigation E2E tests; contrast/touch-target audit.

## GAP-016 — 73 known dependency advisories (8 critical / 24 high) with no remediation or CI audit

- **Area:** Dependency Management
- **Severity / Phase 3 priority:** High
- **Classification:** Not Verified — Advisory list is a Confirmed tool snapshot; exploitability/reachability is Not Verified and remediation is not applied.
- **Dependencies:** GAP-037

**Description:** Read-only pnpm audit (pnpm 10.34.10) reported 73 advisories across 663 dependencies: 4 low, 37 moderate, 24 high, 8 critical. Affected declared roots: apps/client>next 45, apps/server>vitest 16, apps/admin>react-router-dom 4, apps/server>@nestjs/cli 4, apps/server>prisma 2, packages/contracts>tsup 1, apps/client>zod 1. No install/update/delete was performed. Advisory snapshot is Confirmed; reachability/exploitability is Not Verified; no audit step or dependency-update automation exists in CI.

**Evidence:**
- evidence/phase-1/dependency-security-audit.json (73 advisories, severity counts, affected_declared_roots)
- evidence/phase-2/security-privacy-audit.json → dependency_security
- apps/client/package.json (next 15.4.6, zod ^3.24.1); root package.json pnpm overrides zod 3.24.1
- apps/admin/package.json (react-router-dom ^6.28.0 resolved 6.30.x); apps/server/package.json (vitest, @nestjs/cli, prisma)
- .github/workflows/ci.yml (no pnpm audit step)

**Affected file paths:** `apps/client/package.json`, `apps/admin/package.json`, `apps/server/package.json`, `packages/contracts/package.json`, `pnpm-lock.yaml`, `.github/workflows/ci.yml`

**Impact:** High/critical known vulnerabilities may be exploitable in production; dependency risk is invisible to CI and release decisions, especially Next.js/runtime dependencies.

**Root cause:** Dependency snapshot was never remediated in this audit-only phase; no vulnerability-management owner/policy or automated update/audit workflow exists.

**Proposed solution:** In a separate approved remediation phase, triage advisories by reachability/exploitability, upgrade patched versions in controlled batches (Next, React Router, Vitest/Nest CLI/Prisma/tsup/Zod), re-run full build/test/E2E, and add pnpm audit/OSV scanning with severity gate to CI.

**Acceptance criteria:**
- [ ] All critical/high advisories have either a patched upgrade, a documented accepted risk with owner/expiry, or a verified non-exploitable suppression.
- [ ] Lockfile/manifests changes pass full typecheck/build/tests and security regression tests.
- [ ] CI blocks new critical/high advisories (or runs scheduled audit report).

**Required tests:**
- pnpm audit/OSV scan in CI; `pnpm install --frozen-lockfile` build test.
- Regression suite (111+ new tests) plus targeted tests for upgraded frameworks.

## GAP-017 — Unused direct dependencies and weak dependency hygiene

- **Area:** Dependency Management
- **Severity / Phase 3 priority:** Low
- **Classification:** Confirmed
- **Dependencies:** GAP-016

**Description:** Phase 1 dependency analysis found 34 unique declared deps/51 declarations, with 2 declared-unused direct packages: apps/client @insurance/contracts (client src has no import) and apps/admin lucide-react (admin uses custom AdminIcons). Manifests mix caret ranges with root overrides (zod 3.24.1), engines only declared at workspace root, and no Renovate/Dependabot/changeset policy exists.

**Evidence:**
- evidence/phase-1/package-dependency-analysis.json (status: apps/client @insurance/contracts and apps/admin lucide-react declared-unused-direct)
- apps/client/package.json; apps/admin/package.json
- root package.json pnpm.overrides
- absence of dependabot/renovate config in tracked files

**Affected file paths:** `apps/client/package.json`, `apps/admin/package.json`, `package.json`, `pnpm-lock.yaml`

**Impact:** Unnecessary install surface and maintenance noise; unused/deprecated packages may become vulnerable; inconsistent version policy complicates upgrades.

**Root cause:** Dependencies were scaffolded ahead of implementation and not cleaned after refactors; no dependency hygiene check in CI.

**Proposed solution:** Remove unused dependencies in an approved dependency PR (audit-only now), document runtime engines per package, define version/override policy and automate dependency update PRs.

**Acceptance criteria:**
- [ ] No declared direct dependency is unused (verified by automated import/config scan).
- [ ] Engine ranges and update policy are documented and enforced by CI.
- [ ] Dependency update automation is enabled with review/approval.

**Required tests:**
- Dependency usage scanner in CI; lockfile/frozen-install build test.

## GAP-018 — Large eager client/admin bundles with no route-level splitting or budget

- **Area:** Performance & Bundle Optimization
- **Severity / Phase 3 priority:** High
- **Classification:** Confirmed
- **Dependencies:** GAP-001, GAP-008, GAP-012

**Description:** Next production build reports 237 kB First Load JS for /, /[...slug], /account, /checkout, /insurance/health, /insurance/motor, /legal/privacy, /payment/return, /quote/health, /quote/motor and /support; shared JS is 100 kB; all 32 views are statically imported in PageRenderer and AppProvider wraps the app as a client component. mock-data.ts is 1,436 lines imported by 16 views. Built client CSS is 163,370 bytes (33,006 gzip) from 235,143-byte source. Admin Vite build emits one 363,188-byte JS (104,956 gzip) and one 211,407-byte CSS (39,198 gzip), with all 17 pages statically imported in App.tsx. No bundle analyzer, size budget or dynamic imports were found.

**Evidence:**
- evidence/phase-2/build-output.log (Next route sizes / First Load JS / Vite sizes)
- evidence/phase-2/performance-bundle-audit.json → client/client.layout/static_imports/admin
- apps/client/src/views/PageRenderer.tsx:1-41 (all views imported)
- apps/client/src/app/layout.tsx:3-5; apps/client/src/components/providers/AppProvider.tsx:1-40
- apps/client/src/lib/mock-data.ts (1,436 lines; 16 importing view files)
- apps/admin/src/App.tsx:1-54 (all page imports)

**Affected file paths:** `apps/client/src/views/PageRenderer.tsx`, `apps/client/src/components/providers/AppProvider.tsx`, `apps/client/src/lib/mock-data.ts`, `apps/client/src/app/layout.tsx`, `apps/admin/src/App.tsx`

**Impact:** Slow first load/hydration on mobile and low-end devices, larger mobile data usage, slower TTI; every route pays for all views/mocks and both apps load all CSS globally.

**Root cause:** Parity/admin routes imported eagerly for convenience; no performance budget/bundle analysis; root layout imports a single giant CSS and global provider.

**Proposed solution:** Split routes/views via next/dynamic (or route-level pages) and React.lazy for admin pages; move mock/demo data out of production path or lazy-load; split CSS by route; remove dead styles; measure and set performance budgets; add bundle analyzer to CI.

**Acceptance criteria:**
- [ ] Route-level code splitting active; no route imports unrelated heavy views/mock data.
- [ ] Agreed JS/CSS gzip budgets pass for representative mobile pages; LCP/CLS/TTFB targets measured in lab tests.
- [ ] Bundle analyzer report and size regression gate in CI.

**Required tests:**
- Build-time bundle budget check; Playwright/Lighthouse performance measurements on key routes.
- Regression test that demo mock data is absent from production client bundle.

## GAP-019 — Unoptimized images, external fonts and static-asset caching gaps; Core Web Vitals Not Verified

- **Area:** Performance & Bundle Optimization
- **Severity / Phase 3 priority:** Medium
- **Classification:** Confirmed — Static asset/config facts are Confirmed; Core Web Vitals and runtime caching behavior are Not Verified.
- **Dependencies:** GAP-008, GAP-012, GAP-018

**Description:** Client has 65 <img> tags and zero next/image imports; admin has 8 <img> and no lazy loading strategy documented; images are served directly from public assets. Both apps load Google Fonts externally in <head>; admin nginx sets only three security headers and no cache-control/compression configuration for hashed assets; admin build emits unresolved asset warnings for two CSS background images. No Lighthouse/Core Web Vitals measurement was run in Phase 2.

**Evidence:**
- evidence/phase-2/ui-design-accessibility-audit.json → accessibility.client.img_tags/admin.img_tags; client source next_image_imports []
- apps/client/src/views (65 <img> occurrences); apps/admin/src (8)
- apps/client/src/app/layout.tsx:47-56; apps/admin/index.html:11-14
- infra/nginx/admin.conf (no cache header/compression/CSP/HSTS)
- evidence/phase-2/build-output.log (unresolved CSS asset warnings)

**Affected file paths:** `apps/client/src/views`, `apps/admin/src`, `apps/client/src/app/layout.tsx`, `apps/admin/index.html`, `infra/nginx/admin.conf`

**Impact:** Slower LCP, image bandwidth waste, layout shifts from remote fonts and 404 background assets; repeat visits lack optimized caching. Runtime CWV impact is Not Verified.

**Root cause:** Reference HTML/assets were ported with raw <img> tags; nginx default config focused on SPA routing; no web performance budget/measurement pipeline.

**Proposed solution:** Use next/image (or responsive width/height/srcset/AVIF/WebP) for client images, lazy-load below-the-fold assets, self-host fonts with display swap/fallback metrics, add immutable cache headers/compression to nginx, fix missing assets, and measure Core Web Vitals in CI.

**Acceptance criteria:**
- [ ] All content images have width/height/alt and responsive formats; below-fold images lazy-load.
- [ ] Static assets served with long-lived immutable caching; HTML no-cache; gzip/brotli enabled.
- [ ] Lighthouse/CWV budgets pass on representative pages; no 404 asset requests.

**Required tests:**
- Lighthouse CI / Playwright network assertions; image/lazy-load lint.
- nginx config smoke test checking headers/cache/compression.

## GAP-020 — OpenAPI and shared-contract coverage drifts; client owns a duplicate contract layer

- **Area:** API & Shared Contracts
- **Severity / Phase 3 priority:** High
- **Classification:** Confirmed
- **Dependencies:** GAP-005, GAP-006

**Description:** docs/api/openapi.yaml documents only /health, /session and /quote-requests (3 paths) while server controllers expose 33 endpoints (28 admin, 1 forms, 1 health, 1 quote, 2 session). packages/contracts has 37 schemas but server endpoints in many cases return raw Prisma objects or inline shapes; 7 admin mutations accept untyped @Body() values. The client has a separate 464-line contracts.ts with 38 schemas and never imports @insurance/contracts. Server ProblemDetailsFilter error shape ({error:{code,message,requestId}}) differs from the reference client parser (top-level error string) and admin apiFetch casts responses as generic T without runtime validation.

**Evidence:**
- docs/api/openapi.yaml:9,24,43 (only 3 paths)
- evidence/phase-2/api-contracts-audit.json → server.endpoint_count=33, openapi.declared_path_count=3, contracts.shared_schema_count=37, client_surface.local_contract_schema_count=38, endpoints_without_zod_body_validation
- apps/server/src/common/problem-details.filter.ts:43-50
- apps/admin/src/lib/api.ts:29-38 (as T, error envelope)
- apps/client/src/lib/api/client.ts:55-85 (ApiHttpError expects record.error string)
- apps/client/src/lib/api/contracts.ts:1-464; apps/client/package.json unused @insurance/contracts

**Affected file paths:** `docs/api/openapi.yaml`, `packages/contracts/src`, `apps/client/src/lib/api/contracts.ts`, `apps/server/src/common/problem-details.filter.ts`, `apps/admin/src/lib/api.ts`

**Impact:** Consumers and auditors cannot trust API documentation; client/server contract drift causes runtime parsing bugs that TypeScript cannot catch; API changes lack versioned compatibility checks.

**Root cause:** Backend and reference-parity client evolved separately; OpenAPI was a foundation stub; no response schema generation/enforcement or contract test suite for admin endpoints.

**Proposed solution:** Make OpenAPI/contracts generated from or validated against actual controllers; define request+response schemas for all endpoints including admin; unify or document error envelopes; replace duplicated client schemas with shared/versioned contracts and add schema validation in clients.

**Acceptance criteria:**
- [ ] OpenAPI/contract metadata covers all 33 server endpoints with methods, auth/permissions, request and response schemas.
- [ ] Admin endpoints validate input with Zod/contracts and client validates responses or has compile-time generated types.
- [ ] Error envelope contract is shared/documented and tested across client/admin/server.

**Required tests:**
- Schema/OpenAPI drift CI check; contract tests for every endpoint (request/response/error/auth).
- Client parser tests against representative server error envelopes.

## GAP-021 — Missing request validation and response validation on admin APIs

- **Area:** API & Shared Contracts
- **Severity / Phase 3 priority:** High
- **Classification:** Confirmed
- **Dependencies:** GAP-020, GAP-032

**Description:** Seven admin body endpoints use plain @Body() and String coercion instead of Zod/contracts: PATCH /admin/visitors/:id, POST /admin/chat/threads/:id/messages, PATCH /admin/chat/threads/:id, PATCH /admin/settings/:key, POST /admin/admins, POST /admin/change-password, POST /admin/import. Settings accepts arbitrary JSON values; chat body has no max length; create admin/role/username/password lack contract bounds; CSV import accepts up to 10MiB global body limit; admin apiFetch returns unvalidated T. Query params on several admin lists are loosely parsed.

**Evidence:**
- apps/server/src/admin/admin.controller.ts:153-161, 178-218, 228-283 (plain @Body + String(...))
- apps/server/src/common/zod-validation.pipe.ts (exists but not used on these endpoints)
- packages/contracts/src/admin.ts (only login/lead update/offer/flag schemas)
- apps/server/src/admin/admin.service.ts:640-661 (arbitrary SiteSetting JSON), 687-701 (create admin no schema), 716-727 (password no max), 818-839 (CSV)
- evidence/phase-2/api-contracts-audit.json → endpoints_without_zod_body_validation

**Affected file paths:** `apps/server/src/admin/admin.controller.ts`, `apps/server/src/admin/admin.service.ts`, `packages/contracts/src/admin.ts`, `apps/admin/src/lib/api.ts`

**Impact:** Malformed/hostile payloads can reach business logic, corrupt settings, produce unexpected coercion or oversized records; API behavior is not contract-verifiable.

**Root cause:** Admin controller was written quickly with inline TypeScript types (erased at runtime) and manual conversions; validation was only added to selected endpoints.

**Proposed solution:** Define Zod schemas in packages/contracts for all admin inputs (bounded strings/arrays/objects), apply ZodValidationPipe to every body/query/params, validate settings by key-specific schema, enforce CSV size/row limits, and type/validate admin client responses.

**Acceptance criteria:**
- [ ] Every mutating admin endpoint has runtime schema validation and tested 400 response for malformed inputs.
- [ ] Settings values are validated per key; chat/message/password fields have explicit bounds; CSV has explicit size/row limits.
- [ ] Admin client uses typed contract responses or runtime validation.

**Required tests:**
- Contract/unit tests for each admin input schema and endpoint 400/413 paths.
- Fuzz/oversize payload tests for settings/chat/import.

## GAP-022 — Inconsistent API base URLs and error contracts across surfaces

- **Area:** API & Shared Contracts
- **Severity / Phase 3 priority:** Medium
- **Classification:** Confirmed
- **Dependencies:** GAP-006, GAP-020

**Description:** Client reference API uses relative /api/* Next routes; form submissions default to http://localhost:4000 unless NEXT_PUBLIC_BACKEND_URL/NEXT_PUBLIC_API_URL is set; admin apiFetch defaults API_URL to http://localhost:4000 unless VITE_API_URL is set. .env.example lists both NEXT_PUBLIC_API_URL and VITE_API_URL. Next local errors use top-level error/code shapes while Nest uses ProblemDetailsFilter's nested error envelope; client ApiHttpError reads top-level error string while admin reads error.message/code. No shared transport/config validator exists.

**Evidence:**
- apps/client/src/lib/api/local-routes.ts:21-26 (jsonResponse errors/headers)
- apps/client/src/lib/form-submissions.ts:235-246 (defaultBaseUrl localhost:4000 fallback)
- apps/admin/src/lib/api.ts:1, 23-36 (API_URL fallback + nested error parsing)
- apps/server/src/common/problem-details.filter.ts:43-50
- apps/client/src/lib/api/client.ts:55-73 (top-level error parsing)
- .env.example (NEXT_PUBLIC_API_URL, VITE_API_URL, API_URL)

**Affected file paths:** `apps/client/src/lib/form-submissions.ts`, `apps/admin/src/lib/api.ts`, `apps/client/src/lib/api/client.ts`, `apps/server/src/common/problem-details.filter.ts`

**Impact:** Production builds with missing env silently call localhost; error messages/codes are lost or inconsistent between surfaces; observability and user-facing error handling degrade.

**Root cause:** Each app created its own fetch wrapper and URL default; no shared config/transport contract or production env validation.

**Proposed solution:** Centralize API URL resolution/env validation (fail build/start on missing production URL), define one shared error envelope or adapter, and reuse a shared HTTP client across client/admin where possible.

**Acceptance criteria:**
- [ ] Production startup/build fails if required API URL env is missing; no localhost fallback in production.
- [ ] All surfaces parse the documented error code/message/requestId consistently.
- [ ] One shared HTTP client or documented adapters with contract tests.

**Required tests:**
- Config validation unit tests; mocked fetch error envelope tests for client/admin.
- Production build smoke test asserting base URL.

## GAP-023 — Customer authentication/verification is simulated in public Next route handlers

- **Area:** Authentication & Authorization
- **Severity / Phase 3 priority:** Critical
- **Classification:** Confirmed — Sandbox behavior is Confirmed in source. Whether deployed production exposes these Next routes is Unknown (no production deployment target in repo), but the risk is Critical if built as-is.
- **Dependencies:** GAP-001

**Description:** The customer app's /api/user/init, /api/iam, /api/vicinfomain/captcha and /api/vicinfomain/createRequest route handlers implement demo/sandbox behavior in local-routes.ts. SubmitLogin accepts any non-empty username/password except literal username 'fail' or password '0000'; SubmitOtp accepts any 4-6 digit code except all zeros; SubmitPinActivation accepts any 4-digit PIN except '0000'; SubmitFaceActivation and unknown actions auto-confirm; captcha returns the answer in `hint` and accepts the hardcoded code '1234'; user init sets non-HttpOnly/non-Secure cookies and derives a predictable CSRF token from the UUID; captcha/vehicle endpoints do not authenticate callers. No real OIDC/Nafath/SMS/PSP adapter exists.

**Evidence:**
- apps/client/src/lib/api/local-routes.ts:46-48 (cookieHeader without HttpOnly/Secure), 70-150 (user init cookie/CSRF/user info), 231-246 (captcha returns hint/code), 308-387 (vehicle sandbox), 463-545 (IAM mock actions)
- apps/client/src/app/api/iam/route.ts, api/vicinfomain/captcha/route.ts, api/user/init/route.ts, api/vicinfomain/createRequest/route.ts (Next route exports)
- apps/client/src/views/LoginFlowPage.tsx:41-46 (callIam), 313 (SubmitOtp), 358 (SubmitPinActivation), 410 (SubmitFaceActivation)
- apps/server/src (no customer auth/verification endpoints)
- evidence/phase-2/security-privacy-audit.json → mock_auth_and_sandbox_routes

**Affected file paths:** `apps/client/src/lib/api/local-routes.ts`, `apps/client/src/app/api/iam/route.ts`, `apps/client/src/app/api/vicinfomain/captcha/route.ts`, `apps/client/src/app/api/user/init/route.ts`, `apps/client/src/views/LoginFlowPage.tsx`

**Impact:** Anyone who can reach the production Next app can bypass customer identity/OTP/PIN/captcha checks and obtain fake verification results; this is a launch blocker for real insurance onboarding, and violates docs/architecture's official-Nafath/no-credential-storage baseline.

**Root cause:** Reference parity prototype implemented mock identity/captcha/vehicle sandbox directly in public Next route handlers; no environment guard, server-side adapter or real identity broker was built.

**Proposed solution:** Quarantine sandbox routes behind an explicit test/demo build flag and exclude them from production builds; implement real server-side auth/verification via approved OIDC/Nafath/SMS/PSP adapters with CSRF/session/rate-limit controls; never return captcha answers or predictable security tokens; store only minimal tokens server-side.

**Acceptance criteria:**
- [ ] Production build has no mock IAM/captcha/vehicle routes or hardcoded bypass values; unauthenticated verification attempts fail.
- [ ] Real verification integrates with provider; OTP/PIN/face data handled per policy, never logged/stored raw.
- [ ] Security review/penetration test confirms no bypass/captcha answer exposure/predictable CSRF.

**Required tests:**
- Security tests attempting bypass values ('fail', '0000', '1234', arbitrary OTP/PIN) against production config must fail.
- Integration tests with provider sandbox/mocks for success/failure/expiry/replay.
- Static test ensuring sandbox route files are not emitted in production build.

## GAP-024 — Admin authentication hardening, TOTP enrollment and secret handling gaps

- **Area:** Authentication & Authorization
- **Severity / Phase 3 priority:** High
- **Classification:** Confirmed
- **Dependencies:** GAP-031

**Description:** Admin login has no rate limiting/lockout, failed-login audit only when username exists, TOTP verification accepts a +/-1 time-step window with no replay tracking, and TOTP secrets are stored plaintext in AdminUser.totpSecret. New admins created via POST /admin/admins receive no totpSecret and therefore cannot log in (login requires verifyTotp); no TOTP enrollment/reset endpoint exists. AdminLoginSchema allows password length 8 while create/change enforce 12 with no max; create-admin prints TOTP secret/URI to stdout.

**Evidence:**
- apps/server/src/admin/admin.service.ts:51-98 (login, failed audit only if admin exists, TOTP check, session create), 687-701 (create admin no totpSecret; allowed role), 716-727 (change password min 12)
- apps/server/src/admin/admin.controller.ts:39-53 (login)
- packages/contracts/src/admin.ts:7-11 (password min 8, totpCode required)
- apps/server/prisma/schema.prisma:255-266 (totpSecret String? plaintext)
- apps/server/src/scripts/create-admin.ts:32-35 (prints TOTP secret/URI)
- apps/server/src/admin/totp.ts:55-65 (window ±1, no replay cache)

**Affected file paths:** `apps/server/src/admin/admin.service.ts`, `apps/server/src/admin/admin.controller.ts`, `packages/contracts/src/admin.ts`, `apps/server/prisma/schema.prisma`, `apps/server/src/admin/totp.ts`, `apps/server/src/scripts/create-admin.ts`

**Impact:** Brute-force/credential-stuffing and TOTP replay are insufficiently mitigated; new admin accounts are unusable; plaintext MFA seeds and stdout leakage raise compromise impact; password policy inconsistency weakens assurance.

**Root cause:** Admin auth was implemented as a minimal slice with tests for primitives only; no rate-limiter/lockout, TOTP enrollment workflow, secret encryption or credential policy unification was built.

**Proposed solution:** Add login throttling/account lockout and audit all attempts with hashed IP; implement TOTP replay prevention; encrypt TOTP secrets at rest and avoid printing in normal scripts; add admin TOTP enrollment/reset with QR/step-up; unify password policy (>=12, max/bounds, compromised-password checks) and require password change to revoke sessions.

**Acceptance criteria:**
- [ ] Rate limit/lockout throttles failed admin logins and records audit events for valid/invalid usernames.
- [ ] TOTP codes cannot be reused within validity window; TOTP secret encrypted at rest and not printed by default.
- [ ] Admin creation includes provisioning/enrollment of MFA; password policy consistent across login/create/change.

**Required tests:**
- Security tests for brute-force throttling, TOTP replay, invalid role, new admin enrollment.
- Unit tests for password policy bounds and secret encryption/decryption.

## GAP-025 — RBAC scope bypass: export and raw form reads exceed role permissions

- **Area:** RBAC & Session Management
- **Severity / Phase 3 priority:** Critical
- **Classification:** Confirmed
- **Dependencies:** GAP-029

**Description:** GET /admin/export is protected only by settings:read, but its allowed table list includes visitors, forms, cards, admins and audit; roles with settings:read (SUPERADMIN, OPS_MANAGER, AUDITOR) can export admin accounts and raw form data despite lacking admins:manage or payments:read. GET /admin/forms requires leads:read, which all five roles including VIEWER possess, and returns raw FormSubmission.formData including PAN/CVV/OTP/PII. No table-specific permission check exists inside exportTable; audit log does not record read/export access.

**Evidence:**
- apps/server/src/admin/admin.controller.ts:164-169 (`forms` + RequirePermission("leads:read")), 269-283 (`export` + RequirePermission("settings:read"), `import` settings:write)
- apps/server/src/admin/admin.permissions.ts:19-52 (role→permission map; all roles have leads:read; AUDITOR has settings:read)
- apps/server/src/admin/admin.service.ts:747-815 (allowed tables visitors/forms/cards/admins/audit; no inner permission check), 433-520 (listForms returns raw formData), 663-685 (listAdminAccounts)
- evidence/phase-2/security-privacy-audit.json → admin_auth_rbac; security-privacy-audit.json raw_form_submission_pipeline

**Affected file paths:** `apps/server/src/admin/admin.controller.ts`, `apps/server/src/admin/admin.permissions.ts`, `apps/server/src/admin/admin.service.ts`

**Impact:** AUDITOR/OPS_MANAGER can extract admin account metadata and raw customer PAN/CVV/OTP/PII; VIEWER can read raw forms; least privilege is broken, turning into critical data exposure combined with raw form storage.

**Root cause:** A single settings:read gate was reused for a multi-table export endpoint; forms read was attached to leads:read to simplify UI access; no permission-per-table matrix or audit of exports.

**Proposed solution:** Introduce explicit permissions per data domain (forms:read/export, cards:read/export, admins:read/export, audit:read/export) and enforce table-specific checks server-side; restrict raw PII/PAN response after redaction; require step-up/audit for export; update role matrix/tests.

**Acceptance criteria:**
- [ ] Each role+endpoint/table combination is tested; VIEWER/SUPPORT/AUDITOR cannot access resources outside their permission set.
- [ ] Export endpoint validates table against caller permissions and records an audit event; sensitive fields are redacted/masked per contract.
- [ ] Admin UI hides unauthorized actions (defense-in-depth) while server remains authoritative.

**Required tests:**
- RBAC matrix integration tests for all role/endpoint/table combinations (especially AUDITOR/VIEWER export/forms).
- Audit assertion for export/read access of sensitive data.

## GAP-026 — Password-change permission dead-end, invalid role default and UI route/nav authorization gaps

- **Area:** RBAC & Session Management
- **Severity / Phase 3 priority:** High
- **Classification:** Confirmed
- **Dependencies:** GAP-025

**Description:** POST /admin/change-password is guarded by admins:manage, which only SUPERADMIN has; the handler always changes request.adminUser.id, so OPS_MANAGER/SUPPORT/AUDITOR/VIEWER cannot change their own passwords. createAdminAccount silently maps any invalid role to OPS_MANAGER instead of rejecting it. Admin routes are wrapped only by RequireAuth (any authenticated admin) and AdminShell renders the full menu (including /admins, /settings, /chat, etc.) to every role; AdminShell roleLabel only distinguishes SUPERADMIN vs generic مشرف. Server permissions currently cover business endpoints, but AdminAuthGuard only checks permission if metadata exists (no default-deny).

**Evidence:**
- apps/server/src/admin/admin.controller.ts:255-267 (changePassword + RequirePermission("admins:manage"))
- apps/server/src/admin/admin.permissions.ts:19-52 (admins:manage only SUPERADMIN)
- apps/server/src/admin/admin.service.ts:687-701 (invalid role defaults to OPS_MANAGER)
- apps/server/src/admin/admin.auth.guard.ts:52-59 (permission checked only when metadata present)
- apps/admin/src/components/RequireAuth.tsx:4-10; apps/admin/src/App.tsx:23-53; apps/admin/src/components/AdminShell.tsx:26-40, 207

**Affected file paths:** `apps/server/src/admin/admin.controller.ts`, `apps/server/src/admin/admin.permissions.ts`, `apps/server/src/admin/admin.auth.guard.ts`, `apps/admin/src/App.tsx`, `apps/admin/src/components/RequireAuth.tsx`, `apps/admin/src/components/AdminShell.tsx`

**Impact:** Non-superadmin staff cannot rotate their own passwords; malformed role input silently grants OPS_MANAGER; all admins see unauthorized menus/pages and hit 403s; future endpoints missing metadata would be accessible to any authenticated admin (fail-open).

**Root cause:** Permission metadata/guard was added incrementally; change-password was coupled to admin management permission; no permission-aware navigation or default-deny guard design.

**Proposed solution:** Allow every admin to change their own password (require current password + CSRF, optionally step-up) and separate account-management permission for others; reject invalid roles with 400; make AdminAuthGuard deny when no explicit public/me metadata policy exists; add permission-aware admin route guards and nav filtering using server-provided permissions.

**Acceptance criteria:**
- [ ] Every authenticated role can change its own password; invalid role creation returns 400 and no unexpected role is assigned.
- [ ] AdminGuard uses explicit default-deny policy; admin UI hides/blocks unauthorized routes and menus; 403 behavior tested.

**Required tests:**
- Parameterized RBAC tests: change password as each role; create admin with invalid/valid roles; unauthenticated/unauthorized routes.
- Frontend route guard tests and role-based nav snapshot tests.

## GAP-027 — Admin session lifecycle: CSRF rotation on GET, no revocation on password change, no logout-all/idle timeout/step-up

- **Area:** RBAC & Session Management
- **Severity / Phase 3 priority:** High
- **Classification:** Confirmed
- **Dependencies:** GAP-024, GAP-026

**Description:** GET /admin/me calls rotateCsrf on every request, mutating csrfHash in the DB on a read; multiple open tabs share one adminSession and each /me invalidates the other tab's CSRF token, causing write failures. changeAdminPassword updates the password hash but does not revoke existing sessions. Logout revokes only the current session; listAdminSessions is read-only (no revoke endpoint); sessions/audit logs are never pruned; no idle timeout or step-up/re-auth for sensitive actions exists despite architecture docs mentioning step-up/TOTP for sensitive actions.

**Evidence:**
- apps/server/src/admin/admin.controller.ts:64-69 (GET me calls rotateCsrf), 55-62 (logout current only), 248-253 (list sessions only)
- apps/server/src/admin/admin.service.ts:100-107 (rotateCsrf update), 109-120 (logout revoke current), 716-727 (change password no session revoke), 729-745 (list active sessions), 51-98 (login creates sessions; no cleanup)
- apps/server/src/admin/admin.auth.guard.ts:38-73 (fixed expiresAt, no idle check); docs/architecture.md step-up claim

**Affected file paths:** `apps/server/src/admin/admin.controller.ts`, `apps/server/src/admin/admin.service.ts`, `apps/server/src/admin/admin.auth.guard.ts`, `docs/architecture.md`

**Impact:** Concurrent admin tabs intermittently fail writes; stolen sessions remain valid after password change; no ability to revoke sessions/all devices; unbounded AdminSession/AuditLog growth; sensitive actions lack step-up.

**Root cause:** CSRF rotation was implemented on /me for convenience without considering multiple tabs; session management stopped at login/logout; no security policy for revocation/step-up/retention.

**Proposed solution:** Make /me read-only (rotate CSRF via explicit endpoint or per-tab token strategy with replay-safe design); revoke other sessions on password change and offer logout-all; add idle/absolute timeouts, session cleanup job/indexes and revocation endpoint; require re-auth/step-up for destructive/export actions; document policy.

**Acceptance criteria:**
- [ ] Multiple tabs can issue concurrent writes without invalidating each other's CSRF; /me has no state-changing side effect.
- [ ] Password change and logout-all revoke all other sessions immediately; expired/revoked sessions pruned; sensitive actions require step-up.
- [ ] Session policy and retention documented and tested.

**Required tests:**
- Integration tests: multi-tab CSRF write, session revocation on password change/logout-all, expired/idle session rejection, step-up enforcement.
- DB cleanup job test.

## GAP-028 — Visitor session store and token/CSRF configuration weaknesses

- **Area:** RBAC & Session Management
- **Severity / Phase 3 priority:** Medium
- **Classification:** Confirmed — Static code/config Confirmed; Redis failure/race and DoS impact are Inferred/Not Verified without load/failure testing.
- **Dependencies:** GAP-002

**Description:** POST/GET /api/v1/session is unauthenticated and creates a Redis/memory session for every request with no rate limit; MemorySessionStore lazily deletes only accessed keys and has no size/cleanup bound; RedisSessionStore uses a boolean connected flag with lazyConnect, no error listener/reconnect/quit lifecycle, and stores raw JSON in session:<token>. The Prisma VisitorSession model (tokenHash/csrfHash/revokedAt) is unused. Cookie secret is configured but cookies are set unsigned; CSRF_SECRET is defined in env but never referenced in code. Cookies are HttpOnly/SameSite/Secure in production (positive).

**Evidence:**
- apps/server/src/session/session.controller.ts:12-36 (GET/POST resolve, setCookie options)
- apps/server/src/session/session.service.ts:12-28 (new random token/session each resolve)
- apps/server/src/session/session.store.ts:12-32 (Map lazy expiry, no cleanup), 34-74 (lazyConnect, connected flag, no error listener/quit)
- apps/server/prisma/schema.prisma:91-102 (VisitorSession unused)
- apps/server/src/config/env.ts:20-21 (COOKIE_SECRET/CSRF_SECRET); grep shows CSRF_SECRET only in env.ts

**Affected file paths:** `apps/server/src/session/session.controller.ts`, `apps/server/src/session/session.service.ts`, `apps/server/src/session/session.store.ts`, `apps/server/src/config/env.ts`

**Impact:** Session creation can be abused for memory/Redis exhaustion; memory-store growth in dev/test; Redis connection failures/leaks; security config suggests CSRF signing/DB session features that are not implemented, creating maintenance/audit confusion.

**Root cause:** Session implementation uses an abstract store and minimal Redis wrapper; TTL cleanup/rate limiting/production hardening and unused config/schema alignment were deferred.

**Proposed solution:** Rate-limit session creation per IP/session; add periodic/bounded eviction to memory store (dev only); harden Redis lifecycle (error listener, reconnect/close, concurrency-safe connect) and close on shutdown; remove unused CSRF_SECRET or implement intended use; align Prisma VisitorSession or document why external store is authoritative; verify cookie signing requirement.

**Acceptance criteria:**
- [ ] Session endpoint is rate-limited and produces bounded live sessions; memory store has eviction; Redis connect/reconnect/shutdown tested.
- [ ] No unused security config/schema drift; cookie attributes verified in production config.

**Required tests:**
- Store unit tests (TTL eviction, Redis failure/reconnect), rate-limit integration test, shutdown hook test.

## GAP-029 — Raw PAN/CVV/OTP/PIN/password/face/receipt/PII stored, returned, exported without redaction

- **Area:** Security & Privacy
- **Severity / Phase 3 priority:** Critical
- **Classification:** Confirmed
- **Dependencies:** None

**Description:** Server FormsService serializes and stores input.formData verbatim in FormSubmission.formData (JSONB); migration 0003 drops the redactedFields column (0002 created it); AdminService.listForms returns formData unchanged; exportTable includes formData as CSV input; getLead returns QuoteRequest.inputJson; admin FormDataCard renders card/OTP/PIN/face values. Client sends full card payload (cardNumber, cvv, expiry, cardholder, amount) through sendPaymentUpdate → socket capture → FormSubmissionClient, and IAM capture sends password/OTP/PIN/face parameters via buildIamFormSubmission; BankTransfer receipt data URLs are sent too. The existing integration test explicitly asserts raw cardNumber/cvv/otpCode persistence and absence of redactedFields. This contradicts docs/architecture.md 'No card PAN/CVV storage / No bank OTP/PIN or Nafath credentials' and docs/status.md claims.

**Evidence:**
- apps/server/src/forms/forms.service.ts:12-51 (MAX_FORM_DATA_BYTES; formData: input.formData at line 44)
- apps/server/prisma/schema.prisma:69-89 (FormSubmission.formData Json)
- apps/server/prisma/migrations/0002_form_submissions/migration.sql (redactedFields created); 0003_remove_form_submission_redacted_fields/migration.sql (column dropped)
- apps/server/src/admin/admin.service.ts:433-520 (listForms raw formData at 507), 747-815 (export input: row.formData at 774), 181-192 (getLead raw inputJson)
- apps/server/test/forms-intake.integration.test.ts (asserts raw cardNumber/cvv/otpCode persisted and redactedFields absent)
- apps/client/src/views/PaymentPage.tsx:294-347 (card payload), apps/client/src/lib/socket.ts:86-95 (capture), apps/client/src/lib/form-submissions.ts:90-115, 200-260 (IAM capture), apps/client/src/views/BankTransferPage.tsx (receipt data URL)
- apps/admin/src/components/FormDataCard.tsx (renders sensitive fields/attachments)
- docs/architecture.md security baseline; docs/status.md no-sensitive-data claim

**Affected file paths:** `apps/server/src/forms/forms.service.ts`, `apps/server/src/admin/admin.service.ts`, `apps/server/prisma/schema.prisma`, `apps/server/prisma/migrations/0003_remove_form_submission_redacted_fields/migration.sql`, `apps/server/test/forms-intake.integration.test.ts`, `apps/client/src/views/PaymentPage.tsx`, `apps/client/src/lib/form-submissions.ts`, `apps/admin/src/components/FormDataCard.tsx`

**Impact:** Full card PAN/CVV, OTP, PIN, passwords, Nafath/face data, bank receipts and PII are persisted in plaintext DB rows, returned to broad admin roles, exported to CSV and cached in browser outbox. PCI/privacy/regulatory breach risk and direct account/payment fraud exposure; test suite currently enforces the insecure behavior.

**Root cause:** Recursive redaction and redactedFields metadata were removed in migration 0003; FormSubmission contract was deliberately loosened to z.record(z.unknown()) to avoid dropping new fields; no field classification/redaction policy or secure tokenization was introduced.

**Proposed solution:** Treat sensitive form fields as toxic: define a field-classification/Zod schema per form type (PAN/CVV/OTP/PIN/password/face/IBAN/receipt) and never persist raw secrets; redact/tokenize at ingestion, store only masked metadata/hashes as needed, migrate/delete existing sensitive rows, remove raw admin display/export, update contract/tests, and document data retention. Add server-side validation/limits and audit access.

**Acceptance criteria:**
- [ ] Form submission payload tests prove PAN/CVV/OTP/PIN/password/face/receipt values are absent from DB, admin API responses, CSV export and logs; only approved masked/tokenized fields remain.
- [ ] Existing sensitive rows are purged/migrated with evidence; admin FormDataCard masks sensitive fields and displays only permitted metadata.
- [ ] docs/architecture and status claims match tests; integration tests assert redaction (replace insecure test).

**Required tests:**
- Integration/unit tests with sensitive fixtures asserting DB/API/export/cache redaction; migration test on seeded legacy rows.
- Static/contract test preventing raw formData schema acceptance.
- Security review of admin display/export paths.

## GAP-030 — Sensitive credentials, OTP/PIN, identity and health data stored in browser storage/readable cookies

- **Area:** Security & Privacy
- **Severity / Phase 3 priority:** Critical
- **Classification:** Confirmed
- **Dependencies:** GAP-023, GAP-029, GAP-031

**Description:** Client code writes sensitive data to localStorage/sessionStorage/JS-readable cookies: raw form-submission outbox (including PAN/CVV/OTP/password/face/receipt PII when backend fails), Nafath IAM session token/id/username, Nafath verification code, phone number, national ID/iqama, nationality, health step1 name/ID/phone/birthdate, health declarations, motor app data, chat messages containing name/ID/phone, last four card digits/brand/bank image, policy data, and non-HttpOnly cookies (salama_user_uuid, salama_user_first_visit, isChatEnabled, blockedCardPrefixes) set by local-routes. XSS/physical access can exfiltrate credentials and identity/health data; data persists after flows.

**Evidence:**
- apps/client/src/lib/form-submissions.ts:48-50, 330-380 (taam_form_outbox max 20; sessionStorage CSRF cache)
- apps/client/src/views/LoginFlowPage.tsx:13, 57-67, 267-274 (nafath-iam-session-v1 read/write); apps/client/src/lib/form-submissions.ts buildIamFormSubmission
- apps/client/src/views/NafathPages.tsx:409, 560 (nafath_verification_code localStorage)
- apps/client/src/views/PhoneFlowPages.tsx:150-153 (phone/nationalId/nationality/networkProvider localStorage)
- apps/client/src/views/HealthStep1Page.tsx:60-76, 129-137; HealthStep3Page.tsx:32-102; apps/client/src/lib/app-data.ts (motor/health booking persistence)
- apps/client/src/components/ChatWidget.tsx:50-55; AppProvider chat message localStorage
- apps/client/src/lib/api/local-routes.ts:46-48, 131-150 (JS-readable cookies); apps/client/src/lib/storage.ts:1-50, 116-133
- evidence/phase-2/security-privacy-audit.json → raw_form_submission_pipeline.client_capture.local_storage_inventory

**Affected file paths:** `apps/client/src/lib/form-submissions.ts`, `apps/client/src/views/LoginFlowPage.tsx`, `apps/client/src/views/NafathPages.tsx`, `apps/client/src/views/PhoneFlowPages.tsx`, `apps/client/src/views/HealthStep1Page.tsx`, `apps/client/src/views/HealthStep3Page.tsx`, `apps/client/src/lib/app-data.ts`, `apps/client/src/lib/api/local-routes.ts`, `apps/client/src/lib/storage.ts`, `apps/client/src/views/PaymentPage.tsx`

**Impact:** Stored payment, identity, medical and auth data can be read by any script on origin or local device user; persistence across sessions raises privacy/regulatory risk and makes XSS impact catastrophic. Security controls based on these values (e.g. block state) are bypassable.

**Root cause:** Reference-parity client persisted flow state freely for resilience/demo UX; no storage classification, expiry, encryption or server-side state design was applied; outbox intentionally stores raw payload for retry.

**Proposed solution:** Eliminate browser persistence of PAN/CVV/OTP/PIN/password/face/health/identity data; keep only minimal non-sensitive UI state with short TTL and server-side session/state; use memory for in-flight forms and redacted server-side retries; set HttpOnly/Secure/SameSite cookies via server; scan storage usage and clear legacy keys; add CSP/XSS protections.

**Acceptance criteria:**
- [ ] Sensitive keys/values absent from localStorage/sessionStorage/JS-readable cookies (automated browser storage scan passes).
- [ ] Form failure UX retries without storing raw secrets; IAM/verification tokens handled HttpOnly/server-side; no JS-readable security cookies.
- [ ] Legacy stored keys cleared/migrated with user-facing policy; security tests assert no sensitive storage writes.

**Required tests:**
- Playwright browser test inspecting localStorage/sessionStorage/document.cookie after core flows for sensitive patterns.
- Static scan test forbidding sensitive storage APIs/keys; CSP/XSS security tests.

## GAP-031 — Production config, secrets, headers and trust-proxy hardening gaps

- **Area:** Security & Privacy
- **Severity / Phase 3 priority:** High
- **Classification:** Confirmed
- **Dependencies:** GAP-028

**Description:** Env schema accepts default COOKIE_SECRET/CSRF_SECRET and default DATABASE_URL/REDIS_URL/CLIENT_URL/ADMIN_URL in production; superRefine only rejects SESSION_STORE=memory in production. CSRF_SECRET is unused (CSRF tokens are session hashes), cookie signing is not enabled on setCookie despite cookie secret. Fastify uses trustProxy:true unconditionally and bodyLimit 10MiB. Helmet is registered with contentSecurityPolicy:false; Next has no headers() security headers; admin nginx sets only X-Content-Type-Options, X-Frame-Options, Referrer-Policy (no CSP, HSTS, Permissions-Policy, cache-control). Admin/client API URL fallbacks to localhost and .env.example uses default credentials.

**Evidence:**
- apps/server/src/config/env.ts:8-31 (default secrets, only SESSION_STORE production guard)
- apps/server/src/main.ts:12-34 (trustProxy true, bodyLimit 10MiB, helmet CSP false, CORS allowlist)
- apps/server/src/session/session.controller.ts:27-33 (setCookie no signed flag); grep CSRF_SECRET only in env.ts
- apps/client/next.config.mjs (no headers config); apps/admin/index.html; infra/nginx/admin.conf (partial headers)
- apps/admin/src/lib/api.ts:1 (localhost fallback); apps/client/src/lib/form-submissions.ts:235-246; .env.example defaults
- evidence/phase-2/security-privacy-audit.json → environment_and_server_hardening

**Affected file paths:** `apps/server/src/config/env.ts`, `apps/server/src/main.ts`, `apps/client/next.config.mjs`, `infra/nginx/admin.conf`, `apps/admin/src/lib/api.ts`, `apps/client/src/lib/form-submissions.ts`, `.env.example`

**Impact:** Production can start with publicly known cookie/CSRF secret defaults and default URLs; missing CSP/HSTS/security headers weakens XSS/clickjacking mitigation; trustProxy true allows IP spoofing if app directly exposed; 10MiB JSON body enables resource abuse; dead CSRF secret confuses key management.

**Root cause:** Env guard was written for one production constraint (memory store); platform hardening/security headers and deployment env validation were left for later; helmet CSP disabled to avoid breaking inline/reference styles.

**Proposed solution:** Require non-default strong secrets/URLs/DB URLs in production via env schema (fail fast, deny known defaults), remove unused CSRF_SECRET or use it correctly, enable signed/secure cookie settings as needed, configure trustProxy only behind known proxy hops, reduce body limits per endpoint, define CSP/security headers for Next/nginx/Fastify with tested policy, and validate production env at build/start.

**Acceptance criteria:**
- [ ] Production startup fails on default/missing secrets/URLs; no default credentials in example/docs; config tests cover production validation.
- [ ] CSP/HSTS/X-Content-Type-Options/Referrer-Policy/Permissions-Policy/CORS headers verified on client/admin/api; body limits documented/tested; trustProxy scoped.
- [ ] Dead config removed and key management documented.

**Required tests:**
- Env schema production fail-fast tests; HTTP security header integration tests for all surfaces.
- Oversize/trusted-proxy header tests; cookie attribute tests.

## GAP-032 — CSV formula injection and unlogged sensitive export/read paths

- **Area:** Security & Privacy
- **Severity / Phase 3 priority:** High
- **Classification:** Confirmed
- **Dependencies:** GAP-025, GAP-029, GAP-031

**Description:** admin-csv.ts escapeCell quotes delimiters/quotes but does not neutralize cells starting with =, +, -, @ (or tab/CR), so user-controlled values in visitor/form exports can execute formulas when opened in Excel. exportTable includes raw form fields (see GAP-029) and high-privilege data (admins/cards/audit) without logging the export or step-up; admin read endpoints (forms/visitors/cards/leads/audit) are not audit-logged; FormDataCard renders sensitive fields verbatim without masking.

**Evidence:**
- apps/server/src/admin/admin-csv.ts:3-14 (escapeCell no formula guard)
- apps/server/src/admin/admin.service.ts:747-815 (export includes forms raw data/admin accounts/cards/audit; no audit log call), 842-863 (audit list)
- apps/server/src/admin/admin.service.ts:433-520 (forms/visitors reads no audit), 590-626 (listCards no audit)
- apps/admin/src/components/FormDataCard.tsx (renders raw fields/attachments; no masking)
- evidence/phase-2/security-privacy-audit.json → privacy_and_data_lifecycle.csv_export_injection, audit_log_coverage

**Affected file paths:** `apps/server/src/admin/admin-csv.ts`, `apps/server/src/admin/admin.service.ts`, `apps/admin/src/components/FormDataCard.tsx`

**Impact:** Malicious customer input can trigger spreadsheet formula execution/credential exfiltration for admins; sensitive data exports/reads leave no forensic trail; broad exposure persists in UI/export.

**Root cause:** CSV exporter handled RFC quoting only, not spreadsheet injection; audit logging focused on mutations, not reads/exports; admin form renderer prioritizes full fidelity.

**Proposed solution:** Prefix risky cells with apostrophe/neutralize formula characters; add explicit CSV injection tests; mask/redact sensitive fields in admin UI/export; require step-up and log every sensitive read/export with actor, target, row count, request ID; use least-privilege permissions.

**Acceptance criteria:**
- [ ] CSV cells starting =,+,-,@ are safely neutralized; regression tests cover all dangerous prefixes.
- [ ] Sensitive reads/exports are audit-logged and access-restricted/masked; admin UI displays masked values by default with explicit authorized reveal+audit if needed.

**Required tests:**
- Unit tests for CSV formula neutralization; integration tests asserting audit log on export/read; UI masking tests.

## GAP-033 — Privacy lifecycle gaps: visitor deletion blocked, no anonymization/DSAR/retention policy

- **Area:** Security & Privacy
- **Severity / Phase 3 priority:** High
- **Classification:** Confirmed — Static schema/code evidence is Confirmed; exact runtime Prisma error on delete with related rows is Inferred (not executed in Phase 2).
- **Dependencies:** GAP-029, GAP-030, GAP-032

**Description:** Admin PATCH /admin/visitors/:id action=delete calls prisma.visitor.delete; FormSubmission, QuoteRequest, ChatThread, Application, Policy, PaymentAttempt relations use onDelete: Restrict/FK constraints, so deleting a visitor with any related records fails (Prisma error/500) and the endpoint offers no anonymization cascade. There is no data-subject export/delete/anonymization endpoint, retention policy/job, field-level encryption for TOTP/PII, or consent enforcement in many forms. Admin UI exposes delete action broadly.

**Evidence:**
- apps/server/src/admin/admin.service.ts:402-431 (visitor delete hard delete then audit; no child handling)
- apps/server/prisma/schema.prisma:82,113,145,163,179,194,234 (onDelete: Restrict relationships)
- apps/server/prisma/migrations/0001_init/migration.sql:343,364 (FK constraints)
- packages/contracts/src/form.ts:7-25 (formData unconstrained); apps/client/src/views/HealthStep1Page.tsx privacy checkbox only client-side
- evidence/phase-2/security-privacy-audit.json → privacy_and_data_lifecycle

**Affected file paths:** `apps/server/src/admin/admin.service.ts`, `apps/server/prisma/schema.prisma`, `apps/server/src/forms/forms.service.ts`, `apps/client/src/views`

**Impact:** Customer/privacy requests cannot be fulfilled; delete action errors for real visitors with data; sensitive PII/health/identity data retained indefinitely with no retention/anonymization; compliance exposure (PDPL/GDPR-like).

**Root cause:** Admin CRUD was built for a normalized relational schema without privacy lifecycle design; deletion/anonymization, retention and encryption were not included in foundation.

**Proposed solution:** Design privacy lifecycle: define retention periods, soft-delete/anonymization strategy consistent with FK constraints (transactional anonymization/child deletion), data-subject export/delete endpoints with identity verification, field-level encryption for MFA/PII where needed, consent capture/versioning, and audit evidence. Update UI/validation accordingly.

**Acceptance criteria:**
- [ ] Visitor deletion/anonymization succeeds for visitors with forms/quotes/chat per approved policy and removes/replaces PII; tests cover FK relationships.
- [ ] Retention job purges/anonymizes expired records; DSAR export/delete endpoints are access-controlled/audited; consent version recorded.
- [ ] No unintended hard-delete FK errors; privacy runbook documented.

**Required tests:**
- Integration tests for deletion/anonymization with all related models; retention job tests; DSAR authorization tests; encryption migration tests.

## GAP-034 — Security/business controls trust client-side localStorage and demo environment flags

- **Area:** Security & Privacy
- **Severity / Phase 3 priority:** Medium
- **Classification:** Confirmed
- **Dependencies:** GAP-004, GAP-030

**Description:** Customer block state is stored in localStorage (userBlocked/blockedMessage) and checked by AppProvider; payment duplicate-attempt guard uses localStorage taam_blocked_payments; blocked card prefixes are read from a JS-readable cookie/localStorage; local-routes behavior is controlled by DEMO_BLOCKED, DEMO_CHAT_DISABLED, DEMO_CAPTCHA_CODE, DEMO_BLOCKED_PREFIXES and returns demo user info/IP. Clearing storage or editing cookies bypasses controls; demo env vars can alter production behavior if set. No server-side enforcement of blocked cards/IPS/countries/visitor status exists.

**Evidence:**
- apps/client/src/components/providers/AppProvider.tsx:250-270, 329-366 (blocked state, payment guard, blocked prefixes from local route)
- apps/client/src/views/PaymentPage.tsx:125-128, 280-334 (local blocked prefix/payment guard)
- apps/client/src/lib/api/local-routes.ts:85-150 (DEMO_ env flags, cookies, IP headers)
- apps/server/src/config/env.ts / admin settings usage (no consumer; see GAP-004)

**Affected file paths:** `apps/client/src/components/providers/AppProvider.tsx`, `apps/client/src/views/PaymentPage.tsx`, `apps/client/src/lib/api/local-routes.ts`

**Impact:** Fraud/abuse blocking can be bypassed trivially; admin blocklist changes do not protect APIs; demo flags risk accidental production behavior; IP/geo spoofing through x-forwarded-for headers in local route.

**Root cause:** Reference client behavior was protected with client-side flags/localStorage; server has no enforcement layer and demo routes rely on env flags.

**Proposed solution:** Enforce blocks/limits/risk rules server-side on every relevant endpoint using admin settings; remove security-relevant localStorage flags; make demo flags build-time excluded/blocked in production; validate forwarded headers only from trusted proxy.

**Acceptance criteria:**
- [ ] Blocked visitor/card/IP/country rules are enforced server-side and cannot be bypassed by client storage changes.
- [ ] Demo flags absent/ignored in production build; spoofed X-Forwarded-For cannot bypass trust boundary.

**Required tests:**
- Integration tests for block enforcement with forged/changed client storage/cookies; config test for demo env flags in production.

## GAP-035 — Container/infrastructure hardening and deployment image risks

- **Area:** Security & Privacy
- **Severity / Phase 3 priority:** Medium
- **Classification:** Confirmed — Compose/Dockerfile/nginx facts are Confirmed; server image runtime failure is Inferred from symlink layout and not verified by building/running the image in Phase 2. Deployment environment is Not Verified/absent.
- **Dependencies:** GAP-031

**Description:** docker-compose runs PostgreSQL with postgres/postgres, MinIO with minioadmin/minioadmin, exposes 5432/6379/9000/9001, and uses minio/minio:latest. Dockerfiles run as root (no USER), and server.Dockerfile runtime copies only apps/server/node_modules symlinks (which point to ../../../node_modules/.pnpm in the build stage) without the pnpm store or generated Prisma client, making the runtime image likely unable to resolve dependencies (Inferred; Docker image not built/run in Phase 2). Nginx lacks CSP/HSTS/cache headers; no production deployment target/CI deploy workflow exists.

**Evidence:**
- docker-compose.yml (default credentials, exposed ports, minio:latest)
- infra/docker/client.Dockerfile, admin.Dockerfile, server.Dockerfile (no USER; server runtime COPY node_modules/package.json/prisma)
- workspace symlink inspection: apps/server/node_modules/@prisma/client -> ../../../../node_modules/.pnpm/...
- infra/nginx/admin.conf (headers/caching)
- absence of production deploy workflow/environment in repo

**Affected file paths:** `docker-compose.yml`, `infra/docker/client.Dockerfile`, `infra/docker/admin.Dockerfile`, `infra/docker/server.Dockerfile`, `infra/nginx/admin.conf`

**Impact:** Default credentials/exposed datastores are unsafe if bind-mounted publicly; root containers broaden compromise impact; server image may fail at runtime; lack of production configuration prevents safe release verification.

**Root cause:** Infra files are development/foundation artifacts; no production hardening/deployment pipeline; multi-stage Dockerfile was written without pnpm deploy/hoisted node_modules packaging.

**Proposed solution:** Provide separate dev/prod compose/Helm configs with secret management and non-default credentials/ports; pin images/digests; run containers as non-root/read-only; package server with pnpm deploy or bundled output including Prisma engine/client; add TLS/security headers/caching at ingress; build/scan/smoke-test images in CI.

**Acceptance criteria:**
- [ ] Production compose/manifest has no hardcoded credentials, pins images and restricts network exposure; containers run non-root with healthchecks.
- [ ] Server image builds and starts in CI smoke test, resolves Prisma client, runs migrations/health check; client/admin images scan clean for critical issues.
- [ ] Ingress sets agreed security/cache headers and TLS.

**Required tests:**
- Docker build + container smoke test (server starts and answers /api/v1/health with DB/Redis) in CI.
- Image scan and config lint (hadolint/trivy or equivalent).

## GAP-036 — Observability, audit integrity and readiness gaps

- **Area:** Security & Privacy
- **Severity / Phase 3 priority:** Medium
- **Classification:** Confirmed
- **Dependencies:** GAP-027, GAP-032, GAP-035

**Description:** GET /api/v1/health returns static ok/version/timestamp without checking PostgreSQL, Redis, S3 or provider dependencies. PrismaService swallows DB connection errors in non-production and only warns; RedisSessionStore has no error listener/close lifecycle. Audit coverage is incomplete: sensitive reads/exports not logged; several write+audit sequences are not transactional (updateLead, updateVisitor, setSiteSetting, feature flag, login session+audit), so failures can create state without audit; failed-login audit only if admin exists; AuditLog.ipHash is never populated; ProblemDetailsFilter does not log 500 errors; no metrics/tracing/error tracking/alerting exists; docs claim workers/webhooks but Outbox has no processor.

**Evidence:**
- apps/server/src/health/health.controller.ts:5-13 (static response)
- apps/server/src/prisma/prisma.service.ts:13-23 (non-prod swallow)
- apps/server/src/session/session.store.ts:34-74 (no error/close lifecycle)
- apps/server/src/admin/admin.service.ts:194-215, 218-259 (only offers transactional), 402-431, 640-661, 716-727, 51-98 (audit writes after state changes)
- apps/server/src/common/problem-details.filter.ts:10-51 (no logging of exception)
- apps/server/prisma/schema.prisma:281-297 (AuditLog ipHash unused); Outbox 313-324 unused
- evidence/phase-2/security-privacy-audit.json → privacy_and_data_lifecycle.audit_log_coverage

**Affected file paths:** `apps/server/src/health/health.controller.ts`, `apps/server/src/prisma/prisma.service.ts`, `apps/server/src/session/session.store.ts`, `apps/server/src/admin/admin.service.ts`, `apps/server/src/common/problem-details.filter.ts`

**Impact:** Orchestrators see healthy API while DB/Redis are unavailable; failures/degradation cannot be diagnosed; audit trail can miss state changes or reads/exports; compliance/forensics and incident response are weakened.

**Root cause:** Foundation health/logger/audit were minimal; transactional audit helper, readiness checks, metrics and error logging were not implemented.

**Proposed solution:** Split liveness vs readiness (DB/Redis/essential storage checks with timeouts); add structured error logging/request correlation and metrics/tracing/alerting; create transactional audit helper used by every state change; audit sensitive reads/exports/failed logins with hashed IP; implement outbox worker or remove table; add graceful shutdown for Redis.

**Acceptance criteria:**
- [ ] Readiness endpoint fails when DB/Redis unavailable; liveness remains shallow; shutdown closes resources cleanly.
- [ ] All state-changing admin actions write audit atomically with state; sensitive reads/exports and failed logins audited; 500s logged with requestId.
- [ ] Metrics/alerts cover error rate, latency, DB/Redis health, queue/outbox lag.

**Required tests:**
- Health/readiness integration tests with dependency down; transaction rollback/audit tests; log/metrics smoke tests; graceful shutdown test.

## GAP-037 — Test coverage lacks component/E2E/API auth-RBAC coverage; tests codify insecure raw storage

- **Area:** Code Quality & Testing
- **Severity / Phase 3 priority:** High
- **Classification:** Confirmed
- **Dependencies:** GAP-014, GAP-015, GAP-020, GAP-025, GAP-029

**Description:** 111 declared tests: client 80 pure/contract, admin 15 pure utilities, server 9 (CVE/TOTP/password primitives, CSV parser, normalization, 2 DB integration), contracts 7. Only one conditional DB integration test exists (it asserts raw card/CVV/OTP storage); there are no component tests, no browser E2E scripts in package.json, no controller/guard/RBAC/export/session integration tests, no coverage configuration/threshold, and no test for the P0 redaction requirement. CI runs typecheck/build/test only, no lint/security/coverage/e2e stage.

**Evidence:**
- evidence/phase-2/testing-quality-audit.json → test_suites, test_case_count_declared=111, coverage, test_run
- apps/server/test/forms-intake.integration.test.ts (asserts insecure raw storage)
- apps/server/test/admin-security.test.ts (only primitives; no controller/guard integration)
- apps/client/package.json; apps/admin/package.json test scripts
- absence of coverage config / browser test scripts; docs/audit prior screenshots are not a CI suite

**Affected file paths:** `apps/client/tests`, `apps/admin/tests`, `apps/server/test`, `packages/contracts/test`, `.github/workflows/ci.yml`

**Impact:** Security-critical regressions (RBAC, CSRF, session, redaction) and UI accessibility/layout bugs pass CI; the insecure raw-storage behavior is institutionalized by tests; release confidence is overstated by outdated docs/test counts.

**Root cause:** Testing focused on reference logic/pure utilities during parity work; no testing pyramid/component/E2E infrastructure or security test plan; test counts in docs not updated.

**Proposed solution:** Add server API integration tests with Nest/Fastify test app covering guards/CSRF/RBAC/export/session/health and redaction; component tests for forms/dialogs; Playwright E2E for core customer/admin flows and accessibility; replace raw-storage assertion with redaction test; add coverage thresholds and security tests to CI.

**Acceptance criteria:**
- [ ] Every P0/P1 acceptance criterion has automated tests; RBAC matrix, CSRF, session, redaction, export injection and accessibility tests fail before fixes and pass after.
- [ ] CI runs unit + API integration + component + E2E/axe + coverage gate; coverage threshold agreed/achieved for critical modules.
- [ ] No test asserts insecure behavior; docs test counts accurate.

**Required tests:**
- Nest test-application integration tests; Playwright E2E/axe suite; redaction and RBAC matrix tests; coverage report job in CI.

## GAP-038 — Tooling, CI and documentation quality gaps (lint is tsc only; no formatter; stale/false docs)

- **Area:** Code Quality & Testing
- **Severity / Phase 3 priority:** Medium
- **Classification:** Confirmed
- **Dependencies:** GAP-016, GAP-020, GAP-037

**Description:** All workspace lint scripts run tsc --noEmit only; no ESLint/Stylelint/Prettier config or scripts exist; root `format` invokes `pnpm -r format`, but no package defines a format script. CI runs install/contracts build/prisma generate/migrate deploy/typecheck/build/test; it has no lint/security/audit/coverage/E2E/asset checks. README claims WebSocket, webhooks and workers; docs/status.md contains stale test counts (contracts 4/server 5/client 12/admin 7 vs current 7/9/80/15), claims CI, and states no PAN/CVV/OTP/PIN/identity data leaves the browser (contradicted); docs/api/openapi.yaml covers 3/33 endpoints; no client/admin error boundaries exist.

**Evidence:**
- package.json scripts (lint=typecheck; format points to missing per-package scripts)
- apps/client/package.json, apps/admin/package.json, apps/server/package.json, packages/contracts/package.json
- no tracked ESLint/Prettier configs (evidence/phase-2/testing-quality-audit.json → tooling)
- .github/workflows/ci.yml steps
- README.md; docs/status.md; docs/api/openapi.yaml (3 paths); docs/architecture.md security baseline
- absence of error.tsx/global-error/ErrorBoundary in apps/client/src and apps/admin/src

**Affected file paths:** `package.json`, `apps/*/package.json`, `.github/workflows/ci.yml`, `README.md`, `docs/status.md`, `docs/api/openapi.yaml`

**Impact:** Quality/security regressions are not caught automatically; documentation misleads operators/reviewers about security and completeness; missing formatter/linter increases style/error drift; UI errors can blank the app.

**Root cause:** Tooling was scaffolded minimally for early delivery; docs accumulated stale snapshots; security claims were not verified against implementation.

**Proposed solution:** Install/configure ESLint (TS/React/accessibility/import rules), Stylelint/Prettier and format scripts; update CI to run lint/format check/typecheck/test/coverage/audit/bundle/asset checks; correct README/status/openapi/security claims and test counts; add error boundaries/loading/not-found states; add docs freshness checks.

**Acceptance criteria:**
- [ ] CI fails on lint/format violations, security/dependency/asset issues and coverage drop; scripts work at root.
- [ ] README/status/openapi/security baseline accurately reflect implemented features and are verified in review; no false safety claims.
- [ ] Client/admin render graceful error boundary UI for route errors.

**Required tests:**
- Lint/format/CI configuration smoke test; docs link/count verification; error boundary component tests.

## GAP-039 — Code quality hotspots: loose any types, dead code/config and scattered error handling

- **Area:** Code Quality & Testing
- **Severity / Phase 3 priority:** Medium
- **Classification:** Confirmed
- **Dependencies:** GAP-005, GAP-038

**Description:** Strict TypeScript is configured (strict, noUncheckedIndexedAccess), but the tracked source scan finds 8 `any` word occurrences: 7 explicit type usages in client `socket.ts`/`types.ts` plus one prose mention in the form contract comment. local-routes and AdminService contain long untyped object/JSON handling, dead/unused artifacts exist (CSRF_SECRET, Prisma VisitorSession, Outbox/Document models partial, Message.redacted unused, lucide-react dependency), and error handling varies between generic Error throws, client catch/ignore, and raw server 500s. No architectural lint rules or complexity limits exist.

**Evidence:**
- apps/client/src/lib/socket.ts:4,86,105; apps/client/src/lib/types.ts:253-256 (`any`)
- apps/server/src/config/env.ts:21 (CSRF_SECRET unused); prisma schema models/fields; apps/client/src/components/ChatWidget.tsx `void submitContactForm` unhandled
- apps/server/src/forms/forms.controller.ts:23-25 and quote.controller.ts:24-26 (throw new Error for invariant violation)
- apps/server/src/admin/admin.service.ts (long functions; manual object shaping)
- evidence/phase-2/testing-quality-audit.json → coverage_of_hygiene.any_mentions=8, TODO=0

**Affected file paths:** `apps/client/src/lib/socket.ts`, `apps/client/src/lib/types.ts`, `apps/server/src/forms/forms.controller.ts`, `apps/server/src/quote/quote.controller.ts`, `apps/server/src/config/env.ts`, `apps/server/prisma/schema.prisma`

**Impact:** Type safety gaps and dead config confuse maintenance; unhandled promises/ignored errors hide failures; large unstructured functions are hard to test/change.

**Root cause:** Early parity/scaffolding code was accepted without lint/complexity gates; unused pieces from removed redaction/session designs remain.

**Proposed solution:** Replace explicit any with typed event maps/unknown+guards; remove dead config/models/deps after approval; standardize error handling (domain errors mapped by filter; no swallowed promises); add ESLint complexity/no-floating-promises rules and refactor hotspots.

**Acceptance criteria:**
- [ ] No explicit any in critical client/server modules; adaptive typed event contracts; dead config/models/deps removed or documented.
- [ ] Promise rejections handled; invariant violations use proper HTTP exceptions; lint complexity/floating promises passes.

**Required tests:**
- Type-aware ESLint rules; unit tests for event/error guards; dead-code scan in CI.

## GAP-040 — Admin list APIs truncate/unpaginated and database indexes/query shapes do not scale

- **Area:** Maintainability & Scalability
- **Severity / Phase 3 priority:** Medium
- **Classification:** Confirmed
- **Dependencies:** GAP-005, GAP-036

**Description:** listVisitors accepts limit only (max 200, no cursor/offset) and for every visitor loads 5 quoteRequests with nested applications/payments and latest formSubmission; archived visitors reuse the same path. listForms loads up to `take` rows from both quoteRequests and formSubmissions, merges then slices to take, so requested cap can omit newer records from one source; no cursor. listChatThreads takes 100 threads with messages ordered ascending take 200 (oldest 200, dropping newest in long threads). listCards takes 300 with no pagination. getLead includes all offers/applications unbounded. Visitor has no indexes on status/lastSeenAt/city/country; QuoteRequest lacks createdAt index; visitor search uses contains/insensitive country/city.

**Evidence:**
- apps/server/src/admin/admin.service.ts:308-400 (listVisitors), 433-520 (listForms), 526-554 (listChatThreads), 590-626 (listCards), 181-192 (getLead)
- apps/server/prisma/schema.prisma:54-67 (Visitor indexes), 104-119 (QuoteRequest indexes)
- apps/admin/src/pages/VisitorsPage.tsx (limit=200 query), FormsPage/ChatPage/CardsPrintPage fetch limits

**Affected file paths:** `apps/server/src/admin/admin.service.ts`, `apps/server/prisma/schema.prisma`, `apps/admin/src/pages/VisitorsPage.tsx`, `apps/admin/src/pages/FormsPage.tsx`, `apps/admin/src/pages/ChatPage.tsx`

**Impact:** Admin data views silently omit records (including newest chat messages), queries become slow/memory-heavy as data grows, and no cursor pagination prevents large datasets.

**Root cause:** Admin queries were written for demo/small datasets with take limits; shared pagination helper only used by leads/audit; schema indexes focused on write paths.

**Proposed solution:** Standardize cursor-based pagination and deterministic ordering for all list endpoints; return totals/nextCursor; avoid loading unnecessary nested data per row (summary queries/joins); fix chat message ordering to latest window or cursor; add indexes for Visitor(status,lastSeenAt,city,country) and QuoteRequest(createdAt/status) after query-plan review.

**Acceptance criteria:**
- [ ] Every list endpoint supports stable cursor pagination and never silently truncates; UI has pagination/load-more.
- [ ] Chat shows latest messages correctly; query plans/indexes reviewed; list queries meet agreed latency at scale fixtures.

**Required tests:**
- Pagination/search integration tests with >limit fixtures; EXPLAIN/performance tests; chat message order tests.

## GAP-041 — Placeholder packages and missing shared platform/deployment scaffolding limit scalability

- **Area:** Maintainability & Scalability
- **Severity / Phase 3 priority:** Low
- **Classification:** Confirmed
- **Dependencies:** GAP-035, GAP-038

**Description:** packages/config and packages/testing contain only README files (2 placeholder packages). There is no shared UI, shared client API package, shared lint/config baseline or production deployment target/workflow; CI only verifies locally built artifacts, with no environment promotion, versioning/release strategy or per-surface deployment pipelines despite ADR 0001 requiring three independently deployable surfaces. Workspace root has engines/packageManager but no release/versioning automation or observability config.

**Evidence:**
- packages/config/README.md, packages/testing/README.md (placeholders; evidence/phase-2/testing-quality-audit.json → placeholder_packages)
- docs/adr/0001-three-deployables.md (separate CI/CD per surface decision)
- .github/workflows/ci.yml (single verify job only)
- infra/docker/* and infra/nginx/admin.conf (Dockerfiles exist, no deploy workflow)
- absence of shared UI/client package in pnpm-workspace.yaml

**Affected file paths:** `packages/config`, `packages/testing`, `docs/adr/0001-three-deployables.md`, `.github/workflows/ci.yml`

**Impact:** Shared standards drift, duplicated build/deploy configuration, and no reproducible production delivery path; adding apps/workers will amplify maintenance cost.

**Root cause:** Foundation created package placeholders and single-page Dockerfiles/CI without implementing platform packages or release pipelines.

**Proposed solution:** Either populate packages/config/testing with real shared configs/utilities or remove placeholders; add shared UI/client packages as justified; define per-surface build/release workflows, environments, migrations/rollback and versioning; add deployment smoke checks.

**Acceptance criteria:**
- [ ] No README-only placeholder packages; shared config/test utilities actually consumed.
- [ ] Three surfaces have documented build/release pipeline definitions with environment config, migrations and smoke checks; ADR 0001 consequences satisfied.

**Required tests:**
- CI pipeline tests for build artifacts and deployment manifests; placeholder detection check.

## GAP-042 — Production topology, runtime state and operational controls are not assessable from the repository

- **Area:** Maintainability & Scalability
- **Severity / Phase 3 priority:** Medium
- **Classification:** Unknown — Unknown because the repository and Phase 2 audit scope contain no production environment access or deployment evidence.
- **Dependencies:** GAP-001, GAP-016, GAP-019, GAP-031, GAP-035, GAP-036

**Description:** No production infrastructure manifests, environment definitions, deployment workflow, secret manager configuration, backup/DR runbook, production telemetry export or traffic/TLS topology are present in the repository, and Phase 2 did not access any live staging/production environment. Consequently production exposure of the sandbox customer routes (GAP-001/GAP-023), actual dependency exploitability (GAP-016), Docker image runtime behavior (GAP-035), CDN/cache/Core Web Vitals performance (GAP-019), TLS/security headers at the edge (GAP-031), backup/restore and data residency/retention cannot be verified. Local build/test/audit evidence covers the repository only.

**Evidence:**
- Repository contains Dockerfiles/compose/nginx under infra/ and .github/workflows/ci.yml with no deploy job or production environment manifest
- No production URL, cloud/IaC config, secret manager, observability dashboard or staging runbook in tracked files
- evidence/phase-2/performance-bundle-audit.json/build-output.log are local build measurements only
- Phase 2 constraints: no deployment/push/external production access

**Affected file paths:** `infra/`, `.github/workflows/ci.yml`, `.env.example`, `docs/`

**Impact:** Release readiness and real-world risk cannot be signed off; apparently static findings may be mitigated (or worsened) by production controls that are invisible to this audit; planning estimates for infrastructure work are uncertain.

**Root cause:** Audit scope and repository contents do not include production environment/IaC/observability access; deployment was intentionally out of Phase 2 scope.

**Proposed solution:** Provide/produce deployment topology and IaC (environment matrix, ingress/TLS, secret manager, DB/Redis/S3, CDN/cache, observability, backups) and a staging environment matching production; run a Phase 3 read-only production-readiness review and smoke/security/performance tests.

**Acceptance criteria:**
- [ ] Deployment architecture and environment matrix are documented and version-controlled (IaC or equivalent).
- [ ] Staging environment runs the same images/config flow as production; smoke, security-header, TLS, backup-restore, authorization and performance checks are executed and evidenced.
- [ ] Open Unknown items (sandbox exposure, advisory reachability, image runtime, caching) are resolved or explicitly accepted with owner/date.

**Required tests:**
- Staging/production configuration diff check and deployment smoke tests.
- External security-header/TLS/CSP scan; backup restore drill; load test and CWV measurement.

