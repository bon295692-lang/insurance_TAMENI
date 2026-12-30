# Admin refinement report — true-responsive mobile parity, interaction QA, and deployment readiness audit

Date: 2026-12-30  
Scope: `apps/admin` refinement pass after the previous admin redesign (`216c6728…`)  
Reference: `https://hellopeloha.cc/admin` (public reference CSS/JS rendered locally, no authenticated scraping)

## 1. Executive summary

| Area | Before refinement | After refinement | Result |
|---|---|---|---|
| Mobile parity (6 pages, 390×844, true-responsive reference) | **76.3%** mean SSIM | **90.0%** mean SSIM | **+13.7 pts**; 4/6 pages ≥90% (visitors 93.7, cards 91.8, archive 93.2, visitor detail 93.2) |
| Desktop parity (6 pages, 1440×900) | **90.1%** mean SSIM | **95.0%** mean SSIM | **+4.9 pts**; all 6 pages ≥90% (90.0% threshold met on every desktop page) |
| Mobile controls under 28px | not measured | 0 visible controls | pass |
| Horizontal overflow at 320–1920 + 2 landscape viewports | — | 0 / 208 route loads | pass |
| Admin shell sticky header | — | pinned at `top=0`, height 136px after scroll | pass |
| Admin functional E2E | — | 31 / 31 checks | pass |
| Refinement checks | — | 17 / 17 checks | pass |
| Typecheck / lint / build / unit tests | — | all pass (contracts 4, admin 7, client 74, server 5) | pass |
| Production deployment | not deployed | **not deployed** — no approved target, pipeline, credentials or DNS/TLS in repo | blocked by missing production configuration/permissions |

The mobile mean target of ~90% was met at **90.0%** with **no page scaling, zoom, CSS transform trick, or reduced content**. The remaining below-90 mobile pages are explained and constrained by product/contract differences, not layout scaling:

- **Login mobile — 85.8%**: the real admin auth contract requires a TOTP code (`password + TOTP`), so a third field is mandatory. The reference login has only username/password. The extra field is 54px plus spacing, which shifts the vertically centred card and is unavoidable without breaking login. Spacing was deliberately kept comfortable rather than compressed to chase pixels (tested tighter variants gained ≤0.8 pts and hurt usability).
- **Admins modal mobile — 82.3%**: geometry now matches the reference closely (panel x2, w386, full-height scroll, 42px inputs, 298px add box, 182px list, 167px sessions box, fixed column widths). Remaining differences are real functionality that the reference modal does not show: a role selector, a password-change action, a connected-session summary derived from live data, real IP/status/date values, and status colour semantics. Content differences (mock vs live values) drive most residual SSIM loss.

## 2. Reference capture correction (methodology)

The reference admin page ships a mobile viewport meta with `initial-scale=0.5`. Raw mobile screenshots of the reference therefore show a scaled-down desktop-like layout (about 195 CSS px worth of layout blown up), which is not a true responsive 390 CSS px rendering. Earlier screenshots taken that way are not valid for mobile parity.

For this pass, a local Playwright harness intercepted only the reference `/admin` document and changed the viewport meta to `initial-scale=1.0`, then served the **unchanged reference CSS/JS** and mocked API/Socket data. This renders the reference's own responsive CSS at a true 390 CSS px viewport. The target app keeps its own meta `width=device-width, initial-scale=1.0, viewport-fit=cover` and was never scaled or zoomed.

Reference renders used for scoring: `screenshots/reference/*`. Before/after target captures use the same mock data/names/counts and the same 390×844 / 1440×900 viewports. SSIM is pixel-level and therefore sensitive to unavoidable data-value differences (dates, status labels, session IP, card text), fonts, and the extra controls described above.

## 3. What changed

### Header / shell (`AdminShell.tsx`, `admin-theme.css`)
- Mobile header restored to the reference 3-row structure (stats + settings, icon row, full-width search), exact 136px mobile height, 45.8px tab bar, content starting at y≈182px.
- Fixed padding, gaps, search height/16px font, site-status label hiding, 36px icon buttons, separators and profile chevron.
- Tablet 641–860px header spacing tightened so 768px no longer overflows (previously 7px; now 0 at all routes).
- Profile menu on mobile now opens inside the viewport (`x=39`, w256) instead of `x=-144`; fixed after the new refinement test caught it.
- ≤360px header tightens gaps/hides separators to preserve 320px no-overflow.

