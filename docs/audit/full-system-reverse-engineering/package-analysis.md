# Package, Dependency & Static Bundle Analysis — Phase 1

**Project:** `insurance_TAMENI`
**Phase:** 1 — Package, Bundle & Runtime Reverse Engineering
**Application baseline commit:** `8a15c9e21729c8059db07da16abd5aa68adfffd5` (local = remote `main` before audit commits)
**Audit commits:** `c6fb7c6` (Phase 0), `6ee7101` (Phase 1), plus the Phase 1 closeout local commit (see Git log; **not pushed**)
**Code changes:** none in this phase. Audit scripts/docs only; application code, contracts, auth, RBAC, DB and reference archive are untouched.

> Status labels: **Confirmed** = directly verified from files/hashes/commands; **Inferred** = supported by indirect evidence; **Unknown**; **Not Accessible**; **Not Verified**. Build/test success is not treated as reference parity.

## 1. Scope, method and evidence

This phase analyzed every workspace package directory, every declared dependency/import, the lockfile, build/entry points, the reference production JS/CSS bundles, reference strings/translations, and every file in the reference archive.

**Evidence files produced under `evidence/phase-1/`:**

| Evidence file | Contents |
|---|---|
| `package-dependency-analysis.json` | Per-package manifests, declared/resolved dependency status, imports, lockfile summary, reference stack |
| `css-analysis.json` | Reference CSS tokens/rules/typography/layout/keyframes/media/DOM class usage, current CSS comparison, admin CSS comparison |
| `reference-string-analysis.json` | 11,126 decoded reference strings, URLs, literal endpoint-like strings, storage/event keys |
| `runtime-module-summary.json` | 971-slot reconciliation and semantic classification summary |
| `runtime-slots-analysis.json` | One record for **every** slot `0..970` with type/surface/capture/classification/evidence |
| `runtime-exports-937.json` | One record for **each** of the 937 defined exports with export keys and status |
| `runtime-snapshot-consistency.json` | Documented differences between archived runtime index and captured-value snapshots, with cause recorded as Unknown where not proven |
| `dependency-security-audit.json` | Read-only `pnpm audit --json` snapshot (73 advisories) with severity/path counts and integrity hashes; no updates applied |
| `phase1-consistency-verification.json` | Phase 1 closeout arithmetic/documentation consistency verifier output |
| `asset-manifest-summary.json` | Asset manifest validation/reconciliation summary |
| `asset-usage-summary.json` | Asset usage/component-linkage statistics (generated from the manifest) |

**Generators (audit-only, reusable):** `tools/audit/phase1_build_manifest.py`, `tools/audit/phase1_analyze_runtime.py`, `tools/audit/phase1_analyze_package_css.py`, `tools/audit/phase1_snapshot_consistency.py`, `tools/audit/phase1_consistency_check.py`, `tools/audit/verify_phase1.py`.

**Reference archive baseline:** 545 physical files under `reference/tamencar-vipsa2/`; `tools/audit/verify_reference_archive.py` was re-run after Phase 1 outputs and remains exit 0 with only the documented `/assets/bks/mada.png` original-completion limitation. Reference bundle hashes were recomputed in Phase 0 and are unchanged.

---

## 2. Workspace and package inventory — Confirmed

The workspace has **7 directories** to examine: root workspace + 4 implemented packages/apps + 2 README-only placeholders. Only 5 are actual pnpm importers (root + 4), because `packages/config` and `packages/testing` contain only README files and no `package.json`.

| Directory | Package name / version | Role | `src` files (Phase 0) | pnpm importer | Entry/build |
|---|---|---|---:|---|---|
| repository root | `insurance-platform` (private) | Workspace orchestration | — | Yes | pnpm scripts; `pnpm@10.34.10`; Node `>=20.9.0`; `.nvmrc` 22 |
| `apps/client` | `@insurance/client` 0.1.0 | Customer web app | 78 (32 views, 9 shared component files, 19 page/route files) | Yes | Next.js 15 App Router; `next build`; `output: "standalone"`; port 3000 |
| `apps/admin` | `@insurance/admin` 0.1.0 | Admin dashboard SPA | 33 (17 page components, 20 `<Route>` declarations) | Yes | Vite 6 + React 19; `tsc -b && vite build`; port 5173 |
| `apps/server` | `@insurance/server` 0.1.0 | NestJS API | 29 (5 controllers, 33 endpoint decorators) | Yes | Nest 11 + Fastify 5 + Prisma 6; `nest build` → `dist/main.js`; prefix `/api/v1` |
| `packages/contracts` | `@insurance/contracts` 0.1.0 | Shared Zod schemas/types | 10 | Yes | tsup dual ESM/CJS + d.ts + sourcemaps → `dist` |
| `packages/config` | — | Placeholder | 0 | No | README only — **not an actual package** |
| `packages/testing` | — | Placeholder | 0 | No | README only — **not an actual package** |

