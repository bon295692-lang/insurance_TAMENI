/**
 * bondata.cc Backend Proxy Worker
 *
 * Responsibilities (reference-Worker parity):
 *  - CORS preflight and response headers matching the reference edge contract.
 *  - Dynamic geo restriction using request.cf.country, with the allowed-country
 *    list read from the control-panel setting exposed by the backend
 *    (/api/v1/public/settings) or optional Workers KV cache.
 *  - Full HTTP/REST reverse proxy and WebSocket relay to the configured upstream.
 *  - Canonical upstream headers (Origin/Referer/User-Agent/CF-Connecting-IP,
 *    forwarding metadata including X-Origin-Forwarded-Host for host-only
 *    session cookies) without attempting to bypass Cloudflare security.
 *
 * Active production upstream: https://bondata.cc (the self-hosted API surface
 * that implements the reference central-server contract). The upstream is
 * environment-configurable; if nxmo-apidat.cc is later made accessible to
 * Cloudflare Workers, set UPSTREAM_ORIGIN to that URL without changing code.
 *
 * Public routing policy:
 *  - This Worker is exposed only on its Cloudflare `*.workers.dev` hostname.
 *  - No custom domain or subdomain of bondata.cc is ever attached to it.
 *  - Customer traffic is proxied here; Admin traffic talks directly to the
 *    apex origin https://bondata.cc and is exempt from visitor geo blocking.
 */

const GEO_MESSAGE = "This service is only available from allowed regions.";
const CORS_ERROR_MESSAGE = "Origin not in CORS_ALLOWED_ORIGINS";
const DEFAULT_ALLOWED_HEADERS =
  "Content-Type, Authorization, X-Requested-With, cf-turnstile-response, CF-Turnstile-Token, X-Turnstile-Token, X-Recaptcha-Token, g-recaptcha-response, X-It-Cmetkk, X-Signature, X-CSRF-Token, X-User-UUID, X-Form-Nonce, Cookie, Accept, X-Cf-Ax, X-Cf-Nx, X-Landing-Source, X-Nav-Ref, X-Api-Session-Token, x-edge-fx-k, x-edge-fx-e, x-edge-fx-s";
const ALLOWED_METHODS = "GET, POST, PUT, PATCH, DELETE, OPTIONS, HEAD";
const RESPONSE_STRIP_HEADERS = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "host"
]);
const CORS_RESPONSE_HEADERS = new Set([
  "access-control-allow-origin",
  "access-control-allow-credentials",
  "access-control-allow-headers",
  "access-control-allow-methods",
  "access-control-expose-headers",
  "access-control-max-age"
]);
const DEFAULT_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const DEFAULT_ADMIN_ORIGINS = [
  "https://insurance-tameni-admin.tegaraowner.workers.dev",
  "https://bonsar.cc",
  "https://www.bonsar.cc"
];

export function parseList(value, { uppercase = false } = {}) {
  return String(value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => (uppercase ? item.toUpperCase() : item));
}

export function parseAllowedCountries(value) {
  let candidate = value;
  if (typeof candidate === "string") {
    const raw = candidate.trim();
    if (!raw) return [];
    try {
      candidate = JSON.parse(raw);
    } catch {
      candidate = raw.split(/[,\s]+/);
    }
  }
  if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
    candidate = candidate.allowedCountries ?? candidate.countries ?? candidate.allowed_country_codes ?? [];
  }
  if (!Array.isArray(candidate)) return [];
  return [...new Set(
    candidate
      .map((item) => String(item || "").trim().toUpperCase())
      .filter((item) => /^[A-Z0-9]{2,3}$/.test(item))
  )];
}

export function resolveAllowedOrigins(env = {}) {
  const configured = parseList(env.ALLOWED_ORIGINS);
  const defaults = [
    "https://bondata.cc",
    "https://insurance-tameni-client.tegaraowner.workers.dev",
    "https://insurance-tameni-admin.tegaraowner.workers.dev",
    "https://bonsar.cc",
    "https://www.bonsar.cc"
  ];
  return [...new Set([...configured, ...defaults])];
}

export function isOriginAllowed(origin, env = {}) {
  if (!origin) return false;
  return resolveAllowedOrigins(env).includes(origin);
}

