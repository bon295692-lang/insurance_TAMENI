# Cloudflare Workers deployment

Production topology (no subdomains of `bondata.cc` are created or routed):

```
Customer browser                         Admin browser
      │ HTTPS + WSS                           │ HTTPS + WSS (same-origin)
      ▼                                       ▼
https://bondata-gateway.tegaraowner.workers.dev    https://bonsar.cc / www.bonsar.cc
(bondata-gateway Backend Proxy Worker)             (insurance-tameni-admin Worker)
      │ HTTPS + WSS                           │  ├─ static assets from apps/admin/dist
      ▼                                       │  └─ /api/* and /socket.io/* proxy
https://bondata.cc  ◄──────────────────────────┘
(Caddy → NestJS)
```

- The backend proxy Worker is published **only** on its `*.workers.dev` hostname
  (`https://bondata-gateway.tegaraowner.workers.dev`). It has no custom domain,
  no route, and no `bondata.cc` subdomain binding.
- Customer app API and Socket.IO calls go exclusively through the proxy Worker.
- Admin dashboard API and Socket.IO calls go to the same admin origin
  (`https://bonsar.cc` / `wss://bonsar.cc`); `admin-worker.mjs` proxies
  `/api/*` and `/socket.io/*` to `BACKEND_URL` (`https://bondata.cc`).
- All non-apex DNS records and Worker custom domains in the `bondata.cc` zone
  have been deleted; only the apex `bondata.cc` record remains.

## Backend Proxy Worker (`wrangler.toml`)

Full source: `infra/cloudflare/gateway-worker.mjs`.
Configuration: `infra/cloudflare/wrangler.toml`.

Features:

- Dynamic visitor geo restriction using `request.cf.country`; allowed countries
  are read from `SETTINGS_URL` (`https://bondata.cc/api/v1/public/settings`,
  the live dashboard setting) with an in-isolate TTL cache (60 seconds by
  default, configurable with `SETTINGS_KV_TTL_SECONDS`), optional KV cache
  (`SETTINGS_KV`) and env fallback (`ALLOWED_COUNTRIES`, default `SA`).
  Cached settings are also used as a stale fallback if the backend is briefly
  unreachable.
- Reference-compatible 403 body:

  ```json
  {"error":"geo_not_allowed","message":"This service is only available from allowed regions.","country":"<COUNTRY_CODE>"}
  ```

- **Admin exemption:** `/api/admin/*` and `/api/v1/admin/*` are never geo
  blocked. Admin-origin Socket.IO requests (`ADMIN_ORIGINS`, default admin
  Worker origin) are forwarded without the visitor geo gate; the backend
  Socket.IO middleware authenticates the admin session and continues to enforce
  visitor geo restrictions on non-admin sockets.
- Reference-compatible CORS preflight (204 allowed, 403 `cors_not_allowed` for
  missing/disallowed origins) and response headers, including
  `Access-Control-Expose-Headers: X-Api-Session-Token`.
- Full HTTP/REST proxy and WebSocket upgrade relay (`/socket.io/*` included).
- Client and admin Workers apply browser caching to hashed `/assets/*` files and
  baseline security headers via `_headers` (`X-Content-Type-Options`,
  `X-Frame-Options`, `Referrer-Policy`, `Strict-Transport-Security`,
  `X-Robots-Tag`). HTML stays revalidated so new deployments are picked up
  immediately.
- Upstream canonical headers: target URL Host (`bondata.cc`), `Origin:
  https://bondata.cc`, `Referer: https://bondata.cc/`, client `User-Agent`,
  `CF-Connecting-IP`, `CF-IPCountry`, original IP in `X-Forwarded-For`/`X-Real-IP`,
  and inbound host metadata in `X-Forwarded-Host`/`X-Origin-Host`.
- The original browser Origin is preserved in `X-Original-Origin`; Worker CORS
  headers are re-applied to the response for the browser.
- Active upstream is `https://bondata.cc` (the self-hosted reference API
  implementation). `UPSTREAM_ORIGIN` is environment-configurable for a future
  accessible central upstream.

The central `nxmo-apidat.cc` host currently returns Cloudflare 403
`Sorry, you have been blocked` to normal requests from the build environment and
from the production VPS. No WAF bypass is used. The Worker is configured for the
working `bondata.cc` upstream; switching to nxmo later only requires setting
`UPSTREAM_ORIGIN` and an accessible `SETTINGS_URL`.

## Required Cloudflare token permissions

- Account: **Workers Scripts:Edit** (Worker upload)
- Account: **Workers KV Storage:Edit** only if the optional KV binding is enabled
- No DNS edit or Workers Routes permission is needed for the proxy Worker; it
  must never be attached to a `bondata.cc` subdomain.

