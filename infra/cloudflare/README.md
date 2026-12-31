# Cloudflare Workers deployment

Production topology:

- Backend API: Docker Compose on the VPS (PostgreSQL + Redis + NestJS + Caddy HTTPS)
- Admin dashboard: Cloudflare Worker with static assets and same-origin `/api/*` proxy
- Customer site: Next.js built with `@opennextjs/cloudflare` and same-origin `/api/v1/*` proxy

The client build uses Next.js 15.5.31 with `@opennextjs/cloudflare` 1.21.2 and
the `open-next.config.ts` configuration checked into `apps/client`.

## Required Cloudflare token permissions

- Account: **Workers Scripts:Edit** (assets upload and Worker deployment)
- Account: **Workers KV Storage:Edit** / **Workers Routes:Edit** if bindings/routes are added
- Zone `bondata.cc`: **DNS:Edit** and **Workers Routes:Edit** if a custom domain is used

The token is passed through environment variables and never written to the repository:

```bash
export CLOUDFLARE_API_TOKEN=...
export CLOUDFLARE_ACCOUNT_ID=d5d0ef56fa37b7faee8774d95783401d
export BACKEND_ORIGIN=https://153.79.230.3.sslip.io
bash infra/cloudflare/deploy.sh
```

## Backend deployment

```bash
sudo BACKEND_DOMAIN=153.79.230.3.sslip.io \
  CLIENT_URL=https://insurance-tameni-client.tegaraowner.workers.dev \
  ADMIN_URL=https://insurance-tameni-admin.tegaraowner.workers.dev \
  bash infra/production/deploy.sh
```

The backend script installs Docker CE, starts PostgreSQL, Redis, the NestJS API and
Caddy with automatic HTTPS, applies Prisma migrations, creates a SUPERADMIN account,
and stores its password/TOTP secret in `/opt/insurance-tameni/admin-credentials.txt`
(mode `600`).

## Google reCAPTCHA

The public site key is rendered by the customer app layout
(`NEXT_PUBLIC_RECAPTCHA_SITE_KEY`, defaulting to the production site key).
The secret is server-only and must never be placed in the frontend bundle or
committed to the repository. Configure it as a Worker secret on the customer
Worker:

```bash
printf '%s' "$RECAPTCHA_SECRET_KEY" | \
  wrangler secret put RECAPTCHA_SECRET_KEY --config apps/client/wrangler.jsonc
```

When `RECAPTCHA_SECRET_KEY` is configured, `/api/user/init` and `/api/iam`
verify the `X-Recaptcha-Token` header with Google's siteverify endpoint.
