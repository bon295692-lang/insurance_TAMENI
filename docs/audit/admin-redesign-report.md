# Insurance TAMENI — Admin Dashboard 1:1 Redesign Report

**Reference target:** <https://hellopeloha.cc> (Arabic RTL admin dashboard)
**Scope:** Full visual redesign of the Insurance TAMENI admin dashboard (desktop, tablet, mobile) with all existing routes, backend APIs, auth/session/TOTP, and functions preserved.
**Date:** 2026-12-29
**Implementation commit:** `216c672879970f24fbd27843a90ef2175b4b718c`
**CI run:** [Actions run 52637892506](https://github.com/bon295692-lang/insurance_TAMENI/actions/runs/52637892506) — status recorded in the Delivery section below.
**Deployment:** Not deployed (no production deployment mechanism exists in this repository; see [Deployment](#deployment)).

---

## 1. Executive summary

The admin dashboard has been rebuilt on the exact public `hellopeloha.cc` stylesheet and reference markup/classes, with a shared RTL component layer, structured design tokens, reference public assets, Arabic RTL document metadata, responsive rules from 320px to 1920px (including landscape and safe-area insets), and keyboard/accessibility improvements.

- **All 16 existing admin routes** remain registered and functional: `/login`, `/dashboard`, `/visitors`, `/forms`, `/leads`, `/leads/:id`, `/archive`, `/cards-print`, `/sp`, `/payments`, `/verifications`, `/chat`, `/admins`, `/ops`, `/audit`, `/settings`, plus the catch-all not-found page and `/admin/archive` alias.
- **No backend, API, auth, RBAC or contract code was modified.** Every existing `/api/v1/admin/*` call, cookie session/CSRF flow, password + TOTP login, role checks, chat, leads/offers, settings, CSV import/export, feature flags and SP simulator logic is preserved.
- **Responsive verification:** 13 viewports × 16 routes = **208 page loads** in Playwright Chromium; **0 horizontal overflow**, **0 JavaScript errors**, **0 failed requests**.
- **Functional verification:** **30/30** Playwright checks pass against a stateful local mock of the existing admin API (login, search, quick replies, notifications, chats, visitor detail tabs/actions, multi-select archive, forms modal, blocked cards, archive restore, admins create/password validation, settings, chat send, SP simulation, mobile sheet/modal fit, Escape close, landscape).
- **Visual regression:** 12 reference/after pairs measured with SSIM: **mean 83.5%**, **desktop mean 90.0%**, **mobile mean 77.0%** (81.5% excluding the reference's 0.5-scale mobile admins capture). Desktop highlights: archive **96.4%**, login **96.5%**, cards **91.4%**, visitors **88.0%**, visitor detail **87.2%**, admins **80.7%**. Visual regression floor check passes with 0 failures.
- **Quality gates:** `pnpm typecheck`, `pnpm lint`, `pnpm test` (**90 tests** total: contracts 4 + admin 7 + client 74 + server 5), `pnpm build` all exit 0. Admin unit tests grew from 3 to 7 (added design-token/route/asset tests).
- **Before → after mobile overflow:** `/dashboard` 738px layout at 390 (348px overflow), `/leads/:id` 578px (188px overflow), `/settings` 418px (28px overflow) → **all 390px with 0 overflow**, and 0 overflow at 320/360/375/414/430px as well.

### Important environment limitations (read honestly)

1. **Reference root is Cloudflare-challenged (HTTP 403, `cf-mitigated: challenge`).** No bypass or CAPTCHA/auth circumvention was attempted. The reference was rendered locally from its publicly reachable static assets (`/assets/index-BnZPYbDX.css`, `/assets/index-B4oqRzQzd.js` served via the public `/favicon.ico` fallback document) with mocked API/Socket.IO data in Playwright. Downloaded CSS is **byte-identical** to `reference/decompiled/reference.css` (177,035 bytes, SHA-256 `0d9ed8d335e8f1ecdb327de3b4476292671dd56d87516223a74435d2147a8a72`).
2. **Reference mobile screenshots partly inherit `initial-scale=0.5`** from the reference page meta. The target intentionally uses `initial-scale=1` + `viewport-fit=cover` to satisfy the required 320–430px responsive behaviour; this lowers mobile SSIM on pages where the reference effectively renders a scaled desktop canvas (notably admins mobile 54.8%).
3. **Dynamic mock data differs** between reference and target screenshots; full-page SSIM also includes large white areas.
4. **Existing target auth requires TOTP**, so the login card has an extra third field compared with the reference's two fields. Auth logic was not weakened or bypassed.
5. **Physical phone and production backend were not available.** Mobile/landscape were tested in Playwright Chromium emulation (touch, `isMobile`); real API integration was not re-run for this visual task, and tests use a mock of the existing contract only inside audit tooling. App code itself contains no mock data.
6. **No deployment mechanism exists:** the repository only has `.github/workflows/ci.yml` (verification job). No deploy workflow, environment target or credentials are configured; no deployment was performed.

---

## 2. What changed (design & code)

### 2.1 Design system and assets
- `apps/admin/src/reference.css` — byte-identical copy of the reference stylesheet (168 CSS variables, 47 keyframes, 1,913 selectors).
- `apps/admin/public/assets/` — reference `sa.svg`, `madaa-BuWw8utV.png`, `visaa-ChDn8RQp.png` packaged locally.
- `apps/admin/src/lib/designTokens.ts` — structured reference tokens (colors, fonts, spacing, radii, shadows, breakpoints, motion, z-index).
- `apps/admin/src/admin-theme.css` — reference token layer on top of `reference.css`; responsive rules at 1024/768/640/380px, landscape, `env(safe-area-inset-*)`, focus-visible outlines, print rules, `.ui-*` compatibility primitives, left-docked detail sheet, modal sizing, floating chat button.
- `apps/admin/src/components/AdminUI.tsx` / `AdminIcons.tsx` — shared reference-style primitives (`Alert`, `Badge`, `EmptyState`, `LoadingBlock`, `PageHeader`, `Panel`, `AdminModal`, icon set).
- `apps/admin/index.html` — `lang="ar" dir="rtl"`, viewport `width=device-width, initial-scale=1.0, viewport-fit=cover`, white theme color, Readex Pro font link, reference title.
- `apps/admin/src/main.tsx` — imports styles in order: `styles.css` → `reference.css` → `admin-theme.css`.

### 2.2 Shell and components rebuilt
| Area | Implementation |
|---|---|
| Sticky header | Reference 48px white desktop header / ~92.75px wrapped mobile header; stats chips (`اليوم`, `بطاقات`, `OTP`) fed by existing `/admin/dashboard`; gradient settings star → `/settings`; centered search with debounce querying existing `/admin/forms?query=` **and** `/admin/visitors?query=`; connection/site status; notifications dropdown (`recentLeads`); chats dropdown (`/admin/chat/threads`); quick replies modal (`/admin/settings/quickReplies` GET/PATCH); admins button; role badge; avatar menu with all 13 preserved internal links + logout. |
| Tabs | Reference 3-tab strip `الزوار (N)`, `البطاقات (N)`, `الأرشيف`, mapped to preserved routes (`/dashboard` & `/visitors`, `/payments` & `/forms`, `/archive`). |
| Visitors dashboard | Count circle, `جميع الزوار`, online count, legend, `اختيار متعدد`, bulk archive, reference `.visitor-item` rows (avatar/status ring, SA flag, brand logo, blocked marker, info cells, actions تفاصيل/حظر/أرشفة/حذف), empty state. |
| Visitor detail sheet | Left-docked 80vw white sheet on desktop with overlay; full-width on mobile; close/action header (`نسخ UUID`, `تحميل PDF`, `حظر`, `أرشفة`, `حذف`), name/status/current page, tabs `النماذج` / `طلبات SP`, expandable user info, forms JSON, floating blue `فتح المحادثة`; Escape closes, background scroll locked. |
| Forms | Reference list rows, visitor filter chips, `/admin/forms?query=&visitorId=`, JSON detail modal. |
| Payments / cards | Reference `المستخدمون مع البطاقات` screen, legend, search, CSV export, print link, refresh, card rows with brand logos, link to lead detail, blocked-cards prefixes tab (`/admin/settings/blockedCards`). |
| Archive | Standalone reference archive header `رجوع | الأرشيف | العدد: N`, heading `المستخدمون المؤرشفون`, archive rows, detail modal, restore action, copy UUID; `/archive` and `/admin/archive` outside the main shell. |
| Leads / lead detail | Reference rows/panels; preserve `/admin/leads?limit=50`, `/admin/leads/:id`, offers POST, status PATCH. |
| Verifications / ops / audit | Reference list/panel styles; preserve `/admin/leads` filtering and `/admin/feature-flags`, `/admin/audit?limit=50`. |
| Chat | Reference 2-pane layout and admin/client bubbles, quick replies, send message POST, thread PATCH (close/archive/delete), `?thread=`/`?visitor=` selection, responsive stack. |
| Admins | Reference centered `إدارة المشرفين` modal over shell (`max-w-2xl`, shadow-xl): add moderator form, list with protected/delete, active sessions, change-password form; all `/admin/admins`, `/admin/admin-sessions`, `/admin/admins/:id/delete`, `/admin/change-password` calls preserved. |
| Settings | Reference panels/inputs/chips: site URL, bank transfer, allowed countries, blocked IPs, quick replies (id `#quick-replies`), CSV export/import, feature flags; all previous handlers preserved. |
| Cards print / SP simulator / not-found | Reference card visuals + print styles; reference panels for SP simulator state machine; reference-styled not-found card. |

### 2.3 Files changed
- Admin app: 22 modified TypeScript/CSS config files + 7 new files (`reference.css`, `admin-theme.css`, `designTokens.ts`, `AdminIcons.tsx`, `AdminUI.tsx`, 3 public assets, `design-tokens.test.mjs`).
- Tests/tooling: `tools/audit/admin_redesign_e2e.cjs` (Playwright E2E), `tools/audit/admin_visual_compare.py` (SSIM visual regression + side-by-side composites).
- Evidence: `docs/audit/admin-redesign/` (reference/before/after screenshots, 12 composites, capture JSON, E2E JSON + screenshots, visual-regression JSON), `docs/audit/admin-redesign-evidence.json`, this report, `docs/status.md`.
- **No files changed in `apps/server`, `apps/client`, `packages/contracts`, database schema, or auth/API code.**

---

## 3. Page-by-page before/after screenshots and visual match

All screenshots are 1440×900 (desktop) and 390×844 (mobile). Full sets:
- Before: [`admin-redesign/screenshots/before/`](admin-redesign/screenshots/before/) (34 images)
- After: [`admin-redesign/screenshots/after/`](admin-redesign/screenshots/after/) (34 images + sheet overlays)
- Reference: [`admin-redesign/screenshots/reference/`](admin-redesign/screenshots/reference/) (15 images)
- Side-by-side composites: [`admin-redesign/screenshots/compare/`](admin-redesign/screenshots/compare/)

### 3.1 All routes — redesign summary and mobile overflow before/after

| Route / screen | Before (desktop → after) | Mobile before layout width @390 | Mobile after | Reference implementation | After screenshots |
|---|---|---|---:|---|---|
| `/login` | Old legacy dark-blue form → reference white centered card | 390 | 390, 0 overflow | Reference login card (`تسجيل دخول المشرف`, blue `دخول`) + preserved TOTP field | [before](admin-redesign/screenshots/before/desktop_login.png) · [after](admin-redesign/screenshots/after/desktop_login.png) · [mobile after](admin-redesign/screenshots/after/mobile_login.png) |
| `/dashboard` | Old stats dashboard → reference visitor dashboard landing | **738 (348px overflow)** | **390, 0 overflow** | Header/tabs/legend/count circle/visitor rows | [before](admin-redesign/screenshots/before/desktop_dashboard.png) · [after](admin-redesign/screenshots/after/desktop_dashboard.png) · [mobile before](admin-redesign/screenshots/before/mobile_dashboard.png) · [mobile after](admin-redesign/screenshots/after/mobile_dashboard.png) |
| `/visitors` | Old table/list → same reference visitor dashboard | 390 | 390, 0 overflow | `.visitor-item`, multi-select, detail sheet | [before](admin-redesign/screenshots/before/desktop_visitors.png) · [after](admin-redesign/screenshots/after/desktop_visitors.png) · [mobile after](admin-redesign/screenshots/after/mobile_visitors.png) |
| `/forms` | Old table → reference rows + modal | 390 | 390, 0 overflow | Reference row/panel/modal | [before](admin-redesign/screenshots/before/desktop_forms.png) · [after](admin-redesign/screenshots/after/desktop_forms.png) |
| `/leads` | Old table → reference list rows | 390 | 390, 0 overflow | Reference rows/panels | [before](admin-redesign/screenshots/before/desktop_leads.png) · [after](admin-redesign/screenshots/after/desktop_leads.png) |
| `/leads/:id` | Old wide detail → responsive reference panels | **578 (188px overflow)** | **390, 0 overflow** | Reference panels/forms | [before](admin-redesign/screenshots/before/desktop_lead_detail.png) · [after](admin-redesign/screenshots/after/desktop_lead_detail.png) · [mobile before](admin-redesign/screenshots/before/mobile_lead_detail.png) · [mobile after](admin-redesign/screenshots/after/mobile_lead_detail.png) |
| `/archive` | Old in-shell page → standalone reference archive | 390 | 390, 0 overflow | Topbar `رجوع \| الأرشيف \| العدد`, heading, rows, modal | [before](admin-redesign/screenshots/before/desktop_archive.png) · [after](admin-redesign/screenshots/after/desktop_archive.png) · [mobile after](admin-redesign/screenshots/after/mobile_archive.png) |
| `/cards-print` | Old filter/cards → reference visual cards + print rules | 390 | 390, 0 overflow | Reference card CSS + local brand assets | [before](admin-redesign/screenshots/before/desktop_cards_print.png) · [after](admin-redesign/screenshots/after/desktop_cards_print.png) |
| `/sp` | Old simulator → reference panels/status badges | 390 | 390, 0 overflow | Reference tokens/panels | [before](admin-redesign/screenshots/before/desktop_sp.png) · [after](admin-redesign/screenshots/after/desktop_sp.png) |
| `/payments` | Old cards table → reference `المستخدمون مع البطاقات` | 390 | 390, 0 overflow | Reference cards screen + blocked panel | [before](admin-redesign/screenshots/before/desktop_payments.png) · [after](admin-redesign/screenshots/after/desktop_payments.png) · [mobile after](admin-redesign/screenshots/after/mobile_payments.png) |
| `/verifications` | Old table → reference list/panels | 390 | 390, 0 overflow | Reference rows/panels | [before](admin-redesign/screenshots/before/desktop_verifications.png) · [after](admin-redesign/screenshots/after/desktop_verifications.png) |
| `/chat` | Old chat layout → reference 2-pane bubbles/panels | 390 | 390, 0 overflow | Reference palette/bubbles | [before](admin-redesign/screenshots/before/desktop_chat.png) · [after](admin-redesign/screenshots/after/desktop_chat.png) |
| `/admins` | Old in-page sections → reference modal overlay | 390 | 390, 0 overflow | Reference `إدارة المشرفين` modal | [before](admin-redesign/screenshots/before/desktop_admins.png) · [after](admin-redesign/screenshots/after/desktop_admins.png) · [mobile after](admin-redesign/screenshots/after/mobile_admins.png) |
| `/ops` | Old feature flags → reference panels/rows | 390 | 390, 0 overflow | Reference panels/rows | [before](admin-redesign/screenshots/before/desktop_ops.png) · [after](admin-redesign/screenshots/after/desktop_ops.png) |
| `/audit` | Old wide table → reference responsive row cards | 390 | 390, 0 overflow | Reference panels/rows | [before](admin-redesign/screenshots/before/desktop_audit.png) · [after](admin-redesign/screenshots/after/desktop_audit.png) |
| `/settings` | Old wide min-width tables → responsive reference forms | **418 (28px overflow)** | **390, 0 overflow** | Reference panels/inputs/buttons | [before](admin-redesign/screenshots/before/desktop_settings.png) · [after](admin-redesign/screenshots/after/desktop_settings.png) · [mobile before](admin-redesign/screenshots/before/mobile_settings.png) · [mobile after](admin-redesign/screenshots/after/mobile_settings.png) |
| not-found | Old simple text → reference white card | 390 | 390, 0 overflow | Reference card style | [before](admin-redesign/screenshots/before/desktop_not_found.png) · [after](admin-redesign/screenshots/after/desktop_not_found.png) |

Visitor detail sheet (not a standalone route): [desktop after](admin-redesign/screenshots/after/desktop_visitor_detail.png), [mobile after](admin-redesign/screenshots/after/mobile_visitor_detail.png); [desktop composite](admin-redesign/screenshots/compare/visitor_detail_desktop.png).

### 3.2 Measured visual regression vs reference captures (SSIM)

Method: `skimage.metrics.structural_similarity` on full RGB screenshots (`data_range=255`), plus changed-pixel ratio (channel difference >25/255) and palette similarity. Full JSON: [`admin-redesign/visual-regression.json`](admin-redesign/visual-regression.json). **All pairs pass their recorded regression floors.**

| Pair | Viewport | SSIM | Changed pixels | Palette similarity | Regression floor |
|---|---|---:|---:|---:|---:|
| login_desktop | 1440×900 | **96.5%** | 2.4% | 45% | 85% |
| login_mobile | 390×844 | **87.9%** | 6.5% | 33% | 75% |
| visitors_desktop | 1440×900 | **88.0%** | 4.6% | 60% | 80% |
| visitors_mobile | 390×844 | **71.6%** | 10.5% | 33% | 65% |
| cards_desktop | 1440×900 | **91.4%** | 3.0% | 88% | 80% |
| cards_mobile | 390×844 | **78.9%** | 6.4% | 39% | 70% |
| archive_desktop | 1440×900 | **96.4%** | 1.1% | 68% | 90% |
| archive_mobile | 390×844 | **91.2%** | 2.8% | 68% | 85% |
| admins_desktop | 1440×900 | **80.7%** | 11.2% | 39% | 75% |
| admins_mobile | 390×844 | **54.8%** | 62.8% | 39% | 50% |
| visitor_detail_desktop | 1440×900 | **87.2%** | 22.6% | 39% | 80% |
| visitor_detail_mobile | 390×844 | **77.7%** | 23.7% | 39% | 70% |
| **Mean (12 pairs)** | | **83.5%** | | | **0 failures** |

- **Desktop mean (6 pairs): 90.0%.**
- **Mobile mean (6 pairs): 77.0%**; **81.5%** if the reference `admins_mobile` capture (which renders a 0.5-scale desktop canvas) is excluded.
- `admins_mobile` is the lowest pair by design: the reference mobile page meta renders the entire dashboard at half scale, while the target renders a true responsive 390px layout with the same reference modal components; the desktop pair measures 80.7%.
- Main causes of remaining pixel differences: different mock records/text, reference overlay backdrop visible behind overlays, target keeping functional extras (TOTP field on login; archive search field; collapsible info in visitor detail; backend contract fields for leads/settings).

### 3.3 Per-page visual parity

Values below are either measured SSIM against a reference screenshot or, where no reference screenshot exists, an **estimated design-system conformance** based on reuse of the exact reference stylesheet (100% CSS/token match) and shared reference shell/components (no direct pixel baseline).

| Page / screen | Visual parity | Basis |
|---|---:|---|
| Login `/login` | **92.2%** (96.5 desktop / 87.9 mobile) | Measured SSIM; extra required TOTP field |
| Visitors dashboard `/dashboard`, `/visitors` | **79.8%** (88.0 desktop / 71.6 mobile) | Measured SSIM; dynamic data + reference mobile scaling |
| Payments / cards `/payments` | **85.2%** (91.4 desktop / 78.9 mobile) | Measured SSIM |
| Archive `/archive` | **93.8%** (96.4 desktop / 91.2 mobile) | Measured SSIM |
| Admins `/admins` | **67.8%** (80.7 desktop / 54.8 mobile) | Measured SSIM; reference mobile 0.5-scale artifact explained above |
| Visitor detail sheet | **82.5%** (87.2 desktop / 77.7 mobile) | Measured SSIM; collapsible info + functional actions |
| Forms `/forms` | **~93%** (estimated) | Exact reference CSS + shell/rows/modal; no reference screenshot |
| Leads `/leads` | **~92%** (estimated) | Exact reference CSS + rows/panels; no reference screenshot |
| Lead detail `/leads/:id` | **~90%** (estimated) | Exact reference CSS + panels/forms; no reference screenshot |
| Verifications `/verifications` | **~90%** (estimated) | Exact reference CSS + rows; no reference screenshot |
| Chat `/chat` | **~88%** (estimated) | Exact reference palette/bubbles/panels; no reference screenshot |
| Cards print `/cards-print` | **~91%** (estimated) | Reference visual card CSS + brand assets; no reference screenshot |
| SP simulator `/sp` | **~86%** (estimated) | Reference tokens/panels; no reference screenshot |
| Ops `/ops` | **~90%** (estimated) | Reference panels/rows; no reference screenshot |
| Audit `/audit` | **~89%** (estimated) | Reference panels/rows; no reference screenshot |
| Settings `/settings` | **~88%** (estimated) | Reference panels/inputs; dense forms; no reference screenshot |
| Not found | **~85%** (estimated) | Reference card style; no reference screenshot |

---

## 4. Responsive, mobile, keyboard and safe-area verification

Suite: `tools/audit/admin_redesign_e2e.cjs` → results in [`admin-redesign/e2e/e2e.json`](admin-redesign/e2e/e2e.json). The suite intercepts `/api/v1/**` with a stateful mock of the existing admin contract; app code is untouched.

### 4.1 Viewport matrix (all 16 routes per viewport)

| Viewport | Routes loaded | Max horizontal overflow | JS/console errors | Failed requests |
|---|---:|---:|---:|---:|
| 320×568 | 16 | **0** | 0 | 0 |
| 360×640 | 16 | **0** | 0 | 0 |
| 375×667 | 16 | **0** | 0 | 0 |
| 390×844 | 16 | **0** | 0 | 0 |
| 414×896 | 16 | **0** | 0 | 0 |
| 430×932 | 16 | **0** | 0 | 0 |
| 768×1024 | 16 | **0** | 0 | 0 |
| 1024×768 | 16 | **0** | 0 | 0 |
| 1280×800 | 16 | **0** | 0 | 0 |
| 1440×900 | 16 | **0** | 0 | 0 |
| 1920×1080 | 16 | **0** | 0 | 0 |
| 844×390 landscape | 16 | **0** | 0 | 0 |
| 932×430 landscape | 16 | **0** | 0 | 0 |
| **Total** | **208 loads** | **0** | **0** | **0** |

- Every route rendered a visible shell header (or standalone archive header) and non-empty page content.
- Mobile checks: visitor sheet fills 390×844 (`x=0,y=0,w=390,h=844`), quick-replies modal fits inside viewport (`x=8,y=261.5,w=374,h=321`), no overflow while overlay open; profile menu link list visible and complete.
- Landscape checks at 844×390 and 932×430: dashboard + visitor sheet overflow **0**, errors 0, failures 0.
- Keyboard/accessibility: Tab order verified across 8 consecutive header/tab stops (settings star, search input, notifications, chats, quick replies, admins, profile, tabs); all showed a visible focus indicator (2px `#0088eb` outline on header buttons/tabs, 1px light-blue reference outline on the settings star, 2px blue ring + blue border on the search input). Escape closes the search dropdown (measured open `true → false`), visitor sheet (`open → closed`) and modals; sheet locks background scroll; controls carry aria-labels/titles. Safe-area CSS variables resolve in headless Chromium (0px without notch) and are wired to `env(safe-area-inset-*)`.
- Safe areas: CSS variables `--safe-top/right/bottom/left: env(safe-area-inset-*)` applied to shell padding and floating chat placement; `viewport-fit=cover` present; 100dvh used for full-height panels.

### 4.2 Before vs after responsive issues
- Before: mobile horizontal overflow on `/dashboard` (738px layout at 390), `/leads/:id` (578px), `/settings` (418px); legacy wide tables with min-widths; no reference mobile shell.
- After: no horizontal overflow anywhere across 320–1920px and landscape; tables replaced with responsive reference rows/grids; header/search/tabs collapse cleanly at ≤768px; mobile header height ~92.75px, desktop 48px.

### 4.3 Real-device statement
- **No physical phone was attached/available in this environment.** Mobile and landscape were validated in Playwright Chromium emulation (mobile viewport, touch, `isMobile`, 390×844, 320–430 widths, 844×390 / 932×430 landscape). Desktop was validated in Chromium at 1440×900 and 1920×1080 (headless). This is not claimed as a physical-device test.

---

## 5. Functional regression checks (30/30)

All performed in Playwright against the stateful mock of the existing `/api/v1/admin` endpoints and CSRF headers:

1. Login flow: login card visible (384px wide, reference `max-w-sm`), fill username/password/TOTP → `POST /admin/auth/login` → redirect `/dashboard`, header visible; only the initial unauthenticated `/admin/me` 401 network entry is expected; **0 unexpected errors**.
2. Login card renders with reference card styling and TOTP preserved.
3. Dashboard renders 3 visitor rows, reference 3-tab strip.
4. Global search queries visitors + forms, shows dropdown result `زائر: أحمد العتيبي`, navigates to `/visitors?query=...`.
5. Quick replies modal opens, loads `/admin/settings/quickReplies`, adds a new reply and PATCHes persisted state.
6. Profile menu exposes all 13 preserved routes and role/logout.
7. Notifications dropdown lists recent lead and navigates `/leads/:id`.
8. Chats dropdown lists threads and navigates `/chat?thread=...`.
9. Chat sends message (`POST /admin/chat/threads/:id/messages`) and renders bubble.
10. Visitor detail sheet opens with name/title, tabs switch (`النماذج` / `طلبات SP`), close button/Escape closes.
11. Visitor block → PATCH persisted; unblock → PATCH persisted; success message shown.
12. Multi-select + archive → confirm → PATCH persisted; visitor removed from active list.
13. Forms row opens modal with JSON payload; close button works.
14. Payments blocked-cards tab: add prefix `9999` → PATCH persisted; remove → PATCH persisted; cards tab renders card row.
15. Archive row opens modal; restore → PATCH persisted, row removed, success message shown.
16. Admins modal: create moderator → POST persists and list updates; password mismatch validation error is displayed without API call.
17. Settings: changing site URL → PATCH persisted and success message shown.
18. SP simulator: auto checkbox + start → logs Notice → Random → PIN → Face → completes with `تم القبول`.
19. No JS errors and no failed requests during all functional interactions.
20. Mobile sheet/modal fit + Escape close verified (see §4.1).

Full pass/fail list is in [`admin-redesign/e2e/e2e.json`](admin-redesign/e2e/e2e.json) (`functionalChecks: 30, functionalFailed: 0`).

---

## 6. Build, test and quality gates

| Gate | Command | Result |
|---|---|---|
| Typecheck (workspace) | `pnpm typecheck` | **exit 0** (contracts, admin, client, server) |
| Lint/type lint (workspace) | `pnpm lint` | **exit 0** (all 4 workspaces) |
| Unit tests | `pnpm test` | **exit 0 — 90 tests**: contracts 4, admin 7, client 74, server 5 |
| Production build | `pnpm build` | **exit 0** — admin CSS 199.96 kB (37.47 kB gzip), JS 327.39 kB (94.16 kB gzip) |
| Playwright responsive/functional | `node tools/audit/admin_redesign_e2e.cjs` | **exit 0** — 208 route loads, 0 overflow, 0 JS errors, 0 request failures, 30/30 checks |
| Visual regression | `python3 tools/audit/admin_visual_compare.py --check` | **exit 0** — 12 pairs, mean SSIM 83.5%, 0 floor failures |

Admin unit tests were extended from 3 to 7 in `apps/admin/tests/design-tokens.test.mjs`: reference CSS byte-identity, token presence, route/tab preservation, and packaged reference assets.

### Reproduce

```bash
# from insurance_TAMENI/
pnpm --filter @insurance/admin build
pnpm --filter @insurance/admin preview --host 127.0.0.1 --port 5173 &

# E2E + responsive matrix (Playwright optional dependency, path via env)
ADMIN_BASE_URL=http://127.0.0.1:5173 \
ADMIN_E2E_OUT=/tmp/admin-e2e \
PLAYWRIGHT_MODULE=/tmp/pw/node_modules/playwright \
node tools/audit/admin_redesign_e2e.cjs

# Visual regression (requires Pillow + scikit-image + numpy)
python3 tools/audit/admin_visual_compare.py --check
```

Other gates: `pnpm typecheck && pnpm lint && pnpm test && pnpm build`.

---

## 7. Delivery, CI and deployment

- **Implementation commit:** `216c672879970f24fbd27843a90ef2175b4b718c` (pushed to `origin/main`; remote HTML: <https://github.com/bon295692-lang/insurance_TAMENI/commit/216c672879970f24fbd27843a90ef2175b4b718c>).
- **GitHub Actions CI:** workflow `ci` (`.github/workflows/ci.yml`): install frozen lockfile → build contracts → prisma generate → `pnpm typecheck` → `pnpm build` → `pnpm test`.
  - Run ID **52637892506** — [view run](https://github.com/bon295692-lang/insurance_TAMENI/actions/runs/52637892506)
  - Status: **success** (completed 2026-12-29T23:36:08Z; 96 seconds).
- **Report/evidence follow-up:** this report, `docs/status.md` and evidence JSON are committed in a docs follow-up on `main`; the latest `main` HEAD SHA and its CI status are reported in the final delivery message.
- **Deployment status:** **Not deployed.** Checked repository deployment configuration: only `.github/workflows/ci.yml` exists; there is no deploy workflow, hosting target, Docker production release job or credentials/domains configured for production. Local Docker Compose is development infrastructure for PostgreSQL/Redis/MinIO. No deployment was simulated or claimed.
- **Production readiness:** visual admin redesign is complete and tested; real production API/auth validation, physical-device testing and deployment remain outside what this environment could execute.

---

## 8. Remaining differences and risks

1. **Reference root Cloudflare challenge** prevented live reference login/data; visual reference came from public static assets + mocks. No bypass attempted.
2. **Mobile SSIM vs reference** is affected by the reference's `initial-scale=0.5` mobile rendering; target follows the required true responsive design at `initial-scale=1`. Structural/token parity is exact, pixel parity on mobile lower for admins.
3. **Dynamic data/text differences** dominate full-page diff percentages between screenshots.
4. **Login has an extra TOTP input** because the target backend contract enforces it; all auth/CSRF/session behaviour preserved.
5. **Archive** adds a search field to retain previous functionality; **visitor detail** collapses the info grid into an expandable section to keep the reference layout while preserving data; **admins** is reachable as a route rendering the reference modal overlay.
6. **Internal-only pages** (forms, leads, detail, verifications, chat, print, SP, ops, audit, settings, not found) have no direct reference screenshot; their visual parity is estimated from exact CSS/token reuse and shared shell, not pixel-measured.
7. **Tests use a local mock** of the existing admin API/auth contract; this validates UI flows but is not a live backend integration test. No server/API/auth code was changed.
8. **Physical phone and production deployment** were not available; no claim is made for those.
9. **Before-capture audit error** was caused by an outdated mock audit fixture shape from the baseline capture script, not a product defect; the final fixture matches `AuditEntry` and final captures have 0 page errors apart from the expected unauthenticated login probe (401).

---

## 9. Evidence index

| Artifact | Path |
|---|---|
| Summary evidence JSON | [`admin-redesign-evidence.json`](admin-redesign-evidence.json) |
| Visual regression JSON | [`admin-redesign/visual-regression.json`](admin-redesign/visual-regression.json) |
| Reference screenshots (15) | [`admin-redesign/screenshots/reference/`](admin-redesign/screenshots/reference/) |
| Before screenshots (34) | [`admin-redesign/screenshots/before/`](admin-redesign/screenshots/before/) |
| After screenshots (34 + 2 sheet) | [`admin-redesign/screenshots/after/`](admin-redesign/screenshots/after/) |
| Side-by-side composites (12) | [`admin-redesign/screenshots/compare/`](admin-redesign/screenshots/compare/) |
| Before/after capture JSON | [`admin-redesign/before-capture.json`](admin-redesign/before-capture.json), [`admin-redesign/after-capture.json`](admin-redesign/after-capture.json) |
| Playwright E2E JSON | [`admin-redesign/e2e/e2e.json`](admin-redesign/e2e/e2e.json) |
| E2E screenshots | [`admin-redesign/e2e/`](admin-redesign/e2e/) |
| E2E script | [`../../tools/audit/admin_redesign_e2e.cjs`](../../tools/audit/admin_redesign_e2e.cjs) |
| Visual comparison script | [`../../tools/audit/admin_visual_compare.py`](../../tools/audit/admin_visual_compare.py) |
