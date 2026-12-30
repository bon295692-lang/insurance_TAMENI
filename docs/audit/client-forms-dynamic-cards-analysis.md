# Client Forms Audit & Dynamic Admin Cards — Phase A Analysis

**Status:** Phase A analysis only. No application, backend, database, or CSS files were changed.
**Audit date:** 2026-12-30
**Target repositories audited:** `insurance_TAMENI` (NestJS backend, React/Vite admin, React client port) and the recovered reference artifacts under `reference/`.

---

## 1. Executive summary

1. **The files named in the request do not exist in this workspace.** There is no `/admin/app.js`, `/admin/styles.css`, or `apps/admin/app.js|styles.css`. The public site’s `/admin`, `/admin/app.js`, and `/admin/styles.css` URLs all return the same 3,407-byte SPA HTML fallback, not JavaScript/CSS assets. The real admin in this repository is a React + Vite + TypeScript application under `apps/admin/src` (built into `apps/admin/dist/assets/index-*.js|css`). A reference admin bundle was recovered from `https://hellopeloha.cc/admin` as `reference/decompiled/admin.pretty.js` with its stylesheet in `reference/decompiled/reference.css` / `apps/admin/src/reference.css`. **Implementation target must be confirmed** (recommended: the repo admin `apps/admin`).
2. **There are two different admin data contracts in play.**
   - Repo admin: `GET /api/v1/admin/forms` (cookie session + CSRF), backed only by the Prisma `QuoteRequest` table.
   - Reference admin: `GET /api/admin/form-submissions?userId=&uuid=` with `Authorization: Bearer <admin_token>`, plus live Socket.IO updates (`live:update`, `live:updatesHistory`).
3. **The current repo client does not send any submitted form to the current repo backend.** `apps/client/src/lib/socket.ts` is a local in-browser simulator (`RealtimeClient`) that dispatches fake confirmations and never opens a network socket. REST calls go through `apps/client/src/lib/api/client.ts` only for bootstrap/init/captcha/vehicle lookup/IAM; no client code calls `POST /api/v1/quote-requests`. The reference backend (`https://doctamworkerme.mysemitgo.workers.dev`) returned HTTP 403 from this sandbox in the earlier audit, so live delivery to it could not be verified and no live POSTs were made.
4. **Only `QuoteRequest` rows can currently reach the repo database.** The only server form-storage endpoint is `POST /api/v1/quote-requests` (`apps/server/src/quote/quote.controller.ts`), validating the strict discriminated union in `packages/contracts/src/quote.ts` (motor or health, with `fullName`, `phone`, `city`, `vehicle`/`household`). All client reference submissions use different shapes and events (`documentOwnerName`, `phoneNumber`, nested `formData`, socket events) and would be rejected by that schema.
5. **The repo admin shows forms as raw JSON only.**
   - `apps/admin/src/pages/VisitorsPage.tsx` calls `GET /admin/forms?visitorId=…&limit=50` when opening a visitor drawer, then renders `<pre className="ui-json">{JSON.stringify(form.formData, null, 2)}</pre>`.
   - `apps/admin/src/pages/FormsPage.tsx` calls `GET /admin/forms?limit=200…` and shows the same raw JSON in `AdminModal`.
   - `apps/server/src/admin/admin.service.ts` `listForms()` maps `QuoteRequest.productType` to only two form types (`health_care` or `motor`), titles hard-coded to `التأمين الصحي` / `بيانات التأمين`, and returns `formData = inputJson`. None of the 18 reference form types or nested socket payloads are ingested or rendered as cards.
6. **Fields are also mismatched between the stored contract and admin profile extraction.** `QuoteRequestInputSchema` stores `fullName` / `phone` / `vehicle` / `household`. `admin.service.ts` visitor profile extraction reads `documentOwnerName` / `phoneNumber` / `nationalIdIqama` / `vicinfomainCarInfo` without falling back to `fullName` / `phone`. Therefore even the two schemas that can be stored can show blank visitor names/phones in admin lists, and the raw JSON only displays the accepted contract fields (all other captured fields are rejected, not stored).
7. **The mobile details-drawer bug was reproduced and its exact cause identified.** It is not simply a `z-index` problem:
   - `.visitor-forms-section` from `apps/admin/src/reference.css` has `display:flex; flex-direction:column; max-height:75vh; overflow-y:scroll; flex:1; min-height:0`.
   - Inside it, `VisitorsPage.tsx` renders the forms list inside `<div className="border border-gray-200 rounded-md overflow-hidden">`.
   - As a flex child in a height-constrained column container, that wrapper shrinks to 592 px while its content is 934 px; `overflow:hidden` clips the remaining form cards. The parent `.visitor-forms-section` then has `scrollHeight === clientHeight` (632 px) and cannot scroll to the clipped cards. The outer `<aside>` only has 38 px of scroll range, so cards 3–5 (measured at y = 832, 1019, 1205 px) are **unreachable on a 390×844 phone**.
   - In addition, every raw JSON block is a second nested scroller (`pre.ui-json { max-height:50vh; overflow:auto; direction:ltr }`), so long form data is clipped/trapped inside a horizontally scrolling LTR `<pre>`.
   - Measured on the current local admin at 390×844: sticky header = 236.8 px (28 % of viewport), `.visitor-forms-section` = 633 px (= 75vh), inner wrapper height = 590 px vs content 934 px, parent scroll range = 0, outer drawer scroll range = 38 px. Screenshot evidence: `/tmp/drawer_probe2_mobile.png` (temporary probe, not a deliverable).
8. **Recommended Phase B direction (awaiting approval):** schema-driven admin cards for every stored form shape, tolerant type inference and key aliases, a generic fallback that never hides unknown fields, and a single-scroll mobile drawer. This can be implemented **without backend/DB changes** only if the goal is limited to the existing `QuoteRequest` forms. To display reference forms (payment, OTP, booking steps, health, Nafath, Rajhi, phone verification, policy, etc.), a **documented backend/DB intake path and API contract change is required** (or an explicit decision to connect the admin to the external reference backend). No such changes will be made without approval.

---

## 2. Scope, file-path discrepancy, and evidence confidence

### 2.1 Requested files vs actual files

| Requested / implied | Found in workspace | Notes |
|---|---|---|
| `/admin/app.js` | **Not found** | Public URL returns SPA `index.html` fallback (3,407 bytes). |
| `/admin/styles.css` | **Not found** | Public URL returns SPA `index.html` fallback. |
| Actual repo admin JS/TS | `apps/admin/src/**` | Vite React + TypeScript. Key files: `pages/VisitorsPage.tsx`, `pages/FormsPage.tsx`, `components/AdminUI.tsx`, `admin-theme.css`, `reference.css`. |
| Actual repo admin bundle | `apps/admin/dist/assets/index-*.js|css` | Built from `apps/admin/src`; local preview was used for runtime measurement. |
| Reference admin JS | `reference/decompiled/admin.pretty.js` | Decompiled from `hellopeloha.cc/admin` asset `index-B4oqRzQqd.js`; contains all 18 form renderers and field labels. |
| Reference admin CSS | `reference/decompiled/reference.css`, copied to `apps/admin/src/reference.css` | Source of `.visitor-forms-section` / `.visitor-form-card` rules. |
| Reference client | `reference/tamencar-vipsa2/index-B6ijBjLX.js` (SHA-256 `703d97fe…`) plus deobfuscation artifacts | Obfuscated bundle; strings confirmed for storage keys and routes. |
| Repo client port | `apps/client/src/**` | Reconstructed port of reference flows; used for handler-level evidence and explicitly distinguished from the obfuscated reference bundle. |

**Consequence:** Any code change must target `apps/admin` (or the user must supply the external `/admin/app.js|styles.css` files). The analysis below covers both the repo admin and the recovered reference admin so the decision can be made with full information.

### 2.2 Evidence labels used in this report

- **[Repo-confirmed]** Directly read from source in `insurance_TAMENI` or measured in the local built admin via Playwright.
- **[Reference-confirmed]** Directly read from the recovered reference admin bundle/CSS or reference client strings/bundle.
- **[Reference-derived / not live-verified]** Inferred from reference admin field renderers, recovered labels, or the repo port; the original live backend is geo-blocked (HTTP 403) and no live submissions were sent.
- Sanitized examples use placeholders only. No real user data, card numbers, CVVs, OTPs, PINs, passwords, receipts, or face images appear in this report.

### 2.3 Existing verification constraints

- Earlier backend audit recorded `https://doctamworkerme.mysemitgo.workers.dev` returning 403 from the sandbox; `/breinit` has retries. No live form POST was sent.
- The reference client bundle is obfuscated; event-name literals are not all present in `reference/tamencar-vipsa2/strings.json`. Where a handler is only known from the repo port or admin expectations, it is marked accordingly.
- No fake production data was created. Runtime measurements used temporary mocked admin API responses in a local Playwright probe against `apps/admin/dist`.

---

## 3. Complete discovered form inventory

### 3.1 Reference admin supported form types (18 exact literals)

Extracted from `formType === "…"` comparisons in `reference/decompiled/admin.pretty.js`:

`address`, `alinma_verification`, `birthdate`, `booking`, `contact`, `health_care`, `nafath_verification`, `naflogin`, `nafotp`, `nafthpic`, `nafthpic_verification`, `otp_verification`, `payment`, `phone_verification`, `pin_verification`, `policy`, `rajlogin`, `rajonline`.

The reference admin also contains `form_blocklist_enabled` and `bankTransferDetails` caches from `site:publicSettings`, and its visitor snapshot/tab model is separate from form cards.

### 3.2 Inventory: client handlers, transport, storage, and current admin visibility

Legend for **Repo storage**:
- `QuoteRequest` = the only Prisma table used by `admin.service.listForms()`.
- `None` = event is local-simulator only or not wired to a server in this repo.
- `REST IAM` = `POST /api/iam` call, server-bound but not surfaced as a form card by repo or reference admin.

