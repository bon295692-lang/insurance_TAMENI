# ADR 0001: Three independently deployable surfaces

## Status

Accepted

## Decision

The platform is developed in a pnpm workspace but deployed as three independent units:

- `apps/client` on `www.example.com`
- `apps/admin` on `admin.example.com`
- `apps/server` on `api.example.com`

Only `apps/server` owns database, Redis, object storage and provider credentials. The two frontends communicate with the backend over HTTPS/WSS.

## Consequences

- Separate CI/CD pipelines and environments per surface.
- No direct database or provider access from frontends.
- Shared contracts live in `packages/contracts`.
- A future worker can be split out without changing the public API.
