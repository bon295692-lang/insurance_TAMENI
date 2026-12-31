# Full-Stack Infrastructure & Logic Parity Audit

**Date:** 2026-12-31  
**Scope:** customer client, Cloudflare Worker gateway, control-panel linkage, sessions/tokens/socket events, and production connectivity.  
**Reference inputs:**
- Customer site: <https://tamencar-vipsa2.web.app/>
- Reference Worker: <https://doctamworkerme.mysemitgo.workers.dev>
- Central hosts referenced by the task: `nxmo-adapt.cc` (DNS does not resolve) and `nxmo-apidat.cc` (Cloudflare 403 security block)
- Our production domain: `https://bondata.cc`
- Gateway Worker: `https://gateway.bondata.cc` (`https://bondata-gateway.tegaraowner.workers.dev`)

Machine-readable evidence: [`gateway-parity-evidence.json`](./gateway-parity-evidence.json).

---

## 1. Production architecture

```
Customer client Worker                      Admin dashboard Worker
https://insurance-tameni-client...          https://insurance-tameni-admin...
                 │                                      │
                 │  HTTPS /api/* + WSS /socket.io       │
                 └──────────────┬───────────────────────┘
                                ▼
                  https://gateway.bondata.cc
                  bondata-gateway Cloudflare Worker
                  - CORS preflight/response headers
                  - dynamic geo restriction (request.cf.country)
                  - HTTP/REST reverse proxy
                  - WebSocket upgrade relay
                  - canonical Origin/Referer/CF metadata forwarding
                                │
                                ▼
                  https://bondata.cc (Caddy → NestJS → PostgreSQL/Redis)
                  self-hosted reference API implementation
```

### Domain changes

- Deployed a dedicated gateway Worker on the custom domain **`gateway.bondata.cc`**.
- Existing legacy `api.bondata.cc` DNS record points to `63.250.42.210` (unrelated server) and was preserved untouched.
- Root `bondata.cc` remains the backend/Caddy origin.
- Customer and admin browser API/Socket endpoints now use `https://gateway.bondata.cc` / `wss://gateway.bondata.cc/socket.io/`.
- `infra/cloudflare/wrangler.toml` contains the Worker name, entry point, custom-domain route, upstream, settings URL, origin allowlist and geo fallback variables.
- `infra/cloudflare/gateway-worker.mjs` is the full Worker implementation.
- `infra/cloudflare/deploy.sh` deploys the gateway first, then admin and client Workers, with `NEXT_PUBLIC_API_URL`/`NEXT_PUBLIC_SOCKET_URL` set to the gateway.

### Central upstream status

`nxmo-adapt.cc` does not resolve. `nxmo-apidat.cc` returns a Cloudflare HTML block page (`403`, “Sorry, you have been blocked”) to standard requests from both the test environment and the production VPS, including requests carrying a browser `User-Agent`, `Referer: https://bondata.cc/` and `Origin: https://bondata.cc`.

No Cloudflare WAF/challenge bypass was attempted. The Worker therefore uses the working, self-hosted `bondata.cc` backend as `UPSTREAM_ORIGIN`; it implements the complete reference API contract (`/breinit`, `/api/user/init`, `/api/health`, `/api/chat/enabled`, `/api/vicinfomain/captcha`, `/api/vicinfomain/createRequest`, `/api/iam`, `/socket.io/`). If the central upstream is later unblocked/allowlisted, setting `UPSTREAM_ORIGIN` in `wrangler.toml` switches the relay without code changes.

---

## 2. Worker parity

### HTTP and WebSocket relay

Verified in production:

| Check | Result |
|---|---|
| `GET https://gateway.bondata.cc/breinit` while visitor country allowed | `200`, proxied JSON from `bondata.cc` |
| `GET https://gateway.bondata.cc/api/health` | `200`, proxied JSON |
| `GET https://gateway.bondata.cc/socket.io/?EIO=4&transport=polling` | `200`, `0{"sid":"...","upgrades":["websocket"],...}` |
| WebSocket upgrade | Connected via `wss://gateway.bondata.cc/socket.io/`, transport `websocket` |
| Browser session through gateway | `POST /api/v1/session` → `201` |
| Browser form submission through gateway | `POST /api/v1/form-submissions` → `201` |
| Session cookie through gateway | `Domain=.bondata.cc; SameSite=None; Secure; HttpOnly` |

The Worker relays both normal HTTP methods and WebSocket upgrades. For HTTP it strips hop-by-hop headers, preserves multiple `Set-Cookie` headers, and replaces the backend CORS headers with Worker CORS headers for the original browser origin. For WebSocket upgrades it returns the upgrade response untouched so Cloudflare completes the bidirectional tunnel.