**Workspace dependency graph (Confirmed from manifests/imports):**

- `@insurance/client` → `@insurance/contracts` (declared; **no direct import found in client source**), Next 15.4.6, React 19.1.0, ReactDOM 19.1.0, Zod 3.24.1; build: Tailwind 3.4.19/PostCSS 8.5.35/Autoprefixer 10.7.1/TypeScript 5.9.3.
- `@insurance/admin` → `@insurance/contracts` (type-only import in `AuthContext.tsx`), React/ReactDOM 19.1.0, React Router DOM 6.30.6, `lucide-react` 0.468.0 (**declared, no import found — unused direct dependency**); build: Vite 6.4.6, `@vitejs/plugin-react` 4.7.0, Tailwind/PostCSS/Autoprefixer/TypeScript.
- `@insurance/server` → `@insurance/contracts`, NestJS 11.2.15 (`common`, `core`, `platform-fastify`, `config` 4.0.4), Fastify 5.12.10 + `@fastify/cookie` 11.1.6 / `cors` 10.1.0 / `helmet` 13.2.1, Prisma Client 6.19.3, `ioredis` 5.11.1, `dotenv` 16.6.1, `zod` 3.24.1, `reflect-metadata` 0.2.2, `rxjs` 7.8.2; CLI/tooling: Nest CLI 11.0.24, Prisma 6.19.3, `tsx` 4.23.16, TypeScript 5.9.3, Vitest 2.1.9.
- `@insurance/contracts` → `zod` 3.24.1; tooling: tsup 8.5.1, TypeScript 5.9.3, Vitest 2.1.9.

---

## 3. Dependency analysis by package — Confirmed

**Totals:** **34 unique declared dependency names** across the 4 implemented packages; **51 declarations** (12 client + 14 admin + 21 server + 4 contracts). Status split: **28 used in source**, **21 build-tool/peer/ambient-types**, **2 declared-unused-direct** (`apps/client` `@insurance/contracts`, `apps/admin` `lucide-react`).

### 3.1 `apps/client` — 12 declarations

| Dependency | Declared | Resolved (lock) | Status | Evidence/note |
|---|---|---|---|---|
| `@insurance/contracts` | `workspace:*` | workspace link | **Declared unused direct** | No import of `@insurance/contracts` in client source/config |
| `next` | `15.4.6` | `15.4.6` | Used in source | App Router, build/start scripts |
| `react` | `19.1.0` | `19.1.0` | Used in source | UI runtime |
| `react-dom` | `19.1.0` | `19.1.0` | Peer/runtime (not direct import) | Required by Next runtime; client source does not import `react-dom` directly |
| `zod` | `^3.24.1` | `3.24.1` (override) | Used in source | API client/contracts handling |
| `tailwindcss` | `^3.4.17` | `3.4.19` | Build/used in CSS | `@tailwind` in `globals.css` + `tailwind.config.ts` |
| `postcss` | `^8.4.49` | `8.5.35` | Build tool | `postcss.config.mjs` |
| `autoprefixer` | `^10.4.20` | `10.7.1` | Build tool | PostCSS plugin |
| `typescript` | `^5.7.2` | `5.9.3` | Build tool | `tsc --noEmit` |
| `@types/node` | `^22.10.2` | `22.20.8` | Ambient types | Dev only |
| `@types/react` | `^19.0.0` | `19.3.4` | Ambient types | Dev only |
| `@types/react-dom` | `^19.0.0` | `19.3.0` | Ambient types | Dev only |

### 3.2 `apps/admin` — 14 declarations

