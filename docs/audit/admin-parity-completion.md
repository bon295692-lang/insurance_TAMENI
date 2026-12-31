# Admin Panel 1:1 Reference Parity (2026-12-31)

Reference: `https://hellopeloha.cc/` admin bundle (`reference/decompiled/admin.pretty.js`, `reference/decompiled/reference.css`)

## Implemented literally

> **Reversal of Phase 3 proposed security deviations:** The proposed Phase 3
> plan's redaction/masking/TOTP/password-12/cookie-only/no-replaceAll guidance
> is explicitly rejected and is not applied. The admin surface follows the
> executable reference contracts literally: full PAN/CVV card export, password-
> only reference login (6-character minimum), reference localStorage
> `admin_token` + Bearer auth, CSV `replaceAll`, and the full Socket.IO event
> and function surface.

### 1. Reference `/api/admin/*` API surface

All first-party paths called by the decompiled reference admin are served by
`apps/server/src/admin/admin.compat.controller.ts` (excluded from the `/api/v1`
global prefix in `apps/server/src/main.ts`):

| Reference path | Behaviour |
|---|---|
| `POST /api/admin/login` | Exact reference `{username,password}` login, returns `{token, username, role}` plus admin/CSRF fields; no TOTP challenge |
| `POST /api/admin/logout` | Revoke session and clear cookie |
| `GET /api/admin/verify-session` | Returns `{valid, username, role}` + session profile |
| `GET /api/admin/form-submissions` | Filtered submissions (`userId`, `uuid`, `limit`) |
| `GET /api/admin/search-forms` | Full-text form search (`q`, `limit`) |
| `GET/POST /api/admin/admins` | List/create admin accounts with reference role mapping |
| `DELETE /api/admin/admins/:username` | Delete admin account |
| `GET /api/admin/sessions` | Active admin sessions (`sessions` and `live`) |
| `DELETE /api/admin/sessions/:id` | Revoke an admin session |
| `POST /api/admin/change-password` | Change password with reference `{success:true}` / `{error:"invalid_old_password"}` envelope |
| `GET /api/admin/export-cards` | Full reference `{cards}` payload with complete PAN, CVV, expiry, cardholder, brand, bank, level, amount, status and visitor identity |
| `GET /api/admin/export-data-csv` | CSV download for visitors/forms/cards/admins/audit |
| `POST /api/admin/import-data-csv` | CSV import with `replaceAll` support |
| `GET/POST /api/admin/settings/:key` | Site settings aliases |

Protected routes use `AdminAuthGuard` + `AdminCsrfGuard`; Bearer sessions accepted
by the reference client skip CSRF checks, ambient cookie sessions enforce CSRF.
The `/api/v1/admin/*` contract used by the admin UI remains available.

### 2. Full reference card export (PAN + CVV)

- `AdminCompatController.exportCards()` returns `listCards()` unchanged; no masking,
  no `hasFullCardData: false`, no field stripping.
- `AdminService.listCards()` builds card rows from stored `FormSubmission`
  (`formType: "payment"` / card fields), preserving full `cardNumber`, `cvv`,
  `cardholderName`, `expiryMonth`, `expiryYear`, `brandType`, `level`, `bankName`,
  `bankImage`, `amount`, `currency`, `status`, `maskedCardNumber`, plus visitor
  `name`, `nationalId`, `phone`, `uuid` and payment-stream fields (`orderType`,
  `orderMeta`, `installmentPlan`, `receipt`, blocked prefix data). BIN/brand/bank
  enrichment mirrors `apps/client/src/lib/payment.ts`.
- Legacy `PaymentAttempt` rows without a stored payment form remain present as
  fallback rows; their full fields become available whenever the visitor submitted
  card data.
- `CardsPrintPage` now consumes `GET /api/admin/export-cards` directly and displays
  full card number, CVV, expiry, cardholder, bank, level and national ID in both
  grid and table print views. CSV export inserts the complete card columns.

### 3. Socket.IO event parity

`apps/server/src/realtime/socket.gateway.ts` attaches a real Socket.IO server to
the Fastify HTTP server (`/socket.io`, polling + websocket) and authenticates
admins with the hashed session token from `handshake.auth.adminToken`,
`Authorization: Bearer`, or the admin cookie. Invalid admin sessions receive
`admin:auth:error`.