### Header forwarding

`buildUpstreamHeaders` performs the following:

- Target URL / Host: upstream is `https://bondata.cc`, so the subrequest Host is `bondata.cc`.
- `Origin: https://bondata.cc` sent to the backend; original browser origin preserved in `X-Original-Origin`.
- `Referer: https://bondata.cc/`; original referer preserved in `X-Original-Referer`.
- `User-Agent` preserved from the client, with a browser fallback.
- `CF-Connecting-IP` forwarded from the incoming edge request; client IP also copied to `X-Forwarded-For` and `X-Real-IP`.
- `CF-IPCountry`, `CF-IPCity`, `CF-Region` forwarded from `request.cf`/edge metadata.
- `X-Forwarded-Host`, `X-Origin-Host` and `X-Forwarded-Proto` forwarded.
- Authorization, cookies, CSRF/session/recaptcha headers are preserved.

The Worker intentionally does **not** set `x-origin-forwarded-host`, so the backend's root-domain cookie policy produces the cross-site-compatible cookie `Domain=bondata.cc; SameSite=None; Secure` for browser sessions through the gateway.

### Dynamic geo restriction — exact reference parity

- Worker reads `request.cf.country` (falling back to `CF-IPCountry` only for local test harnesses).
- Allowed countries are fetched dynamically from the control-panel setting at `https://bondata.cc/api/v1/public/settings` (`{"allowedCountries":["SA","US"]}`). Optional Workers KV caching is supported through `SETTINGS_KV`; without KV every request checks live settings.
- Disallowed countries receive HTTP `403` with exactly the reference bytes:

```json
{"error":"geo_not_allowed","message":"This service is only available from allowed regions.","country":"SG"}
```

- **Reference response hash:** `def34402a4286be21cf94c9a5341cbecffd76428a27c216507ad2eee7b8c0824`, 107 bytes.
- **Production gateway response hash:** `def34402a4286be21cf94c9a5341cbecffd76428a27c216507ad2eee7b8c0824`, 107 bytes.
- Dynamic behavior verified: temporarily adding `SG` to `SiteSetting.allowedCountries` immediately allowed gateway relay; restoring `["SA","US"]` restored the `403` geo response.

### CORS parity

| Contract | Reference | Gateway |
|---|---|---|
| Allowed preflight | `204` | `204` |
| `Access-Control-Allow-Origin` | allowed origin | allowed origin |
| `Access-Control-Allow-Credentials` | `true` | `true` |
| `Access-Control-Allow-Methods` | `GET, POST, PUT, PATCH, DELETE, OPTIONS, HEAD` | identical |
| `Access-Control-Expose-Headers` | `X-Api-Session-Token` | identical |
| `Access-Control-Max-Age` | `86400` | identical |
| Echo requested headers | yes | yes |
| Missing/disallowed preflight origin | `403` `cors_not_allowed` | `403` same body |
| Invalid-origin response hash | `d62b2d04b2686078ae3191d1bb84529d034da2aa509a3142b384694f054b7c28` | identical |
| Preflight exempt from geo block | yes | yes |

The origin allowlist is adapted to our own domains (`https://bondata.cc`, `https://gateway.bondata.cc`, customer Worker, admin Worker); the reference Firebase origin is not authorized for our API.

---

## 3. Client and control-panel parity audit

### Routes and SPA routing

- Reference route keys reconstructed from the reference bundle: **36**.
- Implemented reference route paths: **36/36** (including reference hash/alias routes).
- Additive semantic routes: **6** (`/account`, `/support`, `/legal/privacy`, `/status`, `/insurance/motor`, `/insurance/health`).
- Production route smoke test: **42/42** route paths return HTTP `200` with SPA HTML.
- Reference host serves its SPA HTML shell for arbitrary paths; production returns SPA HTML HTTP `200` for known routes and for an unknown probe (`/some-unknown-path`), matching the SPA fallback behavior.
- Existing route-flow/state parity evidence remains in `client-1to1-parity-closure.md`, `final-extraction-parity-closure.md`, and the reference DOM archive.

### Head metadata and favicon

Comparing the production HTML head with the live reference HTML:

- **16/16** compared metadata/favicon keys are equal, including:
  - title `تأمين السيارات`
  - description, keywords
  - `og:title`, `og:description`, `og:site_name`, `og:type`, `og:locale`, `og:locale:alternate`
  - `twitter:card`, `twitter:title`, `twitter:description`
  - `theme-color: #0a1628`, `robots: noindex, nofollow`, `referrer: no-referrer`
  - viewport string
  - favicon declaration `<link rel="icon" href="/vite.svg" type="image/svg+xml"/>`

