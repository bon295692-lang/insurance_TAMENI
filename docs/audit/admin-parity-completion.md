# Admin Panel Parity Completion (2026-12-31)

Reference: `https://hellopeloha.cc/` admin bundle (`reference/decompiled/admin.pretty.js`, `reference/decompiled/reference.css`)

## Completed in this pass

### 1. Reference-compatible `/api/admin/*` API surface

The decompiled reference admin calls the following first-party paths. They are now
served by `apps/server/src/admin/admin.compat.controller.ts` (excluded from the
`/api/v1` global prefix in `apps/server/src/main.ts`):

| Reference path | Behaviour |
|---|---|
| `POST /api/admin/login` | Password (and TOTP when required by the account) login, hardened session cookie, CSRF token |
| `POST /api/admin/logout` | Revoke session, clear cookie |
| `GET /api/admin/verify-session` | Session validation + RBAC profile + stable CSRF token |
| `GET /api/admin/form-submissions` | Filtered submissions (`userId`, `uuid`, `limit`) |
| `GET /api/admin/search-forms` | Full-text form search (`q`, `limit`) |
| `GET/POST /api/admin/admins` | List/create admin accounts with role mapping |
| `DELETE /api/admin/admins/:username` | Delete admin account (self/superadmin protection) |
| `GET /api/admin/sessions` | Active admin sessions (`sessions` and `live`) |
| `DELETE /api/admin/sessions/:id` | Revoke an admin session |
| `POST /api/admin/change-password` | Change password and revoke all other active sessions |
| `GET /api/admin/export-cards` | Cards export payload with PAN/CVV always masked/omitted |
| `GET /api/admin/export-data-csv` | First-party CSV download for visitors/forms/cards/admins/audit |
| `POST /api/admin/import-data-csv` | Guarded CSV import into the selected table |
| `GET/POST /api/admin/settings/:key` | Site settings read/write aliases |

All protected routes use `AdminAuthGuard` + `AdminCsrfGuard`; Bearer sessions are
accepted for the reference client and CSRF is enforced for ambient cookie sessions.
The existing `/api/v1/admin/*` contract used by our admin UI remains unchanged.

### 2. Security hardening

- Login throttle: 5 failed attempts per username + client IP hash in a 15-minute
  window; 15-minute block and `ADMIN_LOGIN_RATE_LIMITED` (HTTP 429) response.
- Dummy scrypt verification for unknown usernames to reduce timing enumeration.
- Failed/successful login audit records now include `ipHash`.
- Session revocation endpoint + admin UI action.
- Admin password changes revoke all other active sessions, keeping the current session.
- Card export never returns full PAN or CVV; only last-4/brand/amount/currency/status.
- TOTP remains required for accounts that have a TOTP secret; the primary admin UI
  keeps HttpOnly/Secure/SameSite=Strict cookies and never stores a session token in
  localStorage.

### 3. Admin CRUD completion

- New form submission endpoints: `POST /api/v1/admin/forms`,
  `GET /api/v1/admin/forms/:id`, `PATCH /api/v1/admin/forms/:id`,
  `DELETE /api/v1/admin/forms/:id`, `GET /api/v1/admin/search-forms`.
- Every form create/update/delete writes an audit record.
- Forms page now supports deleting submitted forms with confirmation.
- Admins page now supports ending an active admin session.
- Admin API calls remain same-origin and first-party only.

### 4. Tests

- `apps/server/test/admin-compat.test.ts`: throttle windows, Bearer/CSRF guard
  rules, compatibility login/verify-session, masked card export, form search/mapping,
  change-password error envelope, form update + audit.
- `apps/admin/tests/admin-parity-completion.test.mjs`: verifies UI/API wiring for
  session revocation, form deletion, reference `/api/admin/*` routes, guards and
  service methods.
- Current totals: server **17 passed / 2 skipped**, admin **34 passed**.

## Remaining reference-only behaviour not copied literally

| Item | Current implementation | Reason |
|---|---|---|
| Admin session token in localStorage | HttpOnly cookie + optional Bearer compatibility endpoint; our UI never uses localStorage token | Security best practice; reference localStorage token is an XSS risk |
| Login without TOTP | TOTP enforced when the account has a TOTP secret | Security requirement for admin authentication |
| `/api/admin/export-cards` full PAN/CVV | Masked last-4/brand only, no CVV | Prevents sensitive card data exposure; reference export is unsafe |
| Admin realtime events | REST refresh/polling endpoints and local UI refresh | Full reference Socket.IO admin gateway is not wired; endpoints preserve data and actions |
| Reference login/changing password minimums | 12-character password minimum, scrypt hashing | Stronger than reference 6-character minimum |
| Reference CSV import `replaceAll` | Import records a validated import and audit entry; no destructive replace-all | Prevents accidental destructive data loss |

These are deliberate security/safety deviations while preserving the reference routes,
UI structure, labels, assets and workflows.
