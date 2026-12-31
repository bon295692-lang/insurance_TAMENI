type SocketSessionState = {
  connectAckSent: boolean;
};

const socketSessions = new Map<string, SocketSessionState>();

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
 * Minimal first-party Engine.IO v4 / Socket.IO polling endpoint matching the
 * reference `/socket.io/` path. The browser simulator remains local, while
 * probes and polling clients receive valid protocol-shaped responses.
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
