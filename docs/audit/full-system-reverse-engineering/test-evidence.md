# Test Evidence Log — Phase 0 Discovery & Phase 1 Package/Runtime Reverse Engineering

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

---

## 8. Phase 1 verification — audit/evidence only (baseline app commit `8a15c9e`)

Phase 1 changed **no** application code, API contract, auth, RBAC, database or reference archive files. Verification commands were run after all Phase 1 evidence/documentation artifacts were generated; results are recorded in `evidence/phase-1/verification-summary.json` and `evidence/phase-1/phase1-validation.json`.

| Check | Command (repo root) | Result | Status |
|---|---|---|---|
| Reference archive verifier | `python3 tools/audit/verify_reference_archive.py` | exit **0**; 122 legacy candidates, 110 original + 12 reconstructed, 40 fonts / 75 faces, 61 inline SVGs, 8 data URIs, 198 DOM, 36 routes; only failed check is documented `/assets/bks/mada.png` original completion | Confirmed (unchanged) |
| Phase 1 validator | `python3 tools/audit/verify_phase1.py` | exit **0**; **77/77 checks passed**, `overall_status = PASS` | Confirmed |
| JSON syntax/evidence validation | Included in `verify_phase1.py` (all JSON parse; manifest fields/hash recomputation; runtime registries; CSS/package counts; docs appendix rows; git scope) | all JSON valid; manifest 545/545 files SHA-256 recomputed; 971 slots / 937 exports reconciled | Confirmed |
| Typecheck | `pnpm typecheck` | exit **0** (contracts, admin, server, client) | Confirmed (no regression) |
| Lint | `pnpm lint` | exit **0** | Confirmed (no regression) |
| Automated tests | `pnpm test` with local dev PostgreSQL (`postgresql://postgres@127.0.0.1:55432/insurance`), `SESSION_STORE=memory` | exit **0**; **111 passed** = contracts 7 + server 9 + client 80 + admin 15; 0 skipped | Confirmed (no regression) |

**Environment note:** the `/tmp/node22/bin/pnpm` corepack shim failed with a corepack signing-key mismatch; the installed real pnpm `10.34.10` binary at `/tmp/npm-global/bin/pnpm` was used for typecheck/lint/test. This is an environment tooling issue, not a repository failure. A first test run without `DATABASE_URL` skipped the 2 server DB integration tests (109 passed + 2 skipped); with the local dev PostgreSQL set, the full run above passed all 111 with 0 skipped.

**Phase 1 scope check (Confirmed):** no changes under `apps/`, `packages/`, `reference/`, no lockfile/manifest changes; working tree contains only audit docs/evidence/tools before the Phase 1 local commit. No push performed.

### 8.1 Phase 1 tests/checks deliberately not performed

- No execution of the reference JS bundle or live-reference backend re-probe was performed in Phase 1 (bundle semantics use archived runtime evidence; live backend remains geo-blocked / Not Verified).
- No browser computed-style/responsive parity matrix (Phase 5), no admin RBAC/API matrix (Phase 3), no backend contract probes (Phase 4).
- No physical-device tests; no production deployment (no target exists).

---

## 9. Phase 1 closeout verification — conditional approval follow-up

Audit-only; no operational code, database, API contracts, auth/RBAC, dependency lockfile or reference files changed.

| Check | Command | Result | Status |
|---|---|---|---|
| Snapshot consistency documentation | `python3 tools/audit/phase1_snapshot_consistency.py` | exit 0; **91** slots with index keys absent from captured JSON (88 `$$typeof`, 1 `nonce` slot 969, 2 path-set conflicts slots 690/950); **89** key-count mismatches; **26** `function` vs `fn-object` representation differences; 590 legacy IDs equal full captured IDs; causes **Unknown** where not proven | Confirmed |
| Phase 1 closeout consistency verifier | `python3 tools/audit/phase1_consistency_check.py` | exit 0; **45/45 checks passed**; recomputes package/CSS/runtime/snapshot/asset/string/dependency-audit/doc assertions; corrected keyframe arithmetic (**2 extra unique keyframes, 3 extra definition blocks**) | Confirmed |
| Dependency security audit | `pnpm audit --json` (pnpm 10.34.10, repo root) | exit 1 due reported vulnerabilities; JSON parsed: **73 advisories** = 4 low / 37 moderate / 24 high / 8 critical; 663 dependencies; no install/update/delete; lockfile/package.json SHA-256 unchanged. Advisory snapshot Confirmed; reachability/exploitability **Not Verified**; remediation not applied. | Confirmed tool snapshot / Not Verified applicability |
| Expanded Phase 1 validator | `python3 tools/audit/verify_phase1.py` | exit 0; updated checks include closeout evidence, snapshot consistency, dependency audit, docs consistency, scope checks | Confirmed |
| Reference archive verifier | `python3 tools/audit/verify_reference_archive.py` | exit 0; only known `/assets/bks/mada.png` original limitation | Confirmed |
| No operational-code / archive change | `git status --porcelain=v1` + scope checks (in consistency verifier) | only `docs/audit/full-system-reverse-engineering/` and `tools/audit/` changed; no `apps/`, `packages/`, `reference/`, lockfile or root manifest changes; reference hashes unchanged | Confirmed |

