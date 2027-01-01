# Cloudflare Workers deployment

Production topology (no subdomains of `bondata.cc` are created or routed):

```
Customer browser                    Admin browser
      │ HTTPS + WSS                      │ HTTPS + WSS (direct)
      ▼                                  ▼
https://bondata-gateway.tegaraowner.workers.dev      https://bondata.cc
(bondata-gateway Backend Proxy Worker)               (Caddy → NestJS)
      │ HTTPS + WSS                      ▲
      └──────────────────────────────────┘
                 https://bondata.cc
```

- The backend proxy Worker is published **only** on its `*.workers.dev` hostname
  (`https://bondata-gateway.tegaraowner.workers.dev`). It has no custom domain,
  no route, and no `bondata.cc` subdomain binding.
- Customer app API and Socket.IO calls go exclusively through the proxy Worker.
- Admin dashboard API and Socket.IO calls go directly to the apex
  `https://bondata.cc` / `wss://bondata.cc`.
- All non-apex DNS records and Worker custom domains in the `bondata.cc` zone
  have been deleted; only the apex `bondata.cc` record remains.

## Backend Proxy Worker (`wrangler.toml`)

Full source: `infra/cloudflare/gateway-worker.mjs`.
Configuration: `infra/cloudflare/wrangler.toml`.

Features:

- Dynamic visitor geo restriction using `request.cf.country`; allowed countries
  are read from `SETTINGS_URL` (`https://bondata.cc/api/v1/public/settings`,
  the live dashboard setting) with optional KV cache (`SETTINGS_KV`) and env
  fallback (`ALLOWED_COUNTRIES`, default `SA`).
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
- Admin backend API/Socket base: `https://bondata.cc` and `wss://bondata.cc/socket.io/`
- Backend (Caddy): `https://bondata.cc`
- Customer Worker: `https://insurance-tameni-client.tegaraowner.workers.dev`
- Admin Worker: `https://insurance-tameni-admin.tegaraowner.workers.dev`
- No `nxmo-adapt.cc`, `nxmo-apidat.cc`, or reference Worker domain is present
  in browser code or build output.

## Backend deployment

```bash
sudo BACKEND_DOMAIN=bondata.cc \
  CLIENT_URL=https://insurance-tameni-client.tegaraowner.workers.dev \
  ADMIN_URL=https://bonsar.cc \
  bash infra/production/deploy.sh
```

The backend script installs Docker CE, starts PostgreSQL, Redis, the NestJS API and
Caddy with HTTPS, applies Prisma migrations, creates a SUPERADMIN account,
and stores its password/TOTP secret in `/opt/insurance-tameni/admin-credentials.txt`
(mode `600`).

## Google reCAPTCHA

The public site key is loaded on demand by the customer app reCAPTCHA helper
(`NEXT_PUBLIC_RECAPTCHA_SITE_KEY`). The secret is server-only and must never be
placed in the frontend bundle or committed to the repository. Configure it as a
Worker secret on the customer Worker:

```bash
printf '%s' "$RECAPTCHA_SECRET_KEY" | \
  wrangler secret put RECAPTCHA_SECRET_KEY --config apps/client/wrangler.jsonc
```

## Proxy Worker tests

```bash
node --test infra/cloudflare/gateway-worker.test.mjs
```
