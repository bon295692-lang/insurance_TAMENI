const HOP_BY_HOP = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
  "host",
  "content-length"
]);

const ADMIN_ME_PATHS = new Set(["/api/v1/admin/me", "/api/v1/admin/me/"]);

function requestIdFor(request) {
  const supplied = request.headers.get("x-request-id");
  if (supplied && /^[A-Za-z0-9._-]{1,80}$/.test(supplied)) return supplied;
  return `req-${crypto.randomUUID()}`;
}

function jsonError(message, status = 502, { code = "BACKEND_UNAVAILABLE", request = null, headers: extraHeaders = {} } = {}) {
  const headers = new Headers({
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    ...extraHeaders
  });
  const payload = { error: { code, message } };
  if (request) {
    const requestId = requestIdFor(request);
    payload.error.requestId = requestId;
    headers.set("x-request-id", requestId);
    const origin = request.headers.get("origin");
    if (origin) {
      try {
        if (new URL(request.url).origin === origin) {
          headers.set("access-control-allow-origin", origin);
          headers.set("access-control-allow-credentials", "true");
          headers.set("vary", "Origin");
        }
      } catch {
        /* Ignore malformed Origin values. */
      }
    }
  }
  return new Response(JSON.stringify(payload), { status, headers });
}

function hasAdminSessionCookie(request, env) {
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return false;
  const cookieName = String(env?.ADMIN_SESSION_COOKIE_NAME || "admin_session");
  return cookieHeader.split(";").some((part) => {
    const index = part.indexOf("=");
    if (index < 0) return false;
    return part.slice(0, index).trim() === cookieName && part.slice(index + 1).trim().length > 0;
  });
}

async function proxyToBackend(request, env, { adminMe = false } = {}) {
  const incoming = new URL(request.url);
  const origin = String(env.BACKEND_ORIGIN || "https://153.79.230.3.sslip.io").replace(/\/+$/, "");
  const target = new URL(`${origin}${incoming.pathname}${incoming.search}`);
  const headers = new Headers(request.headers);
  for (const name of HOP_BY_HOP) headers.delete(name);
  headers.set("x-forwarded-host", incoming.host);
  headers.set("x-forwarded-proto", incoming.protocol.replace(":", ""));
  const clientIp = request.headers.get("cf-connecting-ip");
  if (clientIp && !headers.has("x-forwarded-for")) headers.set("x-forwarded-for", clientIp);

  const init = { method: request.method, headers, redirect: "manual" };
  if (request.method !== "GET" && request.method !== "HEAD") init.body = request.body;

  let upstream;
  try {
    upstream = await fetch(target.toString(), init);
  } catch {
    return jsonError("backend_unavailable", 502, { code: "BACKEND_UNAVAILABLE", request });
  }

  if (adminMe && upstream.status >= 500) {
    return jsonError("backend_unavailable", 502, { code: "BACKEND_UNAVAILABLE", request });
  }
  if (adminMe && upstream.status >= 400) {
    const contentType = upstream.headers.get("content-type") || "";
    if (!contentType.toLowerCase().includes("application/json")) {
      const status = upstream.status === 401 ? 401 : upstream.status === 404 ? 404 : 502;
      const code =
        status === 401
          ? "ADMIN_SESSION_INVALID"
          : status === 404
            ? "ADMIN_ME_NOT_FOUND"
            : "BACKEND_UNAVAILABLE";
      const message =
        status === 401
          ? "جلسة المشرف غير صالحة"
          : status === 404
            ? "مسار المشرف غير متاح"
            : "تعذر الاتصال بالخادم";
      return jsonError(message, status, { code, request });
    }
  }

  const responseHeaders = new Headers();
  upstream.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (HOP_BY_HOP.has(lower) || lower === "set-cookie") return;
    responseHeaders.append(key, value);
  });
  const setCookies = typeof upstream.headers.getSetCookie === "function" ? upstream.headers.getSetCookie() : [];
  if (setCookies.length > 0) {
    for (const cookie of setCookies) responseHeaders.append("set-cookie", cookie);
  } else {
    const single = upstream.headers.get("set-cookie");
    if (single) responseHeaders.append("set-cookie", single);
  }
  responseHeaders.set("cache-control", "no-store");
  responseHeaders.set("x-content-type-options", "nosniff");
  responseHeaders.set("x-frame-options", "DENY");
  responseHeaders.set("referrer-policy", "strict-origin-when-cross-origin");
  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const isAdminMe = ADMIN_ME_PATHS.has(url.pathname);

    if (isAdminMe) {
      if (request.method !== "GET" && request.method !== "HEAD" && request.method !== "OPTIONS") {
        return jsonError("الطريقة غير مدعومة", 405, {
          code: "METHOD_NOT_ALLOWED",
          request,
          headers: { allow: "GET, HEAD, OPTIONS" }
        });
      }
      if ((request.method === "GET" || request.method === "HEAD") && !hasAdminSessionCookie(request, env)) {
        return jsonError("جلسة المشرف مطلوبة", 401, { code: "ADMIN_SESSION_REQUIRED", request });
      }
    }

    if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/socket.io")) return proxyToBackend(request, env, { adminMe: isAdminMe });

    const assetResponse = await env.ASSETS.fetch(request);
    const headers = new Headers(assetResponse.headers);
    headers.set("x-content-type-options", "nosniff");
    headers.set("x-frame-options", "DENY");
    headers.set("referrer-policy", "strict-origin-when-cross-origin");
    headers.set("permissions-policy", "camera=(), microphone=(), geolocation=()");
    headers.set("strict-transport-security", "max-age=31536000; includeSubDomains");
    headers.set("x-robots-tag", "noindex, nofollow");
    return new Response(assetResponse.body, {
      status: assetResponse.status,
      statusText: assetResponse.statusText,
      headers
    });
  }
};
