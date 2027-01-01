# Self-Hosting & Final Parity Closure

Date: 2026-12-31
Reference: `https://tamencar-vipsa2.web.app/#/`
Repository: `insurance_TAMENI`

## Closed in this pass

### Frontend assets, fonts and local-only delivery

- Removed all Google Fonts `<link>` tags from `apps/client/src/app/layout.tsx`.
- Removed the two Google Fonts `@import` rules from `apps/admin/src/reference.css`.
- Both customer and admin apps now load all four families locally from
  `public/fonts/` (`Readex Pro`, `Cairo`, `IBM Plex Sans Arabic`,
  `Noto Kufi Arabic`); all 40 WOFF2 files match the archived reference files by SHA-256.
- All 110 original reference `/assets/*` binaries are shipped locally and match the
  archived originals by SHA-256; the 12 legacy paths unavailable from the reference host
  remain local fallback assets with documented provenance.
- Added the original reference root files `/favicon.svg` and `/robots.txt`
  under `apps/client/public/`.
- Replaced outbound third-party UI links (privacy notice, CCHI health rules, Nafath app
  store links) with first-party internal pages:
  - `/legal/privacy`
  - `/legal/health-rules`
  - `/download/nafath`
- Admin API base defaults to same-origin (`VITE_API_URL ?? ""`); production builds no
  longer contain a `localhost:4000` fallback.
- Removed remaining reference-domain comments from admin source and design tokens.

### Backend / API surface

- Every reference client endpoint has a first-party route in the repository:
  - `/breinit`
  - `/api/user/init`
  - `/api/health`
  - `/api/chat/enabled`
  - `/api/vicinfomain/captcha`
  - `/api/vicinfomain/createRequest`
  - `/api/iam`
  - `/socket.io/` (new Engine.IO v4 / Socket.IO-compatible polling endpoint)
- All endpoints resolve to same-origin / own-domain handlers; no reference backend
  domains, keys or API bases are present in application code.
- Google reCAPTCHA v3 is integrated end-to-end:
  - Public site key loaded on demand by the client reCAPTCHA helper, not
    preloaded in the initial HTML head (matching the reference dynamic loader).
  - `X-Recaptcha-Token` sent for `api_init` and `iam_request` actions.
  - Server-side SiteVerify verification is active when `RECAPTCHA_SECRET_KEY` is
    configured as an encrypted Cloudflare Worker secret; the secret is not in source or
    build artifacts.
  - Missing/invalid tokens return `403 recaptcha_required`.

### Verification

- `apps/client/tests/selfhosting-parity.test.mjs` verifies:
  - byte-identical local 110 assets, 40 fonts and 2 root files;
  - no external asset/backend URLs (only the required Google reCAPTCHA service endpoints);
  - every reference API endpoint maps to a local route tree;
  - admin API has no localhost fallback.
- `apps/client/tests/socket.test.mjs` verifies the `/socket.io/` handshake and protocol
  error handling.
- Existing admin, server and client regression suites remain green.

## Documented remaining limitations (cannot be closed from public reference)

1. **12 legacy reference asset paths**: the live reference host returns its SPA HTML
   instead of the original binaries for these paths (`bks/mada.png`, etc.). The local
   replacement assets are valid rendered fallbacks; byte-identical originals do not
   exist publicly.
2. **Reference backend source / live provider behavior**: the reference backend is
   geo-restricted from this environment and its source is not published. Local contracts
   and flows are reconstructed from observed client behavior and verified locally;
   live third-party provider success cannot be independently proven without an
   authorized reference environment.
3. **Reference capture-empty states**: six guard-empty routes and two payment redirect
   states had empty/home-fallback captures on the reference host; local sandbox flows
   cover them.
4. **Google reCAPTCHA service**: the site key script and server-side SiteVerify call are
   hosted by Google by design (the keys and service were explicitly provided for
   reCAPTCHA). All fonts, images, icons, CSS and other application assets are local.
