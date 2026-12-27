# Current implementation status

## P1 foundation + P3 admin slice

- [x] pnpm monorepo with `apps/client`, `apps/admin`, `apps/server`, `packages/contracts`.
- [x] Shared Zod contracts with dual ESM/CJS build.
- [x] NestJS + Fastify server skeleton.
- [x] `GET /api/v1/health`.
- [x] Visitor session endpoint with HttpOnly cookie, CSRF token and Redis/memory store.
- [x] `POST /api/v1/quote-requests` with CSRF guard, Zod validation and Prisma persistence.
- [x] Prisma schema and initial SQL migration.
- [x] Next.js customer surface with RTL Arabic pages, motor quote form and core routes.
- [x] Vite admin surface with Taameeni-style header/tabs shell and core placeholder routes.
- [x] Docker Compose for PostgreSQL, Redis and MinIO.
- [x] GitHub Actions CI workflow.
- [x] Contract tests (4 passing).
- [x] Admin login with password + TOTP, HttpOnly admin session, CSRF and RBAC guards.
- [x] Admin dashboard, leads list/detail, lead status update and audit log API.
- [x] Admin UI connected to login, dashboard, leads, lead detail and audit endpoints.
- [ ] Admin settings and feature-flag management UI.
- [ ] Admin password/TOTP reset and 4-eyes approval flow.
- [ ] PSP, Nafath, SMS and insurer adapters (P4–P6).
- [ ] Realtime Socket.IO chat (P7).
- [ ] Hardening and launch gates (P8).

## Local verification

```bash
pnpm install
pnpm --filter @insurance/server prisma:generate
pnpm build
pnpm typecheck
pnpm test
```

The API requires PostgreSQL for quote creation. Session endpoints work with the in-memory store when `SESSION_STORE=memory`.
