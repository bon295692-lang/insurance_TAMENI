# Cloudflare Workers deployment

Production topology:

```
Customer / Admin browser
        │  HTTPS + WSS
        ▼
gateway.bondata.cc  (bondata-gateway Worker — geo, CORS, HTTP proxy, WebSocket relay)
        │  HTTPS + WSS (canonical Origin/Referer/CF metadata)
        ▼
bondata.cc  (Docker Compose VPS: Caddy + NestJS + PostgreSQL + Redis)
```

The existing `api.bondata.cc` DNS record points to an unrelated legacy server
(`63.250.42.210`) and was intentionally left untouched. The gateway uses its own
dedicated subdomain, `gateway.bondata.cc`, with an automatic Cloudflare Workers
custom domain.

## Gateway Worker (`wrangler.toml`)

Full source: `infra/cloudflare/gateway-worker.mjs`.
Configuration: `infra/cloudflare/wrangler.toml`.

Features:

- Dynamic geo restriction using `request.cf.country`; allowed countries are read
  from `SETTINGS_URL` (`https://bondata.cc/api/v1/public/settings`, the live
  dashboard setting) with optional KV cache (`SETTINGS_KV`) and env fallback.
- Reference-compatible 403 body:

  ```json
  {"error":"geo_not_allowed","message":"This service is only available from allowed regions.","country":"<COUNTRY_CODE>"}
  ```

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
- Zone `bondata.cc`: **DNS:Edit** and **Workers Routes:Edit** (custom domain)
- Account: **Workers KV Storage:Edit** only if the optional KV binding is enabled

The token is passed through environment variables and never written to the repository:

```bash
export CLOUDFLARE_API_TOKEN=...
export CLOUDFLARE_ACCOUNT_ID=d5d0ef56fa37b7faee8774d95783401d
bash infra/cloudflare/deploy.sh
```

## Frontend domains

- Customer API/Socket base: `https://gateway.bondata.cc` and `wss://gateway.bondata.cc/socket.io/`
- Admin API/Socket base: `https://gateway.bondata.cc` and `wss://gateway.bondata.cc/socket.io/`
- Backend (Caddy): `https://bondata.cc`
- No `nxmo-adapt.cc`, `nxmo-apidat.cc`, or reference Worker domain is present
  in browser code or build output.

## Backend deployment

```bash
sudo BACKEND_DOMAIN=bondata.cc \
  CLIENT_URL=https://insurance-tameni-client.tegaraowner.workers.dev \
  ADMIN_URL=https://insurance-tameni-admin.tegaraowner.workers.dev \
  bash infra/production/deploy.sh
```

The backend script installs Docker CE, starts PostgreSQL, Redis, the NestJS API and
Caddy with HTTPS, applies Prisma migrations, creates a SUPERADMIN account,
and stores its password/TOTP secret in `/opt/insurance-tameni/admin-credentials.txt`
(mode `600`).

## Google reCAPTCHA

The public site key is rendered by the customer app layout
(`NEXT_PUBLIC_RECAPTCHA_SITE_KEY`). The secret is server-only and must never be
placed in the frontend bundle or committed to the repository. Configure it as a
Worker secret on the customer Worker:

```bash
printf '%s' "$RECAPTCHA_SECRET_KEY" | \
  wrangler secret put RECAPTCHA_SECRET_KEY --config apps/client/wrangler.jsonc
```

## Gateway Worker tests

```bash
node --test infra/cloudflare/gateway-worker.test.mjs
```
