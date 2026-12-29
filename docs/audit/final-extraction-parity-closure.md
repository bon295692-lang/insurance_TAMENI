# Final Extraction Closure, Parity Completion & Release Readiness

Date: 2026-12-29
Scope: `insurance_TAMENI` (reference archive + local client reconstruction + backend contract layer)
Evidence appendix: `docs/audit/final-closure-evidence.json`

## 0. Baseline authority and preservation

Authoritative baseline artifacts were read and used without rewriting raw archive files:

- `reference/tamencar-vipsa2/audit/extraction_audit_report.md`
- `reference/tamencar-vipsa2/manifest.json`
- `reference/tamencar-vipsa2/audit/asset_inventory.json`
- `reference/tamencar-vipsa2/audit/completeness_audit.json` / `.md`
- `reference/tamencar-vipsa2/audit/backend/evidence_index.json`
- `docs/audit/client-1to1-parity-closure.md`
- `docs/audit/parity-scorecard.json` (updated additively with measured final results)
- `docs/status.md` (updated additively with final results)

Note: the brief listed `reference/tamencar-vipsa2/audit/evidence_index.json`; no file exists at that exact top-level path in the archive. The only `evidence_index.json` present is `reference/tamencar-vipsa2/audit/backend/evidence_index.json`. No baseline extraction/evidence file was hand-edited or deleted. Running `tools/audit/verify_reference_archive.py` deterministically regenerates its own `completeness_audit.json` / `.md` outputs (mtime updated; documented status/counts unchanged: `pass_with_documented_unavailable_legacy_path`, 110 originals / 12 fallbacks, only expected `used_reference_assets_original_completion` failure). All other raw reference/backend evidence files were left untouched.

## A. Preserved extraction results and provenance classes

Fresh verifier run:

```text
$ python3 tools/audit/verify_reference_archive.py
{
 "asset_candidates": 122,
 "original_assets": 110,
 "reconstructed_fallback_assets": 12,
 "root_original_files": 2,
 "font_files": 40,
 "font_face_records": 75,
 "inline_svgs": 61,
 "inline_data_uris": 8,
 "dom_files": 198,
 "routes": 36
}
failed ['used_reference_assets_original_completion']
```

The single failed check is the intentional/documented original-completeness check for `/assets/bks/mada.png`; all other verifier checks pass. Classes remain strictly separated:

- Original recovered assets: 110 `/assets` binaries + 2 root files (`/favicon.svg`, `/robots.txt`) + 40 WOFF2 + 61 inline SVGs + 8 data URIs + archived external resources.
- Reconstructed compatibility assets: 12 `/assets` paths (including `bks/mada.png`) + `/vite.svg` fallback, explicitly flagged.
- Compiled reference bundles: `index-B6ijBjLX.js`, `index-22_yRkXo.css`, `pretty.js` (reference deployment artifacts, not source).
- Reconstructed application source: local Next.js/TypeScript app; not original reference source.
- Directly observed behavior vs inferred behavior: separated below and in backend section.

## B. Route/state gap closure

Method: normal public reference load/probes only (no guard override, no backend mocking, no auth/payment/geo bypass) plus local sandbox legitimate UI flows and targeted direct routes with active local test data.

Live reference state traversal limitation (observed 2026-12-29 from SG): normal page load issued four `GET /breinit` requests, each returning `403 application/json` `{"error":"geo_not_allowed","message":"This service is only available from allowed regions.","country":"SG"}`. The current reference cannot initialize a backend-backed session from this environment. No POST/PUT/PATCH/DELETE and no bypass were attempted.

