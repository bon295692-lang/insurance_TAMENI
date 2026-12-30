# Repository Inventory — Phase 0 Discovery

**Audit:** Full-system reverse engineering & parity audit of `insurance_TAMENI`  
**Phase:** 0 — Discovery & Evidence Collection  
**Snapshot date:** 2026-12-30T03:27:17Z  
**Evidence:** `evidence/phase-0-discovery/discovery-snapshot.json`

> Status labels used in this audit: **Confirmed** (directly verified evidence), **Inferred** (indirect evidence), **Unknown**, **Not Accessible**, **Not Verified**. All counts below are **Confirmed** from the local repository at commit `8a15c9e` unless explicitly marked otherwise.

## 1. Repository identity and Git state

| Item | Verified value | Status |
|---|---|---|
| Repository | `https://github.com/bon295692-lang/insurance_TAMENI` | Confirmed |
| Remote | `git@github.com:bon295692-lang/insurance_TAMENI.git` | Confirmed |
| Branch | `main` (only local/remote branch; no tags) | Confirmed |
| Local HEAD | `8a15c9e21729c8059db07da16abd5aa68adfffd5` | Confirmed |
| Remote `main` HEAD (live `git ls-remote` + GitHub API) | `8a15c9e21729c8059db07da16abd5aa68adfffd5` | Confirmed |
| Local vs remote | Local HEAD = remote HEAD; ahead/behind = `0 0` | Confirmed |
| Working tree | Clean (`git status --porcelain` empty) | Confirmed |
| Commit count | 17 commits; latest commit `ci: provision PostgreSQL and apply migrations before tests` (2026-12-30) | Confirmed |
| Latest GitHub Actions run | Run `52669403166` on `8a15c9e`: **success** | Confirmed |

The announced commit `8a15c9e` is still the latest remote commit as of the snapshot; this was verified against GitHub directly, not assumed.

## 2. Top-level workspace structure

| Path | Size (du) | Role |
|---|---:|---|
| `.git` | 34M | Git history |
| `apps/` | 504M (includes `node_modules`, `dist`, `.next`) | Client, admin, server applications |
| `packages/` | 206K | Shared contracts and placeholder config/testing packages |
| `docs/` | 7.1M | Architecture, status, API spec and prior audit reports/evidence |
| `reference/` | 55M | Reference-download archive, decompiled bundles and extracted audit inventories |
| `tools/` | 145K | Audit/verification scripts |
| `infra/` | 18K | Dockerfiles and nginx config only (no deployment target) |

### Applications and packages

| Package | Name / version | Source files | Notes |
|---|---|---:|---|
| `apps/client` | `@insurance/client` 0.1.0 | 78 files in `src` (32 view TSX, 9 component TSX, 19 `page.tsx`/`route.ts` files) | Next.js 15.4.6, React 19.1.0, TypeScript 5.7 |
| `apps/admin` | `@insurance/admin` 0.1.0 | 33 files in `src` (17 page components, 20 `<Route path>` declarations) | Vite 6 + React 19; bundled `reference.css` kept byte-identical |
| `apps/server` | `@insurance/server` 0.1.0 | 29 files in `src` (5 controllers, 33 endpoint decorators) | NestJS 11 + Fastify 5 + Prisma 6 |
| `packages/contracts` | `@insurance/contracts` 0.1.0 | 10 source files | Zod schemas shared by client/server |
| `packages/config` | placeholder README only | 0 source files | Not an implementation package |
| `packages/testing` | placeholder README only | 0 source files | Not an implementation package |

### Build / configuration files present

- Root: `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml` (6,218 lines), `tsconfig.base.json`, `.nvmrc`, `.env.example`, `.gitignore`, `README.md`.
- CI: `.github/workflows/ci.yml` — single `verify` job with PostgreSQL 16 service, Prisma migrate deploy, typecheck, build, tests. No deploy workflow.
- Local infrastructure: `docker-compose.yml` (PostgreSQL, Redis, MinIO — dev only).
- Container definitions: `infra/docker/{admin,client,server}.Dockerfile`, `infra/nginx/admin.conf`. No production host, registry, environment or deployment credentials are present in the repository.
- Reference extraction: `reference/tamencar-vipsa2/` (545 files) plus older `reference/tamencar/` and `reference/decompiled/` artifacts.

## 3. Existing test suites and tooling

| Suite | Files | Current result (commit `8a15c9e`) |
|---|---|---:|
| Contracts (`packages/contracts/test`) | 1 | 7 passed |
| Server (`apps/server/test`) | 4 | 9 passed |
| Client (`apps/client/tests`) | 10 | 80 passed |
| Admin (`apps/admin/tests`) | 3 | 15 passed |
| **Total** | **18** | **111 passed** |

Verified in this session: `prisma validate`, `prisma migrate status` (3 migrations up to date on local dev DB), `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` all exit 0; fresh-database migration + server tests simulation passed; CI run `52669403166` **success** (including Postgres service and migrations). Build/test success is **not** treated as proof of reference parity.

Audit tools available under `tools/audit/`: reference archive verifier, admin redesign E2E, admin refinement checks, admin mobile drawer checks, live admin proof, live client forms proof, and `authorized_env_preflight.mjs` (refuses to run without explicit authorization/base URL).

## 4. Reference archive inventory (existing evidence, re-verified)