export function resolveAdminOrigins(env = {}) {
  const configured = parseList(env.ADMIN_ORIGINS);
  return [...new Set([...configured, ...DEFAULT_ADMIN_ORIGINS])];
}

/**
 * Admin API paths are exempt from visitor geo restrictions so the dashboard
 * can operate from any country. Both the compatibility alias (/api/admin/*)
 * and the versioned NestJS prefix (/api/v1/admin/*) are covered.
 */
export function isAdminPath(pathname) {
  const path = String(pathname || "");
  return (
    path === "/api/admin" ||
    path.startsWith("/api/admin/") ||
    path === "/api/v1/admin" ||
    path.startsWith("/api/v1/admin/")
  );
}

/**
 * Admin dashboard Socket.IO connections carry the dashboard Origin (or
 * Referer on polling requests). They are forwarded without the visitor geo
 * gate; the backend Socket.IO middleware still authenticates the admin
 * session and protects visitor sockets.
 */
export function isAdminSocketRequest(request, pathname, env = {}) {
  const path = String(pathname || "");
  if (path !== "/socket.io" && !path.startsWith("/socket.io/")) return false;
  const origin = originalOrigin(request);
  const referer = (request.headers.get("referer") || "").trim();
  return resolveAdminOrigins(env).some(
    (adminOrigin) => origin === adminOrigin || referer === adminOrigin || referer.startsWith(`${adminOrigin}/`)
  );
}

export function isAdminRequest(request, url, env = {}) {
  return isAdminPath(url.pathname) || isAdminSocketRequest(request, url.pathname, env);
}

function trimBase(value) {
  return String(value || "").trim().replace(/\/+$/, "");
}

export function upstreamBase(env = {}) {
  return trimBase(env.UPSTREAM_ORIGIN || "https://bondata.cc");
}

function canonicalOrigin(env = {}) {
  return trimBase(env.CANONICAL_ORIGIN || "https://bondata.cc");
}

function originalOrigin(request) {
  const value = request.headers.get("origin");
  return value && value.trim() ? value.trim() : null;
}

export function applyCorsHeaders(headers, origin, env = {}, { preflight = false, requestedHeaders = null } = {}) {
  if (!isOriginAllowed(origin, env)) return;
  headers.set("Access-Control-Allow-Origin", origin);
  headers.set("Vary", mergeVary(headers.get("Vary"), "Origin"));
  headers.set("Access-Control-Allow-Credentials", "true");
  headers.set(
    "Access-Control-Allow-Headers",
    requestedHeaders && requestedHeaders.trim() ? requestedHeaders.trim() : DEFAULT_ALLOWED_HEADERS
  );
  headers.set("Access-Control-Allow-Methods", ALLOWED_METHODS);
  headers.set("Access-Control-Expose-Headers", "X-Api-Session-Token");
  headers.set("Access-Control-Max-Age", "86400");
  if (preflight) headers.delete("Content-Type");
}

function mergeVary(current, addition) {
  const values = parseList(current);
  if (!values.some((value) => value.toLowerCase() === addition.toLowerCase())) values.push(addition);
  return values.join(", ");
}

export function corsPreflightResponse(request, env = {}) {
  const origin = originalOrigin(request);
  if (!isOriginAllowed(origin, env)) {
    return new Response(
      JSON.stringify({ error: "cors_not_allowed", message: CORS_ERROR_MESSAGE }),
      {
        status: 403,
        headers: {
          "content-type": "application/json; charset=utf-8",
          "cache-control": "no-store"
        }
      }
    );
  }
  const headers = new Headers();
  applyCorsHeaders(headers, origin, env, {
    preflight: true,
    requestedHeaders: request.headers.get("access-control-request-headers")
  });
  return new Response(null, { status: 204, headers });
}

export function geoDeniedResponse(country, origin, env = {}) {
  const headers = new Headers({
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store"
  });
  applyCorsHeaders(headers, origin, env);
  return new Response(
    JSON.stringify({
      error: "geo_not_allowed",
      message: GEO_MESSAGE,
      country: String(country || "XX").toUpperCase()
    }),
    { status: 403, headers }
  );
}