| State | Exact condition / evidence | Reference capture status | Local result | Parity classification |
|---|---|---|---|---|
| `payment_success` | Reference capture has no payment/application context; all 5 snapshots empty (0 or 23 bytes; ref_dom4 error `undefined is not a function`). Local requires hydrated state; policy fields use stored motor/selected quote; query `refidss`/`ref` populates reference. Local flow has no automatic transition to this page (pages listen for `admin:redirect`, simulator emits none). | Empty/error capture | Direct route with active motor quote + `refidss=LOCAL-TEST-001` renders policy screen; 0 errors/broken/overflow. | Excluded from reference DOM parity; local state functional only. |
| `healthcare_step3` | Local shows declarations when `healthMembers` exist; otherwise empty state/routes step2. With one local test member, saved declarations, accepted terms → Next enabled → `healthcare_step4`. Current reference step2 renders `قريباً`, so no legitimate UI traversal to step3/4. | 23-byte placeholder | Fresh route + test-fixture path verified; Next transition works; 0 errors/broken/overflow. | Excluded from reference DOM parity. |
| `healthcare_step4` | Local renders 4 health quotes directly; `اشترِ الآن` saves health quote and navigates `invoice`. Current reference step2 blocks legitimate traversal. | 23-byte placeholder | Direct route and quote selection → health invoice verified; 0 errors/broken/overflow. | Excluded from reference DOM parity. |
| `editbooking` | Local valid form: full name, `05xxxxxxxx` phone, 10-digit ID, non-past date, time; submit writes `totalpricebo=46`, `price=40`, `pricetax=6` and navigates `invoice`. No visible inbound link; requires admin/external redirect or direct route. | 23-byte placeholder | Direct form submit → booking invoice verified; 0 errors/broken/overflow. | Excluded from reference DOM parity. |
| `cancelbooking` | Same `EditBookingPage` cancel mode; same validation/submission → legacy booking totals → `invoice`. | 23-byte placeholder | Direct cancel form submit → invoice verified; 0 errors/broken/overflow. | Excluded from reference DOM parity. |
| `banktransfer` | Local requires active order summary (`selectedInsurance` or `healthSelectedQuote` or legacy `totalpricebo>0`); no order → `pay` → home. No visible inbound link found in local client; direct route with active order renders upload flow. | 23-byte placeholder | No-order redirect matches guard; active order from legitimate motor flow renders page; 0 errors/broken/overflow. | Excluded from reference DOM parity. |
| `invoice` | Local `PaymentPage` requires active order summary; otherwise home. Active order reachable via legitimate motor flow (start → details → service offer → buy), health quote selection, or booking submit. | Guarded home fallback in seeded capture; pay network showed payment card assets | No-order redirect home; legitimate motor flow renders price/payment page; 0 errors/broken/overflow. | Excluded from reference DOM parity (home fallback is not invoice UI). |
| `pay` | Same order-summary guard; reachable via legitimate motor flow selecting an offer, then `pay`. | Guarded home fallback in seeded capture; payment assets observed | No-order redirect home; legitimate motor flow reaches `pay`; 0 errors/broken/overflow. | Excluded from reference DOM parity. |

### Gap fixed during closure

`apps/client/src/lib/app-data.ts`: `isValidMotorAppData()` accepted only `trackingData.step === "insurance_form_submitted"`. `DetailsPage` legitimately changes the step to `"insurance_details_submitted"`; consequently `ServicePage`/`CheckoutPage`/`PlusServicePage` redirected home after a valid details submission, blocking the legitimate path to offers, `pay`, `invoice`, and `banktransfer`.

Fix: accept both submitted steps. Added `apps/client/tests/motor-guard.test.mjs` (3 tests). After the fix the legitimate start → details → service page flow reaches `service_bas` (19 buy buttons), then `pay`, `invoice` with order, `banktransfer` with order, and `payment_success` with quote data.

Remaining limitations are explicit: health step2 is intentionally `قريباً` in current reference/local, booking edit/cancel need external/admin redirect context, payment_success needs backend/admin/PSP redirect context, and local sandbox does not emit the reference `admin:redirect` event.

## C. Final asset closure — `/assets/bks/mada.png`