| Area | Verified count / value | Status |
|---|---|---|
| Reference archive files | 545 files under `reference/tamencar-vipsa2/` (554 across all of `reference/`, 55,643,656 bytes) | Confirmed |
| Reference host files | `index.html` (SHA-256 `b3578afd...`), `index-B6ijBjLX.js` (SHA-256 `703d97fe...`), `index-22_yRkXo.css` (SHA-256 `e8c40cf2...`) | Confirmed hashes |
| Asset inventory rows | 202 rows | Confirmed from JSON |
| Legacy `/assets` paths | 122 = 110 original binaries + 12 reconstructed compatibility fallbacks | Confirmed by verifier |
| Original formats | 61 PNG, 20 WebP, 14 JPG, 13 SVG, 2 GIF | Confirmed from archive README/verifier |
| Root originals | 2 (`favicon.svg`, `robots.txt`) | Confirmed |
| Fonts | 40 unique WOFF2 files, 75 `@font-face` records, 4 families | Confirmed from inventory |
| Inline resources | 61 unique inline SVGs (1,950 occurrences), 8 unique data URIs (19 occurrences) | Confirmed from inventory |
| DOM snapshots | 198 files | Confirmed from inventory |
| Routes | 36 route keys in route resource inventory; 6 are empty guard placeholders (`payment_success`, `healthcare_step3`, `healthcare_step4`, `editbooking`, `cancelbooking`, `banktransfer`) | Confirmed from inventory |
| Reference JS runtime | 1 JS bundle; 0 dynamic JS chunks; 971 module slots, 937 defined exports, 590 module values in legacy capture; no usable source maps (`.map` requests return HTML) | Confirmed from inventories/report |
| Reference CSS | 138,076 bytes; ~1,698 rule blocks; 37 keyframes; 40 media queries; 125 custom properties; 0 `@font-face` inside bundle CSS | Confirmed from inventory |
| Archive verifier | `tools/audit/verify_reference_archive.py` exit 0; `overall_status = pass_with_documented_unavailable_legacy_path`; only failed check `used_reference_assets_original_completion` | Confirmed in Phase 0 re-run |
| Asset mirror | `apps/client/public/assets` has 122 files; 110 match reference originals byte-for-byte, 12 are reconstructed compatibility files | Confirmed Phase 0 hash comparison |
| Missing original | Original binary for `/assets/bks/mada.png` is unavailable from reference host; local fallback flagged reconstructed (plus 11 other legacy HTML-fallback paths) | Confirmed from prior evidence/verifier |

**Evidence caveat:** `reference/tamencar-vipsa2/dom/_summary.json` records that fresh reference DOM captures were made by mounting the reference runtime with mock `/api/user/init`/`/breinit`, seeded route salt and `window.u1=()=>true` guard override in a local harness — not by bypassing protections on the live host. These DOM snapshots are therefore local-harness reproductions and are classified **Inferred** relative to live host behavior unless cross-checked against public static artifacts.

## 5. Prior audit/evidence documents

19 files under `docs/audit/` (~486 KB), including:

- `taameeni-1to1-parity-audit.md` + matrix + scorecard baseline (verdict: literal 1:1 not achieved; P0 security restrictions).
- `client-1to1-parity-closure.md`, `final-extraction-parity-closure.md`, `final-closure-evidence.json`.
- `backend-reverse-engineering-audit.md`, `backend-api-layer.md`, `backend-integration-closure.md` + evidence.
- `admin-redesign-report.md`, `admin-redesign-evidence.json`, `admin-refinement-report.md`, admin visual/E2E evidence.
- `phase-b-client-forms-implementation-report.md`, `phase-b-live-proof-summary.json`, `client-forms-dynamic-cards-analysis.md`.

These are preserved and used only as leads until each claim is re-verified in the corresponding audit phase. Prior measurements not yet re-run in this audit (e.g., admin visual SSIM, mobile/DOM parity percentages, live external backend responses) remain **Not Verified** for the new audit until Phase 3/5.

## 6. Repository history and prior checkpoints

Recent history (newest first): `8a15c9e` CI Postgres/migrations; `036d171` removal of server-side recursive redaction; `560d3ee` Phase B live proofs/report; `e1886ca` admin mobile drawer fix; `48d44ac` dynamic admin cards; `8aea7a6` client form capture; `69c2624` form storage/API; `2ae0b17` Phase A analysis; `9501237` admin refinement docs; `426b919` admin refinement; `216c672` admin redesign; `d1497cd` backend closure docs; `780cb01` backend closure; `ee80415` closure docs; `47e3215` extraction parity; `efa613e` parity audit.

No app code was modified in Phase 0; evidence-only commit follows this inventory.

## 7. Open questions / gaps identified during Discovery

1. **Security contradiction (Confirmed, P0):** `FormsService` currently stores `input.formData` raw and returns it to admin (`apps/server/src/forms/forms.service.ts`); the earlier `redaction.ts` and `redactedFields` column were removed at explicit user request (`036d171`). This conflicts with the new audit requirement §10 not to collect/store unnecessary authentication/payment secrets or send them to Admin merely to display cards. No code change was made in Discovery; decision/remediation belongs to later audit phases.
2. **Production configuration risk (Confirmed):** `env.ts` rejects `SESSION_STORE=memory` only in production, but accepts default development `COOKIE_SECRET`/`CSRF_SECRET` values in production and the health endpoint does not check DB/Redis connectivity.
3. **Reference live-access boundary (Confirmed):** Prior live probes of the reference backend from SG received `403 geo_not_allowed`; no geo/Cloudflare bypass was used. Live success responses remain Not Verified without an authorized test environment.
4. **State captures limitation (Confirmed):** Six reference routes are empty guard placeholders in captured DOM, so their full reference UI cannot be compared from public evidence.
5. **Deployment (Confirmed):** No production deploy target/workflow/environment exists; production untouched and out of scope for this audit unless separately authorized.
6. **Evidence freshness (Confirmed):** Prior reports include historical measurements and code from earlier commits; every claim must be re-checked against `8a15c9e` before use in the final scorecard.
