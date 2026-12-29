# Backend Integration Closure & End-to-End Parity

Date: 2026-12-29
Scope: endpoint confidence linkage, independent IAM/error-envelope contracts, deterministic resilience/session tests, local test-environment end-to-end flows, and authorized external-environment status.
Evidence: `docs/audit/backend-integration-closure-evidence.json`

## 1. Environment boundary

- **Local test environment (executed)**: local Next.js client/API server on `http://127.0.0.1:3000` with local Web-standard handlers and deterministic browser sandbox. No real PAN/CVV/OTP/PIN/Nafath/face data or live external service calls are used.
- **Authorized external test environment (not available in this session)**: no authorized base URL, allowed-region/origin environment, test credentials, CAPTCHA allowlist, or provider test adapters were provided. No environment variables or credentials were inspected. No geo/auth/CAPTCHA restriction bypass was attempted, and no live backend success is claimed.
- Public live reference behavior from the previous closure remains the archived observation: normal SG load caused 4× `GET /breinit` `403 geo_not_allowed`. No additional live writes or bypass probes were made.

## 2. Endpoint confidence linked to implementation

Machine-readable source: `apps/client/src/lib/api/endpoint-matrix.ts` (validated by `apps/client/tests/endpoint-matrix.test.mjs`). Confidence vocabulary matches the audit report: **Confirmed**, **Inferred**, **Unverified**.

| Endpoint | Audit confidence | Request / response | Live/test-env response | Implementation | Independent tests |
|---|---|---|---|---|---|
| `GET /breinit` | **Confirmed** (method, 4-attempt retry, CORS/geo 403 edge contracts) | Confirmed request / **Inferred** 2xx body | **Unverified** | `protocol.ts`, `client.ts`, `local-routes.ts`, thin route | `api-contracts.test.mjs`, `api-resilience.test.mjs` |
| `POST /api/user/init` | **Confirmed** (method + `{uuid,browserInfo}` request captured from current bundle with local abort) | Confirmed request / **Inferred** response/session schema | **Unverified** | `contracts.ts`, `client.ts`, `local-routes.ts`, `api/user/init/route.ts` | `api-contracts.test.mjs`, `api-resilience.test.mjs`, `backend-flow.test.mjs` |
| `GET /api/health` | **Inferred** (medium-high, prior decompiled client) | Inferred / Inferred | **Unverified** | `contracts.ts`, `client.ts`, `local-routes.ts`, `api/health/route.ts` | `api-contracts.test.mjs`, `backend-flow.test.mjs` |
| `POST /api/chat/enabled` | **Inferred** (medium-high, prior client; not current-bundle captured) | Inferred / Inferred | **Unverified** | `contracts.ts`, `client.ts`, `local-routes.ts`, `api/chat/enabled/route.ts` | `api-contracts.test.mjs`, `api-resilience.test.mjs`, `backend-flow.test.mjs` |
| `GET /api/vicinfomain/captcha` | **Inferred** (medium, prior client) | Inferred / Inferred | **Unverified** | `contracts.ts`, `client.ts`, `local-routes.ts`, `api/vicinfomain/captcha/route.ts` | `api-contracts.test.mjs`, `backend-flow.test.mjs` |
| `POST /api/vicinfomain/createRequest` | **Inferred** (medium, prior client) | Inferred / Inferred | **Unverified** | `contracts.ts`, `client.ts`, `local-routes.ts`, `api/vicinfomain/createRequest/route.ts` | `api-contracts.test.mjs`, `api-error-envelopes.test.mjs`, `backend-flow.test.mjs` |
| `POST /api/iam` | **Inferred** (medium, prior client) | Inferred / Inferred | **Unverified** | `contracts.ts`, `client.ts`, `local-routes.ts`, `api/iam/route.ts` | `iam-actions.test.mjs`, `api-error-envelopes.test.mjs`, `backend-flow.test.mjs` |
| `/socket.io/` | **Inferred** (medium, prior client) | Inferred / Inferred | **Unverified** | `contracts.ts` payload schemas, `socket.ts` local RealtimeClient | `api-contracts.test.mjs` |

