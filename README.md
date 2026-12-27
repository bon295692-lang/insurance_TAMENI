# Insurance Platform

New insurance platform with three independently deployable surfaces:

- `apps/client` — customer website (Next.js, RTL Arabic)
- `apps/admin` — admin dashboard (Vite + React)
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

P1 foundation is implemented: three app shells, shared contracts, Fastify/NestJS API, health, visitor sessions, CSRF validation, quote request persistence, Prisma schema/migration, Docker Compose and CI.

Admin authentication is intentionally deferred to P3. The admin shell currently documents the target navigation; do not deploy it as an authenticated production surface yet.

See `docs/status.md` for the checklist.

## Architecture

See `docs/architecture.md` and `docs/adr/`.