export function requestCountry(request) {
  const cfCountry = request.cf && typeof request.cf === "object" ? request.cf.country : undefined;
  const headerCountry = request.headers.get("cf-ipcountry");
  return String(cfCountry || headerCountry || "XX").trim().toUpperCase();
}

export function fallbackAllowedCountries(env = {}) {
  const parsed = parseAllowedCountries(env.ALLOWED_COUNTRIES || "SA");
  return parsed.length > 0 ? parsed : ["SA"];
}

const allowedCountriesCache = new Map();

export function clearAllowedCountriesCache() {
  allowedCountriesCache.clear();
}

export async function loadAllowedCountries(request, env = {}, fetchImpl = fetch) {
  const kv = env.SETTINGS_KV;
  const settingsUrl = env.SETTINGS_URL || `${upstreamBase(env)}/api/v1/public/settings`;
  const kvKey = env.SETTINGS_KV_KEY || "allowedCountries";
  const ttlSeconds = Math.min(
    Math.max(Number(env.SETTINGS_KV_TTL_SECONDS || 60) || 60, 1),
    3600
  );
  const cacheKey = `${settingsUrl}|${kvKey}|${env.ALLOWED_COUNTRIES || ""}`;
  const now = Date.now();
  const cached = allowedCountriesCache.get(cacheKey);
  if (cached && cached.expiresAt > now) return cached.countries;

  if (kv && typeof kv.get === "function") {
    try {
      const kvCountries = parseAllowedCountries(await kv.get(kvKey));
      if (kvCountries.length > 0) {
        allowedCountriesCache.set(cacheKey, {
          countries: kvCountries,
          expiresAt: now + ttlSeconds * 1000
        });
        return kvCountries;
      }
    } catch {
      /* fall through to backend settings */
    }
  }

  try {
    const response = await fetchImpl(settingsUrl, {
      method: "GET",
      headers: {
        Accept: "application/json",
        "User-Agent": env.DEFAULT_USER_AGENT || DEFAULT_USER_AGENT,
        Referer: `${canonicalOrigin(env)}/`,
        Origin: canonicalOrigin(env)
      }
    });
    if (response.ok) {
      const payload = await response.json().catch(() => null);
      const parsed = parseAllowedCountries(payload);
      if (parsed.length > 0) {
        allowedCountriesCache.set(cacheKey, {
          countries: parsed,
          expiresAt: now + ttlSeconds * 1000
        });
        if (kv && typeof kv.put === "function") {
          try {
            await kv.put(kvKey, JSON.stringify(parsed), {
              expirationTtl: ttlSeconds
            });
          } catch {
            /* KV write failure must not break proxying */
          }
        }
        return parsed;
      }
    }
  } catch {
    /* fall back to KV / static environment */
  }

  if (kv && typeof kv.get === "function") {
    try {
      const kvCountries = parseAllowedCountries(await kv.get(kvKey));
      if (kvCountries.length > 0) return kvCountries;
    } catch {
      /* ignore */
    }
  }
  if (cached) return cached.countries;
  return fallbackAllowedCountries(env);
}

export function buildUpstreamHeaders(request, incomingUrl, env = {}, { websocket = false } = {}) {
  const headers = new Headers(request.headers);
  headers.delete("host");
  if (!websocket) {
    for (const name of [
      "connection",
      "keep-alive",
      "proxy-authenticate",
      "proxy-authorization",
      "te",
      "trailer",
      "transfer-encoding"
    ]) {
      headers.delete(name);
    }
    headers.delete("content-length");
  }

  const canonical = canonicalOrigin(env);
  const incomingOrigin = originalOrigin(request);
  if (incomingOrigin) headers.set("X-Original-Origin", incomingOrigin);
  headers.set("Origin", canonical);
  const incomingReferer = request.headers.get("referer");
  if (incomingReferer) headers.set("X-Original-Referer", incomingReferer);
  headers.set("Referer", env.REFERER_ORIGIN || `${canonical}/`);
  headers.set("User-Agent", request.headers.get("user-agent") || env.DEFAULT_USER_AGENT || DEFAULT_USER_AGENT);

  const clientIp = request.headers.get("cf-connecting-ip") || "";
  if (clientIp) {
    headers.set("CF-Connecting-IP", clientIp);
    if (!headers.has("x-forwarded-for")) headers.set("X-Forwarded-For", clientIp);
    if (!headers.has("x-real-ip")) headers.set("X-Real-IP", clientIp);
  }

  const country = requestCountry(request);
  if (country && country !== "XX") {
    headers.set("CF-IPCountry", country);
    if (request.cf && typeof request.cf === "object") {
      if (request.cf.city) headers.set("CF-IPCity", String(request.cf.city));
      if (request.cf.region) headers.set("CF-Region", String(request.cf.region));
    }
  }

  headers.set("X-Forwarded-Host", incomingUrl.host);
  headers.set("X-Origin-Host", incomingUrl.host);
  headers.set("X-Origin-Forwarded-Host", incomingUrl.host);
  headers.set("X-Forwarded-Proto", incomingUrl.protocol.replace(":", ""));
  if (!headers.has("x-request-id")) {
    try {
      headers.set("X-Request-Id", crypto.randomUUID());
    } catch {
      /* Ignore if crypto is unavailable in a minimal test runtime */
    }
  }
  return headers;
}