| Dependency | Declared | Resolved (lock) | Status | Evidence/note |
|---|---|---|---|---|
| `@insurance/contracts` | `workspace:*` | workspace link | Used in source (type-only) | Imported in `AuthContext.tsx` |
| `react` / `react-dom` | `19.1.0` | `19.1.0` | Used in source | Vite React root |
| `react-router-dom` | `^6.28.0` | `6.30.6` | Used in source | 20 `<Route path>` declarations |
| `lucide-react` | `^0.468.0` | `0.468.0` | **Declared unused direct** | Installed in `node_modules` lock; **no import found** in `apps/admin/src` or config |
| `vite` | `^6.0.5` | `6.4.6` | Used in config/CLI | Dev/build/preview |
| `@vitejs/plugin-react` | `^4.3.4` | `4.7.0` | Used in config | `vite.config.ts` |
| `tailwindcss` | `^3.4.17` | `3.4.19` | Build/used in CSS | `@tailwind`/`@apply` in `styles.css` and `admin-theme.css` |
| `postcss` | `^8.4.49` | `8.5.35` | Build tool | `postcss.config.cjs` |
| `autoprefixer` | `^10.4.20` | `10.7.1` | Build tool | PostCSS plugin |
| `typescript` | `^5.7.2` | `5.9.3` | Build tool | `tsc -b` |
| `@types/node` | `^22.20.8` | `22.20.8` | Ambient types | Dev only |
| `@types/react` | `^19.0.0` | `19.3.4` | Ambient types | Dev only |
| `@types/react-dom` | `^19.0.0` | `19.3.0` | Ambient types | Dev only |

### 3.3 `apps/server` — 21 declarations

| Dependency | Declared | Resolved (lock) | Status | Evidence/note |
|---|---|---|---|---|
| `@insurance/contracts` | `workspace:*` | workspace link | Used in source | Shared request/response schemas |
| `@nestjs/common`, `@nestjs/core`, `@nestjs/platform-fastify` | `^11.0.0` | `11.2.15` | Used in source | Nest runtime + Fastify adapter |
| `@nestjs/config` | `^4.0.0` | `4.0.4` | Used in source | Imported in `app.module.ts` |
| `@nestjs/cli` | `^11.0.0` | `11.0.24` | Build tool | `nest build`/`nest start` |
| `fastify` | `^5.2.0` | `5.12.10` | Used in source | HTTP runtime (`trustProxy`, 10 MiB body limit, redacted logger) |
| `@fastify/cookie` | `^11.0.2` | `11.1.6` | Used in source | Session cookies |
| `@fastify/cors` | `^10.0.1` | `10.1.0` | Used in source | CORS allowlist (`CLIENT_URL`, `ADMIN_URL`) |
| `@fastify/helmet` | `^13.0.1` | `13.2.1` | Used in source | Security headers; CSP disabled in Fastify config |
| `@prisma/client` | `^6.2.0` | `6.19.3` | Used in source | PostgreSQL data access |
| `prisma` | `^6.2.0` | `6.19.3` | Build/CLI | Schema/migrate/generate |
| `ioredis` | `^5.4.2` | `5.11.1` | Used in source | Session store / Redis integration |
| `dotenv` | `^16.6.1` | `16.6.1` | Used in source | Env loading |
| `zod` | `^3.24.1` | `3.24.1` | Used in source | Validation |
| `reflect-metadata` | `^0.2.2` | `0.2.2` | Used (side-effect) | `src/main.ts` |
| `rxjs` | `^7.8.1` | `7.8.2` | Nest peer/runtime | Required by Nest; not directly imported in source |
| `tsx` | `^4.23.16` | `4.23.16` | Build/script tool | `create-admin` script |
| `typescript` | `^5.7.2` | `5.9.3` | Build tool | Typecheck/build |
| `vitest` | `^2.1.8` | `2.1.9` | Test tool (used in tests) | Server tests |
| `@types/node` | `^22.10.2` | `22.20.8` | Ambient types | Dev only |

### 3.4 `packages/contracts` — 4 declarations

| Dependency | Declared | Resolved | Status | Evidence/note |
|---|---|---|---|---|
| `zod` | `^3.24.1` | `3.24.1` | Used in source | Contracts schemas |
| `tsup` | `^8.5.1` | `8.5.1` | Build tool | Dual ESM/CJS + d.ts + sourcemap build |
| `typescript` | `^5.7.2` | `5.9.3` | Build tool | Typecheck |
| `vitest` | `^2.1.8` | `2.1.9` | Test tool (used in tests) | Contracts tests |

### 3.5 Lockfile and resolution — Confirmed