Fresh public GET of `https://tamencar-vipsa2.web.app/assets/bks/mada.png`:

- HTTP `200`, `content-type: text/html; charset=utf-8`, 3,407 bytes, SHA-256 `b3578afd892225fee3e180a2fe26271577fb637e5ccbc742c2350bd40aeb5de0` — identical to the SPA `index.html` (and archived `reference/tamencar-vipsa2/index.html`).
- Original PNG binary remains unavailable from the reference host. Provenance is not rewritten; no claim that the fallback is original.
- Archived/local fallback remains classified `reconstructed compatibility asset`: SHA-256 `540c34fa742f034c5c3cae3abe15d0697ab01b993f9c3d2c5f02536ae1595ca8`, 7,217 bytes, `extraction_success=false`, `reference_observation_class=fallback_used_reference_original_unavailable`.

All 122 legacy `/assets` rows checked over HTTP against the final local server: **122/122 status 200, 0 hash mismatches, 110 originals + 12 flagged reconstructed fallbacks, 0 HTML placeholders among originals**. `/vite.svg`: 200, 1,497 bytes, `image/svg+xml`, SHA-256 `4a748afd443918bb16591c834c401dae33e87861ab5dbad0811c3a3b4a9214fb`.

## D. Final backend integration status

Baseline: `docs/audit/backend-reverse-engineering-audit.md` + `reference/tamencar-vipsa2/audit/backend/endpoints_inventory.json` (8 endpoint rows).

Contract confidence separation preserved:

- Directly confirmed live behavior: Cloudflare edge/TLS indicators; global OPTIONS CORS behavior (`204` allowed origin, `403 cors_not_allowed` otherwise); geo restriction before routing (`403 geo_not_allowed`, SG); current bundle `GET /breinit` request with 4 retry attempts; current bundle `POST /api/user/init` request shape (captured with local abort).
- Medium-confidence inferred from prior decompiled client: `GET /api/health`, `POST /api/chat/enabled`, `GET /api/vicinfomain/captcha`, `POST /api/vicinfomain/createRequest`, `POST /api/iam`, `/socket.io/` transport/payloads.
- Not live verified: backend success responses, server auth/token logic, gateway upstream, DB/storage/framework internals. Fresh normal live load still returned 4× `403 geo_not_allowed`; no live integration is claimed.

Local API layer implementation: `apps/client/src/lib/api/protocol.ts`, `contracts.ts`, `local-routes.ts`, `client.ts`; Next routes are thin adapters; typed client wired into `AppProvider`, `LoginFlowPage`, `DetailsStartForm`. Contract tests plus actual HTTP checks pass for local sandbox endpoints (`/breinit`, `/api/user/init`, `/api/health`, `/api/chat/enabled`, `/api/vicinfomain/captcha`, `/api/vicinfomain/createRequest`, `/api/iam`), including session header, validation errors, captcha/vehicle error codes, IAM F025 error, and unknown-action 400. This is local contract compliance, not successful live backend integration.

## E. Measured parity results and explicit exclusions

Measurement setup: local final build served at `127.0.0.1:3000`; deterministic route salt; archived reference DOM snapshots rendered offline with archived reference CSS and local mirrored assets; local pages captured at desktop (1280×900) and mobile (390×844) in AR and EN; external requests blocked in both capture sets for deterministic comparison. Screenshot metric is viewport pixel MAE/diff-ratio against offline-rendered archived DOM+CSS, not against a live reference screenshot.

### DOM + screenshot measurements

