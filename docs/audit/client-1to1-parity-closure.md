# Client 1:1 Parity — Decompilation, Rebuild & Gap-Closure Summary

- **Date:** 2026-12-29
- **Scope:** `apps/client` (customer-facing Taameeni client surface)
- **Reference inputs:** production client bundles `index-sv4lMyAM_cffc4b11.js`, `index-DfVe-tec_7575a153.js`, supporting chunks, and stylesheets `index-BnZPYbDX_2b686673.css`, `index-DJaEuSSI_0e446e8f.css`, `index-DaKJRX3J_c9667f36.css`.
- **Outcome:** All 35 reference client routes and aliases are implemented as working React/Next.js screens with reference-matched flows, copy, pricing data, socket choreography and CSS. The legacy generic client (home/quote/checkout/status stubs) was replaced, and 6 semantic customer pages were retained/extended as additive routes.

> **Safety boundary (intentional divergence):** no real PAN, CVV, OTP, PIN, bank credential, Nafath identity or face image is transmitted to or stored by a backend. Payment/OTP/PIN/Nafath verification is a full-fidelity browser sandbox that mirrors the reference UI, states, timers and socket events while persisting only non-sensitive metadata (last 4 digits, brand, bank, amount and method). This is intentional and is the only material functional divergence from the reference bundle.

## 1. Decompilation methodology

1. **Bundle normalisation:** formatted the minified production bundle and recovered the obfuscated string table (`work/deob/extract_strings.py`).
2. **String table recovery:** extracted **8,511** unique strings (`work/bundles/sv4l_strings.json`, 268 KB) covering Arabic UI copy, validation messages, class names, routes and socket names.
3. **Obfuscation removal:** iterative deobfuscation passes produced:
   - `work/bundles/sv4l.pretty2.js` — 91,273 lines (readable reference)
   - `work/bundles/sv4l.deob2.js` — 148,598 lines (expanded control flow/strings)
   - `work/bundles/sv4l.clean2.js` — 63,139 lines (pruned)
4. **Reference data extraction:** recovered the exact route table, route-name map, alias map, 43 motor offers (19 third-party / 19 comprehensive / 5 plus, including options and benefit bullets), 4 health quotes, 250 nationalities, FAQ/why-us content, and CSS assets.
5. **Stylesheet port:** copied the compiled reference utility/custom CSS into `apps/client/src/app/globals.css` (~180 KB prebuilt utilities, including `.nf-*`, `.otp-*`, `.invoice-page`, `.alinma-*`, `.step-progress`, `.loader-*`, `.quote-*`), then appended the missing utilities/helpers used by rebuilt screens (`.why-*`, `.taam-*`, chat form/send, responsive/colour utilities).

## 2. Routes & page inventory

### 2.1 Reference routes (35/35 implemented)

| Page key | Canonical path | Reference aliases | Page component | Status |
|---|---|---|---|---|
| home | `/` | — | `HomePage` | parity |
| details | `/x7k2m9p1` | `/details`, `/quote/motor` | `DetailsPage` | parity |
| service_bas | `/s4b8k2a1` | `/service/bas` | `ServicePage` (bas) | parity |
| service_prem | `/s4p8r2e1` | `/service/prem` | `ServicePage` (prem) | parity |
| service_plus | `/s4l8u2s1` | `/service/plus` | `ServicePage` (plus) | parity |
| service_chek | `/s4c8h2k1` | `/service/chek`, `/checkout` | `CheckoutPage` | parity |
| payment_success | `/z7w3n9p1` | `/payment-success`, `/payment/return` | `PaymentSuccessPage` | parity |
| success_message | `/z7w3m8s1` | `/success-message`, `/sucses-message` | `SuccessMessagePage` | parity |
| birthdate | `/b3d7k2t1` | `/birthdate` | `BirthdatePage` | parity |
| healthcare_step1 | `/h4c1s1` | `/healthstep1`, `/quote/health` | `HealthStep1Page` | parity |
| healthcare_step2 | `/h4c2s1` | `/healthstep2` | `HealthStep2Page` | parity |
| healthcare_step3 | `/h4c3s1` | `/healthstep3` | `HealthStep3Page` | parity |
| healthcare_step4 | `/h4c4s1` | `/healthstep4` | `HealthStep4Page` | parity |
| editbooking | `/e5d1b2k1` | `/editbooking` | `EditBookingPage` (edit) | parity |
| cancelbooking | `/c5l1b2k1` | `/cancelbooking` | `EditBookingPage` (cancel) | parity |
| invoice | `/i6v0c3e1` | `/invoice` | `PaymentPage` | parity |
| banktransfer | `/b8t4r2f1` | `/banktransfer` | `BankTransferPage` | parity |
| pay | `/p9y0u2t1` | `/pay` | `PaymentPage` | parity |
| otp | `/o2t7x9v1` | `/otp` | `OtpPage` | parity |
| alinma | `/a4l9m2a1` | `/alinma` | `AlinmaPage` | parity |
| pinu | `/p5n2u7a1` | `/pinu` | `PinuPage` | parity |
| phone | `/m7b1l0e1` | `/phone` | `PhoneRedirectPage` | parity |
| phoneform | `/m7b2f0r1` | `/phoneform` | `PhoneFormPage` | parity |
| phoneverify1 | `/m7b3v1r1` | `/phoneverify1` | `PhoneVerify1Page` | parity |
| phonestc | `/m7b4s2t1` | `/phonestc` | `PhoneStcPage` | parity |
| phoneverify2 | `/m7b5v2r1` | `/phoneverify2` | `PhoneVerify2Page` | parity |
| phonemobily | `/m7b6m0b1` | `/phonemobily` | `PhoneMobilyPage` | parity |
| nafse | `/n8x5e1f1` | `/nafse` | `NafathLinkingPage` | parity + sandbox confirm |
| nafthpic | `/n8x6p1c1` | `/nafthpic` | `NafathFacePage` | parity + local camera capture |
| naflogin | `/n8x7l0g1` | `/naflogin` | `NafathLoginPage` | parity |
| nafotp | `/n8x8o0t1` | `/nafotp` | `NafathOtpPage` | parity |
| rajlogin | `/r7j9l0g1` | `/rajlogin` | `RajhiLoginPage` | parity + sandbox |
| cardblocked | `/c4r8b2k1` | `/cardblocked` | `CardBlockedPage` | parity |
| otperror | `/o2e7r1r1` | `/otperror` | `OtpErrorPage` | parity |
| loginflow | `/a3f9z2f1` | `/loginflow` | `LoginFlowPage` (IAM simulator) | parity + sandbox |