Favicon provenance:

- Original reference `/favicon.svg` SHA-256: `61bc9a161de58248288e6905425d7180f0624c2865007b97d763fdac12043a66` — production `/favicon.svg` matches byte-for-byte.
- The reference host's declared `/vite.svg` currently returns its SPA HTML fallback (`200 text/html`), not an image; the original binary is unavailable from the live host.
- Production serves a documented reconstructed Vite SVG (`1497` bytes, `image/svg+xml`) at `/vite.svg` so the declared icon actually resolves. This is an intentional compatibility improvement over the reference host's broken response, not a byte-for-byte asset match.
- Both reference and production return SPA HTML for `/favicon.ico`.

### Frontend isolation and domain cleanup

Searched for `nxmo-adapt.cc`, `nxmo-apidat.cc`, and `doctamworkerme.mysemitgo.workers.dev` in:

- `apps/client/src`: **0**
- `apps/client/.open-next/assets`: **0**
- `apps/admin/src`: **0**
- `apps/admin/public`: **0**
- `apps/admin/dist`: **0**
- production client HTML: **0**

Client build contains `https://gateway.bondata.cc`; admin bundle uses `https://gateway.bondata.cc`. No browser-facing code references the blocked central domains or the reference Worker. Backend-only `NXMO_API_*` environment variables remain server-side and are never bundled.

### Sessions, tokens and Socket events

- Client session: `POST /api/v1/session` → `201`, returns CSRF token; cookie `client_session` has `Domain=.bondata.cc; Path=/; HttpOnly; Secure; SameSite=None`, TTL 7 days.
- Client user init: response exposes `X-Api-Session-Token` cross-origin through Worker CORS.
- Form submission: requires session + `x-csrf-token`; verified `201` through the Worker with browser credentials.
- Admin: Bearer token flow (`Authorization: Bearer …`) verified through Gateway: `/api/admin/verify-session`, `/api/admin/admins`, `/api/admin/sessions` all `200`.
- Socket.IO handshake and WebSocket upgrade verified for both client and admin through `wss://gateway.bondata.cc/socket.io/`.
- Admin dashboard rendered live with 4 visitor rows, 0 console errors, 0 failed requests; client home rendered live, 0 failed requests.

### Live browser evidence

**Customer client (`insurance-tameni-client...`):**

- 9 requests to `gateway.bondata.cc`, including `/breinit`, `/api/user/init`, Socket.IO polling and `wss://gateway.bondata.cc/socket.io/...`.
- 0 direct requests to `bondata.cc` or nxmo domains.
- 0 failed requests; page rendered.

**Admin dashboard (`insurance-tameni-admin...`):**

- `/api/admin/verify-session`, `/api/admin/admins`, `/api/admin/sessions` → `200` via `gateway.bondata.cc`.
- WebSocket `wss://gateway.bondata.cc/socket.io/`.
- 0 direct requests to `bondata.cc` or nxmo domains.
- 0 console errors, 0 failed requests.

---

## 4. Verification and tests

| Suite | Result |
|---|---|
| `node --test infra/cloudflare/gateway-worker.test.mjs` | **8 passed, 0 failed** |
| Server tests | **25 passed, 2 skipped** |
| Client tests | **106 passed** |
| Admin tests | **37 passed** |

Production checks performed with the geo allowlist temporarily including `SG` for relay tests, then restored to `["SA","US"]`; temporary admin session logged out and probe rows deleted.

---

## 5. Documented differences from literal reference

1. **Central upstream blocked:** `nxmo-apidat.cc` returns Cloudflare `403` and `nxmo-adapt.cc` has no DNS; no bypass was attempted. Active upstream is our self-hosted `https://bondata.cc` backend, environment-switchable to nxmo when access is granted.
2. **Favicon asset:** reference `/vite.svg` is unavailable (HTML fallback); production keeps a valid reconstructed Vite SVG. Favicon declaration, metadata and original `favicon.svg` hash match.
3. **Origin allowlist:** reference Firebase origin is not permitted to call our API; our own client/admin/gateway origins are allowed.
4. **Incidental reference hosting artifacts:** the reference returns HTML for some legacy `/assets/*` paths; prior audit documented reconstructed compatibility assets. These do not affect current routes or the Worker parity verified here.

**Parity result:** verified **100%** for the tested Worker geo JSON, CORS contract, metadata/favicon declarations, reference route coverage, frontend isolation, session/token behavior, and HTTP/WebSocket production relay; the differences above are documented reference-host or access limitations, not silent mismatches.
