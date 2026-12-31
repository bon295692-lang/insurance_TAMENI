# Full-Stack Infrastructure & Logic Parity Audit

**Date:** 2026-12-31  
**Scope:** customer client, backend proxy Worker, direct admin dashboard, geo-blocking policy, sessions/tokens/socket events, and production connectivity.  
**Reference inputs:**
- Customer site: <https://tamencar-vipsa2.web.app/>
- Reference Worker: <https://doctamworkerme.mysemitgo.workers.dev>
- Central hosts referenced by the task: `nxmo-adapt.cc` (DNS does not resolve) and `nxmo-apidat.cc` (Cloudflare 403 security block)
- Our production domain: `https://bondata.cc`
- Backend Proxy Worker (workers.dev only): `https://bondata-gateway.tegaraowner.workers.dev`

Machine-readable evidence: [`gateway-parity-evidence.json`](./gateway-parity-evidence.json).

---

## 1. Production architecture

```
Customer client Worker                         Admin dashboard Worker
https://insurance-tameni-client...             https://insurance-tameni-admin...
                 │                                      │
                 │ HTTPS /api/* + WSS /socket.io       │ HTTPS + WSS (direct)
                 ▼                                      ▼
   https://bondata-gateway.tegaraowner.workers.dev   https://bondata.cc
   bondata-gateway Backend Proxy Worker              (Caddy → NestJS → PostgreSQL/Redis)
   - workers.dev only, no custom domain/subdomain    - /api/admin/* + Socket.IO exempt from geo
   - CORS preflight/response headers                - visitor endpoints enforce allowedCountries
   - visitor geo restriction (request.cf.country)
   - HTTP/REST reverse proxy + WebSocket relay
   - admin API/socket requests exempt from geo
                 │
                 └──────────────► https://bondata.cc
                                  self-hosted reference API implementation
```

### Domain and routing policy

- The backend proxy Worker is deployed exclusively on its `*.workers.dev`
  hostname. It has no custom domain, no route, and no subdomain binding.
- All non-apex DNS records in the `bondata.cc` zone and all Worker custom
  domains/routes have been removed. Only the apex `bondata.cc` record remains,
  pointing to the VPS Caddy origin through Cloudflare.
- Customer API/Socket endpoints use exclusively
  `https://bondata-gateway.tegaraowner.workers.dev` /
  `wss://bondata-gateway.tegaraowner.workers.dev/socket.io/`.
- Admin dashboard API/Socket endpoints use directly the apex
  `https://bondata.cc/api/admin/*` and `wss://bondata.cc/socket.io/`.
- `infra/cloudflare/wrangler.toml` contains the Worker name, entry point,
  `workers_dev = true`, upstream, settings URL, origin allowlist, admin-origin
  allowlist and geo fallback variables — no routes block.
- `infra/cloudflare/gateway-worker.mjs` is the full Worker implementation.
- `infra/cloudflare/deploy.sh` deploys the proxy Worker, admin bundle (built
  with direct apex `VITE_API_URL`), and customer Worker (built with the
  `workers.dev` proxy URL), with no subdomain creation.

### Central upstream status

`nxmo-adapt.cc` does not resolve. `nxmo-apidat.cc` returns a Cloudflare HTML block page (`403`, “Sorry, you have been blocked”) to standard requests from both the test environment and the production VPS, including requests carrying a browser `User-Agent`, `Referer: https://bondata.cc/` and `Origin: https://bondata.cc`.

No Cloudflare WAF/challenge bypass was attempted. The Worker therefore uses the working, self-hosted `bondata.cc` backend as `UPSTREAM_ORIGIN`; it implements the complete reference API contract (`/breinit`, `/api/user/init`, `/api/health`, `/api/chat/enabled`, `/api/vicinfomain/captcha`, `/api/vicinfomain/createRequest`, `/api/iam`, `/socket.io/`). If the central upstream is later unblocked/allowlisted, setting `UPSTREAM_ORIGIN` in `wrangler.toml` switches the relay without code changes.

---

## 2. Geo-blocking policy

- Visitor endpoints (`/breinit`, `/api/user/*`, `/api/vicinfomain/*`,
  `/api/chat/enabled`, `/api/iam`, `/api/health`, etc.) enforce the dynamic
  `SiteSetting.allowedCountries` list (`["SA"]` in production) in both the
  backend proxy Worker and the VPS Fastify hook / Socket.IO middleware.
- Admin endpoints (`/api/admin/*` and `/api/v1/admin/*`) are exempt from the
  VPS geo hook and from the proxy Worker geo gate, allowing the dashboard to
  work from any country.
- Admin Socket.IO connections are authenticated with the admin session token;
  the VPS Socket.IO middleware allows authenticated admins from any country,
  while visitor sockets remain geo-restricted. The proxy Worker additionally
  exempts Socket.IO requests carrying the configured admin origin and forwards
  them to the backend for authentication.
- The `/socket.io` HTTP handshake is excluded from the Fastify HTTP geo hook so
  admin polling handshakes reach the Socket.IO middleware; visitor sockets are
  still rejected there by the dynamic country check.

---

## 3. Production verification summary

See [`gateway-parity-evidence.json`](./gateway-parity-evidence.json) for exact
timestamped response data.

- Cloudflare DNS for `bondata.cc` contains only the apex record; all subdomain
  records and Worker custom domains/routes are removed.
- Admin browser calls `https://bondata.cc/api/admin/verify-session` directly
  from a blocked-country test IP and receives a non-403 status (401 when
  unauthenticated, 200 with a valid admin session), never `geo_not_allowed`.
- Customer browser calls only `https://bondata-gateway.tegaraowner.workers.dev`
  for visitor API/Socket traffic; zero requests go to any removed legacy
  gateway hostname, any other subdomain of `bondata.cc`, or directly to
  `bondata.cc` from the browser.
- Blocked-country customer flow shows loading and transitions to the reference
  geo fallback screen without opening Socket.IO.

---

## 4. Verification and tests

| Suite | Result |
|---|---|
| `node --test infra/cloudflare/gateway-worker.test.mjs` | **10 passed, 0 failed** |
| Server tests | **28 passed, 2 skipped** |
| Client tests | **110 passed** |
| Admin tests | **38 passed** |

---

## 5. Documented differences from literal reference

1. **Central upstream blocked:** `nxmo-apidat.cc` returns Cloudflare `403` and `nxmo-adapt.cc` has no DNS; no bypass was attempted. Active upstream is our self-hosted `https://bondata.cc` backend, environment-switchable to nxmo when access is granted.
2. **Favicon asset:** reference `/vite.svg` is unavailable (HTML fallback); production keeps a valid reconstructed Vite SVG. Favicon declaration, metadata and original `favicon.svg` hash match.
3. **Origin allowlist:** reference Firebase origin is not permitted to call our API; our own client/admin Worker origins and apex origin are allowed. No subdomain is included.
4. **Incidental reference hosting artifacts:** the reference returns HTML for some legacy `/assets/*` paths; prior audit documented reconstructed compatibility assets. These do not affect current routes or the proxy Worker parity verified here.