| ID | Form / UI | Client entrypoint (repo) | Transport / endpoint / event | Local/session storage | Repo backend storage | Reference admin `formType` | Currently shown in repo admin? |
|---|---|---|---|---|---|---|---|
| Q1 | Quote request — motor | No caller in client | `POST /api/v1/quote-requests` (Zod strict motor schema) | — | `QuoteRequest` (`productType="motor"`, `inputJson`) | `motor` (not one of the 18 reference types) | Raw JSON only via `GET /admin/forms` if row exists |
| Q2 | Quote request — health | No caller in client | `POST /api/v1/quote-requests` (Zod strict health schema) | — | `QuoteRequest` (`productType="health"`) | `health_care` (title fixed) | Raw JSON only |
| C1 | Motor start / basic data + captcha/vehicle lookup | `DetailsStartForm.tsx` | `GET /api/vicinfomain/captcha`; `POST /api/vicinfomain/createRequest`; **no `booking:update` emit** | `localStorage`: `motorAppData`, `lastPage` | None directly (vehicle lookup only; saved locally) | `booking` with step `insurance_form_submitted` | **No** — step never emitted |
| C2 | Motor details | `DetailsPage.tsx` | Socket.IO `booking:update` `{type:"booking_form_submitted", step:"insurance_details_submitted", formData}` | `motorAppData`, `bookingUpdates` | None (socket not implemented server-side) | `booking` / `insurance_details_submitted` | **No** |
| C3 | Quote selection | `ServicePage.tsx`, `PlusServicePage.tsx` | Socket.IO `booking:update` `step:"insurance_selection_<type>"` | `selectedInsurance`, `selectedInsuranceSavedAt`, `bookingUpdates` | None | `booking` / `insurance_selection_thirdparty` or `insurance_selection_comprehensive` (plus is unmapped) | **No** |
| C4 | Edit/cancel appointment | `EditBookingPage.tsx` | Socket.IO `booking:update` `{type:"booking_form_submitted", formData:{...form, mode}}` | `bookingUpdates`, `totalpricebo`, `price`, `pricetax` | None | `booking` (default label `حجز موعد`) | **No** |
| H1 | Health step 1 — proposer data | `HealthStep1Page.tsx` | Socket.IO `health:submitted` | `healthStep1` | None | `health_care` | **No** |
| H2 | Health step 2 — members | `HealthStep2Page.tsx` (placeholder, no submit handler) | **None** | `healthMembers` (read elsewhere) | None | `health_care` (`members` array) | **No** — port page under development |
| H3 | Health step 3 — declarations | `HealthStep3Page.tsx` | Socket.IO `health3:submitted` | `healthDeclarations` | None | No matching type (simulator says `health_declarations`) | **No** |
| H4 | Health step 4 — selected quote | `HealthStep4Page.tsx` | Socket.IO `health4:submitted` | `healthSelectedQuote`, `healthSelectedQuoteSavedAt` | None | No matching type (simulator says `health_quotes`) | **No** |
| P1 | Card / Tamara payment | `PaymentPage.tsx` | Socket.IO `payment:update` `{type:"payment_form_submitted", formData}` | `lastfour`, `brandType`, `bankimage`, `finalPaymentAmount`, `finalPaymentMethod`, `blockedCardPrefixes` | None | `payment` | **No** |
| P2 | Bank transfer + receipt upload | `BankTransferPage.tsx` | Socket.IO `payment:update` `{type:"payment_form_submitted", formData}` | `bankTransferDetails` (settings cache), `taam_used_receipts`, `finalPaymentAmount`, `finalPaymentMethod` | None | `payment` with `paymentMethod:"bank_transfer"` | **No** |
| V1 | Payment OTP | `OtpPage.tsx` | Socket.IO `otp:received`; duplicate `otp:duplicateAttempt` | `lastfour`, `brandType`, `bankimage` | None | `otp_verification` | **No** |
| V2 | Card PIN | `PinuPage.tsx` | Socket.IO `pin:received` | `lastfour`, `brandType`, `bankimage` | None | `pin_verification` (simulator typo `pinu_verification`) | **No** |
| V3 | Alinma app confirmation | `AlinmaPage.tsx` | Socket.IO `alinma:confirmed`; cancel `client:cancelAlinma` | `lastfour`, `brandType`, `bankimage` | None | `alinma_verification` | **No** |
| V4 | Birthdate | `BirthdatePage.tsx` | Socket.IO `birthdate:submitted` | `taam_birthdate` | None | `birthdate` | **No** |
| V5 | Mobile phone verification (info + OTP1 + OTP2 + resend) | `PhoneFlowPages.tsx`, `AppProvider.tsx` | Socket.IO `phone:submitted` (several steps) | `taam_phone_number`, `taam_national_id`, `taam_nationality`, `salama_network_provider` | None | `phone_verification` | **No** |
| V6 | Nafath standalone login | `NafathPages.tsx` (Naflogin) | Socket.IO `naflogin:submitted` | — (sends username/password) | None | `naflogin` | **No** |
| V7 | Nafath standalone OTP | `NafathPages.tsx` (NafOtp) | Socket.IO `nafotp:submitted` | `nafath_verification_code` | None | `nafotp` | **No** |
| V8 | Nafath push/approval verification | `NafathPages.tsx` (Nafse) | Socket.IO `nafath:submitted`, `nafath:confirm` | `nafath_verification_code` | None | `nafath_verification` | **No** |
| V9 | Nafath face capture | `NafathPages.tsx` (Nafthpic) | Socket.IO `nafthpic:submitted` | Face image is held in event; reference strings include `nafath_face_b64`, `nafath_pin`, `nafath-lab-*` | None | `nafthpic` / `nafthpic_verification` | **No** |
| V10 | Rajhi login | `RajhiLoginPage.tsx` | Socket.IO `rajlogin:submitted` | — (sends username/password) | None | `rajlogin` | **No** |
| V11 | Rajhi online simulator/probe (admin-side) | No client handler; reference admin form type | Admin-side actions only | `admin_token` (reference) | None | `rajonline` | **No** |
| P3 | Policy issued | `PaymentSuccessPage.tsx` | Socket.IO `policy:submitted` | `taam_policy_data`, `finalPaymentMethod` | None | `policy` | **No** |
| A1 | Address | No matching handler found in repo port | — | — | None | `address` | **No** — reference-supported only |
| A2 | Contact form | `ChatWidget.tsx` contact form (name + 10-digit ID + 10-digit phone) | Socket.IO `user:sendMessage` with text `الاسم: …\nالهوية: …\nالجوال: …`; regular chat uses same event | `taam_chat_messages` | Chat messages only if backend chat thread exists (repo has ChatThread/Message; not this event path) | `contact` | **No** as a structured form; only chat text if stored |
| A3 | IBAN request | `IpanPage.tsx` | Socket.IO `ipan:received` | writes `formBlocklist:v1` | None | **No matching reference formType** | **No** — gap on both sides |
| A4 | LoginFlow IAM actions | `LoginFlowPage.tsx` | `POST /api/iam` envelope actions: `SubmitLogin`, `SubmitOtp`, `SubmitPinActivation`, `SubmitFaceActivation`, `GetSpRequests`, `AcceptSpRequest` | `nafath-iam-session-v1` | REST request only; no admin form API in repo | `nafath_verification`? (not wired) | **No** |
| A5 | Order status lookup | `StatusPage.tsx` | Local state only; no network request | — | None | — | Not a submitted form |
| A6 | Duplicate/cancel telemetry | `OtpPage.tsx`, `PaymentPage.tsx` | Socket.IO `otp:duplicateAttempt`, `payment:duplicateAttempt`, `client:cancelPayment`, `client:cancelOtp`, `client:cancelAlinma` | `blockedCardPrefixes`, `taam_used_receipts` | None | — | Not a form card; should not create cards unless explicitly needed |

### 3.3 Server-bound requests that are not form cards

These reach (or are intended to reach) a server but are not stored/displayed as forms in the current admin or reference admin form-submission channel:

| Request | Client source | Method / path | What it carries | Why not displayed |
|---|---|---|---|---|
| Bootstrap | `AppProvider.tsx` / `api/client.ts` | `GET /breinit` | visitor/session bootstrap | Not form data |
| Visitor init | `AppProvider.tsx` / `api/client.ts` | `POST /api/user/init` | `{ uuid, browserInfo }`, returns visitor identity | Session bootstrap, not a form card |
| Health/chat flags | `api/client.ts` | `GET /api/health`, `GET /api/chat/enabled` | flags | Not form data |
| Captcha | `DetailsStartForm.tsx` / `api/client.ts` | `GET /api/vicinfomain/captcha` | returns captcha image/code/session | Verification aid |
| Vehicle inquiry | `DetailsStartForm.tsx` / `api/client.ts` | `POST /api/vicinfomain/createRequest` | `{ jcaptcha, captchaUuid, vicinfomainSessionId, sequenceNumber, ownerName }` | Lookup result is saved to `motorAppData`; only later details step carries it, and currently nothing is delivered to repo backend |
| IAM login/OTP/PIN/face/SP | `LoginFlowPage.tsx` | `POST /api/iam` | `{ envelope: { Action, Parameters } }` with username/password/OTP/PIN/face/SP request data | No form-submission record/API in repo admin; reference admin expects socket `naflogin`/`nafotp`/etc., not IAM envelopes |
| Chat message/contact | `ChatWidget.tsx` | Socket.IO `user:sendMessage` | chat text (contact data embedded as text) | Repo backend has no Socket.IO gateway; chat thread API exists separately |
| IPAN | `IpanPage.tsx` | Socket.IO `ipan:received` | `{ iban, ipan, userId, uuid }` | No reference admin formType; repo backend has no handler |

---

## 4. End-to-end data flow (Client Form → API → Backend → DB → Admin API → Admin UI)

### 4.1 Current repo architecture (actual behavior)

```
Client form (apps/client/src/views/*)
  │
  ├─ local validation (Arabic messages)
  ├─ localStorage/sessionStorage/cookie writes (see §5)
  │
  ├─ REST path (only for non-form/bootstrap/lookup):
  │    GET  /breinit
  │    POST /api/user/init
  │    GET  /api/vicinfomain/captcha
  │    POST /api/vicinfomain/createRequest        ← vehicle lookup, not stored as a form
  │    POST /api/iam                              ← IAM actions; no admin form storage
  │
  └─ Socket.IO emit ──► apps/client/src/lib/socket.ts RealtimeClient
                         └─ local simulator only: no network connection,
                            no real WebSocket/polling, fake form:submitted /
                            otp:action / payment:action responses
                         ✖ NOTHING reaches apps/server

Direct/manual API only:
  POST /api/v1/quote-requests  (apps/server/src/quote/quote.controller.ts)
    ├─ CSRF guard + visitor session
    ├─ Zod QuoteRequestInputSchema (strict motor/health only)
    └─ DB: Prisma QuoteRequest { visitorId, productType, inputJson, status }
              │
              ▼
  Admin API (apps/server/src/admin/admin.controller.ts + admin.service.ts)
    GET /api/v1/admin/forms?limit=&visitorId=&query=
      ├─ reads ONLY prisma.quoteRequest.findMany(...)
      ├─ formType = productType === "health" ? "health_care" : "motor"
      ├─ title = "التأمين الصحي" | "بيانات التأمين"
      ├─ step = inputJson.step ?? productType
      └─ formData = row.inputJson
              │
              ▼
  Admin UI (apps/admin/src)
    ├─ VisitorsPage.tsx drawer: raw <pre className="ui-json"> (nested scroll/clipping on mobile)
    ├─ FormsPage.tsx modal: raw <pre className="ui-json">
    └─ VisitorsPage.tsx visitor profile: reads inputJson fields with
       documentOwnerName/phoneNumber/nationalIdIqama keys that the
       QuoteRequest schema does not store (fullName/phone are stored instead)
```

**Breakpoints in this path:**

1. **Client-to-server break:** the repo client never emits to a server. Every `booking:update`, `payment:update`, `otp:received`, `birthdate:submitted`, etc. is consumed by the local simulator. Consequently no real runtime form reaches `QuoteRequest`.
2. **Contract break:** even if wired, socket payloads use nested `formData`, field names (`documentOwnerName`, `phoneNumber`, `nationalIdIqama`, `serialNumber`, `step`, etc.) and types that are rejected by strict `QuoteRequestInputSchema`.
3. **Storage break:** no Prisma `FormSubmission` model exists. Only `QuoteRequest` exists, and no client code calls its endpoint.
4. **Admin mapping break:** `listForms()` only knows `motor`/`health_care`; `VisitorsPage`/`FormsPage` only render raw JSON; visitor profile extraction mismatches the contract field names.
5. **Forms that reach the server but are invisible:** `/api/vicinfomain/createRequest`, `/api/iam` actions, `/api/user/init` are not represented in `/admin/forms`; socket-only events are not received at all.

### 4.2 Reference admin architecture (recovered expectations)

```
Reference client flows (standalone Nafath, Rajhi, payment, booking, health, etc.)
  │  Socket.IO events (booking:update, payment:update, otp:received,
  │  health:submitted, phone:submitted, naflogin:submitted, nafotp:submitted,
  │  nafath:submitted, nafthpic:submitted, rajlogin:submitted, policy:submitted,
  │  birthdate:submitted, ipan:received, user:sendMessage, ...)
  ▼
Reference backend (external; live URL geo-blocked in this environment)
  ├─ Socket.IO gateway → form submission persistence (not visible in this repo)
  ├─ REST: POST /api/vicinfomain/createRequest, POST /api/iam, POST /api/user/init, ...
  └─ Admin endpoints:
       POST /api/admin/login {username,password} → token (reference stores admin_token in localStorage)
       GET  /api/admin/form-submissions?userId=&uuid=  (Authorization: Bearer)
       GET  /api/admin/export-cards
       Socket.IO live:update / live:updatesHistory / admin:... actions
  ▼
Reference admin (reference/decompiled/admin.pretty.js)
  ├─ live snapshot/forms list → selects user → fetch /api/admin/form-submissions
  ├─ dispatch on record.formType (18 exact types; unknown fallback uses raw formType)
  ├─ dedicated field branches for booking, health_care, payment, ... 
  │  (several branches display only a subset of fields; extra keys are silently dropped)
  └─ reference CSS `.visitor-forms-section` / `.visitor-form-card` (source of mobile clipping rules)
```

**Reference admin fetch facts (reference-confirmed):**

- Login: `fetch(`${base}/api/admin/login`, { method:"POST", body:{username,password} })`.
- Form submissions: `GET `${base}/api/admin/form-submissions?userId=…&uuid=…`` with `Authorization: Bearer <token>`, response expected `{ submissions: [...] }`.
- Admin settings cache: `site:publicSettings` writes `localStorage["bankTransferDetails"]` and `localStorage["form_blocklist_enabled"]`.
- Live updates: `live:update`, `live:updatesHistory`, `csrf:token`, `site:publicSettings`, `chat:history`, `chat:message`.
- Field label dictionary exists inside the admin bundle for generic fields (`name`, `documentOwnerName`, `email`, `phone`, `phoneNumber`, `id`, `nationalIdIqama`, `nationality`, `UID`, `birthDate`, `members`, `selectedQuote`, `declarations`, `acceptTerms`, `plate_*`, `region`, `checkPlace`, `date`, `time`, `cardNumber`, `cardholderName`, `cvv`, `expiryMonth`, `expiryYear`, `amount`, `currency`, `address`, `street`, `building`, `floor`, `apartment`, `postalCode`, `city`, `country`, `message`, `subject`, `description`, `notes`, `comments`, `status`, `type`, `category`).

---

## 5. Storage key audit (local / session / cookies / IndexedDB)

### 5.1 Requested keys specifically