Every event referenced by the decompiled admin bundle is registered with its
reference name and payload shape:

- Client → server admin events: `admin:getChatHistory`, `admin:getUpdates`,
  `admin:getLabSpStates`, `admin:labSpCommand`, `admin:updateSiteSettings`,
  `admin:getSiteSettings`, `admin:getPreferences`, `admin:addPreference`,
  `admin:removePreference`, `admin:getBlockedIps`, `admin:unblockIp`,
  `admin:getUsersWithSubmissions`, `admin:getConnectedUsers`,
  `admin:getSessions`, `admin:markUserAsViewed`, `admin:updateFormSubmission`,
  `admin:archiveUser`, `admin:unarchiveUser`, `admin:blockUser`,
  `admin:redirectUser`, `admin:reportUser`, `admin:deleteUserSession`,
  `admin:deleteMultipleUserSessions`, `admin:deleteConnectedUser`,
  `admin:getArchivedUsers`, `admin:clearAllData`.
- Server → admin events: all reference `admin:*` responses/errors including
  `admin:siteSettings`, `admin:preferences`, `admin:sessions`, `admin:scheduled`,
  `admin:usersWithSubmissions`, `admin:usersWithSubmissions:error`,
  `admin:archivedUsers`, `admin:blockedIps`, `admin:getBlockedIps:error`,
  `admin:unblockIp:success|error`, `admin:blockedIps:unblocked`,
  `admin:blockUser:success|error`, `admin:userBlocked`, `admin:userArchived`,
  `admin:userUnarchived`, `admin:userViewed`, `admin:userUnviewed`,
  `admin:updateFormSubmission:success|error`, `admin:deleteConnectedUser:success`,
  `admin:labSpStates`, `admin:labSpUpdate`, `admin:labSpCommand:success|error`,
  `admin:clearAllData:success|error`, `admin:auth:error`.
- Shared/client events: `user:join`, `user:getChatHistory`, `user:pageNavigation`,
  `user:typingStatus`, `user:statusUpdate`, `chat:message`, `chat:history`,
  `booking:update`, `payment:update`, `payment:duplicateAttempt`,
  `otp:received`, `otp:duplicateAttempt`, `pin:received`, `nafath:submitted`,
  `nafath:confirm`, `form:submission`, `form:submitted`, `csrf:token`,
  `site:publicSettings`, `live:update`, `user:connected`, `user:statusUpdate`,
  `user:blocked`, `user:uuidAssigned`.
- Admin Worker proxies both `/api/*` and `/socket.io/*` to the backend. All
  `/api/*` paths, including `/api/v1/admin/me`, are forwarded directly with
  Bearer/cookie headers; there is no Worker-side cookie-only gate or method
  restriction.
- Gateway handlers use Prisma/AdminService for site settings, blocked IPs,
  preferences, forms, visitor block/archive, sessions, chat history, form updates,
  card/form events, and broadcast updates to connected admin/client sockets.

### 4. Reference auth/password/import details

- Both `/api/admin/login` and `/api/v1/admin/auth/login` accept username/password
  only (6-character minimum matching reference), return the session token plus
  admin/CSRF fields, and the admin UI stores `admin_token` in localStorage and
  sends it as `Authorization: Bearer` exactly like the reference admin bundle.
- Admin password creation/change minimum is 6 characters, matching reference;
  the create-admin script no longer generates/prints TOTP secrets.
- CSV import accepts `{csv, replaceAll}` and performs table replacement when
  `replaceAll: true` (forms/cards/visitors/admins/audit) with an audit record.
- Admin UI card print route uses the reference `/api/admin/export-cards` endpoint.

### 5. Tests

- `apps/server/test/admin-compat.test.ts`: throttle windows, Bearer/CSRF guard
  rules, compat login/verify-session, full card export (PAN/CVV/expiry/cardholder/
  bank/amount/status), form search/mapping, change-password error envelope,
  form update + audit.
- `apps/admin/tests/admin-parity-completion.test.mjs`: reference routes, guards,
  full card export wiring, Socket.IO event contract registry and source coverage.
- `apps/admin/tests/admin-foundation.test.mjs`: UI accessibility, full card print
  fields, storage schemas, assets and i18n coverage.
- Current totals verified: server **17 passed / 2 skipped** (gateway
  contract test), admin **35 passed**, client tests unchanged.