- `pnpm-lock.yaml`: 6,218 lines, 198,401 bytes, **656 package-snapshot entries**; importers = root, `apps/admin`, `apps/client`, `apps/server`, `packages/contracts`.
- Root overrides force `zod` to `3.24.1`; `onlyBuiltDependencies` lists `@prisma/client`, `@prisma/engines`, `prisma`, `esbuild`, `sharp`.
- **Multiple resolved versions in lockfile (all transitive/peer duplicates, not conflicting direct runtime imports):**

| Package | Lockfile versions | Direct importer resolution |
|---|---|---|
| `@fastify/cors` | `10.1.0`, `11.4.0` | server direct = `10.1.0` |
| `vite` | `5.4.21`, `6.4.6` | admin direct = `6.4.6` |
| `postcss` | `8.4.31`, `8.5.35` | client/admin direct = `8.5.35` |
| `dotenv` | `16.6.1`, `17.4.1` | server direct = `16.6.1` |
| `rxjs` | `7.8.1`, `7.8.2` | server direct = `7.8.2` |
| `@types/node` (platform variants) | `22.20.8` | all importers = `22.20.8` |
| `@types/react` / `@types/react-dom` | `19.3.4` / `19.3.0` | consistent across importers |

- No direct dependency conflict was found; the duplicates are transitive dependency graph variants. `packages/config` and `packages/testing` are absent from lockfile importers (Confirmed).

### 3.6 Dependency security audit — Phase 1 closeout

**Read-only command:** `pnpm audit --json` (pnpm `10.34.10`, repository root). No package was installed, updated, or removed; `pnpm-lock.yaml` and `package.json` SHA-256 values were unchanged after the command.

**Confirmed advisory snapshot (2026-12-30):** exit code 1 because the tool reported vulnerabilities; JSON output parsed successfully: **73 advisories** = **4 low / 37 moderate / 24 high / 8 critical**; tool metadata reports 663 dependencies. Affected declared roots by path: `apps/client > next` (45 advisories), `apps/server > vitest` (16), `apps/admin > react-router-dom` (4), `apps/server > @nestjs/cli` (4), `apps/server > prisma` (2), `packages/contracts > tsup` (1), `apps/client > zod` (1). Full advisory list, vulnerable/patched ranges, CVEs/GHSA IDs and paths are in `evidence/phase-1/dependency-security-audit.json`.

**Classification:** the advisory report against the current lockfile is **Confirmed** as tool output; **reachability/exploitability in this application is Not Verified** (no runtime penetration test or production target; dev/transitive vs runtime use not asserted by the tool). **No remediation was applied** (audit-only). Dependency updates require separate approval and regression testing.

---

## 4. Current build, entry points and module loading — Confirmed

| Package | Entry point(s) | Toolchain/module format | Build/test commands | Runtime surface |
|---|---|---|---|---|
| `apps/client` | `src/app/layout.tsx`, `src/app/page.tsx`, 19 App Router page/route files | Next 15.4.6 (React Server/Client boundaries), ESM/TS; Tailwind/PostCSS | `next build`; `tsc --noEmit`; Node test runner (10 files, 80 tests) | `next start -p 3000`; standalone output |
| `apps/admin` | `index.html` → `/src/main.tsx` → `App.tsx` | Vite 6 ESM SPA, React 19, React Router DOM 6.30.6; CSS: `reference.css`, `admin-theme.css`, `styles.css` | `tsc -b && vite build`; `tsc -b --pretty false`; Node test runner (3 files, 15 tests) | `vite --port 5173` / `vite preview` |
| `apps/server` | `src/main.ts` → `AppModule` | TypeScript compiled to **CommonJS** (`tsconfig.json` `module: CommonJS`), Nest 11 + Fastify 5 adapter, Prisma 6, Vitest | `nest build`; `tsc --noEmit`; `vitest run --passWithNoTests` (4 files, 9 tests); `prisma generate/migrate` | `node dist/main.js`; global prefix `api/v1`; Fastify options: `trustProxy: true`, `bodyLimit: 10 MiB`, logger redacts cookie/auth headers, Helmet CSP disabled, CORS allowlist, credentials true |
| `packages/contracts` | `src/index.ts` (barrel exporting 9 schema modules) | tsup builds ESM+CJS+d.ts+sourcemap into `dist` | `tsup ... --format esm,cjs --dts --sourcemap --clean`; `tsc --noEmit`; Vitest (7 tests) | Library consumed by server/client/admin |