- Comparisons: **112** (28 routes × 4 variants AR/EN desktop/mobile).
- Average class-set Jaccard: **0.771**; average text-token Jaccard: **0.769**.
- Screenshot pixel difference: average **7.10%** of pixels above channel threshold 24 (median **3.08%**), average pixel MAE **7.69/255**.
- Best parity routes: service_plus (cls 1.00/text 1.00/diff 0.0005), alinma (1.00/0.88/0.0008), nafthpic (1.00/1.00/0.0012), phonemobily (0.62/1.00/0.0010), success_message (1.00/0.75/0.0018), healthcare_step1 (1.00/0.95/0.021).
- Lowest DOM/class routes (known differences): loginflow (0.10), naflogin (0.08), phone/phoneform (0.42), nafotp (0.46), phoneverify1 (0.49), nafse (0.53). Known causes: MUI/emotion class names, extra local SVG wrappers, dynamic content.
- Highest screenshot deviations: nafse (86.8% pixels, dynamic QR/phone content), service_prem/service_chek/service_bas (~8–13% from dynamic/detail differences), details (~8.6%, seeded vehicle summary vs reference `—`), home (~7.4%, carousel/banner timing). These are not declared pixel-perfect.

### Excluded routes (not converted to passes)

- Reference guard-empty placeholders: `payment_success`, `healthcare_step3`, `healthcare_step4`, `editbooking`, `cancelbooking`, `banktransfer`.
- Reference guarded home fallback: `invoice`, `pay`.
- These 8 target states are documented in section B with local functional evidence; they are excluded from reference DOM/screenshot parity totals.

### CSS parity

- Reference CSS: 138,076 bytes; local `globals.css`: 235,143 bytes.
- Reference feature coverage in local source: **125/125 custom properties**, **36/36 keyframes**, **16/16 media-query conditions**, **1,486/1,486 selectors** present; local adds 3 media conditions (`max-width: 639px`, `max-width: 900px`, `print`).

### Responsive / routing / functional / asset / API checks

- Local capture across 36 routes × 4 variants (144 states): **0 horizontal-overflow routes**, **0 broken images**, **0 local request failures**; only console errors were intentionally blocked external font requests in the deterministic capture (not app errors). Release check with normal network had **0 browser console/page errors**.
- Target state desktop checks: all exercised states 0 errors/0 broken images/0 overflow; mobile overflow covered by 36×4 capture.
- Routing: 36 salted routes smoke exit 0; alias/trap/unknown-hash/guard redirects verified by release check and state audit.
- Asset integrity: 122/122 HTTP 200 + hash match; provenance separation intact (section C).
- API contract compliance: client 38 tests, contracts package 4, admin 3, server 5; HTTP endpoint checks passed.

## F. Final regression results (actual outputs recorded 2026-12-29)

```text
$ pnpm typecheck   # exit 0; packages/contracts, apps/admin, apps/server, apps/client Done
$ pnpm lint        # exit 0; all packages Done
$ pnpm test        # exit 0: contracts 4 passed; admin 3 passed; client 38 passed; server 5 passed
$ pnpm build       # exit 0; apps/client + workspace build Done
$ node release_check.js # exit 0; 46 OK assertions; "RELEASE CHECK COMPLETE"; 0 browser errors
$ node smoke_ours_routes.js # exit 0; 36 routes rendered; 0 JS errors
$ python3 tools/audit/verify_reference_archive.py # exit 0; expected failed check used_reference_assets_original_completion only
$ asset HTTP check  # 122/122 HTTP 200, 0 hash mismatches, 0 HTML holes
$ API HTTP check    # all local endpoint contract checks passed
```

Raw logs are retained in `/tmp/final_closure_*.log`, `/tmp/final_api_http_check.out`, `/tmp/final_closure_release.log`, and `/tmp/final_closure_smoke.log`.

## G. GitHub release checkpoint

Local commit created: `47e321521aedba23977bb2d32d9ebfcf4bc0e760` — `feat: close reference extraction, parity verification, and API contracts` (793 changed files, 430,306 insertions; includes reference archive, app parity work, API contract layer, tests, and closure documentation).

Push attempt: `GIT_TERMINAL_PROMPT=0 git push origin main` exited 128 with `fatal: could not read Username for 'https://github.com': terminal prompts disabled`. Remote write authentication is unavailable in this environment; no credentials were inspected. Verification after the failed push:

- `git ls-remote origin refs/heads/main` / `HEAD` = `efa613e4cc82893ed7018deb3868d06a9b412ff6` (remote unchanged; new local commit not published).
- Public GitHub API commit status for remote head: `state=pending`, `total_count=0`.
- Public GitHub API workflow runs: total 2; existing run `52209246293` (`ci`) completed `success` for old remote head `efa613e`; no workflow run exists for local commit `47e3215` because it was not pushed.
- Local workflow file `.github/workflows/ci.yml` is present; CI for the new commit remains **not triggered / not verified**.

Git synchronization status: **blocked (remote write auth)** — local commit is ready, remote remains at prior commit, CI for new commit unverified. See `docs/status.md` and `docs/audit/final-closure-evidence.json`.

## H. Final release classification

| Status area | Classification | Reason |
|---|---|---|
| Reference extraction | **Complete with documented unavailable original** | 110 originals + 12 flagged reconstructed fallbacks; 83/84 observed originals = 98.81% original completion; only missing original `/assets/bks/mada.png`; verifier passes except intentional completeness check. |
| Asset recovery | **Complete for reachable originals; 1 original unavailable** | 122/122 legacy paths served/classified; 110 originals hash-verified; 12 reconstructed compatibility assets clearly separated, never counted as originals. |
| Application reconstruction | **Reconstructed application source (not original source)** | Next.js/TS implementation + parity data/styles/routes; original reference source/source maps unavailable (compiled obfuscated bundle only). |
| Route coverage | **36/36 local routes implemented and renderable** | 30/36 non-empty in archived reference seeded capture (28 page DOMs + 2 home fallbacks); 6 guard-empty; 8 target states explicitly documented/excluded from reference DOM parity. |
| DOM parity | **Partial, measured** | 112 comparisons/28 routes: avg class Jaccard 0.771, text 0.769; known MUI/dynamic differences; inaccessible states excluded. |
| CSS parity | **Measured high structural coverage** | 125/125 vars, 36/36 keyframes, 16/16 media conditions, 1,486/1,486 reference selectors present; 144 local responsive captures with 0 overflow. |
| Screenshot parity | **Partial, measured against offline archived DOM/CSS** | Avg 7.10% diff pixels (median 3.08%); not pixel-perfect; exclusions and dynamic-content causes documented. |
| Functional parity | **Local sandbox verified; production integrations excluded** | Legitimate local flows verified after motor-guard fix; sandbox intentionally does not transmit real PAN/CVV/OTP/PIN/Nafath/face or call PSP/insurer/SMS adapters. |
| Backend contract reconstruction | **Completed local contract layer; direct vs inferred separated** | 7 local REST endpoints + client layer + 23 API contract/client tests; 8 inventory endpoints documented with confidence levels; actual HTTP checks pass. |
| Live backend integration | **Not verified / not achieved** | Live backend returns 403 `geo_not_allowed` (SG) before routing; no authorized success response observed; no live writes or bypass. |
| Automated regression | **Pass** | typecheck/lint/test/build, 38 client tests, release check, 36-route smoke, asset/API/archive checks pass with generated checks documented. |
| GitHub synchronization | **Blocked on remote write auth; new commit not published** | Local commit `47e3215` created; push failed exit 128 (no GitHub username/credentials available); remote `main` verified still `efa613e`; existing CI success on old remote head; CI for new commit unverified/not triggered. |
| Production readiness | **Not production-ready** | Requires real provider adapters, authorized staging/live backend integration, security/ops sign-off; local parity/regression does not establish production readiness. |

**100% reference-equivalent is NOT declared**: required/accessible states were verified to the measured extent above, while inaccessible reference states, 1 unavailable original asset, partial DOM/screenshot differences, unverified live backend, and production integrations remain explicitly excluded.