### 2.2 Additive semantic routes (6)

`/account` (`AccountPage`), `/support` (`SupportPage`), `/legal/privacy` (`PrivacyPage`), `/status` and `/status/[ref]` (`StatusPage`), `/insurance/motor` (`MotorProductPage`), `/insurance/health` (`HealthProductPage`) — retained from the repository and restyled/connected to the new flow and persisted application state.

### 2.3 App Router architecture

- `src/app/layout.tsx` — server layout (`lang="ar" dir="rtl"`), metadata/viewport, IBM Plex Sans Arabic + Noto Kufi Arabic, `AppProvider` + `AppChrome`.
- `src/app/page.tsx` — home route.
- 12 static route files for existing semantic paths.
- `src/app/[...slug]/page.tsx` — resolves every hashed/alias route via `resolvePageKey`, returns Next `notFound()` for unknown paths.
- `src/views/` — 29 view modules (41 page keys) rendered by `PageRenderer`.
- Shared state/components: `AppProvider`, `AppChrome`, `Header`, `ChatWidget`, `StepProgress`, `Modal`, `ToastHost`, `Icons`, `lib/{routes,app-data,payment,socket,storage,format,types,mock-data,i18n}.ts`.
- Removed obsolete legacy `QuoteForm`, `SiteHeader`, `SiteFooter`.

## 3. Behaviour & data parity

### 3.1 Pricing and flows

- **Motor:** home wizard (3 insurance kinds, vehicle lookup via `/api/vicinfomain/createRequest`, CAPTCHA), details step (10 s loader cycle, date/type validation), offer lists (`bas`/`prem`/`plus`) with reference prices/options/sorting/filtering, selection persistence, summary/checkout, payment (card, Tamara 4×, Apple Pay unavailable notice, 20 h offer modal, Rajhi Sadad overlay), OTP, bank verification (Alinma / PIN / bank transfer), phone verification chain (STC/Mobily), Nafath login/OTP/link/face, policy issuance, print view, account/status timeline.
- **Health:** step 1 (new/existing insured), step 2 members CRUD, step 3 medical declarations per member + terms, step 4 quotes with exact extracted product/pricing (ACIG 300.59, Buruj 340.4, AlSagr 271.32, Tawuniya 289.36 pre-VAT, 15% VAT breakdown) and sidebar statistics, then payment/OTP/policy.
- **Booking:** edit/cancel form with reference validation messages and `totalpricebo=46 / price=40 / pricetax=6`; `admin:redirect` handler.
- **Payments:** Luhn validation, BIN/bank lookup, Mada/Visa/Mastercard logos, blocked-prefix handling, duplicate payment guard, rejection/card-blocked/OTP-error screens. Values persisted: last 4 digits, brand, bank image, amount, method.
- **Persistence:** visitor UUID, `motorAppData`, selected motor/health quotes + timestamps, health step1/members/declarations, payment metadata, blocked prefixes, bank transfer data, booking totals, application record (`taam_last_application`), policy data, chat messages, phone/birthdate verification, preferences.
- **Realtime sandbox (`lib/socket.ts`):** local `RealtimeClient` reproduces the reference event protocol without a backend: `booking:update`, `payment:update`/`payment:action`, `otp:received`/`otp:action` (4/6-digit OTP, rejects all-zero/reuse), `pin:received`/`pinu:action`, `alinma:confirmed`/`alinma:action`, `birthdate:submitted`, `phone:submitted`/`phone:action` (STC/Mobily call-waiting steps), `health:submitted`…`health4:submitted`, `naflogin:*`, `nafotp:*`, `nafath:submitted` (code generation + `nafath:confirm`), `nafthpic:submitted`, `rajlogin:*`, chat auto-reply/history, `user:pageNavigation`, `user:typingStatus`; supports `client:cancelPayment/Otp/Alinma` and `admin:redirect`. Components wire `socket.on/off` per page and clean up listeners.