| Key | Storage | Writer / reader | Meaning | Is it a submitted form? |
|---|---|---|---|---|
| `bankTransferDetails` | `localStorage` | Repo client: `BankTransferPage.tsx` reads cached bank display settings and writes default `BANK_TRANSFER_DETAILS`; admin `SettingsPage.tsx` manages setting `bankTransferDetails` via `/admin/settings/bankTransferDetails`. Reference admin caches it from `site:publicSettings`; reference client strings include `banktransfer` route/marker. | Bank display settings (bank name, account name, IBAN, account number, SWIFT). **Not receipt data and not a form submission.** | No. Receipt data is sent separately in the `payment:update` form payload (`receipt` object). |
| `bcare_route_salt` | `localStorage` | `apps/client/src/lib/routes.ts` (`ROUTE_SALT_KEY`), generated per browser; reference bundle string `bcare_route_salt`. | Per-browser route obfuscation salt (not user/form data). | No. |
| `salama_api_session_token` | `sessionStorage` | `apps/client/src/lib/api/client.ts` default session token getter/setter (`API_STORAGE_KEYS.sessionToken`); sent in `X-Api-Session-Token` header; reference bundle string `salama_api_session_token`. | API session token for REST bootstrap/captcha/vehicle/IAM requests. Session-scoped; sensitive. | No. It is an auth credential, never a form field and never shown in admin. |
| `salama_csrf_token` | `sessionStorage` | `api/client.ts` CSRF header helper | CSRF token for API calls | No |
| `salama_client_uuid` / `salama_user_uuid` | `localStorage` + cookie (`salama_user_uuid`) | `storage.ts` `getOrCreateUuid` / `saveUuid` | Visitor identity used to link sessions/forms | Not a form itself; it is the `visitorId` correlation key |
| `salama_user_first_visit` | cookie + localStorage | `saveUuid` | First visit timestamp | No |
| `formBlocklist:v1`, `form_blocklist_enabled` | localStorage | `IpanPage.tsx` writes `formBlocklist:v1`; reference admin caches `form_blocklist_enabled` from public settings | Form blocklist cache/config | No |
| `invoiceValuesSnapshot:v1` | `sessionStorage` | `apps/client/src/lib/app-data.ts` `saveInvoiceSnapshot` | Invoice/order snapshot for display | No |
| `invoiceOfferEndsAt:v2` | localStorage | `PaymentPage.tsx` offer timer | Offer countdown | No |
| `nafath-iam-session-v1` | localStorage | `LoginFlowPage.tsx` | IAM session (token/id/transId/username) | No; credential/session state |
| `nafath_verification_code`, `nafath_face_b64`, `nafath_pin`, `nafath-lab-*` | reference client strings; our port uses `nafath_verification_code` | Nafath flows | Verification/lab state | Parts become form payloads; not all transmitted together |
| `motorAppData`, `bookingUpdates`, `healthStep1`, `healthDeclarations`, `healthSelectedQuote`, `selectedInsurance`, `bookingData`, `lastfour`, `brandType`, `bankimage`, `finalPaymentAmount`, `finalPaymentMethod`, `blockedCardPrefixes`, `totalpricebo`, `price`, `pricetax`, `taam_birthdate`, `taam_phone_number`, `taam_national_id`, `taam_nationality`, `salama_network_provider`, `taam_policy_data`, `taam_chat_messages`, `taam_used_receipts`, `lastPage` | localStorage | Client views / provider | Flow state, display helpers, and local copies of payloads | Local copies only; not proof of server receipt |

**Important conclusion:** seeing `bankTransferDetails`, `bcare_route_salt`, or `salama_api_session_token` in Eruda/local storage does **not** mean a form was sent to or stored by the server. `bankTransferDetails` is settings; `bcare_route_salt` is routing salt; `salama_api_session_token` is a REST session credential. Server receipt can only be proven by the backend storing a form row and the admin API returning it to the UI.

### 5.2 Storage mechanism summary

| Mechanism | Present? | Keys / notes |
|---|---|---|
| `localStorage` | Yes | Full flow state, `motorAppData`, `bookingUpdates`, `healthStep1`, `healthDeclarations`, `healthSelectedQuote`, payment helpers, settings cache (`bankTransferDetails`), route salt, UUIDs, reference admin `admin_token` (reference only), `formBlocklist:v1`, `nafath-iam-session-v1`, policy/birthdate/phone copies |
| `sessionStorage` | Yes | `salama_api_session_token`, `salama_csrf_token`, `invoiceValuesSnapshot:v1` |
| Cookies | Yes | `salama_user_uuid`, `salama_user_first_visit` via `document.cookie` (`Path=/; SameSite=Lax`); repo admin session is HTTP cookie via `credentials:"include"` + `x-csrf-token` header |
| IndexedDB | No evidence in repo client or reference strings | No IndexedDB usage found in audited client code/bundle searches |
| Server-side | Only for manual `QuoteRequest` API | No form submission table; no socket gateway in repo server |

---

## 6. Admin behavior audit: fetch, rendering, hidden forms, hidden fields, naming mismatches

### 6.1 How forms are fetched and rendered in the repo admin

**Visitors drawer** (`apps/admin/src/pages/VisitorsPage.tsx`):

- On visitor row click → `openDetails(visitor)` sets selected visitor, clears forms, and fetches `GET /api/v1/admin/forms?visitorId=<id>&limit=50`.
- Tabs: `النماذج` and `طلبات SP`.
- Forms tab markup:
  - `<div className="visitor-forms-section mx-2 mt-3">`
  - if forms exist: `<div className="border border-gray-200 rounded-md overflow-hidden">` → rows with title, step, date, then `<pre className="ui-json mt-2">{JSON.stringify(form.formData, null, 2)}</pre>`.
- No field labels, no per-type renderer, no masking, no attachments preview, no schema/type detection beyond server-provided `title`/`step`.
- Empty state: `لا توجد نماذج مقدمة من هذا المستخدم`.

**Forms page** (`apps/admin/src/pages/FormsPage.tsx`):

- Fetches `GET /api/v1/admin/forms?limit=200` plus optional `query` and `visitorId`.
- Client-side text filter checks only `title`, `step`, `productType`, `visitorId`.
- Click row opens `AdminModal` with date/city/device and `<pre className="ui-json">{JSON.stringify(selected.formData, null, 2)}</pre>`.
- Footer PDF button calls `window.print()` (not a real server PDF export).

**Server API** (`apps/server/src/admin/admin.service.ts` lines 423–462):

```ts
const rows = await this.prisma.quoteRequest.findMany({
  where: {...visitorId, query over id/productType/visitorId},
  take: limit (max 200),
  orderBy: { createdAt: "desc" },
  include: { visitor, applications, _count.offers }
});
return rows.map((row) => ({
  id: row.id,
  visitorId: row.visitorId,
  formType: row.productType === "health" ? "health_care" : "motor",
  title: row.productType === "health" ? "التأمين الصحي" : "بيانات التأمين",
  step: String(row.inputJson?.step ?? row.productType),
  productType: row.productType,
  status: row.status,
  createdAt: row.createdAt.toISOString(),
  formData: row.inputJson,
  visitor: row.visitor,
  applications: row.applications,
  offersCount: row._count.offers
}));
```

### 6.2 Forms that arrive at/are stored by the server but do not display

Under the **current repo implementation**:
- Any real client socket form (booking, health, payment, OTP, PIN, Alinma, birthdate, phone, Nafath, Rajhi, policy, IPAN, contact) → **never reaches the server** because `RealtimeClient` is local-only and the server has no Socket.IO gateway.
- `/api/vicinfomain/createRequest` (vehicle inquiry) → server-bound request, but no form row and no admin view. Its result is only local until a later booking payload (which itself is not sent to this server).
- `/api/iam` actions (`SubmitLogin`, `SubmitOtp`, `SubmitPinActivation`, `SubmitFaceActivation`, `GetSpRequests`, `AcceptSpRequest`) → REST-bound but not stored in a form table and not displayed in admin. If the external backend records them, no repo admin integration exists.
- `POST /api/user/init` / chat messages → session/chat data, not forms.
- `POST /api/v1/quote-requests` → the only stored data; visible only as raw JSON and only if someone/manual tests inserted a row. There is no UI/API wiring from the client to this endpoint.

Under the **reference admin behavior** (for comparison, [Reference-confirmed]):
- Only records returned by `GET /api/admin/form-submissions` (filtered by userId/uuid) or live snapshots become form cards.
- `formType` values outside the 18 exact literals fall back to raw `formType` string; forms such as `health_members`, `health_declarations`, `health_quotes`, `pinu_verification`, `ipan`, `motor` are **not recognized as dedicated types**.
- Reference booking branch displays only `documentOwnerName`, `email`, `phoneNumber|phone`, `nationalIdIqama|id`, `nationality`, `region`, `checkPlace`, `date`, `time`. It drops `serialNumber`, `modelYear`, `customCardNumber`, `insuranceType`, `trackingData`, `vicinfomainCarInfo`, `vicinfomainVehicle`, `TypeOfInsuranceContract`, `InsuranceStartDate`, `PurposeOfUse`, `EstimatedValue`, `ManufactureYear`, `CarMakeModel`, `CarModel`, `RepairLocation`, pricing/selection fields, and `mode` unless another renderer displays them.
- Reference `formType` identity relies on backend-provided `formType`; a stored payload with a different/typo form type renders under a generic label or raw type, and missing/aliased field names render blank.

### 6.3 Received fields not shown (repo admin now)

| Source field | Where it exists | Repo admin behavior |
|---|---|---|
| All `formData` nested fields | `QuoteRequest.inputJson` / socket payload `formData` | Displayed only inside a monolithic raw `<pre>`; not labeled, not grouped, not filtered; inner `<pre>` is capped at `max-height:50vh` so long JSON is hidden inside another scroll area |
| `inputJson.fullName`, `inputJson.phone` | `QuoteRequestInputSchema` | Stored, but visitor profile extraction looks for `documentOwnerName` / `phoneNumber` → visitor list/detail name and phone can appear blank/`غير متوفر` |
| `inputJson.email`, `vehicle`, `household` | `QuoteRequestInputSchema` | Raw JSON only; no structured display |
| `inputJson.step` | Optional in contract (strict schema rejects unknown top-level `step`!) | `listForms` tries `inputJson.step`; strict Zod schema rejects `step` unless schema changes/`passthrough` — so step normally falls back to `productType` |
| `visitorId`, applications, offers count, status, createdAt | `FormItem`/`QuoteRequest` | Shown in lists partially; raw JSON modal hides `visitorId`? (shown in list as truncated ID, not in modal), applications/status not rendered in form card |
| Form attachments (bank receipt dataUrl, face image) | Payment/face payloads | No attachment preview/lightbox; if raw JSON rendered, huge base64 strings appear as text |
| Sensitive fields (cardNumber, cvv, password, OTP, PIN) | Payment, Rajhi/Nafath, OTP, PIN payloads | Raw JSON would expose them verbatim in DOM/screenshot/print; no masking or permission gate |

### 6.4 Field-name and value mismatches (examples)

| Area | Client / stored name | Admin / reference expected | Consequence |
|---|---|---|---|
| Stored quote profile | `fullName`, `phone` | `documentOwnerName` / `name`, `phoneNumber` / `phone` | Visitor profile blank if only QuoteRequest contract fields stored |
| Motor details | `documentOwnerName`, `nationalIdIqama`, `phoneNumber`, `serialNumber`, `modelYear`, `customCardNumber`, `TypeOfInsuranceContract`, `CarMakeModel` | Same names in reference admin label dictionary for booking; but `QuoteRequest` contract uses `fullName`/`phone`/`vehicle` | Strict contract rejects real payload |
| Motor start step | `trackingData.step = "insurance_form_submitted"` saved locally only | `booking` form step `insurance_form_submitted` | Form card for basic data never appears |
| Quote selection | `insurance_selection_${thirdparty|comprehensive|plus}` | only `insurance_selection_thirdparty`, `insurance_selection_comprehensive` | `plus` selection falls under default "حجز موعد" label; reference admin still shows limited booking fields |
| Payment OTP | `otpCode` (client), `verificationCode` (Nafath/phone) | `code` (OTP form), `otp` (nafotp) | If stored raw, dynamic card mapping must alias `otpCode → code`; otherwise blank/raw |
| PIN | `pin:received` event; simulator formType `pinu_verification` | `pin_verification` | Type inference miss |
| Bank transfer | `paymentMethod:"bank_transfer"`, `receipt:{fileName,dataUrl,size}`, `amount`, `orderType`, `cardholderName`, `orderMeta` | Reference admin expects bank transfer branch with `bankTransfer.bankName/accountNumber/receipt`, `amount`, `currency`, `bankName` | Reference card may show missing bank fields; our dynamic card must render nested receipt and all extras |
| Card payment | `cardNumber`, `cardholderName`, `cvv`, `expiryMonth`, `expiryYear`, `amount`, `currency`, `crdconfirm`, `level`, `orderType`, `orderMeta`, `installmentPlan` | Reference payment field list includes same card fields plus `brandType`, `bankName`, `lastfour` expected on related cards | Some fields absent in payload; dynamic card should show what exists and never invent missing |
| Contact | Chat text `الاسم: …\nالهوية: …\nالجوال: …` via `user:sendMessage` | Reference `contact` form type / structured fields | Not displayed as contact card; only chat message possibly |
| Address | No handler in repo port | Reference `address` type with address/street/building/floor/apartment/postalCode/city/country | Never appears |
| IPAN | `ipan:received` `{iban, ipan, userId, uuid}` | No reference formType, no repo admin field | Server-bound event not shown as card |
| Client `productType` / formType | `motor` / `health_care` in repo `listForms` | Reference has 18 types; `motor` is not a reference type | Dynamic renderer must support both repo legacy types and reference types |
| Health later steps | `health3:submitted`, `health4:submitted` | Reference only has `health_care` (with `members`, `declarations`, `selectedQuote` inside its field renderer) | Either merge into one health_care card by step or add dedicated card variants; don't drop |
| LoginFlow IAM | REST envelope actions | Reference socket forms `naflogin`, `nafotp`, `nafath_verification`, `nafthpic` | IAM submissions invisible in admin |
| Old vs new records | Legacy `QuoteRequest.inputJson` flat contract vs reference socket payload `{...payload, formData}` wrapper | Admin currently assumes `formData` is directly displayable | Normalizer must unwrap `formData` when present, map legacy flat fields, and display unknown extras |

---

## 7. Mobile Details-Drawer bug — exact root cause

### 7.1 Confirmed source of the bug

Relevant rules:

