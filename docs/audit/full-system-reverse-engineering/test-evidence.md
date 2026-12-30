# Test Evidence Log — Phase 0 Discovery

**Audit commit:** `8a15c9e21729c8059db07da16abd5aa68adfffd5`  
**Evidence directory:** `evidence/phase-0-discovery/`  
**Rule:** every result is classified as Confirmed / Inferred / Unknown / Not Accessible / Not Verified. Build success is not parity proof.

## 1. Repository and remote verification — Confirmed

Commands run from repository root:

```bash
git rev-parse --abbrev-ref HEAD
git rev-parse HEAD
git status --porcelain=v1
git ls-remote origin refs/heads/main
curl -sS https://api.github.com/repos/bon295692-lang/insurance_TAMENI/commits?sha=main&per_page=5
git rev-list --left-right --count origin/main...HEAD
```

Observed:

- Branch `main`; HEAD `8a15c9e21729c8059db07da16abd5aa68adfffd5`.
- Working tree clean; ahead/behind `0 0`.
- Remote `refs/heads/main` = `8a15c9e21729c8059db07da16abd5aa68adfffd5` (both `git ls-remote` and GitHub API).
- Remote latest commit matches local; no tags; one branch.
- Saved in `evidence/phase-0-discovery/discovery-snapshot.json`.

## 2. Reference archive integrity verification — Confirmed

Command:

```bash
python3 tools/audit/verify_reference_archive.py
```

Result (exit 0), saved in `evidence/phase-0-discovery/reference-archive-verification.txt`:

```json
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

The single failed check is the documented unavailable original binary for legacy `/assets/bks/mada.png` (reference host returns SPA HTML for that path); 110 original binaries and all other archive checks pass. Reference bundle SHA-256 values re-computed and match README:

- `index.html`: `b3578afd892225fee3e180a2fe26271577fb637e5ccbc742c2350bd40aeb5de0`
- `index-B6ijBjLX.js`: `703d97fefed68b125f2a84caf20a46cc0c20c0be0f801414671629e4e860ea6e`
- `index-22_yRkXo.css`: `e8c40cf280ef3f1d78ae47872241b00d13c63113a04433184875895f979bea21`

Mirror comparison (Phase 0 direct hash scan):

- `reference/tamencar-vipsa2/assets`: 110 files.
- `apps/client/public/assets`: 122 files.
- Exact matches: 110/110 reference originals; 12 public-only files are the documented reconstructed compatibility paths.

## 3. Build, typecheck and automated tests — Confirmed (rerun before Phase 0 commit)

Environment: local dev PostgreSQL `postgresql://postgres@127.0.0.1:55432/insurance`; `NEXT_PUBLIC_API_URL=http://localhost:4000`.

| Check | Command | Result |
|---|---|---|
| Prisma schema validation | `prisma validate` | valid schema |
| Migration status | `prisma migrate status` | 3 migrations; database schema up to date |
| Typecheck | `pnpm typecheck` | exit 0 |
| Lint | `pnpm lint` | exit 0 |
| Tests | `pnpm test` | exit 0; **111 passed** |
| Build | `pnpm build` | exit 0 (contracts, server, admin, client) |
| Fresh-DB CI simulation | drop/create `insurance_ci_sim`; `prisma migrate deploy`; server tests | all 3 migrations applied; server tests 4 files / 9 passed; temp DB dropped |

Test breakdown (Confirmed):

- Contracts: 7 passed (1 file).
- Server: 9 passed (4 files: normalization 2, admin security 3, admin CSV 2, DB intake integration 2).
- Client: 80 passed (10 files).
- Admin: 15 passed (3 files).

## 4. GitHub Actions CI — Confirmed

Workflow `.github/workflows/ci.yml` runs on push to `main` and PR: PostgreSQL 16 service, `pnpm install --frozen-lockfile`, contracts build, Prisma generate, `prisma migrate deploy`, typecheck, build, test. No deployment job.

Latest run verified via GitHub API:

- Run ID `52669403166`, head `8a15c9e`, status `completed`, conclusion **success**.
- URL: https://github.com/bon295692-lang/insurance_TAMENI/actions/runs/52669403166
- Recorded in `evidence/phase-0-discovery/discovery-snapshot.json`.

## 5. Local production-build surface probes — Confirmed (dev environment only)

- API `http://127.0.0.1:4000/api/v1/health` → HTTP 200 (`{"status":"ok","service":"insurance-api","version":"0.1.0",...}`).
- Client built app `http://127.0.0.1:3000/` → HTTP 200.
- Admin built preview `http://127.0.0.1:5173/` → HTTP 200.
- These are local dev-hosted production builds, not a production deployment.

## 6. Existing audit evidence re-use — classification

| Prior artifact | Phase 0 treatment | Status |
|---|---|---|
| Reference archive manifests (`asset_inventory.json`, `route_resource_inventory.json`, etc.) | Counts/hashes re-checked via verifier | Confirmed |
| `reference/tamencar-vipsa2/dom/_summary.json` fresh captures | Harness used mounted reference runtime with mocks + `window.u1=()=>true` override; not live host | Inferred for live-host equivalence |
| Prior admin visual SSIM / parity percentages | Not rerun in Phase 0 | Not Verified |
| Prior live reference backend success responses | Not observed from SG; geo 403 | Not Accessible / Not Verified |
| Prior security claims of no PAN/CVV/OTP storage | Contradicted by current `FormsService` raw storage (commit `036d171`) | Prior claim superseded/Confirmed security gap |
| Production deployment | No target/workflow/environment in repo; GitHub deployments/environments API shows 0 | Confirmed not deployed |

## 7. Tests deliberately not run in Phase 0

Deep per-page browser inspection, DOM/CSS computed style extraction, asset re-download from live reference, responsive matrix at 320/375/390/430/768/1024/1280/1440/1920 across all routes, admin RBAC/API matrix, and backend contract probes are scheduled in Phases 1–6. They are **Not Verified** until then.
