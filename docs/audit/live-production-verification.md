# Live Production Verification

Verified at `2026-12-31T04:04Z` against the live domains:

- Customer site: `https://insurance-tameni-client.tegaraowner.workers.dev`
- Admin panel: `https://insurance-tameni-admin.tegaraowner.workers.dev`
- Backend: `https://153.79.230.3.sslip.io`

## Backend and direct Socket.IO

- `GET /api/v1/health` -> **200**, service `insurance-api` healthy.
- `GET /socket.io/?EIO=4&transport=polling` -> **200**, Engine.IO open packet `0{...}` with `sid`.
- Authenticated Socket.IO polling session (`adminToken` handshake):
  - Connection accepted without `admin:auth:error`.
  - `admin:getSiteSettings` -> `admin:siteSettings` event received.
  - `admin:getConnectedUsers` -> `user:connected` event received.
- Production backend container is healthy; startup logs show the application started successfully.

## Customer site domain

Verified with live Playwright desktop (1440x900) and mobile (390x844) sessions:

- Routes returned **200** and rendered:
  - `/`, `/quote/health`, `/insurance/motor`, `/support`, `/legal/privacy`, `/otp`,
    `/account`, `/download/nafath`, `/legal/health-rules`, `/status/test-ref`.
- RTL document direction and Arabic titles rendered correctly; English toggle changed
  `lang`/`dir` to `en`/`ltr` and toggled back.
- No horizontal overflow on checked desktop/mobile routes.
- Self-hosted fonts loaded: `Cairo` and `Readex Pro` ready; no external font requests.
- Client API proxy `/api/v1/health` -> **200**.
- Referenced image assets returned **200** on direct request (`smecover`, `motor_bg_ar`, `doctor`).
- Observed non-blocking items:
  - Google reCAPTCHA loaded its third-party script; Chrome logged
    `requestStorageAccess: Permission denied.` from that embed. No page errors occurred.
  - Fresh sessions navigating to `/quote/motor` or `/checkout` were client-side sent to `/`.
    `/quote/health` remained on `/quote/health`.
  - `/payment` and `/login` are not application routes and rendered the 404 page.

## Admin panel domain

### Working live API checks

- `POST /api/admin/login` with supplied admin credentials, body
  `{ "username": "...", "password": "..." }` (no TOTP field) -> **201** with
  `token`, `admin`, `csrfToken`, `expiresAt`; role `superadmin`.
- `GET /api/admin/verify-session` with Bearer token -> **200**, `valid: true`.
- `GET /api/admin/admins` -> **200** (2 admins).
- `GET /api/admin/sessions` -> **200** (3 sessions, 3 live).
- `GET /api/admin/settings/blockedCards` -> **200**.
- `GET /api/admin/form-submissions?limit=5` -> **200** (5 submissions).
- `GET /api/admin/search-forms?q=a&limit=5` -> **200** (5 results).
- `GET /api/admin/export-cards` with Bearer token -> **200**, 1 card returned.
  - Full field presence counts: `cardNumber`, `maskedCardNumber`,
    `cardholderName`, `cvv`, `expiryMonth`, `expiryYear`, `brandType`, `level`,
    `bankName`, `amount`, `currency`, `status` all `1/1`.
  - Full PAN present, CVV present, no masked-only fallback and no
    `hasFullCardData` flag in the payment object.
- `GET /api/v1/admin/cards` with Bearer token -> **200**, 1 item with full PAN,
  CVV and payment object.
- `GET /api/admin/export-data-csv?table=cards` -> **200** (`text/csv`), 1 data row;
  columns include `cardNumber`, `cvv`, `cardholderName`, `expiryMonth`,
  `expiryYear`, `brandType`, `level`, `bankName`, `amount`, `currency`,
  `status`, `name`, `nationalId`, `uuid`.
- `POST /api/admin/logout` -> **201**, `ok: true`; verification session revoked.

### Live deployed admin Worker findings

- The live Worker serves the older admin bundle `/assets/index-S2y5ykPB.js`
  rather than the current local build `/assets/index-D0BqJ6VA.js`.
- Live `/login` still renders a required `totpCode` input and the legacy TOTP
  notice; login succeeds because the new backend is password-only and ignores
  the extra legacy field.
- Live localStorage `admin_token` is a 64-character legacy CSRF value and does
  not equal the session token returned by login.
- Live `/cards-print` has no full-card/CVV labels or rendered card table;
  live `/payments` still displays only `آخر 4` last-4 information.
- Live admin `/socket.io/?EIO=4&transport=polling` returns an HTML document
  (**200**, `text/html`), not an Engine.IO open packet; the backend Socket.IO
  endpoint itself is working.
- Live `/api/v1/admin/me` through the Worker rejects Bearer-only requests with
  **401** due to the old Worker cookie-only gate. The source Worker has been
  updated to proxy `/api/v1/admin/me` directly with Bearer/cookie headers, but
  the live Worker has not been redeployed.
- Authenticated admin UI pages checked after login: `/dashboard`, `/visitors`,
  `/forms`, `/payments`, `/cards-print`, `/admins`, `/settings`, `/archive` all
  loaded with **200** and no console/page errors.

## Deployment blocker

The new admin Worker bundle (`infra/cloudflare/admin-worker.mjs`,
`admin.wrangler.jsonc`, and `apps/admin/dist`) is built and passes
`wrangler deploy --dry-run`, but the current session has no Cloudflare API
token (`wrangler whoami` is unauthenticated). The live admin Worker therefore
still serves the old bundle and old proxy behavior. Supplying a Cloudflare API
token is required to deploy the corrected admin Worker and make the live admin
UI/API proxy match the repository.

## Repository checks

- Admin tests: **35 passed** after updating Worker proxy tests.
- `wrangler deploy --dry-run --config infra/cloudflare/admin.wrangler.jsonc`
  passed with the built `apps/admin/dist` assets.
- Production admin account `Bon71` (`SUPERADMIN`) was provisioned with the
  supplied credentials for live verification.