**Current style/font wiring:** client `layout.tsx` loads Google Fonts **Readex Pro** and **Cairo**; client Tailwind `fontFamily.sans` names `IBM Plex Sans Arabic` (not loaded by client `<head>`); admin `index.html` loads **Readex Pro**; admin Tailwind/styles use **Noto Kufi Arabic**. `apps/admin/src/reference.css` (177,035 bytes, SHA-256 `0d9ed8d335e8f1ecdb327de3b4476292671dd56d87516223a74435d2147a8a72`) is **byte-identical** to `reference/decompiled/reference.css` (hellopeloha reference), **not** the `tamencar-vipsa2` CSS bundle.

---

## 5. Reference bundle and runtime packaging — Confirmed (except where marked Inferred)

### 5.1 Bundle artifacts

| Artifact | Size | SHA-256 | Notes |
|---|---:|---|---|
| `reference/tamencar-vipsa2/index.html` | 3,407 bytes | `b3578afd892225fee3e180a2fe26271577fb637e5ccbc742c2350bd40aeb5de0` | Host entry HTML; links hashed JS/CSS, `/vite.svg`, Google Fonts |
| `reference/tamencar-vipsa2/index-B6ijBjLX.js` | 3,503,392 bytes | `703d97fefed68b125f2a84caf20a46cc0c20c0be0f801414671629e4e860ea6e` | Single production JS bundle |
| `reference/tamencar-vipsa2/index-22_yRkXo.css` | 138,076 bytes | `e8c40cf280ef3f1d78ae47872241b00d13c63113a04433184875895f979bea21` | Single production CSS bundle |
| `reference/tamencar-vipsa2/pretty.js` | 5,169,249 bytes | `cc10c1d2e2bf1586f365eb63580b8a053c3873406fa20987ae5d28a2bcb7dd18` | Derived beautified copy; not host-served |

- **0 dynamic JS chunks**, **0 usable source maps** (`.map` requests return SPA HTML) — Confirmed from `bundle_inventory.json`.
- **971 runtime export slots (`0..970`)**, **937 defined exports**, **590 captured module values**, **347 metadata-only entries**, **34 undefined slots** — full slot/export documentation is in `runtime-module-inventory.md` and the Phase 1 runtime JSON registries.
- The bundle uses a numeric module/export VM with minified symbols; there is no original component source tree, no original module filenames and no original SCSS. No component/function names are invented in this audit.
- Router algorithm in bundle metadata: salt key `bcare_route_salt`, 24-char salt, dual 32-bit FNV over `salt|key|bcare`, base36 10-char route paths; 36 route keys, 38 decoy paths, 4 aliases (`/start`, `/renew`, `/cartobuy`, `/customcard`) — Confirmed in `runtime_modules_full.json` slots 684–693/950 and `bundle_inventory.json`.

### 5.2 Reference library/stack evidence

| Library | Reference version | Evidence | Current equivalent |
|---|---|---|---|
| React | **18.3.1** | Runtime module 0 version metadata | **React 19.1.0** |
| ReactDOM | **18.3.1-next-f1338f8080-20240426** | Runtime module 2 captured version | **19.1.0** |
| React Router | **6.30.2** / `@remix-run/router` **1.23.1** | Embedded license banner | Admin React Router DOM **6.30.6**; client has custom route map, not React Router |
| `@mui/material` | version not captured (Inferred library) | 26 MUI class-name maps + 2 MUI utility modules + 5 theme objects + style-system helpers in runtime | **Absent** in current dependencies/source |
| `socket.io-client` / engine.io | version not captured (Inferred) | Embedded engine.io/socket.io code; runtime modules 617 (transports) and 635 (engine.io-parser protocol 5) | **Absent**; current client uses local simulated event layer |
| `lucide` icons | version not captured (Inferred) | `lucide lucide-*` DOM classes | `lucide-react` installed in admin but **unused** |
| `@mediapipe/tasks-vision` | **0.10.14** | CDN URL in bundle (`cdn.jsdelivr.net/...@0.10.14/wasm`) | **Absent** |
| Google reCAPTCHA v3 | not versioned; site key in bundle | Live script capture + site key string | **Absent** |
| Cloudflare Turnstile | not versioned; script URL/site key in bundle | Explicit script URL + site key string; not observed requested in live capture | **Absent** |
| Tailwind CSS utility output | exact version not provable (Inferred) | Utility class names and generated CSS in bundle | **Tailwind CSS 3.4.19** (current build config) |
| Vite production build | exact version not provable (Inferred) | Hashed `/assets` names, module script, `/vite.svg` | Admin Vite 6.4.6; client uses Next.js 15.4.6 |
| Google Fonts | 4 families: Readex Pro, Cairo, Noto Kufi Arabic, IBM Plex Sans Arabic | 4 CSS files + 40 WOFF2; 2 CSS `@import` + 2 HTML `<link>` | Client loads Readex Pro + Cairo; admin loads Readex Pro |