function upstreamErrorResponse(error, origin, env = {}) {
  const headers = new Headers({
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store"
  });
  applyCorsHeaders(headers, origin, env);
  return new Response(
    JSON.stringify({
      error: "upstream_unavailable",
      message: "Backend upstream request failed",
      detail: error instanceof Error ? error.message : String(error)
    }),
    { status: 502, headers }
  );
}

export async function proxyRequest(request, env = {}, incomingUrl, fetchImpl = fetch) {
  const base = upstreamBase(env);
  const target = new URL(`${incomingUrl.pathname}${incomingUrl.search}`, `${base}/`);
  const websocket = (request.headers.get("upgrade") || "").toLowerCase() === "websocket";
  const headers = buildUpstreamHeaders(request, incomingUrl, env, { websocket });
  try {
    headers.set("Host", target.host);
  } catch {
    /* Workers may ignore forbidden Host overrides; fetch uses the target URL host. */
  }

  const init = {
    method: request.method,
    headers,
    redirect: "manual"
  };
  if (!websocket && request.method !== "GET" && request.method !== "HEAD" && request.body) {
    init.body = request.body;
  }

  let upstream;
  try {
    upstream = await fetchImpl(target.toString(), init);
  } catch (error) {
    return upstreamErrorResponse(error, originalOrigin(request), env);
  }

  // WebSocket upgrade responses must be returned untouched so the runtime can
  // complete the bidirectional tunnel.
  if (websocket) return upstream;

  const origin = originalOrigin(request);
  const responseHeaders = new Headers();
  upstream.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (RESPONSE_STRIP_HEADERS.has(lower) || CORS_RESPONSE_HEADERS.has(lower) || lower === "set-cookie") return;
    if (lower === "vary") return;
    responseHeaders.append(key, value);
  });
  const vary = upstream.headers.get("vary");
  if (vary) responseHeaders.set("Vary", vary);
  const setCookies =
    typeof upstream.headers.getSetCookie === "function" ? upstream.headers.getSetCookie() : [];
  if (setCookies.length > 0) {
    for (const cookie of setCookies) responseHeaders.append("set-cookie", cookie);
  } else {
    const singleCookie = upstream.headers.get("set-cookie");
    if (singleCookie) responseHeaders.append("set-cookie", singleCookie);
  }
  applyCorsHeaders(responseHeaders, origin, env);
  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders
  });
}

export default {
  async fetch(request, env = {}, ctx = {}) {
    const url = new URL(request.url);
    if (request.method.toUpperCase() === "OPTIONS") {
      return corsPreflightResponse(request, env);
    }

    // Admin REST and admin-origin Socket.IO connections bypass the visitor
    // allowedCountries gate. Visitor endpoints and visitor sockets still
    // enforce the dynamic allowedCountries list below.
    if (isAdminRequest(request, url, env)) {
      return proxyRequest(request, env, url);
    }

    const origin = originalOrigin(request);
    const country = requestCountry(request);
    const allowedCountries = await loadAllowedCountries(request, env);
    if (!allowedCountries.includes(country)) {
      return geoDeniedResponse(country, origin, env);
    }

    return proxyRequest(request, env, url);
  }
};