**Closeout note:** unknown runtime modules remain **741 semantic-unknown** (313 metadata-only + 428 captured opaque); no unknown module was reclassified as recovered or functionally understood. The dependency audit advisories are recorded without upgrading or modifying packages because this phase is audit-only.

---

## 10. Phase 2 verification — engineering gap analysis (audit-only)

Phase 2 changed no operational code, API contract, auth/RBAC, database/Prisma schema, dependency manifest/lockfile or reference archive file. Build/test were rerun on the current tree; static audit evidence was generated to `evidence/phase-2/` and validated by `tools/audit/verify_phase2.py`.

| Check | Command / source | Result | Status |
|---|---|---|---|
| Static audit evidence generation | `python3 tools/audit/phase2_static_audit.py` | Wrote 6 evidence JSONs plus copied build/test logs into `evidence/phase-2/` | Confirmed |
| Production build | `NEXT_TELEMETRY_DISABLED=1 pnpm build` | exit **0**; client 11 main routes at 237 kB First Load JS (shared 100 kB), built CSS 163,370 bytes / 33,006 gzip; admin JS 363,188 bytes / 104,956 gzip, CSS 211,407 bytes / 39,198 gzip; 2 unresolved admin CSS asset warnings; log saved to `evidence/phase-2/build-output.log` | Confirmed |
| Automated tests | `SESSION_STORE=memory DATABASE_URL=postgresql://postgres@127.0.0.1:55432/insurance pnpm test` (real pnpm 10.34.10) | exit **0**; **111 passed** = client 80 + admin 15 + server 9 + contracts 7; 18 test files; log saved to `evidence/phase-2/test-output.log` | Confirmed |
| Phase 2 evidence/consistency/scope validator | `python3 tools/audit/verify_phase2.py` | exit **0**; **108/108 checks passed**, `overall_status=PASS`; validates inventory/API/UI/security/performance/testing/gap-register invariants, docs, log SHA-256 hashes and audit-only scope; writes `evidence/phase-2/phase2-validation.json` | Confirmed |
| Phase 1 consistency verifier (regression) | `python3 tools/audit/phase1_consistency_check.py` | exit **0**; **45/45** checks passed, `overall_status=PASS` | Confirmed (rerun after Phase 2) |
| Phase 1 validator (regression) | `python3 tools/audit/verify_phase1.py` | exit **0**; **83/83** checks passed, `overall_status=PASS` | Confirmed (rerun after Phase 2) |
| Reference archive verifier | `python3 tools/audit/verify_reference_archive.py` | exit 0; only known `/assets/bks/mada.png` original limitation | Confirmed (unchanged) |
| No operational-code / archive change | `git status --porcelain=v1 -uall` + validator scope check | only audit docs/evidence/tools under `docs/audit/full-system-reverse-engineering/` and `tools/audit/` changed; no `apps/`, `packages/`, `reference/`, Prisma, manifests or lockfile changes | Confirmed |

### 10.1 Phase 2 tests deliberately not performed

- No runtime exploit/penetration testing of auth, RBAC, session or storage flaws (static evidence only; labeled Not Verified).
- No axe/Lighthouse/keyboard/screen-reader/contrast, viewport visual regression or Core Web Vitals run (static/accessibility/Lighthouse criteria labeled Not Verified; no browser suite exists in package scripts).
- No dependency reachability analysis or upgrade (read-only advisory snapshot only; remediation not applied).
- No Docker image build/run or production/staging environment check (Docker runtime failure labeled Inferred; production topology/exposure labeled Unknown).
- No database mutation/attack-path execution for fresh-visitor quote FK or visitor delete FK (schema/code evidence only; runtime failure labeled Inferred).

*Note: Phase 1 validators rewrite generated timestamps in their Phase 1 validation JSON files; those timestamp-only changes were reverted so Phase 1 evidence remains byte-for-byte unchanged at the Phase 1 closeout commit.*