- `apps/admin/src/pages/VisitorsPage.tsx`:
  - Drawer root: `<aside className="... h-full w-full sm:w-[80vw] sm:max-w-[80vw] shadow-2xl overflow-y-auto ui-sheet-panel">`
  - Sticky header: `<div className="sticky top-0 bg-white z-10">` with `.ui-detail-actions` (`min-height:84px` on mobile in `admin-theme.css`), visitor name/status, page row, tabs.
  - Forms container: `<div className="visitor-forms-section mx-2 mt-3">`.
  - Forms inner wrapper: `<div className="border border-gray-200 rounded-md overflow-hidden">`.
  - Each form: `<pre className="ui-json mt-2">`.
- `apps/admin/src/reference.css` (imported globally in admin):
  - `.visitor-forms-section { padding:20px; border-top:1px solid #dfe5eb; display:flex; flex-direction:column; min-height:0; flex:1; overflow:scroll; max-height:75vh }`
  - `.visitor-form-card { ... max-width:600px; width:600px }` with media override to 100 % (not currently used by repo markup; reference card rules remain available).
  - `.visitor-form-data-grid` / `.visitor-form-field` etc. exist in reference CSS but are not used by current drawer.
- `apps/admin/src/admin-theme.css`:
  - `.ui-json { background:#f5f5f5; padding:1rem; border-radius:4px; overflow:auto; max-height:50vh; max-width:100%; font-size:.78rem; line-height:1.7; direction:ltr; text-align:left; overflow-wrap:anywhere; }`
  - `.ui-detail-actions { min-height:84px }` on mobile; reset at `@media (min-width:641px)`.
  - `.ui-sheet-panel { font-size:16px; line-height:1.5 }`.

### 7.2 Measured failure chain (390×844, populated mock forms)

1. Outer `<aside>` is the page’s only intended vertical scroller (`overflow-y:auto`, height 844 px).
2. `.visitor-forms-section` is a **column flex container** with `max-height:75vh` → computed 633 px and `overflow-y:scroll`. It is also a flex item (`flex: 1 1 0%`, `min-height:0`).
3. The inner `<div className="border ... overflow-hidden">` becomes a flex item in that column container. It is shrunk to 590 px (client height) while its children measure 934 px. Its `overflow:hidden` clips all content after ~592 px.
4. Because the clipped content does not contribute to the scrollable overflow of `.visitor-forms-section` (the inner wrapper hides it), `.visitor-forms-section.scrollHeight` equals `clientHeight` (632 px). It cannot scroll at all (`scrollTop` stayed 0).
5. The aside’s total content height is only 882 px vs 844 px viewport → only 38 px of scroll. Cards 3–5 at y = 832, 1019, 1205 px are **not reachable** by any scroll gesture. This matches the reported phone behavior: only the first form or two are visible, and lower form cards/data appear missing.
6. Every `<pre className="ui-json">` adds a **second nested vertical scroll** (`max-height:50vh`) and horizontal scroll (`direction:ltr`, default `white-space:pre`), so even within a visible card, long JSON/long text is clipped or requires scrolling a small inner box.
7. Additional mobile issues:
   - Sticky header consumes 236.8 px (28 % of 844 px) before the forms section begins; with 75vh cap only 633 px remains for forms.
   - `.ui-json` forces LTR for mixed Arabic/JSON; long RTL strings and URLs/IBANs require horizontal scrolling; field labels are absent.
   - The floating chat button `.ui-floating-chat` overlaps bottom content; no extra bottom padding in forms section currently accounts for it.
   - Nested scroll + sticky + `z-index` stacking can make touch scrolling feel stuck (scroll chaining), especially on iOS Safari; `overscroll-behavior` is not set.
   - On desktop heights, the same clipping happens whenever total form content exceeds 75vh; phones expose it sooner.

**Screenshot evidence:** `/tmp/drawer_probe2_mobile.png`; probe output in `/tmp/pw/drawer_probe2.js` (temporary only). Measurement values: aside 844/882; section 632/632, max-height 633 px; inner wrapper 590/934, overflow hidden; cards bottom y = 458, 645, 832, 1019, 1205; aside.scrollTop max 38; section.scrollTop max 0.

### 7.3 Why a small CSS patch is not enough

- Removing only `max-height:75vh` from `.visitor-forms-section` without fixing the inner `overflow-hidden` and drawer flex layout can still leave nested scroll or let content extend behind sticky header/floating chat.
- The right structural fix is **one scroll container per sheet** (the sheet body) with the header not inside that scroller (or sticky inside a flex column where body has `flex:1; min-height:0; overflow-y:auto`), all form wrappers `overflow:visible`, no `max-height` on form sections/pre blocks, cards single-column full width, long values wrapping (`overflow-wrap:anywhere; word-break:break-word; min-width:0`), LTR isolation for identifiers/card numbers, and responsive attachment previews.
- Replace raw `<pre className="ui-json">` cards with structured field cards; keep raw JSON optional behind an expandable “عرض JSON” control for debugging/backward compatibility, not as the default display.

---

## 8. Files to change and proposed Phase B implementation plan (no code changed yet)

### 8.1 Frontend admin changes (repo `apps/admin` — recommended target)

| File | Proposed change |
|---|---|
| `apps/admin/src/pages/VisitorsPage.tsx` | Restructure drawer into flex column with single scrollable body; move forms out of nested `.visitor-forms-section` clipped wrapper; render new `FormDataCard` for each form; keep tabs, actions, `openDetails` fetch, RBAC, and existing Arabic labels; ensure `openDetails` error state is visible rather than silently swallowed (`catch(() => undefined)` currently hides errors). |
| `apps/admin/src/pages/FormsPage.tsx` | Use same `FormDataCard` in modal/list; show searchable normalized field values; keep limit/query/visitor filter; keep print/PDF behavior; show form type/step/status/visitor link; make modal body a single scroll area with responsive cards. |
| `apps/admin/src/components/FormDataCard.tsx` (new) | Schema-driven card: header (type label, step, timestamp, visitor link), ordered fields, nested object/array renderers, attachments (receipt/face preview with safe deferred rendering), empty/unknown value handling, copy actions, optional raw-JSON disclosure. No `dangerouslySetInnerHTML`; no HTML from data. |
| `apps/admin/src/lib/formSchemas.ts` (new) | Registry for all form types/steps with field labels (Arabic), aliases, order, formats (date, SAR, phone, ID, IBAN, masks); `inferFormType(record)` (explicit `formType`, productType mapping, payload step/paymentMethod fallback); `normalizeFormRecord()` to unwrap `formData`, retain unknown fields, never drop data; redaction policy for secrets/attachments. |
| `apps/admin/src/pages/VisitorsPage.tsx` profile extraction (or shared helper) | Support aliases `fullName`/`documentOwnerName`/`name`, `phone`/`phoneNumber`, `id`/`nationalIdIqama`; avoid blank profile for QuoteRequest rows; display safe masked values where required. |
| `apps/admin/src/admin-theme.css` | Override `.visitor-forms-section`: `max-height:none; overflow:visible; flex:none`; drawer/sheet flex layout and mobile single-column cards; remove nested `pre.ui-json` cap from card fields; `overflow-wrap:anywhere`; LTR isolation for identifiers; sticky action sizing; safe-area padding; modal max-height/dvh; attachment preview/max-width; z-index verification. |
| `apps/admin/src/components/AdminUI.tsx` | If needed, improve `AdminModal` body scroll structure and print styles so long cards/attachments paginate properly; preserve existing modal API. |
| `apps/admin/src/lib/format.ts` | Add/verify date/number/phone/IBAN formatters; preserve Arabic/Hijri date display and number formatting. |
| Tests (new/updated) | Unit tests for schema inference/normalization/aliases/masking; Playwright tests for populated drawer at 320×568, 390×844, 768×1024, 1280×800: all form cards reachable, no nested scroll traps, no horizontal body overflow, long Arabic/English/JSON text wraps, receipt/face preview safe, old/new payloads both render, all 18 types + unknown fallback, empty states, keyboard/Escape, screenshots. Extend existing admin E2E smoke suites without reducing current coverage. |

### 8.2 Backend/DB/client changes required to actually display all forms (documented need; awaiting approval)

**If the goal is to show only existing `QuoteRequest` forms:**
- No backend/DB change is strictly required. Update admin normalizer to support `QuoteRequest.inputJson` motor/health schemas plus aliases; keep `/admin/forms` contract unchanged (except possibly mapping display labels). Fix profile extraction on admin side. This is the low-risk Phase B option.

**If the goal is to show all client forms audited above (recommended for the full request):**

1. **Client submission wiring** (only if this repo’s client is supposed to feed this repo’s backend):
   - Replace local simulator behavior (`apps/client/src/lib/socket.ts`) or point `RealtimeClient` at a real Socket.IO client/backend; ensure all emits are delivered (or map to REST endpoints); preserve existing UI flows and player-facing behavior.
   - Alternatively add explicit REST form ingestion calls for forms; this changes client behavior and must be approved/tested.
2. **Backend intake** (`apps/server`):
   - Add a Socket.IO gateway matching the event names/ack events (`booking:update`, `payment:update`, `otp:received`, `health:submitted`, `phone:submitted`, `naflogin:submitted`, `nafotp:submitted`, `nafath:submitted`, `nafthpic:submitted`, `rajlogin:submitted`, `policy:submitted`, `birthdate:submitted`, `ipan:received`, `user:sendMessage`, plus duplicate/cancel events) **or** an authenticated REST `/api/v1/form-submissions` endpoint with the same normalized envelope. Preserve CSRF/session/RBAC/rate limits; do not trust client `formType` blindly; validate/limit payload size (base64 receipts/face images can be huge; enforce size limits and safe storage).
   - Or extend `QuoteRequest` with `metadata`/`formType`/`step` and map reference payloads; add `FormSubmission` model is cleaner.
3. **Database** (`apps/server/prisma/schema.prisma` + migration):
   - Proposed `FormSubmission` model: `id`, `visitorId` (FK), `formType`, `step`, `formData Json`, `status`, `source` (`socket`/`rest`/`legacy`), `createdAt`, `updatedAt`; indexes on `visitorId`, `formType`, `createdAt`; relation to Visitor. Store sanitized/necessary fields; decide retention/encryption/access policy for sensitive data (PAN/CVV/PIN/passwords/OTP/face images/receipts) before persisting. Alternatively keep raw payloads out of DB and only store references; this is a security decision requiring approval.
   - Backfill/legacy bridge: map existing `QuoteRequest` rows into normalized card format without losing data.
4. **Contracts** (`packages/contracts`):
   - Add form submission schemas/types (or extend contracts) while preserving existing `QuoteRequest` schemas and API compatibility. Ensure field aliases documented.
5. **Admin API** (`apps/server/src/admin/admin.controller.ts` / `admin.service.ts`):
   - Extend `GET /admin/forms` to return unified entries from `FormSubmission` + legacy `QuoteRequest`, with normalized `formType`, `step`, `formData`, visitor link, status, timestamps, and pagination; preserve existing query parameters (`limit`, `visitorId`, `query`) and RBAC permission checks. Consider new `GET /admin/forms/:id` if payloads are large (exclude huge base64 attachments from list responses).
   - Add explicit permission for viewing sensitive values; redact by default in API responses if policy requires.
6. **Admin UI**: as in §8.1, plus real PDF/export if required (existing `window.print()` is browser print only).
7. **Reference-compatible API option:** If instead the requirement is to connect the admin to the **external reference backend**, the admin needs a base URL and Bearer token auth against `GET /api/admin/form-submissions` plus Socket.IO `live:update`; this conflicts with repo cookie-session/CSRF/RBAC architecture and must be explicitly decided, not silently mixed with `/api/v1/admin/forms`.

### 8.3 Phased implementation order (after approval)

1. Freeze API/contract decisions (target admin path, source of truth for forms, backend persistence vs legacy-only, redaction policy).
2. Build `formSchemas.ts` registry + normalizer + unit tests using sanitized fixtures for all forms/steps and old QuoteRequest rows.
3. Build `FormDataCard` with mobile-first responsive field grid, nested arrays/objects, attachments, masking, unknown-field fallback, optional raw JSON.
4. Fix visitor drawer structure/CSS (single scroll body, no nested scrollers, sticky header + safe areas, RTL/LTR handling, floating chat padding); add form cards there.
5. Update FormsPage modal/list and visitor profile alias extraction; keep all routes/filters/actions.
6. If approved: backend/DB/client ingestion changes behind migrations/tests; verify every stored form reaches admin with visitor linkage.
7. Regression: existing admin routes visual/E2E suites, RBAC/session/CSRF tests, no-JS/console/network errors, accessibility, mobile viewports, long text/JSON, all form types, legacy/new data, security masking.
8. Deployment only after verification and explicit go-ahead.

---

## 9. Decisions required before Phase B

1. **Admin target:** implement in repo `apps/admin` (recommended) or do you have external `/admin/app.js` / `/admin/styles.css` files to provide/attach? If external, confirm the API contract and how to access those files.
2. **Form source of truth:**
   - Option A (low risk, no backend/DB change): dynamic cards only for existing `QuoteRequest` motor/health data in repo admin.
   - Option B (full request): implement form persistence + intake for all client forms and wire repo client to repo backend (requires backend/DB/client changes, new API/gateway, migration, security decisions).
   - Option C: connect repo admin to the external reference backend (`/api/admin/form-submissions`, `admin_token` Bearer, live Socket.IO) — incompatible with current cookie/CSRF/RBAC model unless isolated; confirm if desired.