**Current vs reference package-level differences (Confirmed):** UI runtime major version difference (React 19 vs 18.3.1); Next.js SSR/standalone SPA instead of a single Vite client bundle; MUI, socket.io/engine.io, MediaPipe, reCAPTCHA and Turnstile present/observed in reference but absent from current declarations; Zod used in current (not observed as a separate library in reference); installed-but-unused `lucide-react` in admin; client `@insurance/contracts` declared but not directly imported. These are package/stack differences, not parity verdicts; page/behavior parity remains for later phases.

---

## 6. Reference CSS, typography and DOM class coverage — Confirmed

Detailed token tables are in `evidence/phase-1/css-analysis.json`.

### 6.1 Reference CSS `index-22_yRkXo.css`

| Measure | Value |
|---|---:|
| Bytes / SHA-256 | 138,076 / `e8c40cf2…bea21` |
| Approx rule blocks / selector entries | ~1,698 / 1,546 selector-list entries (864 approx selector clusters) |
| Class tokens defined | **966** |
| Unique custom-property names | **125** (506 definition occurrences) |
| `@keyframes` definitions / unique names | 37 / **36** (`spin` appears twice) |
| `@media` occurrences / unique conditions | 41 / **16** (includes `not all and (min-width: 640px)`; archived inventory counted 40 and omitted that condition) |
| `@font-face` in bundle CSS / `@import` | 0 / 2 Google Fonts imports (Noto Kufi Arabic, IBM Plex Sans Arabic) |
| SCSS source / `@supports` / `@layer` | none in bundle CSS |
| `:hover` / `:focus` / `:focus-visible` / `:active` / `:disabled` | 88 / 55 / 3 / 9 / 26 |
| `[dir=rtl]` / `aria-*` occurrences | 10 / 22 |
| `background-image` declarations / local asset URLs | 15 / 2 (`motor_bg_ar-B_gVnE6q.png`, `smecover-8X3IR4Xr.png`) |
| Display flex / grid | 101 / 9 |
| Top colors (hex) | `#fff` 85, `#0000` 40, `#499184` 24, `#e5e7eb` 21, `#6b7280` 17, `#4caf50` 16 |
| Dominant font families | Readex Pro; system-ui/Segoe UI/Noto Sans Arabic/IBM Plex Sans Arabic; Noto Kufi Arabic; monospace |
| Dominant weights / sizes | 700 (35), 600 (35), 500 (5), 800 (4); `1rem` (18), `.875rem` (15), `1.5rem` (12) |

**DOM class linkage:** scanning the 198 reference DOM snapshots, **413 of 966** CSS class tokens are directly observed in captured DOM; **553** are defined in CSS but not observed in those static snapshots (dynamic states/MUI/JSS/guard-empty states are not proven by this alone). All class-to-route links are recorded in `css-analysis.json` with the exact token evidence.

### 6.2 Current CSS comparison

- Current client `apps/client/src/app/globals.css`: **235,143 bytes**, **1,147 class tokens**, **128 custom-property names**, **38 unique keyframe names / 40 `@keyframes` definition blocks**.
- Reference coverage in current client: **all 966/966 reference class tokens present**, **all 125/125 reference custom-property names present**, **all 36/36 unique reference keyframe names present**, plus **181 extra class tokens**. Keyframe arithmetic: reference has 36 unique names / 37 definition blocks (`spin` duplicated); current has 38 unique names / 40 definition blocks (`pulse` and `spin` duplicated), which is **2 extra unique keyframes** (`taam-loader-bar`, `taam-spin`) and **3 extra definition blocks** (those two plus a second `pulse`). This is token/macro coverage evidence only; it does **not** prove computed-style, layout, responsive or runtime parity (Phase 5).
- Reference `@media` conditions vs current: only 1 exact condition string shared out of 16 reference / 20 current unique strings; these are formatting-sensitive counts and require computed-style/responsive verification in Phase 5.
- Admin `reference.css` is byte-identical to the hellopeloha decompiled reference (177,035 bytes) and differs from the tamencar-vipsa2 CSS (138,076 bytes); `admin-theme.css` is 28,931 bytes (mobile drawer overrides etc.). Admin styling provenance is therefore mixed and documented separately.