### Visitors / dashboard (`VisitorsPage.tsx`)
- Toolbar rebuilt to the reference list header: actions button, title + visitor count + online count, status legend, hidden mobile refresh.
- Rows match reference structure/geometry: name + relative time + Hijri date, blue current page, red last-form line, location/device meta, action order/colours/sizes.
- Last form line now uses the real `productType` mapping (`آخر نموذج: تأمين المركبات/تأمين صحي/...`) for a truthful, closer semantic label; 0-form rows show `—` instead of a misleading red “0”.
- Visitor detail sheet rebuilt to reference composition: 80vw desktop width, top action block, name/status row, page dropdown row with refresh/label, `النماذج`/`طلبات SP` tabs, empty state, floating chat FAB.
- Info grid is no longer a visible `<details>`; it is toggled by the real `معلومات` action, preserving access without changing the default geometry.

### Payments / cards (`PaymentsPage.tsx`)
- Rewritten to the reference cards list: header/count/legend, 5-column card row (brand/last4, blue page path, red last operation, location/device, blue order link), floating tools button.
- Secondary tools (sub-tabs `البطاقات`/`البطاقات المحظورة`, search, CSV, print, refresh) live in a collapsible tools panel opened by the accessible `أدوات البطاقات` button; blocked-prefix management remains fully functional. The floating button is now a 40px icon-only circle to avoid adding visual weight.

### Admins modal (`AdminsPage.tsx`, `AdminUI.tsx`, `admin-theme.css`)
- Modal geometry aligned at both breakpoints: 24px desktop padding, 672px width, 42px inputs, 298px add box, 182px list, 87/86px sessions blocks, 167px login-sessions table at mobile; reference table columns/row heights through fixed mobile column widths and compact numeric Hijri date+time formatting.
- Add form now includes username, password **and confirm password** with mismatch validation; role options shortened (`مشرف`, `دعم فني`, `مدقق`, `قارئ`); role selector is styled as a subtle borderless control to avoid adding visual weight; role label for `OPS_MANAGER` corrected to `مشرف`.
- Change-password form is toggled by the accessible shield button (`تغيير كلمة المرور`), not a default-visible block; body scroll is locked while the modal is open.
- Connected sessions show a truthful centered live summary; login sessions table shows session data with reference columns.
- Mobile modal uses full viewport width edge-to-edge with zero top offset, full-height scrolling and 42px inputs; desktop x384, w672, h689, y105.

### Archive (`ArchivePage.tsx`)
- Heading layout matches reference (title right, count left); archive search is collapsed on mobile behind an accessible search icon button and expands on demand, while remaining always visible on desktop. This removes the 48px vertical push that hurt mobile parity without removing search functionality.

### Global formatting / other
- `formatDateTime` now emits reference-style numeric Hijri date + 12-hour time (`٢١‏/٠٧‏/١٤٤٨ هـ ١٢:٥٢ ص`), improving visitor rows, archive rows, detail metadata and admin sessions consistently.
- Login card width/inputs/button unchanged and comfortable; required TOTP field retained.
- Detail sheet CSS aligned: 16px sheet typography, sticky action area min-height 84px on mobile, 320×42 page box with refresh placement, mobile label handling.
- Admin modal focus/scroll and dropdown menus adjusted for mobile.

## 4. Before/after parity (corrected true-responsive references)

Measured with `tools/audit/admin_refinement_compare.py --check`; full data in `docs/audit/admin-refinement/visual-regression.json`.

| Page | Mobile before | Mobile after | Δ | Desktop before | Desktop after | Δ |
|---|---:|---:|---:|---:|---:|---:|
| Login | 85.7% | **85.8%** | +0.1 | 96.5% | **96.4%** | −0.1 |
| Visitors / dashboard | 65.9% | **93.7%** | +27.8 | 88.9% | **97.8%** | +8.9 |
| Cards / payments | 74.7% | **91.8%** | +17.1 | 91.4% | **96.4%** | +5.0 |
| Archive | 91.1% | **93.2%** | +2.1 | 96.4% | **96.4%** | 0.0 |
| Admins modal | 55.0% | **82.3%** | +27.3 | 80.6% | **91.8%** | +11.2 |
| Visitor detail | 85.3% | **93.2%** | +7.9 | 86.9% | **91.1%** | +4.2 |
| **Mean** | **76.3%** | **90.0%** | **+13.7** | **90.1%** | **95.0%** | **+4.9** |

Priority pages explicitly requested:
- **Dashboard/Visitors mobile**: 65.9% → **93.7%** (+27.8), desktop 88.9% → **97.8%** (+8.9).
- **Admins modal**: mobile 55.0% → **82.3%** (+27.3), desktop 80.6% → **91.8%** (+11.2, above 90%).

Evidence images:
- Composites (`reference | before | after`): `docs/audit/admin-refinement/screenshots/compare/*.png`
- Reference true-responsive: `docs/audit/admin-refinement/screenshots/reference/`
- Before refinement: `docs/audit/admin-refinement/screenshots/before/`
- After refinement: `docs/audit/admin-refinement/screenshots/after/`
- Interaction screenshots: `docs/audit/admin-refinement/screenshots/interactions/` (scrolled sticky dashboard, scrolled detail sheet, profile menu, notifications, cards tools panel, archive search, admins modal bottom, landscape dashboard/sheet)