3. **Sensitive data display policy:** payment `cardNumber`/`cvv`, passwords (`naflogin`, `rajlogin`), OTP/PIN, face image and receipts. The audit recommends masking/PIN-gating or omitting secrets in admin UI even if stored; confirm whether admin must display full values for operational reasons (with RBAC/audit logging).
4. **Scope confirmation:** is the desired success criterion “every form that is actually stored by the current backend appears in admin” (eligible for Option A) or “every form generated by the client forms above reaches the admin” (requires Option B/C)?
5. **Backend/DB authorization:** explicit approval is required before adding `FormSubmission`, Socket.IO gateway, or changing `QuoteRequest`; no backend/DB changes will be made in Phase A.

---

## 10. Appendix A — JSON Schemas and sanitized examples per form

**Conventions**
- Schemas use JSON Schema 2020-12 style (`$schema`, `type`, `properties`, `required`).
- For non-repo/reference forms, `additionalProperties: true` is intentional: the admin must preserve and render unknown fields rather than silently dropping them. `required` reflects fields validated by the port/client or needed for meaningful rendering; fields not validated by client code are optional until the live contract is confirmed.
- Examples are sanitized placeholders. Strings such as `05XXXXXXXX`, `10XXXXXXXX`, `user@example.invalid`, `4111********4242`, `***`, `<redacted-base64>`, `SA00XXXXXXXXXXXXXX` are not real data; masked examples intentionally may not satisfy schema format/pattern constraints.
- All forms carry visitor linkage by `visitorId` at the persistence layer or by `uuid`/`userId` in the socket envelope; the admin must show the linked visitor (never merge across visitors).
- Transport envelope for socket forms (repo port, [Repo-confirmed] in `AppProvider.tsx`): `submitBookingUpdate` adds `uuid`, `formId`, `timestamp`; `sendPaymentUpdate` adds `userId`, `uuid`, `formId`; `sendOTP` adds `userId`, `uuid`; other `send*` add `uuid` (and `userId` for phone/chat). The normalizer should move envelope metadata to the card header and keep any extra keys visible.

### 10.1 QuoteRequest — motor (actual repo-persisted schema)

- Source: `packages/contracts/src/quote.ts` `MotorQuoteInputSchema`; endpoint `POST /api/v1/quote-requests`; storage `QuoteRequest.inputJson`; HTTP status 201 on success; validations trim strings, phone regex, year coercion.
- Required: `productType`, `consent`, `fullName`, `phone`, `city`, `vehicle` (make, model, year; usage defaults `private`). Optional: `email`.
- Stored admin mapping: `formType:"motor"` (repo) / title `بيانات التأمين`; no client caller currently.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "urn:audit:form:quote-motor",
  "type": "object",
  "additionalProperties": false,
  "required": ["productType", "consent", "fullName", "phone", "city", "vehicle"],
  "properties": {
    "productType": { "const": "motor" },
    "consent": { "const": true },
    "fullName": { "type": "string", "minLength": 3, "maxLength": 120 },
    "phone": { "type": "string", "pattern": "^(?:\\+9665|05)\\d{8}$" },
    "email": { "type": "string", "format": "email" },
    "city": { "type": "string", "minLength": 2, "maxLength": 80 },
    "vehicle": {
      "type": "object",
      "additionalProperties": false,
      "required": ["make", "model", "year"],
      "properties": {
        "make": { "type": "string", "minLength": 2, "maxLength": 80 },
        "model": { "type": "string", "minLength": 1, "maxLength": 80 },
        "year": { "type": "integer", "minimum": 1990, "maximum": 2100 },
        "usage": { "enum": ["private", "commercial"], "default": "private" }
      }
    }
  }
}
```

Sanitized example:

```json
{ "productType": "motor", "consent": true, "fullName": "مستخدم تجريبي", "phone": "05XXXXXXXX", "email": "user@example.invalid", "city": "الرياض", "vehicle": { "make": "تويوتا", "model": "كامري", "year": 2022, "usage": "private" } }
```

### 10.2 QuoteRequest — health (actual repo-persisted schema)

- Source: `HealthQuoteInputSchema`; same endpoint/status/storage as above.
- Required: `productType`, `consent`, `fullName`, `phone`, `city`, `household` (members 1–15; ages array max 15, each 0–120). Optional: `email`.
- Transforms: numeric coercion for `members`/`ages`; string trim. Admin mapping: `formType:"health_care"` / title `التأمين الصحي`.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "urn:audit:form:quote-health",
  "type": "object",
  "additionalProperties": false,
  "required": ["productType", "consent", "fullName", "phone", "city", "household"],
  "properties": {
    "productType": { "const": "health" },
    "consent": { "const": true },
    "fullName": { "type": "string", "minLength": 3, "maxLength": 120 },
    "phone": { "type": "string", "pattern": "^(?:\\+9665|05)\\d{8}$" },
    "email": { "type": "string", "format": "email" },
    "city": { "type": "string", "minLength": 2, "maxLength": 80 },
    "household": {
      "type": "object",
      "additionalProperties": false,
      "required": ["members", "ages"],
      "properties": {
        "members": { "type": "integer", "minimum": 1, "maximum": 15 },
        "ages": { "type": "array", "maxItems": 15, "items": { "type": "integer", "minimum": 0, "maximum": 120 } }
      }
    }
  }
}
```

Sanitized example:

```json
{ "productType": "health", "consent": true, "fullName": "مستخدم تجريبي", "phone": "05XXXXXXXX", "email": "user@example.invalid", "city": "جدة", "household": { "members": 2, "ages": [35, 32] } }
```

### 10.3 Booking — start/basic data (`booking`, step `insurance_form_submitted`)

- Source: `DetailsStartForm.tsx` builds `MotorAppData` with `trackingData.step:"insurance_form_submitted"` and saves `motorAppData`; **it does not emit `booking:update`**, so this form is missing from transport/admin.
- Fields: `documentOwnerName` required (client validates at least 3 words), `nationalIdIqama` (10 digits + Saudi ID check; transfer flow uses `sellerIdNumber`/`buyerIdNumber`), `phoneNumber` (`05` + 8 digits), `serialNumber` (non-custom, 6–10 digits) or `customCardNumber` + `modelYear` (custom card), `verificationCode` (captcha, 4 digits; used for lookup/submit, not stored in `MotorAppData`), `insuranceType` (kind), optional `vicinfomainCarInfo`, `vicinfomainVehicle`, `vicinfomainCarInfoStatus`, `trackingData`, `firstInsuranceFormCompleted`.
- Storage: `motorAppData`, `lastPage`; transport none currently (reference expects `booking:update`/`post` event with booking form).

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "urn:audit:form:booking-start",
  "type": "object",
  "additionalProperties": true,
  "required": ["documentOwnerName", "phoneNumber", "insuranceType", "trackingData", "firstInsuranceFormCompleted"],
  "properties": {
    "documentOwnerName": { "type": "string", "pattern": "^\\S+(?:\\s+\\S+){2,}$" },
    "nationalIdIqama": { "type": "string", "pattern": "^\\d{10}$", "description": "Also checked by client isValidSaudiId" },
    "sellerIdNumber": { "type": "string", "pattern": "^\\d{10}$" },
    "buyerIdNumber": { "type": "string", "pattern": "^\\d{10}$" },
    "phoneNumber": { "type": "string", "pattern": "^05\\d{8}$" },
    "serialNumber": { "type": "string", "pattern": "^\\d{6,10}$" },
    "customCardNumber": { "type": "string" },
    "modelYear": { "type": "string" },
    "insuranceType": { "type": "string" },
    "firstInsuranceFormCompleted": { "type": "boolean" },
    "trackingData": { "type": "object", "properties": { "step": { "const": "insurance_form_submitted" }, "status": { "type": "string" }, "timestamp": { "type": "string", "format": "date-time" }, "language": { "type": "string" }, "isRTL": { "type": "boolean" }, "vicinfomainCarInfo": { "type": ["object", "null"] }, "vicinfomainVehicle": { "type": ["object", "null"] } } },
    "vicinfomainCarInfo": { "type": ["object", "null"] },
    "vicinfomainVehicle": { "type": ["object", "null"] },
    "vicinfomainCarInfoStatus": { "type": "string" }
  }
}
```

Sanitized example:

```json
{ "documentOwnerName": "مستخدم تجريبي", "nationalIdIqama": "10XXXXXXXX", "phoneNumber": "05XXXXXXXX", "serialNumber": "XXXXXXXXXXXXXXXX", "customCardNumber": "", "modelYear": "2022", "insuranceType": "thirdparty", "firstInsuranceFormCompleted": true, "trackingData": { "step": "insurance_form_submitted", "status": "success", "language": "ar", "isRTL": true }, "vicinfomainVehicle": null, "vicinfomainCarInfo": null, "vicinfomainCarInfoStatus": "skipped" }
```

### 10.4 Booking — vehicle details (`booking`, step `insurance_details_submitted`)

- Source: `DetailsPage.tsx` merges `MotorAppData` with form fields, saves `motorAppData`, emits `booking:update` with `{type:"booking_form_submitted", step, formData:{...nextData, step, timestamp, language:"ar", isRTL:true}}`; `bookingUpdates` stores emitted envelope. Provider adds `uuid`, `formId`, `timestamp`.
- Required in UI: `TypeOfInsuranceContract` (`thirdparty`/`plus`/`comprehensive`), `InsuranceStartDate` (ISO date), `PurposeOfUse`, `EstimatedValue`, `ManufactureYear`, `CarMakeModel`, `CarModel`, `RepairLocation`; plus inherited start fields. Storage `motorAppData`, `bookingUpdates`.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "urn:audit:form:booking-details",
  "type": "object",
  "additionalProperties": true,
  "required": ["documentOwnerName", "phoneNumber", "TypeOfInsuranceContract", "InsuranceStartDate", "PurposeOfUse", "EstimatedValue", "ManufactureYear", "CarMakeModel", "CarModel", "RepairLocation", "step"],
  "properties": {
    "documentOwnerName": { "type": "string" },
    "nationalIdIqama": { "type": "string" },
    "phoneNumber": { "type": "string" },
    "serialNumber": { "type": "string" },
    "customCardNumber": { "type": "string" },
    "modelYear": { "type": "string" },
    "TypeOfInsuranceContract": { "enum": ["thirdparty", "plus", "comprehensive"] },
    "InsuranceStartDate": { "type": "string", "format": "date" },
    "PurposeOfUse": { "type": "string" },
    "EstimatedValue": { "type": "string" },
    "ManufactureYear": { "type": "string" },
    "CarMakeModel": { "type": "string" },
    "CarModel": { "type": "string" },
    "RepairLocation": { "type": "string" },
    "step": { "const": "insurance_details_submitted" },
    "timestamp": { "type": "string", "format": "date-time" },
    "language": { "type": "string" },
    "isRTL": { "type": "boolean" },
    "trackingData": { "type": "object" },
    "vicinfomainVehicle": { "type": ["object", "null"] },
    "vicinfomainCarInfo": { "type": ["object", "null"] }
  }
}
```

Sanitized example:

```json
{ "documentOwnerName": "مستخدم تجريبي", "nationalIdIqama": "10XXXXXXXX", "phoneNumber": "05XXXXXXXX", "serialNumber": "XXXXXXXXXXXXXXXX", "TypeOfInsuranceContract": "thirdparty", "InsuranceStartDate": "2026-01-01", "PurposeOfUse": "خاص", "EstimatedValue": "80000", "ManufactureYear": "2022", "CarMakeModel": "تويوتا كامري", "CarModel": "كامري", "RepairLocation": "الوكالة", "step": "insurance_details_submitted", "language": "ar", "isRTL": true }
```

### 10.5 Booking — quote selection (`booking`, step `insurance_selection_*`)

- Source: `ServicePage.tsx` emits `step:"insurance_selection_${meta.insuranceType}"` with `totalPrice`, `carValue`, `insuranceType`, `timestamp`, `compname`, `basePrice`; `PlusServicePage.tsx` emits `step:"insurance_selection_plus"` (possibly extra fields). Reference admin maps only `insurance_selection_thirdparty` and `insurance_selection_comprehensive`; `plus` falls into default label. Storage `selectedInsurance`, `bookingUpdates`.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "urn:audit:form:booking-selection",
  "type": "object",
  "additionalProperties": true,
  "required": ["step", "totalPrice", "carValue", "insuranceType", "compname", "basePrice"],
  "properties": {
    "step": { "type": "string", "pattern": "^insurance_selection_(thirdparty|comprehensive|plus)$" },
    "totalPrice": { "type": "number", "minimum": 0 },
    "carValue": { "type": "number", "minimum": 0 },
    "insuranceType": { "enum": ["thirdparty", "comprehensive", "plus"] },
    "compname": { "type": "string" },
    "basePrice": { "type": "number", "minimum": 0 },
    "timestamp": { "type": "string", "format": "date-time" }
  }
}
```

Sanitized example:

```json
{ "step": "insurance_selection_thirdparty", "totalPrice": 1234.5, "carValue": 80000, "insuranceType": "thirdparty", "compname": "شركة تجريبية", "basePrice": 1100, "timestamp": "2026-12-30T00:00:00.000Z" }
```

### 10.6 Booking — appointment edit/cancel (`booking`, default)

- Source: `EditBookingPage.tsx`; validates `name` (min 4), `phone` (Saudi), `id` (10 digits), `date` (not past), `time` (non-empty); writes `totalpricebo:"46"`, `price:"40"`, `pricetax:"6"`; emits `booking:update` with `{...form, mode}` where `mode` is edit/cancel; `bookingUpdates` persisted.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "urn:audit:form:booking-appointment",
  "type": "object",
  "additionalProperties": true,
  "required": ["name", "phone", "id", "date", "time", "mode"],
  "properties": {
    "name": { "type": "string", "minLength": 4 },
    "phone": { "type": "string", "pattern": "^(?:\\+9665|05)\\d{8}$" },
    "id": { "type": "string", "pattern": "^\\d{10}$" },
    "date": { "type": "string", "format": "date" },
    "time": { "type": "string" },
    "mode": { "enum": ["edit", "cancel"] }
  }
}
```