### 6.3 Fonts and external typography assets

- **40 WOFF2 files**, **75 `@font-face` records**, **4 families**: Readex Pro (4 files; weights 200–700), Cairo (3 files; 400–900), Noto Kufi Arabic (5 files; variable 100–900), IBM Plex Sans Arabic (28 files; 100–700). All 40 files were SHA-256 verified.
- **4 Google Fonts stylesheets** captured under `stylesheets/`; all original URLs preserved in manifest.
- Current client loads only Readex Pro + Cairo from Google Fonts; Noto Kufi Arabic / IBM Plex Sans Arabic are referenced in CSS/Tailwind but not all are explicitly loaded by client `<head>` (Not Verified rendering effect; Phase 5 typography check).

---

## 7. Reference strings, storage keys, translation and asset summary

### 7.1 Strings/translation — Confirmed context, Unknown usage where noted

- `strings.json`: **11,126 decoded strings** (1 empty), **358 Arabic strings**, **7 URL-like strings**, **1 literal endpoint-like string `/socket.io`**.
- Runtime translation dictionary slot **678**: **373 Arabic → English entries** — Confirmed captured object. This is the authoritative translation dictionary found in the bundle; it is not identical to the 358 extracted Arabic strings in `strings.json`.
- Literal storage/event/status-like keys captured from runtime string modules include: `bcare_route_salt`, `salama_*` (session/user/country/blocked/client uuid, etc.), `salama:uuid-updated`, `nafath-*` (session/lab/wizard/otp/face keys), `invoiceValuesSnapshot:v1`, `invoiceOfferEndsAt:v2`, `formBlocklist:v1`, `form_blocklist_enabled`, `appLanguage`, `app-language-change`, `bcare_vehicle_inquiry`, `vehicle.info.does.not.exist`, `invalid.recaptcha`, `nafath_face_b64`, `nafath_pin`. Role of each key in application behavior is **Inferred/Unknown** unless separately documented; presence/value is Confirmed.
- External URLs captured as runtime string constants include the backend base `https://doctamworkerme.mysemitgo.workers.dev` (slots 514/517), `https://mojaz.com.sa/mojaz/`, MediaPipe WASM/model URLs (slots 862/863), Turnstile script URL (slot 942); reCAPTCHA/Turnstile site-key strings are recorded in runtime JSON but not treated as secrets. Exact backend API behavior remains Not Verified/live-blocked (geo 403; Phase 4).

### 7.2 Asset manifest reconciliation — Confirmed

The complete machine-readable manifest is **`asset-manifest.json`** (545 physical file records, one per file under `reference/tamencar-vipsa2/`; SHA-256 recomputed for every file; unique IDs and paths; no duplicates).

| Category | Records | Status breakdown / notes |
|---|---:|---|
| Legacy `/assets` paths | **122** | **110 Original** + **12 Reconstructed fallbacks**; 12 original binaries unavailable (original_status Missing) |
| Root files | 4 records (2 logical originals) | 2 Original (`favicon.svg`, `robots.txt`) + 2 Reconstructed `vite.svg` copies (top-level + reconstructed folder; same fallback bytes, separate physical files) |
| Program HTML / JS / CSS / derived code | 1 / 1 / 1 / 1 | `index.html`, `index-B6ijBjLX.js`, `index-22_yRkXo.css` Original; `pretty.js` Derived |
| Fonts | 40 | Original WOFF2 files; 75 faces; 4 families; 4 font stylesheets |
| External resources | 21 | 14 live-captured + 7 referenced original downloads; 1 additional live capture failure has no body and is recorded under `missing_originals` |
| Inline resources | 69 physical (61 SVG + 8 data URI) | Original extracted copies; 61 SVG occurrences 1,950; 8 data URI occurrences 19 |
| DOM snapshots / metadata | 198 / 4 | Derived captures (local harness with mocks/guard override; Inferred for live-host equivalence) |
| Audit artifacts / runtime derived | 63 / 3 | Derived evidence files from prior extraction |
| Metadata/derived documentation | 13 | Derived |
| **Total** | **545** | **47,350,674 bytes**; **249 Original / 14 Reconstructed / 282 Derived** |

