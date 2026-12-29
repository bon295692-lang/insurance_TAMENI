# Backend API layer implementation and contract tests

Date: 2026-12-29
Scope: `insurance_TAMENI` local client API layer derived from the backend audit.

## Evidence preservation

The audited evidence archive remains untouched and read-only as source material:
- `docs/audit/backend-reverse-engineering-audit.md`
- `reference/tamencar-vipsa2/audit/backend/**` (probes, browser captures, harness, DNS/TLS evidence, `endpoints_inventory.json`, `evidence_index.json`, archived report)

This implementation adds a separate API layer and tests; it does not overwrite or rewrite any evidence file.

## Implemented API layer

Located under `apps/client/src/lib/api/`:

| File | Responsibility |
|---|---|
| `protocol.ts` | Audited protocol constants: endpoint paths, header names (`X-Api-Session-Token`, `X-Recaptcha-Token`, `X-CSRF-Token`, `X-Client-Uuid`, `X-Lab-Session-Id`), storage keys, error codes, audited retry schedules (breinit `0/400/900/1500ms`; user init `0/400/800/1200ms`). |
| `contracts.ts` | Zod schemas/types for audited requests/responses and error bodies: geo/cors errors, breinit, browserInfo + user init, health, chat flag, captcha, vehicle request/create, six IAM actions and response, Socket.IO join/csrf/block/public-settings payloads. |
| `local-routes.ts` | Web-standard `Request`/`Response` handlers implementing the local sandbox API; Next route files are thin adapters. Adds audited contract fields/headers (`X-Api-Session-Token`, `ok`, `allowIam`, `isChatEnabled`, `request` vehicle info) while retaining existing local compatibility fields. |
| `client.ts` | Typed `InsuranceApiClient` with `breinit()`, `initUser()`, `health()`, `chatEnabled()`, `captcha()`, `createVehicleRequest()`, `iam()`; schema validation, session-token capture, optional reCAPTCHA/CSRF/UUID headers, timeouts, and audited retry/error behavior. |

### Audited contract changes applied to local routes

- `GET /breinit`: response validated against `true | {ok:true}` contract (existing `{ok:true, service, at}` preserved).
- `POST /api/user/init`: validates the audited `{uuid, browserInfo}` payload via `UserInitRequestSchema` (the local handler also accepts the older local smoke shape `{uuid}` with fallback browser info, while rejecting malformed `browserInfo`/missing `uuid`); preserves `X-Api-Session-Token` response header; returns 400 `invalid_request` for malformed/invalid payloads. Legacy `GET` kept for backward compatibility.
- `GET /api/health`: now includes audited `ok: true` and `allowIam: false` (sandbox/mock-only marker) alongside existing fields.
- `POST /api/chat/enabled`: includes audited `isChatEnabled` alongside legacy `enabled`.
- `GET /api/vicinfomain/captcha`: response matches audited `sessionId`/`captchaUuid`/image fields.
- `POST /api/vicinfomain/createRequest`: validates audited request fields, normalizes sequence number (`spaces/-/_`), and success responses include audited `request` vehicle-info object plus existing `vehicle` compatibility fields; error contracts map to `invalid.recaptcha`, `vehicle.info.does.not.exist`, `invalid.data`.
- `POST /api/iam`: validates supported action enum/envelope; preserves login/OTP/PIN/face/SP-request behavior.

### Client integration

- `AppProvider` uses `insuranceApi.breinit()` then `insuranceApi.initUser()` with fallback behavior preserved.
- `LoginFlowPage` uses `insuranceApi.iam()`.
- `DetailsStartForm` uses `insuranceApi.captcha()` and `insuranceApi.createVehicleRequest()`.

## Contract tests

`apps/client/tests/api-contracts.test.mjs` (Node test runner, no network) covers:
- Protocol constants and audited retry schedules.
- Exact geo/cors error body recognition.
- All request/response schemas including captured `browserInfo` shape, chat-flag variants, captcha image requirement, vehicle statuses, six IAM actions, socket payloads.
- Local handler contracts for all seven HTTP endpoints (success, validation errors, headers/cookies, captcha errors, vehicle not-found, IAM error paths).
- Client layer behavior with mocked fetch: 4-attempt breinit retry, request headers/body/session token capture, recaptcha retry/clearing, geo error propagation, endpoint method/path contracts, schema rejection before/after fetch.

Run:

```bash
pnpm --filter @insurance/client test
pnpm typecheck && pnpm lint && pnpm build
```

Verification performed for this implementation:
- Client contract tests: 35/35 passing (including 23 new API contract/client tests).
- Full workspace typecheck, lint, tests, and production build pass.
- Direct HTTP checks against the rebuilt local Next server confirmed all seven routes, session header, cookies, validation errors, captcha/vehicle statuses, and IAM responses.
- Playwright `release_check.js` completed all assertions with 0 browser console/page errors; the 36-route smoke completed with exit code 0.
- All 36 hashed files in `reference/tamencar-vipsa2/audit/backend/evidence_index.json` still match their original SHA-256; both the report and its archive copy retain the original hash.

## Deliberate boundaries

- Schemas represent **client-visible contracts** from the audit; internal backend folders/controllers/DB bindings/framework remain unclaimed.
- Geo/CORS enforcement observed on the live edge is represented as parseable error contracts and header constants; the local same-origin sandbox does not emulate the production geo block or write to any remote API.
- No live POST/PUT/PATCH/DELETE requests are made by the API layer or tests; all tests use local handlers/mocked fetch.

## Final contract confidence and integration status (2026-12-29 closure)

| Surface | Evidence class | Local implementation |
|---|---|---|
| `GET /breinit` request/retry + edge geo 403 | Directly observed live / current bundle | Client retry schedule + local handler validated |
| OPTIONS CORS behavior / `cors_not_allowed` | Directly observed live | Error schemas + protocol constants validated |
| `POST /api/user/init` request schema/method | Directly observed in current bundle (local abort) | Strict audited request schema + legacy uuid-only local compatibility |
| `GET /api/health` | Medium-confidence prior client decompilation | Local handler + schema (adds `ok`, `allowIam`) |
| `POST /api/chat/enabled` | Medium-confidence prior client decompilation | Local handler + schema (`isChatEnabled`) |
| `GET /api/vicinfomain/captcha` | Medium-confidence prior client decompilation | Local handler + schema |
| `POST /api/vicinfomain/createRequest` | Medium-confidence prior client decompilation | Local handler + schema + error mappings |
| `POST /api/iam` | Medium-confidence prior client decompilation | Local sandbox handler + action/response schemas |
| `/socket.io/` | Medium-confidence prior client decompilation | Payload schemas only; local realtime sandbox unchanged |

Live backend success responses remain unverified: a normal public reference load on 2026-12-29 issued four `/breinit` requests and each returned `403 geo_not_allowed` from `SG`. Contract tests (23 API contract/client tests + 3 motor-guard tests + 12 existing client tests = 38 client tests) and local HTTP checks pass, but this is local sandbox contract compliance, not live backend integration. See `docs/audit/final-extraction-parity-closure.md` and `docs/audit/final-closure-evidence.json`.

## Backend integration closure additions (2026-12-29)

- `endpoint-matrix.ts` now links every `API_ENDPOINTS` key to its audit confidence (`Confirmed`/`Inferred`/`Unverified`), implementation files and test files; validated by `tests/endpoint-matrix.test.mjs`.
- Added independent IAM action/error-envelope/boundary tests (`tests/iam-actions.test.mjs`, `tests/api-error-envelopes.test.mjs`), deterministic retry/timeout/session-token lifecycle tests (`tests/api-resilience.test.mjs` via injectable `sleepImpl` + mocked clock/fetch), and local handler bridge flow (`tests/backend-flow.test.mjs`).
- Hardened client/handlers: non-retryable 4xx and `ApiContractError` now stop immediately in `initUser`; `chatEnabled` goes through the shared request/header/timeout/token pipeline; `ApiHttpError` JSON fallback message uses `HTTP <status>`; error schemas trim whitespace; null/scalar bodies return 400 envelopes in IAM/vehicle handlers.
- Client suite is now **74 tests** (payment 7, routes 6, motor-guard 3, api-contracts 23, iam-actions 10, api-error-envelopes 8, api-resilience 12, endpoint-matrix 4, backend-flow 1).
- Authorized external environment integration remains **blocked/not completed**: no authorized test URL/region/origin/credentials/CAPTCHA allowlist/provider adapters were available. Safe gated preflight: `tools/audit/authorized_env_preflight.mjs`; no geo/auth/CAPTCHA bypass or live write was attempted. Full evidence: `docs/audit/backend-integration-closure.md` and `docs/audit/backend-integration-closure-evidence.json`.