Summary: **2 Confirmed / 6 Inferred** wire-contract rows, **8/8 live/test-environment success responses Unverified**. The matrix test asserts every `API_ENDPOINTS` key has exactly one row, paths match, all implementation/test file links exist, confidence labels are valid, confirmed rows are limited to `/breinit` and `/api/user/init`, and no row claims live success.

## 3. Independent IAM action & error-envelope contracts

New `apps/client/tests/iam-actions.test.mjs` (10 tests) covers all six audited IAM actions independently with schema boundaries, handler behavior and typed client wiring:

- `SubmitLogin`: valid demo login → `Otp` step; invalid/missing credentials, whitespace-only username, `fail` username and `0000` password → `400-B003` failure envelope.
- `SubmitOtp`: 4/5/6-digit boundaries, numeric input; missing/empty/3-digit/7-digit/letters/all-zero → `F025` failure envelope (`Retry`, step `Otp`, remainingRetries 2).
- `SubmitPinActivation`: valid 4-digit including local padded/numeric compatibility; 3/5 digits, letters, all-zero, spaced-zero → `400-B055` failure envelope.
- `SubmitFaceActivation`: face/faceImageB64/byPassStep/null/empty local sandbox compatibility; schema rejects non-string face objects/numbers.
- `GetSpRequests`: schema boundaries, `deviceInfo` invalid type rejection, `SP-*` request envelope with `Notice` metadata.
- `AcceptSpRequest`: schema boundaries, invalid step/deviceInfo rejection, completion verification envelope.
- `IamErrorEnvelopeSchema` validates every business failure (`Code`, `Success:false`, non-empty `error`, nested `data` failure metadata).
- HTTP error envelopes: malformed JSON → 400 `طلب غير صالح`; JSON `null`/array/scalar/boolean, missing/null envelope → 400 `الغلاف (envelope) مطلوب`; non-object envelope, unknown/lowercase action, invalid `Parameters` → 400 `طلب IAM غير صالح` with details; omitted `Parameters` defaults to `{}` and succeeds.
- Client rejects invalid action/request contract **before fetch** and rejects invalid server response with `ApiContractError` at `/api/iam`.

New `apps/client/tests/api-error-envelopes.test.mjs` (8 tests) covers every remaining error envelope and boundary:

- Geo (`geo_not_allowed`, `country_not_allowed`) and CORS (`cors_not_allowed`) envelopes: optional country/countryCode/passthrough fields, invalid codes/messages/null/arrays, and helper predicates.
- Generic `ApiErrorBodySchema`: required non-empty trimmed error code, optional details/message, invalid shapes rejected.
- `/api/user/init`: malformed JSON, JSON null/array/scalar/bool, missing/empty/whitespace uuid, negative/fractional screen dimensions, missing required browser fields, non-array languages, extra top-level fields; boundary `0` dimensions/languages `[]` accepted.
- `/api/vicinfomain/createRequest`: malformed JSON, null/array/scalar/bool, incomplete payloads, invalid captcha, sequence boundaries (`5` digits, letters, mixed short, normalized-empty), valid 6/10-digit/format normalization, all-zero not-found boundaries; all parse as vehicle response failed/invalid/not-found shapes.
- Client HTTP error parsing: JSON with/without message, plain text, empty body, malformed JSON; `ApiHttpError` status/code/body/message behavior.
- Client success response errors: invalid JSON, empty body, schema mismatch, invalid vehicle status, and `initUser` contract errors are `ApiContractError` and are **not retried**.

## 4. Deterministic retry, timeout & session-token lifecycle tests

New `apps/client/tests/api-resilience.test.mjs` (12 tests) uses injected deterministic `sleepImpl` and mocked clocks/fetch (no network):