## 5. Automated functional and responsive verification

New/updated tools:
- `tools/audit/admin_redesign_e2e.cjs` — updated for changed UI controls (cards tools panel, admins confirm password, password-change toggle, detail info toggle) and run across the redesign matrix.
- `tools/audit/admin_refinement_checks.cjs` — new 17-check refinement suite for sticky layout, scroll, modal/sheet fit, menus, new mobile controls, landscape, touch targets, and desktop modal geometry.
- `tools/audit/admin_refinement_compare.py` — new visual regression guard with recorded floors and `--check`.
- `tools/audit/admin_visual_compare.py` — previous redesign tool retained unchanged for historical evidence.

Results (saved under `docs/audit/admin-refinement/`):

| Suite | Result |
|---|---|
| E2E (`e2e.json`) | **13 viewports × 16 routes = 208 loads**: 0 overflow failures, 0 JS/console errors, 0 network failures; **31/31** functional checks pass |
| Viewports covered | 320×568, 360×640, 375×667, 390×844, 414×896, 430×932, 768×1024, 1024×768, 1280×800, 1440×900, 1920×1080, 844×390 landscape, 932×430 landscape |
| Functional coverage | Header search → filtered visitors link; quick replies modal open/add/PATCH; profile menu exposes legacy routes; notifications → lead detail; chat dropdown → chat + send message; visitor sheet open/info toggle/SP tab/close; block/unblock; multi-select archive; form detail modal JSON; cards tools → blocked prefix add/remove + card rows; archive detail + restore; admin create + password mismatch validation; settings save; SP simulation; no page errors/request failures |
| Refinement checks (`refinement-checks.json`) | **17/17 pass**: no mobile overflow; page scrolls under sticky header (scrollY=420, header top=0, height=136); 0 touch targets <28px; detail sheet x0 y0 390×844, close reachable after scroll, closes; profile menu opens inside viewport (x39 y90 w256 h420) — this check caught and we fixed a real `x=-144` overflow; notifications dropdown inside viewport; cards tools exposes blocked cards controls; archive search collapsed by default and toggles on; admins modal x2 y0 w386 full height scrollable, 42px inputs, sessions reachable; landscape dashboard 0 overflow; landscape sheet 675×390 no overflow close reachable; desktop admins modal x384 y105 w672 h689 with 42px inputs; no page errors |
| Visual guard | `python3 tools/audit/admin_refinement_compare.py --check` → pass (no floor regression) |
| Unit tests | contracts 4, admin 7, client 74, server 5 — all pass |
| Typecheck / lint / build | `pnpm typecheck`, `pnpm lint`, `pnpm build` all pass |

### Physical device testing
No physical phone was available to this sandbox (`adb` is not installed and no device is attached). Mobile verification used Playwright Chromium device emulation (`isMobile`, `hasTouch`, mobile viewport, 390×844 portrait and 844×390 landscape, plus 320–430 width matrix). This validates layout, touch target sizes, sticky behavior, scrolling, modals and menus, but it is **not** a substitute for a final check on a real iPhone/Android browser (safe-area insets, virtual keyboard behavior, actual touch scrolling and browser chrome). That remains an explicit verification item before launch.

## 6. Deployment mechanism and gaps (audit only — nothing deployed)

### What exists in the repository
- Approval mechanism present: **none for deployment**. `.github/workflows/ci.yml` is the only workflow. It runs checkout → pnpm 10.34.10 → Node 22 → `pnpm install --frozen-lockfile` → contracts build → Prisma generate → `pnpm typecheck` → `pnpm build` → `pnpm test`. It has **no deploy job, no image build/push, no environment, no secrets usage, no release/tag trigger, no smoke check**.
- Container build path: `infra/docker/admin.Dockerfile` — multi-stage Node 22 (corepack/pnpm) builds contracts + admin, then `nginx:1.27-alpine`, copies `infra/nginx/admin.conf` and `apps/admin/dist`, exposes **8080**, healthcheck `GET /healthz`. Similar Dockerfiles exist for client/server; no orchestrator manifests (no Kubernetes/Helm/ECS/Terraform) and no registry config exist.
- `infra/nginx/admin.conf`: HTTP listener on 8080 only, SPA fallback, `/healthz` returns 200, adds `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`. **No TLS/HSTS/CSP/cache headers**, no `/api` proxy (admin calls API via build-time `VITE_API_URL`).
- `docker-compose.yml` is local dev infrastructure only (PostgreSQL, Redis, MinIO); it does not deploy the app surfaces.
- `docs/adr/0001-three-deployables.md` defines three independently deployed units with **placeholder** hosts: `www.example.com`, `admin.example.com`, `api.example.com`. It states separate CI/CD and environments are future work — no provider/target chosen.
- `.env.example` documents local/dev variables only; there are no production secret values or environment definitions.

