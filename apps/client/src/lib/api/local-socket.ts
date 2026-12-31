type SocketSessionState = {
  connectAckSent: boolean;
};

const socketSessions = new Map<string, SocketSessionState>();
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

function textResponse(body: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, {
    status,
    headers: {
      "content-type": "text/plain; charset=UTF-8",
      "cache-control": "no-store",
      ...headers,
    },
  });
}

function socketError(message: string): Response {
  return new Response(JSON.stringify({ code: 0, message }), {
    status: 400,
    headers: {
      "content-type": "application/json; charset=UTF-8",
      "cache-control": "no-store",
    },
  });
}

/**
 * First-party Engine.IO v4 / Socket.IO polling protocol endpoint.
 *
 * In production `/socket.io/` is proxied to the NestJS Socket.IO server via
 * `proxySocketIoRequest`; this deterministic handler remains as the protocol
 * fallback and is covered by the client protocol tests.
 */
export async function handleSocketIoRequest(request: Request): Promise<Response> {
  const url = new URL(request.url);
  if (request.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        allow: "GET, POST, OPTIONS",
        "cache-control": "no-store",
      },
    });
  }
  let country = "SA";
  for (const name of ["cf-ipcountry", "x-vercel-ip-country", "x-country-code", "x-geo-country"]) {
    const value = request.headers.get(name)?.trim().toUpperCase();
    if (value && /^[A-Z0-9]{2,3}$/.test(value)) {
      country = value;
      break;
    }
  }
  const envAllowed = (typeof process !== "undefined" && process.env.ALLOWED_COUNTRIES) || "";
  const allowed = envAllowed
    ? envAllowed
        .split(",")
        .map((item) => item.trim().toUpperCase())
        .filter(Boolean)
    : ["SA"];
  if (allowed.length > 0 && !allowed.includes(country)) {
    return new Response(
      JSON.stringify({
        error: "geo_not_allowed",
        message: "This service is only available from allowed regions.",
        country,
      }),
      {
        status: 403,
        headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
      },
    );
  }

  const transport = url.searchParams.get("transport") || "polling";
  const protocol = url.searchParams.get("EIO") || "4";
  if (protocol !== "4") return socketError("Unsupported protocol version");
  if (transport !== "polling") return socketError("Transport unknown");

  const sid = url.searchParams.get("sid");

  if (request.method === "GET") {
    if (!sid) {
      const newSid =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? `local-${crypto.randomUUID()}`
          : `local-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      socketSessions.set(newSid, { connectAckSent: false });
      const openPacket = `0${JSON.stringify({
        sid: newSid,
        upgrades: [],
        pingInterval: 25000,
        pingTimeout: 20000,
        maxPayload: 1000000,
      })}`;
      return textResponse(openPacket, 200, {
        "set-cookie": `io=${encodeURIComponent(newSid)}; Path=/; HttpOnly; SameSite=Lax`,
      });
    }

    let state = socketSessions.get(sid);
    if (!state) {
      state = { connectAckSent: false };
      socketSessions.set(sid, state);
    }
    if (!state.connectAckSent) {
      state.connectAckSent = true;
      return textResponse(`40${JSON.stringify({ sid })}`);
    }
    // Engine.IO server ping packet.
    return textResponse("2");
  }

  if (request.method === "POST") {
    const body = await request.text();
    if (body === "2") return textResponse("3");
    return textResponse("ok");
  }

  return new Response(JSON.stringify({ code: 0, message: "Method not allowed" }), {
    status: 405,
    headers: {
      "content-type": "application/json; charset=UTF-8",
      allow: "GET, POST, OPTIONS",
      "cache-control": "no-store",
    },
  });
}

function backendOrigin(): string {
  const configured =
    (typeof process !== "undefined" &&
      (process.env.BACKEND_ORIGIN || process.env.NEXT_PUBLIC_BACKEND_URL)) ||
    "";
  return String(configured || "http://localhost:4000").replace(/\/+$/, "");
}

/**
 * Reverse-proxy Engine.IO/Socket.IO HTTP polling requests to the backend.
 * WebSocket upgrades are handled by the backend/CDN when available; browser
 * clients automatically fall back to the proxied polling transport.
 */
export async function proxySocketIoRequest(request: Request): Promise<Response> {
  const incoming = new URL(request.url);
  const target = new URL(`${backendOrigin()}${incoming.pathname}${incoming.search}`);
  const headers = new Headers(request.headers);
  for (const name of HOP_BY_HOP) headers.delete(name);
  headers.set("x-forwarded-host", incoming.host);
  headers.set("x-origin-forwarded-host", incoming.host);
  headers.set("x-forwarded-proto", incoming.protocol.replace(":", ""));

  let body: ArrayBuffer | undefined;
  if (request.method !== "GET" && request.method !== "HEAD") {
    body = await request.arrayBuffer();
  }

  let upstream: Response;
  try {
    upstream = await fetch(target.toString(), {
      method: request.method,
      headers,
      body,
      redirect: "manual",
      cache: "no-store",
    });
  } catch {
    return new Response(
      JSON.stringify({ code: 0, message: "backend_unavailable", error: "backend_unavailable" }),
      {
        status: 502,
        headers: {
          "content-type": "application/json; charset=UTF-8",
          "cache-control": "no-store",
        },
      },
    );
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
  // Buffer the polling response so the Next.js Node adapter reliably flushes
  // Engine.IO packets (and long-poll payloads) instead of holding a wrapped
  // upstream stream open.
  const payload = await upstream.arrayBuffer();
  return new Response(payload, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}