- `breinit()` exact audited retry delays `400/900/1500ms` across 503 → network error → 403 geo → success; 4 attempts then `false`; timeout-like abort retries same schedule; non-JSON 200 tolerated and `{ok:false}` rejected.
- `initUser()` exact audited delays `400/800/1200ms` across 500 → 403 `recaptcha_required` → 429 → success; token cleared after recaptcha error and refreshed from trimmed response header; recaptcha header present on every init attempt.
- `initUser()` exhausts four attempts for 500/network/`recaptcha_misconfigured`, clears token on misconfigured recaptcha, and throws typed final error.
- Immediate stop (1 attempt, 0 sleeps) on `geo_not_allowed`, `country_not_allowed`, 400/401/404 envelopes; geo/country do not clear stored token.
- Request validation fails before network (`ApiContractError`, 0 fetch calls, 0 sleeps).
- Deterministic mocked-clock timeout tests: `health()` timeout aborts signal at `timeoutMs` with no retry; `initUser()` timeout uses `initTimeoutMs` (not `timeoutMs`) and honors `initAttempts`; successful calls clear timers so signals never abort later.
- Session-token lifecycle: captured from `X-Api-Session-Token`, stored/trimmed, attached to subsequent health/chat/captcha/IAM calls, refreshed from response headers, removed on recaptcha-required; reCAPTCHA gating skipped for session-scoped calls and forced for init/IAM; IAM `X-Lab-Session-Id` matches body `labSessionId`.
- Default browser storage adapter test verifies `sessionStorage["salama_api_session_token"]` read/write/remove, `localStorage` UUID, and CSRF token read.

## 5. Local test-environment end-to-end flows

Evidence: browser Playwright E2E run (3 scenarios, all pass, 0 browser errors/request failures) plus deterministic local backend bridge test (`backend-flow.test.mjs`).

| Flow | Verified behavior |
|---|---|
| Initialization | Fresh browser load → GET `/breinit` 200 → POST `/api/user/init` 200; `X-Api-Session-Token` stored in sessionStorage; UUID localStorage + four cookies (`salama_user_uuid`, `salama_user_first_visit`, `isChatEnabled`, `blockedCardPrefixes`) present. |
| Login (local IAM sandbox) | LoginFlowPage: demo login → `SubmitLogin` OK → OTP 1234 → `SubmitOtp` OK → auto request flow/PIN 1234 → `SubmitPinActivation` OK → synthetic sandbox face upload → `SubmitFaceActivation` OK → success screen `تم قبول الطلب بنجاح`; all 4 IAM POSTs 200 and `nafath-iam-session-v1` stored; no real identity/face data. |
| Vehicle data | Start form → GET `/api/vicinfomain/captcha` 200 (session/captcha UUID/SVG data URL) → POST `/api/vicinfomain/createRequest` 200 `status:success` with VIN prefix `JTDBR32E` and vehicle info → details step. |
| Request/order | Details step submit (`50000`) → service page `#/7yj7a81ity` with 19 offers → select first offer → payment page `#/141aos1i9l` with order breakdown and `selectedInsurance`/`motorAppData` stored. |
| Payment (local sandbox) | Synthetic test card `4242…` accepted by local validation → local socket simulator confirms → OTP page → OTP `1234` → ATM PIN page (shows last four `4242`); `finalPaymentMethod=credit_card`, `finalPaymentAmount=499`, `lastfour=4242`; no PSP network call and no real card data. |

## 6. Bugs found and fixed during closure

