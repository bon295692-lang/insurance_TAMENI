# Insurance Platform

New insurance platform with three independently deployable surfaces:

- `apps/client` — customer website (reference static Vite SPA bundle, RTL Arabic)
- `apps/admin` — admin dashboard (reference bundle served by the admin Worker with same-origin API proxy)
- `apps/server` — API, WebSocket, webhooks and workers (NestJS + Fastify)

The backend owns PostgreSQL, Redis, object storage and provider integrations. The customer site and admin dashboard never connect to the database or providers directly.

## Start

```bash
corepack enable
pnpm install
docker compose up -d postgres redis minio
cp .env.example .env
pnpm build
```

Run surfaces separately:

```bash
pnpm --filter @insurance/server dev
pnpm --filter @insurance/client dev
pnpm --filter @insurance/admin dev
```

## Current status

P1 foundation plus the first P3 admin slice are implemented: three app shells, shared contracts, Fastify/NestJS API, health, visitor sessions, CSRF validation, quote request persistence, admin login with TOTP, RBAC guards, audit logging, lead list/detail/update, Prisma schema/migration, Docker Compose and CI.

Bootstrap an admin after the database is running:

```bash
pnpm --filter @insurance/server create-admin -- admin "a-strong-password"
```

The command prints a TOTP secret/URI once. Store it securely.

See `docs/status.md` for the checklist and `docs/audit/taameeni-1to1-parity-audit.md` for the current parity audit against the Taameeni reference.

## Architecture

See `docs/architecture.md` and `docs/adr/`.