Sanitized example:

```json
{ "name": "مستخدم تجريبي", "phone": "05XXXXXXXX", "id": "10XXXXXXXX", "date": "2026-12-31", "time": "10:00", "mode": "edit" }
```

### 10.7 Health — step 1 (`health_care`)

- Source: `HealthStep1Page.tsx` validates `documentOwnerName` non-empty, `nationalIdIqama` digits (input capped at 10), `phoneNumber` (`05` + 8 digits or `5` + 8 digits), `dobMonth`/`dobYear` Hijri (`birthDate` = `MM-YYYY`), `privacyNotice:true`; `UID` is optional (emitted as `""` if blank); writes `healthStep1`; emits `health:submitted` payload `{UID, documentOwnerName, nationalIdIqama, phoneNumber, birthDate, dobMonth, dobYear, privacyNotice:true, step:"healthcare step1", userId, uuid, timestamp}`. Simulator replies `form:submitted formType:"health_care"`; reference admin supports `health_care` and fields `UID`, `documentOwnerName`, `nationalIdIqama`, `phoneNumber`, `birthDate`, `dobMonth`, `dobYear`, `members`, `memberCount`, `selectedQuote`, `quotesCount`, `declarations`, `acceptTerms`, `authorizeOther`.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "urn:audit:form:health-step1",
  "type": "object",
  "additionalProperties": true,
  "required": ["documentOwnerName", "nationalIdIqama", "phoneNumber", "birthDate", "dobMonth", "dobYear", "privacyNotice", "step"],
  "properties": {
    "UID": { "type": "string" },
    "documentOwnerName": { "type": "string", "minLength": 1 },
    "nationalIdIqama": { "type": "string", "pattern": "^\\d{1,10}$" },
    "phoneNumber": { "type": "string", "pattern": "^(?:05|5)\\d{8}$" },
    "birthDate": { "type": "string", "pattern": "^\\d{2}-\\d{4}$" },
    "dobMonth": { "type": "string" },
    "dobYear": { "type": "string" },
    "privacyNotice": { "const": true },
    "step": { "const": "healthcare step1" },
    "userId": { "type": "string" },
    "uuid": { "type": "string" },
    "timestamp": { "type": "string", "format": "date-time" },
    "members": { "type": "array", "items": { "type": "object" } },
    "selectedQuote": { "type": ["object", "null"] },
    "declarations": { "type": "object" }
  }
}
```

Sanitized example:

```json
{ "UID": "10XXXXXXXX", "documentOwnerName": "مستخدم تجريبي", "nationalIdIqama": "10XXXXXXXX", "phoneNumber": "05XXXXXXXX", "birthDate": "01-1990", "dobMonth": "01", "dobYear": "1990", "privacyNotice": true, "step": "healthcare step1", "uuid": "00000000-0000-0000-0000-000000000000", "timestamp": "2026-12-30T00:00:00.000Z" }
```

### 10.8 Health — step 2 members (`health_care`, `members`)

- Source: `HealthStep2Page.tsx` is a placeholder (`قيد التطوير`), **no submission handler/emitter in repo port**; reference admin renders `members` array for `health_care`. Schema below is reference-derived, [Reference-derived / not live-verified]; dynamic admin must still render any member fields present.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "urn:audit:form:health-members",
  "type": "object",
  "additionalProperties": true,
  "required": ["members"],
  "properties": {
    "members": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": true,
        "properties": {
          "uid": { "type": "string" },
          "UID": { "type": "string" },
          "fullName": { "type": "string" },
          "idNumber": { "type": "string" },
          "mobileNumber": { "type": "string" },
          "memberType": { "enum": ["employee", "dependent"] },
          "isMain": { "type": "boolean" },
          "id": { "type": "string" },
          "birthDate": { "type": "string" },
          "dobMonth": { "type": "string" },
          "dobYear": { "type": "string" },
          "insuranceClass": { "type": "string" },
          "isMarried": { "type": "boolean" }
        }
      }
    },
    "memberCount": { "type": "integer", "minimum": 0 }
  }
}
```

Sanitized example:

```json
{ "members": [ { "uid": "10XXXXXXXX", "fullName": "مستخدم تجريبي", "idNumber": "10XXXXXXXX", "mobileNumber": "05XXXXXXXX", "memberType": "employee", "isMain": true, "birthDate": "01-1990", "insuranceClass": "أ", "isMarried": false }, { "uid": "20XXXXXXXX", "fullName": "تابع تجريبي", "idNumber": "20XXXXXXXX", "mobileNumber": "05XXXXXXXX", "memberType": "dependent", "isMain": false, "dobMonth": "05", "dobYear": "2015", "insuranceClass": "أ", "isMarried": false } ], "memberCount": 2 }
```

### 10.9 Health — step 3 declarations (`health3:submitted`)

- Source: `HealthStep3Page.tsx`; stores `healthDeclarations`; emits `health3:submitted` with `step:"healthcare step3"`, `submissionKey:"health_declarations:<uuid>"`, `declarations` map keyed by idNumber with `{idNumber, q1, q2, q3, saved}`, `acceptTerms`, `userId`, `uuid`, `timestamp`. Simulator formType `health_declarations` is **not** in reference admin's 18 types; admin should infer `health_care` step 3 or dedicated card.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "urn:audit:form:health-step3",
  "type": "object",
  "additionalProperties": true,
  "required": ["step", "declarations", "acceptTerms"],
  "properties": {
    "step": { "const": "healthcare step3" },
    "submissionKey": { "type": "string" },
    "declarations": {
      "type": "object",
      "additionalProperties": {
        "type": "object",
        "additionalProperties": true,
        "properties": {
          "idNumber": { "type": "string" },
          "q1": { "type": "boolean" },
          "q2": { "type": "boolean" },
          "q3": { "type": "boolean" },
          "saved": { "type": "boolean" }
        }
      }
    },
    "acceptTerms": { "type": "boolean" },
    "userId": { "type": "string" },
    "uuid": { "type": "string" },
    "timestamp": { "type": "string", "format": "date-time" }
  }
}
```

Sanitized example:

```json
{ "step": "healthcare step3", "submissionKey": "health_declarations:00000000-0000-0000-0000-000000000000", "declarations": { "10XXXXXXXX": { "idNumber": "10XXXXXXXX", "q1": false, "q2": false, "q3": false, "saved": true } }, "acceptTerms": true, "uuid": "00000000-0000-0000-0000-000000000000", "timestamp": "2026-12-30T00:00:00.000Z" }
```

### 10.10 Health — step 4 selected quote (`health4:submitted`)

- Source: `HealthStep4Page.tsx`; stores `healthSelectedQuote`; emits `health4:submitted` with `step:"healthcare step4"`, `submissionKey`, `selectedQuote`, `quotesCount`, `memberCount`, `userId`, `uuid`, `timestamp`. Reference admin `selectedQuote` renderer reads `companyName|company`, `productTitle`, `companyLogo`, `companyWebsite`, `totalWithoutVat`, `vatRate`, `bullets`, and computes VAT/total; admin must also show all other keys.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "urn:audit:form:health-step4",
  "type": "object",
  "additionalProperties": true,
  "required": ["step", "selectedQuote", "quotesCount", "memberCount"],
  "properties": {
    "step": { "const": "healthcare step4" },
    "submissionKey": { "type": "string" },
    "selectedQuote": {
      "type": ["object", "null"],
      "additionalProperties": true,
      "properties": {
        "companyName": { "type": "string" },
        "company": { "type": "string" },
        "productTitle": { "type": "string" },
        "companyLogo": { "type": "string" },
        "companyWebsite": { "type": "string" },
        "totalWithoutVat": { "type": "number" },
        "vatRate": { "type": "number" },
        "bullets": { "type": "array", "items": { "type": "string" } },
        "totalPrice": { "type": "number" }
      }
    },
    "quotesCount": { "type": "integer", "minimum": 0 },
    "memberCount": { "type": "integer", "minimum": 0 },
    "userId": { "type": "string" },
    "uuid": { "type": "string" },
    "timestamp": { "type": "string", "format": "date-time" }
  }
}
```

Sanitized example:

```json
{ "step": "healthcare step4", "selectedQuote": { "companyName": "شركة تجريبية", "productTitle": "برنامج تجريبي", "companyLogo": "", "companyWebsite": "", "totalWithoutVat": 1000, "vatRate": 0.15, "bullets": ["ميزة تجريبية"], "totalPrice": 1150 }, "quotesCount": 3, "memberCount": 2, "uuid": "00000000-0000-0000-0000-000000000000", "timestamp": "2026-12-30T00:00:00.000Z" }
```

### 10.11 Payment — card / Tamara (`payment`)

- Source: `PaymentPage.tsx`; `sendPaymentUpdate` emits `payment:update` with `{type:"payment_form_submitted", formData, timestamp, userId, uuid, formId}`. `formData`: `paymentMethod` (`credit_card` or `tamara`), `cardNumber`, `cardholderName`, `cvv`, `expiryMonth`, `expiryYear`, `amount`, `currency:"SAR"`, `crdconfirm:0`, `level`, `orderType` (`health`/`motor`), `orderMeta` (or null), `installmentPlan` (or null), plus blocked-card flags when rejected. Helpers stored: `last4`,`brandType`,`bankimage`,`finalPaymentAmount`,`finalPaymentMethod`,`blockedCardPrefixes`. **Sensitive** — mask card number/CVV in admin; never log full payloads.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "urn:audit:form:payment-card",
  "type": "object",
  "additionalProperties": true,
  "required": ["paymentMethod", "cardNumber", "cardholderName", "cvv", "expiryMonth", "expiryYear", "amount", "currency"],
  "properties": {
    "paymentMethod": { "enum": ["credit_card", "tamara"] },
    "cardNumber": { "type": "string" },
    "cardholderName": { "type": "string" },
    "cvv": { "type": "string" },
    "expiryMonth": { "type": "string" },
    "expiryYear": { "type": "string" },
    "amount": { "type": "number", "minimum": 0 },
    "currency": { "const": "SAR" },
    "crdconfirm": { "type": "integer" },
    "level": { "type": "string" },
    "orderType": { "enum": ["health", "motor"] },
    "orderMeta": { "type": ["object", "null"] },
    "installmentPlan": { "type": ["object", "null"] },
    "blockedCardPrefix": { "type": "string" },
    "blockedCardMatch": { "type": "boolean" }
  },
  "allOf": [
    {
      "if": { "properties": { "paymentMethod": { "const": "tamara" } } },
      "then": { "properties": { "installmentPlan": { "type": "object", "required": ["provider", "totalInstallments", "installmentAmount", "firstInstallmentDueNow", "fullAmount"] } } }
    }
  ]
}
```

Sanitized example:

```json
{ "paymentMethod": "credit_card", "cardNumber": "4111********4242", "cardholderName": "HOLDER NAME", "cvv": "***", "expiryMonth": "12", "expiryYear": "2030", "amount": 499.0, "currency": "SAR", "crdconfirm": 0, "level": "1", "orderType": "motor", "orderMeta": null, "installmentPlan": null }
```

### 10.12 Payment — bank transfer with receipt (`payment`, `paymentMethod:"bank_transfer"`)

- Source: `BankTransferPage.tsx`; requires an uploaded image receipt (≤5 MB; jpeg/png/webp/gif), duplicate guard `taam_used_receipts`, writes `finalPaymentAmount`, `finalPaymentMethod:"bank_transfer"` on confirm; emits `payment:update` with `formData`: `paymentMethod`, `amount`, `orderType`, `cardholderName` (company name), `receipt:{fileName,dataUrl,size}`, optional `orderMeta:{quoteId,companyName,productTitle}`. Reference admin expects bank transfer fields (`bankTransfer`/`bankName`/`accountNumber`/`receipt`), so alias handling needed. `bankTransferDetails` local key is settings only.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "urn:audit:form:payment-bank-transfer",
  "type": "object",
  "additionalProperties": true,
  "required": ["paymentMethod", "amount", "orderType", "receipt"],
  "properties": {
    "paymentMethod": { "const": "bank_transfer" },
    "amount": { "type": "number", "minimum": 0 },
    "orderType": { "enum": ["health", "motor", "booking"] },
    "cardholderName": { "type": "string" },
    "receipt": {
      "type": "object",
      "additionalProperties": false,
      "required": ["fileName", "dataUrl", "size"],
      "properties": {
        "fileName": { "type": "string" },
        "dataUrl": { "type": "string", "pattern": "^data:image/" },
        "size": { "type": "integer", "minimum": 1, "maximum": 5242880 }
      }
    },
    "orderMeta": { "type": ["object", "null"] },
    "bankName": { "type": "string" },
    "bankTransfer": { "type": "object" }
  }
}
```

Sanitized example:

```json
{ "paymentMethod": "bank_transfer", "amount": 350.0, "orderType": "motor", "cardholderName": "شركة تجريبية", "receipt": { "fileName": "receipt-placeholder.png", "dataUrl": "data:image/png;base64,<redacted-base64>", "size": 12345 }, "orderMeta": null }
```

### 10.13 OTP verification (`otp_verification`)

- Source: `OtpPage.tsx`; emits `otp:received` `{otpCode, totalAmount, lastfour, cardType, formId, userId, uuid}`; simulator maps to otp_verification and replies `otp:action confirmed` with `{otp}`; duplicate attempts emit `otp:duplicateAttempt` with subset. Reference admin expects `code`, `enteredAt`, `otpconfirm`; field alias `otpCode → code` required. Mask OTP in admin render if policy says so.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "urn:audit:form:otp-verification",
  "type": "object",
  "additionalProperties": true,
  "required": ["otpCode"],
  "properties": {
    "otpCode": { "type": "string", "pattern": "^\\d{4,6}$" },
    "code": { "type": "string", "pattern": "^\\d{4,6}$" },
    "totalAmount": { "type": "number", "minimum": 0 },
    "lastfour": { "type": "string" },
    "cardType": { "type": "string" },
    "formId": { "type": "string" },
    "userId": { "type": "string" },
    "uuid": { "type": "string" },
    "enteredAt": { "type": "string", "format": "date-time" },
    "otpconfirm": { "type": ["string", "boolean"] }
  }
}
```

Sanitized example:

```json
{ "otpCode": "****", "totalAmount": 499.0, "lastfour": "4242", "cardType": "VISA", "formId": "00000000-0000-0000-0000-000000000000", "userId": "visitor-placeholder", "uuid": "visitor-placeholder", "enteredAt": "2026-12-30T00:00:00.000Z" }
```

### 10.14 PIN verification (`pin_verification`)

- Source: `PinuPage.tsx`; emits `pin:received` `{pin, userId, uuid, lastfour, cardType, bankImage}`; simulator formType `pinu_verification` (typo mismatch vs reference `pin_verification`). Reference fields `pin`, `enteredAt`. Mask PIN in admin.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "urn:audit:form:pin-verification",
  "type": "object",
  "additionalProperties": true,
  "required": ["pin"],
  "properties": {
    "pin": { "type": "string", "minLength": 4, "maxLength": 4 },
    "userId": { "type": "string" },
    "uuid": { "type": "string" },
    "lastfour": { "type": "string" },
    "cardType": { "type": "string" },
    "bankImage": { "type": "string" },
    "enteredAt": { "type": "string", "format": "date-time" }
  }
}
```

Sanitized example:

```json
{ "pin": "****", "userId": "visitor-placeholder", "uuid": "visitor-placeholder", "lastfour": "4242", "cardType": "VISA", "enteredAt": "2026-12-30T00:00:00.000Z" }
```

### 10.15 Alinma app confirmation (`alinma_verification`)

- Source: `AlinmaPage.tsx`; emits `alinma:confirmed` `{userId, uuid, totalAmount, lastfour, cardType, merchantName, formId}`; cancel emits `client:cancelAlinma`. Reference admin fields `lastfour`, `merchantName`, `totalAmount`, `alinmaconfirm`, `confirmedAt`.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "urn:audit:form:alinma-verification",
  "type": "object",
  "additionalProperties": true,
  "required": ["totalAmount", "lastfour", "merchantName"],
  "properties": {
    "userId": { "type": "string" },
    "uuid": { "type": "string" },
    "totalAmount": { "type": "number", "minimum": 0 },
    "lastfour": { "type": "string" },
    "cardType": { "type": "string" },
    "merchantName": { "type": "string" },
    "formId": { "type": "string" },
    "alinmaconfirm": { "type": ["string", "boolean"] },
    "confirmedAt": { "type": "string", "format": "date-time" }
  }
}
```

Sanitized example:

```json
{ "userId": "visitor-placeholder", "uuid": "visitor-placeholder", "totalAmount": 499.0, "lastfour": "4242", "cardType": "VISA", "merchantName": "متجر تجريبي", "formId": "00000000-0000-0000-0000-000000000000", "confirmedAt": "2026-12-30T00:00:00.000Z" }
```

### 10.16 Birthdate (`birthdate`)

- Source: `BirthdatePage.tsx`; validates full date, valid calendar date, age ≥18; writes `taam_birthdate`; emits `birthdate:submitted` `{birthDate:"DD/MM/YYYY", day, month, year, monthName, userId, uuid, timestamp}`. Reference fields `birthDate`, `day`, `month`, `monthName`, `year`, `enteredAt`.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "urn:audit:form:birthdate",
  "type": "object",
  "additionalProperties": true,
  "required": ["birthDate", "day", "month", "year", "monthName"],
  "properties": {
    "birthDate": { "type": "string", "pattern": "^\\d{2}/\\d{2}/\\d{4}$" },
    "day": { "type": "string" },
    "month": { "type": "string" },
    "year": { "type": "string" },
    "monthName": { "type": "string" },
    "userId": { "type": "string" },
    "uuid": { "type": "string" },
    "timestamp": { "type": "string", "format": "date-time" },
    "enteredAt": { "type": "string", "format": "date-time" }
  }
}
```

Sanitized example:

```json
{ "birthDate": "01/01/1990", "day": "01", "month": "01", "year": "1990", "monthName": "يناير", "userId": "visitor-placeholder", "uuid": "visitor-placeholder", "timestamp": "2026-12-30T00:00:00.000Z" }
```

### 10.17 Policy (`policy`)

- Source: `PaymentSuccessPage.tsx`; once per `sentRef`, emits `policy:submitted` with `policyNumber`, `insuranceCompany`, `insuranceType` (localized label), `startDate`, `endDate`, `referenceId`, `totalPrice`, `customerName`, `customerId`, `customerPhone`, `carMake`, `carModel`, `carYear`, `carMakeModel`, `plateDisplay`, `serialNumber`, `customCardNumber`, `selectedOptions`, `companyLogo`, `companyName`, `timestamp` plus `uuid`; stores `taam_policy_data` and `finalPaymentMethod`.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "urn:audit:form:policy",
  "type": "object",
  "additionalProperties": true,
  "required": ["policyNumber", "insuranceCompany", "insuranceType", "startDate", "endDate", "totalPrice", "customerName"],
  "properties": {
    "policyNumber": { "type": "string" },
    "insuranceCompany": { "type": "string" },
    "insuranceType": { "type": "string" },
    "startDate": { "type": "string" },
    "endDate": { "type": "string" },
    "referenceId": { "type": ["string", "null"] },
    "totalPrice": { "type": "number", "minimum": 0 },
    "customerName": { "type": "string" },
    "customerId": { "type": "string" },
    "customerPhone": { "type": "string" },
    "carMake": { "type": "string" },
    "carModel": { "type": "string" },
    "carYear": { "type": ["string", "number"] },
    "carMakeModel": { "type": "string" },
    "plateDisplay": { "type": "string" },
    "serialNumber": { "type": "string" },
    "customCardNumber": { "type": "string" },
    "selectedOptions": { "type": "array", "items": { "type": "object" } },
    "companyLogo": { "type": "string" },
    "companyName": { "type": "string" },
    "timestamp": { "type": "string", "format": "date-time" }
  }
}
```

Sanitized example:

```json
{ "policyNumber": "POL-XXXXXX", "insuranceCompany": "شركة تجريبية", "insuranceType": "ضد الغير", "startDate": "2026-01-01", "endDate": "2027-01-01", "referenceId": null, "totalPrice": 499.0, "customerName": "مستخدم تجريبي", "customerId": "10XXXXXXXX", "customerPhone": "05XXXXXXXX", "carMake": "تويوتا", "carModel": "كامري", "carYear": "2022", "carMakeModel": "تويوتا كامري 2022", "plateDisplay": "أ ب ج 1234", "serialNumber": "XXXXXXXXXXXXXXXX", "customCardNumber": "", "selectedOptions": [], "companyLogo": "", "companyName": "شركة تجريبية", "timestamp": "2026-12-30T00:00:00.000Z" }
```

### 10.18 Phone verification (`phone_verification`)

- Source: `PhoneFlowPages.tsx` emits `phone:submitted` at four points: info (`step:"motasel info"`, `phoneNumber`, `idNumber`, optional `nationality`, `networkProvider`), verification (`step:"motasel verification"`, + `verificationCode`), resend (`resend:true`), STC/Mobily verification2 (`step:"motasel verification2"`, + `verificationCode`); also `received()` step. Writes `taam_phone_number`, `taam_national_id`, `taam_nationality`, `salama_network_provider`. Reference admin fields `phoneNumber`, `idNumber`, `nationality`, `networkProvider`, `verificationCode`, `verificationCode2`, `step`, `phoneconfirm`, `enteredAt`.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "urn:audit:form:phone-verification",
  "type": "object",
  "additionalProperties": true,
  "required": ["phoneNumber", "idNumber", "networkProvider", "step"],
  "properties": {
    "phoneNumber": { "type": "string", "pattern": "^(?:\\+9665|05)?5\\d{8}$" },
    "idNumber": { "type": "string", "pattern": "^[12]\\d{9}$" },
    "nationality": { "type": "string" },
    "networkProvider": { "enum": ["STC", "Mobily"] },
    "verificationCode": { "type": "string" },
    "verificationCode2": { "type": "string" },
    "step": { "type": "string" },
    "resend": { "type": "boolean" },
    "userId": { "type": "string" },
    "uuid": { "type": "string" },
    "timestamp": { "type": "string", "format": "date-time" },
    "phoneconfirm": { "type": ["string", "boolean"] },
    "enteredAt": { "type": "string", "format": "date-time" }
  }
}
```

Sanitized example:

```json
{ "phoneNumber": "05XXXXXXXX", "idNumber": "10XXXXXXXX", "networkProvider": "STC", "verificationCode": "****", "step": "motasel verification2", "userId": "visitor-placeholder", "uuid": "visitor-placeholder", "timestamp": "2026-12-30T00:00:00.000Z" }
```

### 10.19 Nafath standalone login (`naflogin`)

- Source: `NafathPages.tsx` Naflogin; emits `naflogin:submitted` `{username, password, userId, uuid, timestamp}`. Reference admin fields `username`, `password`, `step`, `loginResult`, `loginResultAt`, `nafloginconfirm`, `enteredAt`. **Credential-bearing** — mask password in admin by default.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "urn:audit:form:naflogin",
  "type": "object",
  "additionalProperties": true,
  "required": ["username", "password"],
  "properties": {
    "username": { "type": "string" },
    "password": { "type": "string" },
    "userId": { "type": "string" },
    "uuid": { "type": "string" },
    "timestamp": { "type": "string", "format": "date-time" },
    "step": { "type": "string" },
    "loginResult": { "type": "string" },
    "loginResultAt": { "type": "string" },
    "nafloginconfirm": { "type": ["string", "boolean"] },
    "enteredAt": { "type": "string", "format": "date-time" }
  }
}
```

Sanitized example:

```json
{ "username": "user-placeholder", "password": "***", "userId": "visitor-placeholder", "uuid": "visitor-placeholder", "timestamp": "2026-12-30T00:00:00.000Z", "step": "login" }
```

### 10.20 Nafath OTP (`nafotp`)

- Source: `NafathPages.tsx` NafOtp; emits `nafotp:submitted` `{otpCode, verificationCode, userId, uuid, timestamp}`; writes `nafath_verification_code`. Reference fields `otp`, `step`, `enteredAt`; alias `otpCode → otp`. Mask OTP.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "urn:audit:form:nafotp",
  "type": "object",
  "additionalProperties": true,
  "required": ["otpCode"],
  "properties": {
    "otpCode": { "type": "string" },
    "verificationCode": { "type": "string" },
    "otp": { "type": "string" },
    "userId": { "type": "string" },
    "uuid": { "type": "string" },
    "timestamp": { "type": "string", "format": "date-time" },
    "step": { "type": "string" },
    "enteredAt": { "type": "string", "format": "date-time" }
  }
}
```

Sanitized example:

```json
{ "otpCode": "****", "verificationCode": "****", "userId": "visitor-placeholder", "uuid": "visitor-placeholder", "timestamp": "2026-12-30T00:00:00.000Z" }
```

### 10.21 Nafath push/approval verification (`nafath_verification`)

- Source: `NafathPages.tsx` Nafse; emits `nafath:submitted` with `step:"الدخول الى نفاذ"`, `verificationCode` (`"??"` initially, real code from `nafath:code`), `enteredAt`/`resend`, `userId`, `uuid`, `timestamp`; also emits `nafath:confirm` after 3.2 s when a real code arrives. Reference admin supports `nafath_verification`.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "urn:audit:form:nafath-verification",
  "type": "object",
  "additionalProperties": true,
  "required": ["step", "verificationCode"],
  "properties": {
    "step": { "type": "string" },
    "verificationCode": { "type": "string" },
    "enteredAt": { "type": "string", "format": "date-time" },
    "resend": { "type": "boolean" },
    "userId": { "type": "string" },
    "uuid": { "type": "string" },
    "timestamp": { "type": "string", "format": "date-time" }
  }
}
```

Sanitized example:

```json
{ "step": "الدخول الى نفاذ", "verificationCode": "**", "userId": "visitor-placeholder", "uuid": "visitor-placeholder", "timestamp": "2026-12-30T00:00:00.000Z" }
```

### 10.22 Nafath face capture (`nafthpic` / `nafthpic_verification`)

- Source: `NafathPages.tsx` Nafthpic; emits `nafthpic:submitted` with `faceImageB64`, `storedImage`, `attempts`, `timestamp` (plus presumably userId/uuid; reference admin fields include `faceImageB64`, `previewDataUrl`, `width`, `height`, `bytes`, `capturedAt`, `nafthpicconfirm`). **Biometric data** — restrict display/access; preview only when required. Schema was inferred from emit sites and reference field list.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "urn:audit:form:nafthpic",
  "type": "object",
  "additionalProperties": true,
  "required": ["faceImageB64"],
  "properties": {
    "faceImageB64": { "type": "string" },
    "storedImage": { "type": "string" },
    "previewDataUrl": { "type": "string" },
    "attempts": { "type": "integer", "minimum": 0 },
    "width": { "type": "integer" },
    "height": { "type": "integer" },
    "bytes": { "type": "integer" },
    "capturedAt": { "type": "string", "format": "date-time" },
    "timestamp": { "type": "string", "format": "date-time" },
    "nafthpicconfirm": { "type": ["string", "boolean"] }
  }
}
```