1. **Payment form could never validate expiry year** (`apps/client/src/views/PaymentPage.tsx`): year `<option>` values were two-digit (`String(year).slice(-2)`) while `validateExpiryYear` requires four-digit years and `validateAll` added 2000. Fixed options and input normalization to four-digit years; removed `2000 +`; added `validateExpiryDate` regression test. Found by the new payment E2E flow.
2. **Non-retryable 4xx retried in `initUser`** (`apps/client/src/lib/api/client.ts`): 400/401/404 responses previously retried 4 times because the non-ok branch did not throw before retry; now throws immediately, matching audit/comment and tested.
3. **Contract errors retried in `initUser`**: invalid JSON/schema success responses previously caught and retried as transient errors; now throw `ApiContractError` immediately; JSON parsing is explicit.
4. **`chatEnabled` bypassed shared request pipeline**: now uses `requestJson` with header builder, session-token capture/attach, reCAPTCHA gating, timeout, and schema validation.
5. **`ApiHttpError` fallback message**: parsed JSON error without `message` previously used raw JSON text; now falls back to `HTTP <status>`.
6. **Error schema whitespace boundaries**: `ApiErrorBodySchema`/geo/CORS error codes/messages now trim and reject whitespace-only values.
7. **Null/scalar JSON bodies crashed local handlers**: `handleIamPost` and `handleCreateRequestPost` now return 400 error envelopes for null/scalar/array bodies instead of TypeError; covered by boundary tests.
8. **Testability/resilience**: added injectable `sleepImpl` for deterministic retry schedule assertions.

## 7. Authorized external environment status — BLOCKED (not completed)

- **Status**: external integration is **not completed / unverified** because no authorized test environment was available (missing base URL, allowed region/origin, test credentials, CAPTCHA allowlist, and PSP/Nafath/SMS/insurer test adapters). No credentials or environment variables were inspected.
- Added safe preflight `tools/audit/authorized_env_preflight.mjs`:
  - without `--authorized-test-env` + `--base-url`: exits 2 with `status: not_run`, `external_integration: blocked_pending_authorized_environment`;
  - with loopback local test server: exits 0 and confirms `GET /breinit` 200 `{ok:true...}`;
  - only performs `GET /breinit`, refuses non-HTTPS non-loopback, sends no credentials/geo-spoofed headers, treats geo/CORS/auth restrictions as blockers (exit 3) instead of bypassing.
- To complete external integration, required from the operator: authorized test base URL, allowed-region/origin, test auth/session + reCAPTCHA test tokens/allowlist, and provider test adapters/credentials. No live success or provider integration is claimed.

## 8. Regression results (2026-12-29)

```text
pnpm typecheck  exit 0 (contracts/admin/server/client Done)
pnpm lint       exit 0
pnpm test       exit 0: contracts 4, admin 3, client 74, server 5
pnpm build      exit 0
Client tests: payment 7, routes 6, motor-guard 3, api-contracts 23,
              iam-actions 10, api-error-envelopes 8, api-resilience 12,
              endpoint-matrix 4, backend-flow 1 = 74
Playwright release_check.js: exit 0; 46 OK assertions; 0 browser errors
36-route salted smoke: exit 0; 0 JS errors
Local HTTP API checks: 13 endpoint scenarios pass
Browser local E2E: 3/3 scenarios pass, 0 browser errors/request failures
Preflight without authorization: exit 2 not_run (blocked)
Preflight against loopback local env: exit 0 ok
```

## 9. Final status classification

- Backend contract reconstruction: local contract layer linked to audit confidence and covered by 74 client tests; **complete locally**.
- Local test-environment E2E: **pass** for initialization, IAM login, vehicle data, order creation, payment sandbox transition to OTP/PIN.
- Authorized external services integration: **not completed / blocked** pending explicitly authorized environment; no geo/auth/CAPTCHA bypass and no live-response claim.
- Live backend integration / production readiness: **still not verified / not production-ready**.

## 10. Git checkpoint / remote CI

- Local commit created: `780cb013e989d5d86b16ff9664bbd056795fb70c` — `feat: close backend contracts, resilience, and local E2E parity`.
- Push attempt: `GIT_TERMINAL_PROMPT=0 git push origin main` exited 128 (`fatal: could not read Username for 'https://github.com': terminal prompts disabled`); no credentials were inspected and no push success is claimed.
- Verified via `git ls-remote origin`: remote `main`/`HEAD` remains `efa613e4cc82893ed7018deb3868d06a9b412ff6`.
- Public GitHub API: existing CI run `52209246293` completed `success` on old remote head `efa613e`; no workflow run exists for `780cb01` because it was not pushed. New-commit CI is **not triggered / not verified**.
