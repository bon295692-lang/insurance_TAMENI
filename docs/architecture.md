# Architecture baseline

```text
Browser
  ├─ www.example.com    -> apps/client (Next.js)
  ├─ admin.example.com  -> apps/admin  (Vite SPA on Nginx)
  └─ api.example.com    -> apps/server (NestJS + Fastify)
                            ├─ PostgreSQL
                            ├─ Redis
                            ├─ S3-compatible storage
                            └─ PSP / Identity / SMS / Quote providers
```

## Boundaries

- Frontends never hold database credentials or provider secrets.
- The API is the source of truth for sessions, roles, state transitions and audit.
- Critical transitions (payments, verification, policy issuance) use REST + signed webhooks, not client-controlled sockets.
- Socket.IO is reserved for chat, notifications and presence.

## Security baseline

- No card PAN/CVV storage.
- No bank OTP/PIN or Nafath credentials.
- HttpOnly session cookies, CSRF protection, server-side RBAC, TOTP for admins, step-up and audit for sensitive actions.
- Hosted PSP checkout; official Nafath/OIDC broker; SMS provider for phone verification.