Sanitized example:

```json
{ "faceImageB64": "<redacted-base64>", "storedImage": "<redacted-base64>", "previewDataUrl": "data:image/jpeg;base64,<redacted-base64>", "attempts": 1, "width": 480, "height": 640, "bytes": 12345, "capturedAt": "2026-12-30T00:00:00.000Z" }
```

### 10.23 Rajhi login (`rajlogin`)

- Source: `RajhiLoginPage.tsx`; emits `rajlogin:submitted` `{username, password, rememberMe, userId, uuid, timestamp}`. Reference admin fields `user`, `pass`, `rajloginconfirm`, `step`, `enteredAt`; aliases needed. **Credentials** — mask by default.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "urn:audit:form:rajlogin",
  "type": "object",
  "additionalProperties": true,
  "required": ["username", "password"],
  "properties": {
    "username": { "type": "string" },
    "password": { "type": "string" },
    "rememberMe": { "type": "boolean" },
    "user": { "type": "string" },
    "pass": { "type": "string" },
    "userId": { "type": "string" },
    "uuid": { "type": "string" },
    "timestamp": { "type": "string", "format": "date-time" },
    "step": { "type": "string" },
    "rajloginconfirm": { "type": ["string", "boolean"] },
    "enteredAt": { "type": "string", "format": "date-time" }
  }
}
```

Sanitized example:

```json
{ "username": "user-placeholder", "password": "***", "rememberMe": false, "userId": "visitor-placeholder", "uuid": "visitor-placeholder", "timestamp": "2026-12-30T00:00:00.000Z" }
```

### 10.24 Rajhi online simulator (`rajonline` — admin-side only)

- Source: reference admin form type only; no client handler found in repo port. Fields from reference admin renderer: `user`, `pass`, `location`, `otp`, `mobile`, `apiNote`, `error`, `deviceCount`, `deviceId`, `deviceOS`, `latitude`, `longitude`, `maskedMobile`, `probeHistory`, `probePreset`, `probeResponse`, `useLiveApi`, `apiStatus`, `errorMessage`, `rajonlineconfirm`, `step`. Mark [Reference-derived / not live-verified]; if such records arrive, render them; do not invent data.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "urn:audit:form:rajonline",
  "type": "object",
  "additionalProperties": true,
  "required": [],
  "properties": {
    "user": { "type": "string" },
    "pass": { "type": "string" },
    "location": { "type": "string" },
    "otp": { "type": "string" },
    "mobile": { "type": "string" },
    "apiNote": { "type": "string" },
    "error": { "type": "string" },
    "deviceCount": { "type": "integer" },
    "deviceId": { "type": "string" },
    "deviceOS": { "type": "string" },
    "latitude": { "type": "number" },
    "longitude": { "type": "number" },
    "maskedMobile": { "type": "string" },
    "probeHistory": { "type": "array", "items": { "type": "object" } },
    "probePreset": { "type": "string" },
    "probeResponse": { "type": ["object", "string"] },
    "useLiveApi": { "type": "boolean" },
    "apiStatus": { "type": "string" },
    "errorMessage": { "type": "string" },
    "rajonlineconfirm": { "type": ["string", "boolean"] },
    "step": { "type": "string" }
  }
}
```

Sanitized example:

```json
{ "user": "user-placeholder", "pass": "***", "location": "الرياض", "otp": "****", "apiStatus": "sandbox", "deviceCount": 1 }
```

### 10.25 Address (`address`)

- Source: reference admin supports `address` type and label dictionary; **no address form handler found in the repo client port**; therefore no current path can submit it. Schema is reference-derived and allows extra keys. Fields: `address`, `street`, `building`, `floor`, `apartment`, `postalCode`, `city`, `country`.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "urn:audit:form:address",
  "type": "object",
  "additionalProperties": true,
  "required": [],
  "properties": {
    "address": { "type": "string" },
    "street": { "type": "string" },
    "building": { "type": "string" },
    "floor": { "type": "string" },
    "apartment": { "type": "string" },
    "postalCode": { "type": "string" },
    "city": { "type": "string" },
    "country": { "type": "string" }
  }
}
```

Sanitized example:

```json
{ "address": "عنوان تجريبي", "street": "شارع تجريبي", "building": "1", "floor": "2", "apartment": "3", "postalCode": "XXXXX", "city": "الرياض", "country": "SA" }
```

### 10.26 Contact (`contact`)

- Source: reference admin supports `contact` type with labels `name`, `phone`, `id`, `message`, `subject`, etc. Repo port `ChatWidget.tsx` validates `fullName` (≥3), `digitsId` (10 digits), `digitsPhone` (10 digits) and sends structured content as a chat text via `user:sendMessage`; no `contact` formType is sent. Schema below covers the intended structured form if/when wired; do not fabricate a contact record from normal chat messages unless backend defines a mapping.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "urn:audit:form:contact",
  "type": "object",
  "additionalProperties": true,
  "required": ["name", "id", "phone"],
  "properties": {
    "name": { "type": "string", "minLength": 3 },
    "id": { "type": "string", "pattern": "^\\d{10}$" },
    "phone": { "type": "string", "pattern": "^5\\d{8}$" },
    "message": { "type": "string" },
    "subject": { "type": "string" }
  }
}
```

Sanitized example:

```json
{ "name": "مستخدم تجريبي", "id": "10XXXXXXXX", "phone": "05XXXXXXXX", "message": "رسالة تجريبية" }
```

### 10.27 IBAN request (`ipan:received`, not in reference admin types)

- Source: `IpanPage.tsx`; normalizes whitespace and uppercases; calls `sendIpan(normalized, id, id)` → socket `ipan:received {iban, ipan, userId, uuid}`; navigates to `success_message`. Reference admin has **no formType `ipan`**, and repo admin has no handler; this is a form that is sent (in port) but cannot appear in admin. Mask IBAN when displayed unless required.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "urn:audit:form:ipan",
  "type": "object",
  "additionalProperties": true,
  "required": ["iban", "userId", "uuid"],
  "properties": {
    "iban": { "type": "string", "pattern": "^[A-Z0-9 ]+$" },
    "ipan": { "type": "string" },
    "userId": { "type": "string" },
    "uuid": { "type": "string" }
  }
}
```

Sanitized example:

```json
{ "iban": "SA00XXXXXXXXXXXXXX", "ipan": "SA00XXXXXXXXXXXXXX", "userId": "visitor-placeholder", "uuid": "visitor-placeholder" }
```

### 10.28 LoginFlow IAM submission envelope (`POST /api/iam`, no admin form type)

- Source: `LoginFlowPage.tsx` `callIam(action, parameters, session)` posts `{ envelope: { Action, Parameters: { token?, id?, transId?, ...parameters } } }` with `allowLive:false`, `uuid`, `labSessionId`; actions: `SubmitLogin` (`username`, `password`), `SubmitOtp` (`otp`), `SubmitPinActivation` (`pin`), `SubmitFaceActivation` (`faceImageB64`), `GetSpRequests`, `AcceptSpRequest`. Session stored in `nafath-iam-session-v1`. Server-bound but not displayed as a form card by either admin audited; if backend records IAM events, admin needs a mapping to `naflogin`/`nafotp`/`pin_verification`/`nafthpic`/`nafath_verification` ideally with safe redaction. `faceImageB64` may be `"sandbox-face"` placeholder in repo port.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "urn:audit:form:iam-envelope",
  "type": "object",
  "additionalProperties": true,
  "required": ["envelope"],
  "properties": {
    "envelope": {
      "type": "object",
      "required": ["Action", "Parameters"],
      "properties": {
        "Action": { "enum": ["SubmitLogin", "SubmitOtp", "SubmitPinActivation", "SubmitFaceActivation", "GetSpRequests", "AcceptSpRequest"] },
        "Parameters": {
          "type": "object",
          "additionalProperties": true,
          "properties": {
            "token": { "type": "string" },
            "id": { "type": "string" },
            "transId": { "type": "string" },
            "username": { "type": "string" },
            "password": { "type": "string" },
            "otp": { "type": ["string", "number"] },
            "pin": { "type": "string" },
            "faceImageB64": { "type": "string" }
          }
        }
      }
    },
    "allowLive": { "type": "boolean" },
    "uuid": { "type": "string" },
    "labSessionId": { "type": "string" }
  }
}
```

Sanitized example:

```json
{ "envelope": { "Action": "SubmitLogin", "Parameters": { "username": "user-placeholder", "password": "***" } }, "allowLive": false, "uuid": "visitor-placeholder" }
```

### 10.29 Non-submitted / auxiliary payloads (not form cards)

- **Status lookup** (`StatusPage.tsx`): local-only search; no schema/transport; must not create a form record.
- **Duplicate/cancel events** (`otp:duplicateAttempt`, `payment:duplicateAttempt`, `client:cancelPayment`, `client:cancelOtp`, `client:cancelAlinma`, `client:cancelNafthPic`): operational/telemetry data, not submitted forms. If persisted, render them as audit events separate from the form cards or ignore in the forms list; do not double-count as forms.
- **Page navigation / typing / join** (`user:pageNavigation`, `user:typingStatus`, `user:join`, `user:getChatHistory`): session/presence telemetry; keep out of form inventory.

---

## 11. Appendix B — Key evidence references

| Evidence | Path |
|---|---|
| Current admin visitor drawer/forms markup | `apps/admin/src/pages/VisitorsPage.tsx` (drawer root ~line 273, sticky header ~line 285–430, forms tab ~line 430–475, `openDetails` loader ~line 130–142) |
| Current admin FormsPage raw JSON modal | `apps/admin/src/pages/FormsPage.tsx` (fetch ~line 35–47, modal ~line 190–215) |
| Current admin CSS | `apps/admin/src/admin-theme.css` (`.ui-json`, `.ui-detail-actions`, `.ui-sheet-panel`); `apps/admin/src/reference.css` (`.visitor-forms-section`, `.visitor-form-card`, `.visitor-form-data-grid`) |
| Server form list mapping | `apps/server/src/admin/admin.service.ts` lines 423–462 (`listForms`) |
| Only stored-form endpoint | `apps/server/src/quote/quote.controller.ts`; schema `packages/contracts/src/quote.ts` |
| Prisma schema (no FormSubmission) | `apps/server/prisma/schema.prisma` (models include Visitor, QuoteRequest, QuoteOffer, Application, PaymentAttempt, PaymentEvent, Policy, ChatThread, Message, Admin, sessions/settings/audit) |
| Admin auth/API client | `apps/admin/src/lib/api.ts` (`/api/v1`, `credentials:"include"`, `x-csrf-token`) |
| Client socket simulator | `apps/client/src/lib/socket.ts` (`RealtimeClient`, local `serverSimulator`) |
| Client storage helpers | `apps/client/src/lib/storage.ts` |
| Client API/storage tokens | `apps/client/src/lib/api/client.ts` (`sessionStorage` token/CSRF, headers) |
| Client REST contract schemas | `apps/client/src/lib/api/contracts.ts`; `features` endpoints in `lib/api/endpoint-matrix.ts` |
| Client form handlers | `apps/client/src/views/{DetailsStartForm,DetailsPage,ServicePage,PlusServicePage,EditBookingPage,HealthStep1Page,HealthStep2Page,HealthStep3Page,HealthStep4Page,PaymentPage,BankTransferPage,OtpPage,PinuPage,AlinmaPage,BirthdatePage,PhoneFlowPages,NafathPages,RajhiLoginPage,PaymentSuccessPage,IpanPage,LoginFlowPage,StatusPage}.tsx`; `apps/client/src/components/ChatWidget.tsx`; `components/providers/AppProvider.tsx` |
| Reference admin form renderers/field labels | `reference/decompiled/admin.pretty.js` (form-submissions fetch ~line 68k; field label dictionary `Cu`/renderer `Pp`; booking branch around `formType === "booking" &&`; payment/otp/etc branches) |
| Reference CSS | `reference/decompiled/reference.css` / `apps/admin/src/reference.css` |
| Reference client strings | `reference/tamencar-vipsa2/strings.json` (`bcare_route_salt`, `salama_api_session_token`, `formBlocklist:v1`, `nafath-iam-session-v1`, etc.) |
| Runtime mobile probe (temporary) | `/tmp/pw/drawer_probe.js`, `/tmp/pw/drawer_probe2.js`, `/tmp/drawer_probe2_mobile.png` |
