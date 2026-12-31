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

async function proxyToBackend(request, env) {
  const incoming = new URL(request.url);
  const origin = String(env.BACKEND_URL || env.BACKEND_ORIGIN || "https://bondata.cc").replace(/\/+$/, "");
  const target = new URL(`${origin}${incoming.pathname}${incoming.search}`);
  if ((request.headers.get("upgrade") || "").toLowerCase() === "websocket") {
    const headers = new Headers(request.headers);
    headers.delete("host");
    headers.set("x-forwarded-host", incoming.host);
    headers.set("x-origin-forwarded-host", incoming.host);
    headers.set("x-forwarded-proto", incoming.protocol.replace(":", ""));
    const clientIp = request.headers.get("cf-connecting-ip");
    if (clientIp && !headers.has("x-forwarded-for")) headers.set("x-forwarded-for", clientIp);
    try {
      return await fetch(target.toString(), { method: request.method, headers, redirect: "manual" });
    } catch {
      return jsonError("backend_unavailable", 502, { code: "BACKEND_UNAVAILABLE", request });
    }
  }
  const headers = new Headers(request.headers);
  for (const name of HOP_BY_HOP) headers.delete(name);
  headers.set("x-forwarded-host", incoming.host);
  headers.set("x-origin-forwarded-host", incoming.host);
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
    if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/socket.io")) return proxyToBackend(request, env);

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