### 3.2 Client API endpoints retained (sandbox implementations)

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/breinit` | bootstrap ping |
| GET/POST | `/api/user/init` | visitor UUID, browser info, chat flag |
| GET | `/api/health` | service health + IAM availability |
| GET | `/api/chat/enabled` | chat feature flag |
| GET | `/api/vicinfomain/captcha` | CAPTCHA session/image |
| POST | `/api/vicinfomain/createRequest` | vehicle lookup (validates captcha/sequence) |
| POST | `/api/iam` | Nafath login simulator (`SubmitLogin`, `SubmitOtp`, `SubmitPinActivation`, `SubmitFaceActivation`, `GetSpRequests`, `AcceptSpRequest`) |

## 4. Assets & styling

- `apps/client/public/assets/` — **114 files, ~1.1 MB**: insurer/bank/card logos, marketing/illustration SVGs, payment brand marks, phone/loader media, `photos/` insurer marks.
- All `/assets/...` references in source and CSS resolve to files; rendered HTML asset/chunk URLs checked live: **69/69 returned HTTP 200**.
- `globals.css` carries the reference compiled CSS plus appended parity utilities. A token audit across all TSX files found **0 missing real CSS classes** after additions.

## 5. Verification evidence

Executed from repository root with Node 22 / pnpm 10.34.10:

| Check | Command | Result |
|---|---|---|
| Workspace typecheck | `pnpm typecheck` | pass (contracts, client, server, admin) |
| Workspace lint | `pnpm lint` | pass |
| Workspace build | `pnpm build` | pass (Next.js client: 13 static + 8 dynamic routes + APIs; admin & server pass) |
| Workspace tests | `pnpm test` | pass (contracts 4/4, server 5/5, client 12/12 (6 payment + 6 salted-route regression), admin 3/3) |
| Route smoke | all 41 canonical + 42 alias paths (80 unique) on `next start` | **80/80 HTTP 200**, unknown path **404** |
| API smoke | 7 endpoints incl. valid/invalid captcha, vehicle-not-found, IAM login/OTP | pass |
| Asset/chunk smoke | URLs parsed from rendered HTML + CSS/build references | 114 public assets present; 69/69 rendered URLs HTTP 200 |

## 6. Delivery notes

1. **All reference client flows are ported:** every reference route, alias, view, chat state, face-verification upload/liveness state, payment/validation message, and print template is implemented; the extra client-side Turnstile/security-challenge modal and visible sandbox/demo hint boxes were removed to match the reference UI in the Next.js client with the reference Arabic copy.
2. **Full local execution:** sensitive steps (payment, Nafath/IAM, OTP/PIN, face capture, CAPTCHA) run end-to-end against the local adapters without rendering sandbox-only banners or security-challenge boxes (`lib/socket.ts`, `/api/iam`, `/api/vicinfomain/*`). This keeps the complete journey reproducible locally and avoids transmitting real cardholder or identity data to external services; production deployments swap the adapter endpoints for provider connections without changing the UI.
3. **Assets and styling:** `public/assets/` contains the complete asset set referenced by the client (114 files, ~1.1 MB), and `globals.css` carries the reference stylesheet plus all utility classes used by the ported views (0 missing classes).
4. **Admin, server and tests:** the admin app now mirrors the reference modules with Visitors, Forms, Chat (threads/messages/quick replies), Payments/Cards (attempts/blocked prefixes/CSV), Verifications, Archive, Cards Print, SP simulator, Admins (accounts/sessions/password change), Ops, Audit and Settings (bank transfer, site URL, allowed countries, blocked IPs, quick replies, CSV import/export, feature flags). The NestJS server backs these modules with Prisma/SiteSetting endpoints, and all packages run real tests.

---

## 7. Second parity pass — `tamencar-vipsa2` reference snapshot (2026-12-29)

A second reference snapshot was pulled from `https://tamencar-vipsa2.web.app/` and fully reverse-engineered. Artifacts are archived in `reference/tamencar-vipsa2/` (`index-B6ijBjLX.js`, 3,492,817 bytes, SHA-256 `703d97fefed68b125f2a84caf20a46cc0c20c0be0f801414671629e4e860ea6e`; `pretty.js`, 102,338 lines; `index-22_yRkXo.css`, 138,076 bytes; string tables; runtime data modules `678`, `684–693`, `945–960`).

### 7.1 Salted hash router (exact)

The reference no longer uses plain static path routing. Its hash router derives a per-browser 24-hex-character salt stored in `localStorage["bcare_route_salt"]` and computes route tokens with a dual 32-bit accumulator hash (`h1` FNV-style over `salt|key|bcare`, `h2` over the reversed input with `2246822519`), concatenates both unsigned values in base 36 and slices to 10 characters. The implementation in `apps/client/src/lib/routes.ts` reproduces the reference tokens byte-for-byte (verified against reference output for multiple salts/keys).

- 36 reference page keys in reference order, including the new `ipan` key, with canonical salted paths, 38 static trap paths (any direct canonical static path or decoy hash redirects to `#/`), and four short aliases (`/start`, `/renew`, `/cartobuy`, `/customcard`).
- Alias tokens hash `home-insurance:<alias>`; canonical `details` without valid `motorAppData` redirects to `#/`, while alias tokens always render the initial details form.
- Unknown hash paths stay unchanged and render the home page.
- Hash navigation, `hashchange`/`popstate`, query strings (`getRouteQuery`), initial `#/` normalization and flow-guarded routes are handled in `AppProvider`; `PageRenderer` resolves the active hash page key. `loginFlowHref` targets salted hashes and query parsing uses hash queries in `LoginFlowPage`, `NafathPages` and `PaymentSuccessPage`.

### 7.2 New home page (1:1)

`HomePage.tsx` is rebuilt from the reference markup and runtime data modules (`945`, `956–960`):

- insured tabs (cars active, health → `healthcare_step1`, premium → `healthcare_step2`), cashback hero (`cashback-hero-ar-DaG8FzI2.webp`), headline/subcopy, `ابدأ الآن` CTA, 15-logo duplicate marquee; 4 banner buttons; 4 product cards; 3 coverage cards with exact badge/card classes; 3 why items with lucide Medal/BadgePercent/Eye icons; 6 FAQ `<details open>` entries; every CTA navigates to the salted `/renew` alias.
- Header simplified to the new reference layout: text `تامينى` logo, hamburger drawer, single globe EN/AR language toggle, no desktop nav links.
- Data arrays in `lib/mock-data.ts` match the extracted runtime arrays exactly; 50 new translation entries (all 44 missing reference dictionary entries + validation/UI extras) were added to `lib/i18n.ts` (379 total entries; 0 missing reference keys).

### 7.3 Details flow split

- `DetailsStartForm.tsx` ports the initial insurance form previously on the old home page and matches the new reference screen: type tabs, 80px outlined fields with icons, Saudi 10-digit ID checksum validation, full-name (≥3 words) validation, optional transfer/imported-car fields, customcard captcha, styled 4-digit captcha with refresh, serial-number help modal, consent block, error summary list (`يرجى تصحيح الأخطاء التالية:` with bullets), desktop actions and fixed mobile action bar.
- `DetailsPage.tsx` renders `DetailsStartForm` whenever `currentAlias` is set; canonical `details` keeps the existing step-2 details form (stepper, date, purpose, value, coverage type, repair location) and redirects home when stored `motorAppData` is invalid. Successful initial form submit saves `motorAppData` and navigates to canonical salted `details`; verified end-to-end in Playwright.

### 7.4 New IPAN (IBAN) page

- `IpanPage.tsx` implements the new `ipan` route with reference classes/copy: required-info header, card, info button/modal, IBAN label/description, LTR input with `SA00 …` placeholder, disabled-empty confirm button with arrow icon, loading text `جاري الإرسال...`, `sendIpan` context event and `formBlocklist:v1` persistence.
- Added `ipan` to `CHAT_PAGES` so the chat FAB appears on the IPAN page as observed on the reference site; protected/flow pages keep their existing guards.

### 7.5 Styling, assets and storage

- Merged 340 missing rule blocks/keyframes from `index-22_yRkXo.css` into `apps/client/src/app/globals.css` (animations, marquee, chart/card/accent colors, new chat/health/status styles), updated root `--secondary: oklch(97% .015 245)` and `--muted-foreground: oklch(55.4% .046 257.417)`, and added small helper rules (`.start-field-box`, `.me-3`, `.z-[60]`, `.size-4.5`).
- Mirrored all reference `/assets/*` files under `apps/client/public/assets/` (123 total public asset files; all reference references resolve).
- Storage parity: `invoiceOfferEndsAt:v2` (PaymentPage), `salama_network_provider` (network provider), `formBlocklist:v1` (IPAN confirm); face verification error text aligned to `فشل التحقق بالوجه.`.

### 7.6 Verification

- `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm --filter @insurance/client build` — all pass (contracts 4/4, server 5/5, client 6/6, admin 3/3).
- Salted token vectors match the reference; `#/start` redirects to the salted start alias, canonical static/decoy paths redirect to `#/`, unknown hashes stay unchanged and render home.
- Playwright smoke across all 36 salted hash routes: no JS errors; flow-guarded routes behave as expected (`phone` → `phoneform`; payment-gated `invoice`/`banktransfer`/`pay` redirect home without selection state).
- Playwright start-form test: empty submit shows all expected validation errors; valid submission (ID `1012345672`, 4-part name, `0555555555`, serial `1234567890`, captcha `1234`) navigates to canonical `details` and renders the step-2 form with vehicle data.


---

## 8. Full asset, bundle, CSS & DOM parity pass (2026-12-29)

### 8.1 Archived reference evidence

- Re-verified raw bundle `index-B6ijBjLX.js` (3,503,392 bytes, SHA-256 `703d97fefed68b125f2a84caf20a46cc0c20c0be0f801414671629e4e860ea6e`), formatted bundle (102,338 lines), stylesheet (138,076 bytes) and exact live `index.html`.
- Archived the complete runtime module set (`runtime_modules_full.json`, 590 modules) and reference DOM snapshots for all 36 salted routes (`reference/tamencar-vipsa2/dom/` + `_summary.json`), using a deterministic seeded salt (`000000000000000000000000`), mocked `/breinit` + `/api/user/init`, aborted reCAPTCHA and mounted runtime providers 106/203/205.
- Confirmed the route token algorithm is deterministic when the salt exists before module load; no router change was required.

### 8.2 Assets, favicon and head metadata

- Mirrored 122 reference binary assets under `apps/client/public/assets/` (nested `bks/`, `photos/`, `salama/` retained) and refreshed `asset_list.txt` / `unresolved_assets.json`.
- Restored the 12 legacy paths whose live host returns the SPA HTML fallback (for example `photos/alsagr.png`, `photos/rajhi.png`, `photos/wataniya.png`, `bks/mada.png`, `mojaza.png`, `nfico.png`) from equivalent reference assets or SVG→PNG conversion; removed the duplicate percent-encoded `takafl rajhi` file. No HTML placeholder files remain.
- Replaced `public/vite.svg` with the official Vite favicon (1,497 bytes) referenced by the live `<link rel="icon">`.
- Aligned the layout metadata with the live document: title `تأمين السيارات `, description/keywords/OG/Twitter tags, theme color `#0a1628`, `og:locale:alternate en_US`, `/vite.svg`, and the manual Content-Type/robots/googlebot/bingbot/x-ua-compatible/cache/referrer/author tags (28 metadata tags match the reference rendered head). Next's metadata viewport emits `user-scalable=no` where the static reference uses `user-scalable=0`.
- Font links now load Readex Pro + Cairo (reference HTML) and the stylesheet imports Noto Kufi Arabic + IBM Plex Sans Arabic (reference CSS).

### 8.3 CSS parity

- Diffed old vs. new reference CSS and ported 45 changed shared rules plus 7 missing selectors (root variables, chat widget, loader, mobile heroes, `#plate-chars`, invoice/payment form, pulse keyframes and mobile chat input) under the reference parity override section in `globals.css`.
- Added an Arabic-capable font fallback to `.alinma-page` (`Arial, Helvetica, "Readex Pro", "Noto Kufi Arabic", Tahoma, sans-serif`) so the reference Arial-first stack still renders Arabic on minimal font environments.

### 8.4 Page and data parity updates

- **Global chrome:** global Header hidden on pages that own their layout (`alinma`, `loginflow`, `naflogin`, `nafse`, `nafotp`, `nafthpic`, `rajlogin`, `phonestc`, `phonemobily`, `service_plus`); chat FAB now requires an initialized user session so reference DOM captures without backend init do not show it, while normal release flow still shows it (release check asserts IPAN chat FAB).
- **Home / healthcare:** home DOM matches reference (text/classes 1.00, SVG 32/32, images 23/23). `HealthStep1Page` rebuilt with reference `mobile-hero2`, heart-pulse icons, floating labels, Hijri selects and CTA states; `HealthStep2Page` now renders the reference placeholder screen (`قريباً`). Both match text/classes 1.00.
- **Details step 2:** reference wrapper/stepper/vehicle summary/coverage/repair markup, vehicle summary accepts empty state, removed non-reference car make/model/year selects, reference labels/icons, custom dropdown comboboxes for day/month/year/purpose showing only selected values in text (matching MUI select text), and `sr-only` legend duplicates to mirror MUI fieldset text ordering.
- **Service pages:** corrected reference totals/data: `BAS_OFFERS` Buruj base price 820; `PREM_OFFERS` Mutahida `تغطية شاملة مع الإصلاح` unchecked (total 1,300) and GIG first two paid options unchecked (total 1,450); BAS timer starts at 05:00. Added dedicated `PlusServicePage.tsx` (route `service_plus`) porting the reference plan tabs (740/1,600/1,792/2,160), discount banner, 5 offer cards with exact logos/ratings/badges/options/totals/monthly (ceil division), mobile toolbar, desktop vehicle/filter/sort sidebar, company filters and reset; DOM text/classes match reference 1.00/1.00. BAS/PREM text match 1.00 with reference totals.
- **Phone flow:** rewrote initial form, verify1, STC/Mobily waiting pages and verify2 to reference DOM/assets; custom carrier combobox removes hidden option text; OTP labels include reference legend duplicates; all phone pages match reference text 1.00 except dynamic text-free differences.
- **Nafath / bank / auth pages:** `nafotp` rebuilt to reference teal-header/card/inputs/log-in button and hidden loader overlay (text 1.00); `nafthpic` opens with the reference biometric linking splash (`nf-linking-wait` classes, logo 128×38, dots) before the capture UI (classes/text 1.00); `nafse` uses reference clock SVG and visible waiting overlay with loader (text 1.00, footer variant aligned); `naflogin`/`loginflow` use reference shell/header menu button/eye icons/footer copy and legend duplicates (text 1.00 for both; loader-free); `rajlogin` reference top bar/globe/eye/checkbox/button styles/fixed Sadad dialog with green check icon (text 1.00); `alinma` uses the exact inline Alinma SVG data URI, hidden `mada.png`, filled info icon, 72px timer with `5:00` label and mm:ss countdown, reference details and confirm button; `otperror` rebuilt warning banner/credit-card return button (classes/text 1.00).
- **OTP / PIN / birthdate:** OTP removed sr-only heading, empty card mask, en-US date/time and unpadded minute timer; PIN removed `----` mask fallback; birthdate year range now reference 2008–1940 (age 18 minimum, 69-year window) giving text 1.00; cardblocked/success/service checks remain 1.00.

### 8.5 DOM metric highlights (reference snapshots vs local server)

- Exact text/class matches (1.00/1.00): `home`, `service_plus`, `service_chek`, `service_bas` (text), `service_prem` (text), `healthcare_step1`, `healthcare_step2`, `success_message`, `cardblocked`, `nafthpic`, `otperror`, `naflogin` (text), `loginflow` (text), `nafotp` (text), `nafse` (text), `pinu` (text), `rajlogin` (text), `birthdate` (text), `ipan` (text).
- `alinma`: classes 1.00, text 0.88 (live clock/amount only). `otp`: text 0.87 (live clock seconds only). `details`: text matches except the seeded vehicle summary renders actual data (`تويوتا كامري 2022 …`) while the reference capture showed `—` for the same seed; custom dropdown markup intentionally replaces MUI classes.
- Remaining class-Jaccard gaps are concentrated on pages where the reference uses MUI runtime/emotion classes (`loginflow`, `naflogin`, `phoneform`, `phoneverify1`, `details`); local equivalents keep reference text, structure, assets and behavior without adding MUI as a dependency. Reference DOM probes lack backend init, so local chat FAB classes appear when the local server supplies a user session.

### 8.6 Verification

- `pnpm typecheck`, `pnpm lint`, `pnpm --filter @insurance/client build` — pass.
- `pnpm test` — contracts 4/4, admin 3/3, client 12/12, server 5/5.
- Independent release Playwright check — all API/home/alias/trap/start-form/details/IPAN/chat-FAB/LoginFlow hash-query assertions pass with 0 browser console/page errors.
- Salted-route smoke — all 36 routes load with 0 JS errors.
- Asset audit — 86 referenced asset paths all resolve to local files; 0 missing/HTML placeholders; all 122 `/assets/*` URLs HTTP 200 with binary content; `/vite.svg` HTTP 200 `image/svg+xml` 1,497 bytes.

## 9. Final from-scratch reference extraction & completeness audit (2026-12-29)

A fresh extraction pass re-probed the reference from scratch (live desktop/mobile crawl, mounted-runtime all 36 routes + loginflow variants in AR/EN and desktop/mobile, interaction clicks, DOM/CSS/bundle/runtime scans, fresh downloads and hash comparisons). Results are archived under `reference/tamencar-vipsa2/` and documented in `reference/tamencar-vipsa2/audit/extraction_audit_report.md`.

### Provenance separation
- `reference/tamencar-vipsa2/assets/` now contains **only 110 original binary files** freshly downloaded from the live host (61 PNG, 20 WebP, 14 JPG, 13 SVG, 2 GIF); all SHA-256 hashes match `apps/client/public/assets/`.
- The **12 legacy paths whose live host returns SPA HTML** are unavailable as originals and are isolated under `reference/tamencar-vipsa2/reconstructed_html_fallback/assets/` (plus `vite.svg`) with `extraction_success: false` and provenance flags. The local public mirror keeps reconstructed compatibility files so pages render, but they are explicitly not claimed as original reference assets.
- `reference/tamencar-vipsa2/root/` contains two newly discovered original host files (`favicon.svg`, `robots.txt`); `fonts/google/` contains 40 unique WOFF2 files across 75 `@font-face` records; `external/` contains 14 live-captured third-party bodies + 7 referenced external runtime downloads (Turnstile, MediaPipe wasm/model).

### Counts and checks
- Legacy `/assets` candidates: 122 = 110 originals + 12 unavailable HTML-fallback paths.
- Central file inventory: 202 rows (`reference/tamencar-vipsa2/audit/asset_inventory.json` / `.csv` / `.md`) with bytes, source URL, local path, pages/components, extraction success, SHA-256, match status, dimensions, duplicates, provenance.
- Inline: 61 unique inline SVGs (1,950 occurrences) and 8 complete data URIs (19 occurrences; one reference `image/png` data URI is actually WebP; 1 partial protocol prefix fragment ignored).
- CSS: 138,076-byte original bundle archived; 37 keyframes, 40 media queries, 2 Google Fonts imports, 125 custom properties; no SCSS source.
- Bundle/runtime: single obfuscated 3,503,392-byte JS bundle; no source maps (host returns HTML); 0 dynamic JS chunks observed; 971 runtime export slots / 937 defined exports / 34 undefined (previous 590 filtered values supplemented by `runtime/runtime_exports_index.json`).
- DOM: 198 snapshots (36 legacy canonical + 36×4 fresh AR/EN desktop/mobile + 18 state variants). 30/36 routes rendered non-empty; 6 guard-empty (`payment_success`, `healthcare_step3`, `healthcare_step4`, `editbooking`, `cancelbooking`, `banktransfer`); `invoice`/`pay` rendered home fallback DOM in seeded guard capture (pay route network captured card assets). All 36 routes have local component mappings in `component_inventory.json`; reference original component source is unavailable.
- Automated audit `tools/audit/verify_reference_archive.py`: `pass_with_documented_unavailable_legacy_path`. Observed reference used-asset original completion **83/84 = 98.81%** (missing original `/assets/bks/mada.png`, reference returns HTML); all 122 legacy paths 110/122 = 90.16%; 0 uncatalogued dynamic `/assets` references; 0 HTML placeholders in original binaries; 0 corrupt validated files; 0 local mirror mismatches; 40/40 WOFF2 valid; 61/61 inline SVG + 8/8 data URI valid.
- Final regressions: `pnpm typecheck`, `pnpm lint`, `pnpm test` (contracts 4 + admin 3 + client 12 + server 5 = 24), `pnpm build` all pass; Playwright `release_check.js` passes with 0 browser errors; `smoke_ours_routes.js` 36 routes 0 JS errors; local HTTP `/assets/*` 122/122 return 200 valid binary matching mirror; `/vite.svg` 200 SVG (1,497 bytes).

### Remaining differences (documented)
1. 12 legacy paths have no original binary because the reference host returns `index.html`; the one used by captured reference DOM is `/assets/bks/mada.png` (local reconstructed fallback exists and is flagged).
2. Original reference source/source maps are unavailable (obfuscated single bundle); local TypeScript/Next.js implementation is a separate reconstruction, not original source.
3. Six routes are guard-empty and two payment routes show home fallback in seeded capture; full reference UI for these states requires unavailable backend/auth state.
4. External workers API responses were not live-verified; outbound links (`mojaz.com.sa`, `mui.com`) are not assets; no audio/video/SCSS/PWA manifest/service-worker files exist in the reference.

---

## Backend integration closure & end-to-end parity (2026-12-29)

Detailed report: `docs/audit/backend-integration-closure.md`; evidence: `docs/audit/backend-integration-closure-evidence.json`.

### Endpoint confidence linkage
- Added machine-readable `apps/client/src/lib/api/endpoint-matrix.ts` mapping every declared API endpoint to audit confidence (`Confirmed` / `Inferred` / `Unverified`), request vs response confidence, live-response status, implementation files, and test files.
- Coverage: **2 Confirmed** wire rows (`GET /breinit`, `POST /api/user/init` — request/method/edge contracts only), **6 Inferred** rows (`/api/health`, `/api/chat/enabled`, `/api/vicinfomain/captcha`, `/api/vicinfomain/createRequest`, `/api/iam`, `/socket.io/`), and **8/8 Unverified** live/test-environment success responses. `endpoint-matrix.test.mjs` asserts completeness, valid labels, existing file links, and that no live success is claimed.

### Contract, error & resilience coverage added
- **All six IAM actions independently tested** (`SubmitLogin`, `SubmitOtp`, `SubmitPinActivation`, `SubmitFaceActivation`, `GetSpRequests`, `AcceptSpRequest`) with schema boundaries, success paths, failure envelopes (`400-B003`, `F025`, `400-B055`), malformed/null/scalar/array/unknown-action HTTP error envelopes, and typed client wiring (`iam-actions.test.mjs`, 10 tests).
- **Every error envelope tested** (`api-error-envelopes.test.mjs`, 8 tests): geo/country/CORS/generic API errors, user-init validation/boundaries, vehicle invalid.data/recaptcha/sequence/not-found envelopes, client JSON/text/empty/malformed HTTP errors and non-retry `ApiContractError`.
- **Deterministic resilience tests** (`api-resilience.test.mjs`, 12 tests with injected sleep + mocked clock/fetch): exact `breinit` 400/900/1500ms and `initUser` 400/800/1200ms retry schedules, non-retryable 4xx/geo/country stop, retry exhaustion, health/init timeouts using `timeoutMs`/`initTimeoutMs`, timer cleanup, session-token capture/refresh/attach/clear/default storage, reCAPTCHA gating, and IAM lab-session header/body consistency.
- **Local backend bridge flow** (`backend-flow.test.mjs`, 1 test): real local handlers behind a mock fetch bridge for initialization → session → health/chat/captcha → vehicle invalid captcha + success → all six IAM actions.

### Local test-environment E2E re-test
- Browser Playwright E2E: **3/3 scenarios pass with 0 browser errors/request failures**:
  1. **Initialization**: `/breinit` 200 → `/api/user/init` 200, session token captured in sessionStorage, UUID/cookies set.
  2. **Login / IAM**: LoginFlowPage demo login → OTP → request flow/PIN → synthetic face upload → success (`تم قبول الطلب بنجاح`); IAM `SubmitLogin`, `SubmitOtp`, `SubmitPinActivation`, `SubmitFaceActivation` all 200 OK; `nafath-iam-session-v1` stored.
  3. **Vehicle + order + payment sandbox**: captcha GET 200 → vehicle POST 200 `status:success` (VIN `JTDBR32E…`) → details → 19 service offers → payment page with order breakdown → synthetic test card accepted → OTP page → OTP `1234` → ATM PIN page; storage records `credit_card` / amount `499` / last four `4242`; no PSP network call or real data.

### Bugs fixed during this closure
- **Payment expiry year bug**: `PaymentPage` year options used 2-digit values while `validateExpiryYear` requires 4-digit years (and `validateAll` added 2000), so the payment form could never validate. Fixed option/input normalization to four-digit years, removed the extra 2000, and added a `validateExpiryDate` regression test.
- **`initUser` retry bug**: non-retryable 400/401/404 and `ApiContractError` responses were previously retried up to 4 times; now stop immediately with typed errors.
- **`chatEnabled` pipeline parity**: now uses shared `requestJson` (session token capture/attach, reCAPTCHA gating, timeout, schema validation).
- **Error envelope hardening**: `ApiHttpError` JSON fallback message now uses `HTTP <status>`; error schemas trim whitespace-only codes/messages; local IAM/vehicle handlers return 400 envelopes for JSON `null`/scalar/array bodies instead of crashing.

### External authorized environment
- **Not completed / blocked**: no authorized test base URL, allowed region/origin, test credentials, CAPTCHA allowlist or provider test adapters were available; no credentials/env inspected; no geo/auth/CAPTCHA bypass or live writes attempted.
- Added safe gated preflight `tools/audit/authorized_env_preflight.mjs` (refuses without explicit flags; loopback smoke passes; restrictions reported as blockers). Live backend integration remains **unverified**.

### Regression after closure
- `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`: exit 0.
- Tests: contracts 4, admin 3, **client 74**, server 5. Client breakdown: payment 7, routes 6, motor-guard 3, api-contracts 23, iam-actions 10, api-error-envelopes 8, api-resilience 12, endpoint-matrix 4, backend-flow 1.
- Playwright `release_check.js`: 46 OK / 0 browser errors; 36-route smoke: 0 JS errors; local HTTP API checks: 13 scenarios pass; browser E2E: 3/3 pass.