### Exactly what is missing before an authorized deployment
1. **Approved production target & ownership**: hosting platform/cluster/namespace (or VM), region, approved domains/DNS records, TLS certificate/ingress/load balancer and firewall rules; who owns DNS and TLS issuance.
2. **Container registry & deploy pipeline**: registry URL/namespace/repository, image build/push step with credentials (robot/service account), deploy trigger/approval environment, rollout/rollback procedure. Repo admin permission is needed to add Actions secrets/environments and branch protection.
3. **Admin build-time environment**: `VITE_API_URL` must be the HTTPS production API origin **at build time** (`apps/admin/src/lib/api.ts` defaults to `http://localhost:4000` if missing; a production build without it would call localhost). Admin environment variables are not server-runtime-injected because the output is static files.
4. **Backend production configuration** (admin is non-functional without it): `NODE_ENV=production`, `API_PORT`, `DATABASE_URL` (with migration rights), `REDIS_URL` and `SESSION_STORE=redis` (memory sessions are unsuitable for multi-instance production), `SESSION_TTL_SECONDS`, `ADMIN_SESSION_COOKIE_NAME`, `ADMIN_SESSION_TTL_SECONDS`, `SESSION_COOKIE_NAME`, `COOKIE_SECRET` and `CSRF_SECRET` (long random ≥32-byte values from a secret manager), `ADMIN_URL`/`CLIENT_URL` allowed origins, HTTPS/WSS termination and secure cookie settings, and CORS credentials for the admin origin.
5. **Admin identity bootstrap**: superadmin must be created with `apps/server/src/scripts/create-admin.ts` (hashes password, generates TOTP secret/URI). This needs DB access and secure handover of the TOTP secret to the operator; no default admin credentials should ship in the image. The production DB migration (`prisma migrate deploy`) must be authorized and run.
6. **Server-side operational env for full app**: `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` (object storage, production bucket/IAM), plus monitoring/logging/backups/health checks and rate-limit/proxy trust settings.
7. **Hardening decisions**: TLS/HSTS/CSP at ingress, cache policy for hashed assets, `Permissions-Policy`/cookie `Secure`/`SameSite` review; the current nginx file only covers basic headers and HTTP 8080 behind a reverse proxy.
8. **Permissions**: repository/org admin (Actions environments/secrets), cloud IAM deploy role, container registry write, DNS/TLS access, database migration/bootstrap access. None of these credentials or approvals were provided, and the user instruction explicitly prohibited unauthorized deployment.

### Deployment status
**NOT DEPLOYED.** No container was built/pushed for production, no environment was touched, no DNS/TLS change was made. Local verification is complete, but production readiness cannot be declared until an authorized deployment exists and the live HTTPS environment is verified end-to-end (admin login with real TOTP, API/CORS/cookies, RBAC, real data, sticky/modal behavior on a physical phone, smoke checks).

## 7. Git & CI delivery record

- Implementation commit on `main`: **`426b9190417a584a61ba144359f7705ec66d4798`** (`426b919 refine(admin): raise responsive parity to 90% mobile / 95% desktop and verify interactions`), parent `bff3e51`.
- GitHub Actions workflow `ci` (verify job: frozen install → contracts build → Prisma generate → typecheck → build → test) for that commit: **completed / success** — run **52652079866**, https://github.com/bon295692-lang/insurance_TAMENI/actions/runs/52652079866 (created 2026-12-30T01:09:35Z, completed 2026-12-30T01:11:12Z). Details are in `docs/audit/admin-refinement/ci-run.json`.
- A docs-only follow-up commit records this CI evidence; it does not change application code.
- No deployment workflow was added or executed.

## 8. Remaining constraints and recommended next steps

1. **Physical-device QA**: run the same checklist on an actual iPhone/Android (portrait + landscape) for safe areas, virtual keyboard, sticky header while scrolling, modal height/scroll and touch feel; no physical device was accessible here.
2. **Login parity constraint**: TOTP is required by the server contract. If visual parity must go higher, product would need to approve a two-step login (username/password → TOTP) or accept the extra field; do not remove TOTP.
3. **Admins modal parity constraint**: role selector, password-change action and live session/IP/status content are functional requirements absent from the static reference. Geometry is aligned; remaining SSIM gap is content/control delta.
4. **Mock vs live data**: date/time values, session IP/status, visitor/card names and counts differ between reference mocks and the target contract/runtime; SSIM should be read together with the geometry checks and composites.
5. **Deployment**: obtain the approved target, domains/TLS, registry and secrets listed in section 6, add an authorized deploy workflow (build → push → deploy → smoke → rollback), then verify live before declaring production-ready.