The token is passed through environment variables and never written to the repository:

```bash
export CLOUDFLARE_API_TOKEN=...
export CLOUDFLARE_ACCOUNT_ID=d5d0ef56fa37b7faee8774d95783401d
bash infra/cloudflare/deploy.sh
```

## Frontend domains

- Customer API/Socket base: `https://bondata-gateway.tegaraowner.workers.dev` and `wss://bondata-gateway.tegaraowner.workers.dev/socket.io/`
- Admin domain: `https://bonsar.cc` (and `https://www.bonsar.cc`)
- Admin browser API/Socket base: same-origin `https://bonsar.cc` and `wss://bonsar.cc/socket.io/`
- Admin Worker upstream: `https://bondata.cc` (`BACKEND_URL`)
- Backend (Caddy): `https://bondata.cc`
- Customer Worker: `https://insurance-tameni-client.tegaraowner.workers.dev`
- Admin Worker: `https://insurance-tameni-admin.tegaraowner.workers.dev`
- No `nxmo-adapt.cc`, `nxmo-apidat.cc`, or reference Worker domain is present
  in browser code or build output.

## Built entry files and deployment verification

Both frontends preserve the reference Vite content-hashed entry filenames.
There are **no** `/index.js` or `/index.css` entry files in either reference
site; the reference `index.html` files reference the hashed files below, so
renaming them would break 1:1 HTML/asset parity.

| Surface | HTML entry | JavaScript entry | CSS entry |
| --- | --- | --- | --- |
| Customer | `/index.html` | `/assets/index-B6ijBjLX.js` | `/assets/index-22_yRkXo.css` |
| Admin | `/index.html` | `/assets/index-B4oqRzqd.js` | `/assets/index-BnZPYbDX.css` |

Expected build hashes:

- Customer: `index.html` `b3578afd...`, JS `a8c14d08...` (reference JS with
  API origin + reCAPTCHA site key substitutions only), CSS `e8c40cf2...`.
- Admin: `index.html` `1a9f7a8b...`, JS `cf76c331...` (reference JS with
  `https://nxmo-apidat.cc` replaced by the same-origin base only), CSS
  `0d9ed8d3...`.

Deployment mapping:

- Customer build: `apps/client/dist` (115 files; 112 files under `assets/`:
  the two reference entries plus 110 original reference assets). Static
  Worker config: `apps/client/wrangler.jsonc`.
- Admin build: `apps/admin/dist` (18 files: exact `index.html` plus 17
  reference assets). Worker config: `infra/cloudflare/admin.wrangler.jsonc`
  (`ASSETS` binding plus `/api/*` and `/socket.io/*` same-origin proxy).
- `infra/cloudflare/deploy.sh` builds both surfaces and deploys them with
  `wrangler deploy`; it fails before upload if any expected entry file or hash
  is missing.
- Local dry-run verification:

  ```bash
  pnpm --filter @insurance/admin build
  pnpm --filter @insurance/client build
  wrangler deploy --dry-run --config infra/cloudflare/admin.wrangler.jsonc \
    --var BACKEND_URL:https://bondata.cc
  wrangler deploy --dry-run --config apps/client/wrangler.jsonc
  ```

## Backend deployment

```bash
sudo BACKEND_DOMAIN=bondata.cc \
  CLIENT_URL=https://insurance-tameni-client.tegaraowner.workers.dev \
  ADMIN_URL=https://bonsar.cc \
  bash infra/production/deploy.sh
```

The backend script installs Docker CE, starts PostgreSQL, Redis, the NestJS API and
Caddy with HTTPS, applies Prisma migrations, creates a SUPERADMIN account,
and stores its password in `/opt/insurance-tameni/admin-credentials.txt`
(mode `600`).

## Google reCAPTCHA

The customer reference bundle uses the public site key at build time
(`PUBLIC_RECAPTCHA_SITE_KEY`, default
`6LeqTFUuAAAAADzhRqSpdEi_umGtPP8XQyZxM3qo`). The secret is server-only and must
never be placed in the frontend bundle or committed to the repository. Configure
it on the NestJS server in `/opt/insurance-tameni/.env.production` (passed to the
server container by `infra/production/docker-compose.yml`):

```bash
RECAPTCHA_SECRET_KEY=...
```

The customer Worker is static-assets-only and has no Worker script or secret
bindings; do not run `wrangler secret put` against `apps/client/wrangler.jsonc`.

## Proxy Worker tests

```bash
node --test infra/cloudflare/gateway-worker.test.mjs
```