**Missing originals (13 logical records, not physical files):** 12 legacy paths — `/assets/alinma_bank_logo.png`, `/assets/bks/alinma.png`, `/assets/bks/mada.png`, `/assets/bks/visa-secure.png`, `/assets/mojaz.png`, `/assets/mutakamela.png`, `/assets/nfico.png`, `/assets/photos/alsagr.png`, `/assets/photos/arabian_shield.png`, `/assets/photos/rajhi.png`, `/assets/photos/tawuniya.png`, `/assets/photos/wataniya.png` — all returned SPA HTML (200 text/html) on the reference host, so their local files are **Reconstructed only** (never labeled Original). Plus 1 external capture failure: `https://www.google.com/recaptcha/api2/clr?k=…` (live status 200 binary, capture failed `net::ERR_ABORTED`, no body).

**Asset→page/component links (when provable):**
- **Legacy assets:** 64 linked to at least one reference route via route/DOM evidence; 87 linked to current client source files via direct string references; 63 linked to both; 34 have no reference-route or current-source usage evidence (24 component-only, 1 route-only, 34 neither). Top reference routes by linked legacy assets: `pay` (27), `home` (23), `invoice` (23), `service_bas` (19), `service_prem` (19).
- Current component links include `apps/client/src/lib/mock-data.ts` (53 assets), `lib/payment.ts` (12), `views/DetailsPage.tsx` (8), `views/PhoneFlowPages.tsx` (8), `views/PaymentPage.tsx` (7), etc. Component usage is marked as direct string evidence or prior-inventory evidence separately in each manifest record.
- **Inline SVGs:** all 61 have page usage evidence derived from inline sources in DOM snapshots; 8 data URI files: 1 has a route source in DOM (others appear only in derived string/runtime extraction sources).
- **Fonts/font stylesheets/external resources:** linked to `all` routes/app or external role; original URLs recorded.
- **DOM snapshots:** each mapped to its route/state from filename; **audit/runtime/metadata** records are derived and have no page usage.

All original mirror files: `apps/client/public/assets` has **122 files**; **110 match reference originals byte-for-byte**, **12 are reconstructed fallbacks**.

---

## 8. Phase 1 unresolved / evidence gaps

1. **Runtime semantics:** 741 of 937 defined slots remain semantic-unknown (export surface documented only; 313 metadata-only + 428 captured opaque values). 162 defined slots have a confirmed role as a value/surface/constant/library mapping, and 34 are Inferred; 34 slots are undefined. Exact original component/function names for obfuscated slots are **Unknown** (no source map / no original source).
2. **Runtime snapshot conflicts/limits:** 3 slots have key lists truncated in the archived index (`slot 0`: 30 of 36, `slot 1`: 30 of 37, `slot 598`: 30 of 3,150 metadata-only Window keys). Between archived snapshots, **91 slots** have index keys not present in the captured JSON: **88 slots** omit `$$typeof`, **1 slot** (`969`) omits `nonce`, and **2 slots** (`690`, `950`) contain a different 36-path key set between index sample and captured value. **26 slots** show representation differences (`index type=function` with `full.kind=fn-object`). The cause of the snapshot differences is **Unknown**; both raw sources are preserved, and `runtime-snapshot-consistency.json` documents all counts without speculative causes. No unknown module is classified as recovered/understood.
3. **Reference live host:** backend success responses remain **Not Accessible / Not Verified** due geo `403 geo_not_allowed`; no bypass attempted.
4. **Guard-empty routes:** 6 routes have 23-byte placeholder captures; full reference UI remains Unknown/Not Accessible.
5. **Asset originals:** 12 legacy original binaries unavailable; 1 external capture failed; reconstructed fallbacks must not be used as original proof.
6. **Typography/CSS parity:** token coverage is confirmed, but computed style/responsive parity is **Not Verified** until Phase 5. Only 413/966 CSS classes are observed in captured static DOM; 553 are unobserved in snapshots (dynamic/unvisited states not proven).
7. **Reference library versions:** MUI, socket.io-client, lucide, Tailwind and Vite exact versions are **Unknown** (only evidence/inference recorded).
8. **Installed-but-unused / declared-only deps:** `lucide-react` in admin and `@insurance/contracts` in client have no direct source import; their practical runtime effect is Confirmed absent from current source, but whether they were intended future hooks is Unknown.
9. **Dependency security:** 73 advisories were reported by `pnpm audit --json` against the current lockfile (4 low / 37 moderate / 24 high / 8 critical). Reachability/exploitability is **Not Verified**; no dependency changes were made. Remediation requires an approved dependency-upgrade phase with regression tests.
