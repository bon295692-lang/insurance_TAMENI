import test from "node:test";
import assert from "node:assert/strict";
import worker, {
  buildUpstreamHeaders,
  clearAllowedCountriesCache,
  corsPreflightResponse,
  geoDeniedResponse,
  isAdminPath,
  isAdminSocketRequest,
  loadAllowedCountries,
  parseAllowedCountries,
  proxyRequest,
  resolveAdminOrigins,
  resolveAllowedOrigins
} from "./gateway-worker.mjs";

const env = {
  ALLOWED_ORIGINS:
    "https://bondata.cc,https://bondata-gateway.tegaraowner.workers.dev,https://insurance-tameni-client.tegaraowner.workers.dev,https://insurance-tameni-admin.tegaraowner.workers.dev,https://bonsar.cc,https://www.bonsar.cc",
  ALLOWED_COUNTRIES: "SA,US",
  CANONICAL_ORIGIN: "https://bondata.cc",
  UPSTREAM_ORIGIN: "https://bondata.cc"
};

test("allowed-country parsing supports backend JSON and env lists", () => {
  assert.deepEqual(parseAllowedCountries({ allowedCountries: ["sa", "US"] }), ["SA", "US"]);
  assert.deepEqual(parseAllowedCountries('["SA","US"]'), ["SA", "US"]);
  assert.deepEqual(parseAllowedCountries("SA,US"), ["SA", "US"]);
  assert.deepEqual(parseAllowedCountries(""), []);
});

test("origin allowlist includes canonical and explicitly configured origins", () => {
  const origins = resolveAllowedOrigins(env);
  assert.ok(origins.includes("https://bondata.cc"));
  assert.ok(origins.includes("https://bondata-gateway.tegaraowner.workers.dev"));
  assert.ok(origins.includes("https://insurance-tameni-client.tegaraowner.workers.dev"));
  assert.ok(origins.includes("https://bonsar.cc"));
  assert.ok(origins.includes("https://www.bonsar.cc"));
});

test("geo denial matches the reference JSON bytes and adds CORS only for allowed origins", async () => {
  const body = JSON.stringify({
    error: "geo_not_allowed",
    message: "This service is only available from allowed regions.",
    country: "SG"
  });
  assert.equal(body.length, 107);
  const allowed = geoDeniedResponse("SG", "https://insurance-tameni-client.tegaraowner.workers.dev", env);
  assert.equal(allowed.status, 403);
  assert.equal(await allowed.text(), body);
  assert.equal(
    allowed.headers.get("access-control-allow-origin"),
    "https://insurance-tameni-client.tegaraowner.workers.dev"
  );
  const noOrigin = geoDeniedResponse("SG", null, env);
  assert.equal(await noOrigin.text(), body);
  assert.equal(noOrigin.headers.get("access-control-allow-origin"), null);
});

test("preflight matches reference status and headers, rejects missing/invalid origins", async () => {
  const okRequest = new Request("https://bondata-gateway.tegaraowner.workers.dev/breinit", {
    method: "OPTIONS",
    headers: {
      Origin: "https://insurance-tameni-client.tegaraowner.workers.dev",
      "Access-Control-Request-Method": "GET",
      "Access-Control-Request-Headers": "content-type,x-api-session-token"
    }
  });
  const ok = corsPreflightResponse(okRequest, env);
  assert.equal(ok.status, 204);
  assert.equal(ok.headers.get("access-control-allow-origin"), "https://insurance-tameni-client.tegaraowner.workers.dev");
  assert.equal(ok.headers.get("access-control-allow-credentials"), "true");
  assert.equal(ok.headers.get("access-control-allow-methods"), "GET, POST, PUT, PATCH, DELETE, OPTIONS, HEAD");
  assert.equal(ok.headers.get("access-control-allow-headers"), "content-type,x-api-session-token");
  assert.equal(ok.headers.get("access-control-expose-headers"), "X-Api-Session-Token");
  assert.equal(ok.headers.get("access-control-max-age"), "86400");
  assert.match(ok.headers.get("vary") || "", /Origin/);

  const badRequest = new Request("https://bondata-gateway.tegaraowner.workers.dev/breinit", {
    method: "OPTIONS",
    headers: { Origin: "https://example.invalid", "Access-Control-Request-Method": "GET" }
  });
  const bad = corsPreflightResponse(badRequest, env);
  assert.equal(bad.status, 403);
  assert.equal(
    await bad.text(),
    JSON.stringify({ error: "cors_not_allowed", message: "Origin not in CORS_ALLOWED_ORIGINS" })
  );
  assert.equal(bad.headers.get("access-control-allow-origin"), null);

  const missing = corsPreflightResponse(
    new Request("https://bondata-gateway.tegaraowner.workers.dev/breinit", { method: "OPTIONS" }),
    env
  );
  assert.equal(missing.status, 403);
});

test("upstream headers canonicalise Origin/Referer and forward client metadata", () => {
  const request = new Request("https://bondata-gateway.tegaraowner.workers.dev/breinit", {
    headers: {
      Origin: "https://insurance-tameni-client.tegaraowner.workers.dev",
      Referer: "https://insurance-tameni-client.tegaraowner.workers.dev/quote/motor",
      Authorization: "Bearer test-token",
      Cookie: "client_session=abc",
      "CF-Connecting-IP": "203.0.113.9",
      "CF-IPCountry": "SA",
      "User-Agent": "ParityTest/1.0"
    }
  });
  const headers = buildUpstreamHeaders(request, new URL(request.url), env);
  assert.equal(headers.get("origin"), "https://bondata.cc");
  assert.equal(headers.get("referer"), "https://bondata.cc/");
  assert.equal(headers.get("x-original-origin"), "https://insurance-tameni-client.tegaraowner.workers.dev");
  assert.equal(headers.get("x-original-referer"), "https://insurance-tameni-client.tegaraowner.workers.dev/quote/motor");
  assert.equal(headers.get("cf-connecting-ip"), "203.0.113.9");
  assert.equal(headers.get("x-forwarded-for"), "203.0.113.9");
  assert.equal(headers.get("cf-ipcountry"), "SA");
  assert.equal(headers.get("x-forwarded-host"), "bondata-gateway.tegaraowner.workers.dev");
  assert.equal(headers.get("x-origin-forwarded-host"), "bondata-gateway.tegaraowner.workers.dev");
  assert.equal(headers.get("x-forwarded-proto"), "https");
  assert.equal(headers.get("authorization"), "Bearer test-token");
  assert.equal(headers.get("cookie"), "client_session=abc");
  assert.equal(headers.get("user-agent"), "ParityTest/1.0");
});

test("HTTP proxy relays to the configured backend and replaces upstream CORS with own CORS", async () => {
  let captured = null;
  const fetchImpl = async (url, init) => {
    captured = { url, init };
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: {
        "content-type": "application/json",
        "access-control-allow-origin": "https://bondata.cc",
        "set-cookie": "client_session=xyz; Domain=bondata.cc; SameSite=None; Secure"
      }
    });
  };
  const request = new Request("https://bondata-gateway.tegaraowner.workers.dev/breinit?x=1", {
    headers: {
      Origin: "https://insurance-tameni-client.tegaraowner.workers.dev",
      "CF-Connecting-IP": "203.0.113.10",
      "CF-IPCountry": "SA"
    }
  });
  const response = await proxyRequest(request, env, new URL(request.url), fetchImpl);
  assert.equal(response.status, 200);
  assert.equal(captured.url, "https://bondata.cc/breinit?x=1");
  assert.equal(captured.init.method, "GET");
  assert.equal(captured.init.headers.get("origin"), "https://bondata.cc");
  assert.equal(captured.init.headers.get("referer"), "https://bondata.cc/");
  assert.equal(
    response.headers.get("access-control-allow-origin"),
    "https://insurance-tameni-client.tegaraowner.workers.dev"
  );
  assert.match(response.headers.get("set-cookie") || "", /client_session=xyz/);
});

test("WebSocket upgrade is relayed with canonical Origin/Referer and Upgrade header intact", async () => {
  let captured = null;
  const fetchImpl = async (url, init) => {
    captured = { url, init };
    return new Response(null, { status: 200 });
  };
  const request = new Request("https://bondata-gateway.tegaraowner.workers.dev/socket.io/?EIO=4&transport=websocket", {
    headers: {
      Upgrade: "websocket",
      Connection: "Upgrade",
      Origin: "https://insurance-tameni-client.tegaraowner.workers.dev",
      "CF-Connecting-IP": "203.0.113.11",
      "CF-IPCountry": "SA",
      "Sec-WebSocket-Version": "13",
      "Sec-WebSocket-Key": "dGhlIHNhbXBsZSBub25jZQ=="
    }
  });
  const response = await proxyRequest(request, env, new URL(request.url), fetchImpl);
  assert.equal(response.status, 200);
  assert.equal(captured.url, "https://bondata.cc/socket.io/?EIO=4&transport=websocket");
  assert.equal(captured.init.headers.get("upgrade"), "websocket");
  assert.equal(captured.init.headers.get("origin"), "https://bondata.cc");
  assert.equal(captured.init.headers.get("referer"), "https://bondata.cc/");
  assert.equal(captured.init.headers.get("sec-websocket-key"), "dGhlIHNhbXBsZSBub25jZQ==");
});

test("worker default fetch blocks SG using dynamic settings before proxying", async () => {
  clearAllowedCountriesCache();
  const originalFetch = globalThis.fetch;
  let settingsRequested = false;
  globalThis.fetch = async (url) => {
    settingsRequested = true;
    assert.equal(String(url), "https://bondata.cc/api/v1/public/settings");
    return new Response(JSON.stringify({ allowedCountries: ["SA", "US"] }), {
      status: 200,
      headers: { "content-type": "application/json" }
    });
  };
  try {
    const request = new Request("https://bondata-gateway.tegaraowner.workers.dev/breinit", {
      headers: {
        Origin: "https://insurance-tameni-client.tegaraowner.workers.dev",
        "CF-IPCountry": "SG"
      }
    });
    const response = await worker.fetch(request, env, {});
    assert.equal(settingsRequested, true);
    assert.equal(response.status, 403);
    assert.equal(
      await response.text(),
      '{"error":"geo_not_allowed","message":"This service is only available from allowed regions.","country":"SG"}'
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("admin API paths are exempt from visitor geo blocking", async () => {
  assert.equal(isAdminPath("/api/admin/verify-session"), true);
  assert.equal(isAdminPath("/api/admin/login"), true);
  assert.equal(isAdminPath("/api/v1/admin/me"), true);
  assert.equal(isAdminPath("/api/v1/admin/sessions"), true);
  assert.equal(isAdminPath("/api/administrator"), false);
  assert.ok(resolveAdminOrigins(env).includes("https://insurance-tameni-admin.tegaraowner.workers.dev"));
  assert.ok(resolveAdminOrigins(env).includes("https://bonsar.cc"));
  assert.ok(resolveAdminOrigins(env).includes("https://www.bonsar.cc"));

  const originalFetch = globalThis.fetch;
  let settingsRequested = false;
  let captured = null;
  globalThis.fetch = async (url, init) => {
    if (String(url).includes("/api/v1/public/settings")) {
      settingsRequested = true;
      return new Response(JSON.stringify({ allowedCountries: ["SA"] }), { status: 200 });
    }
    captured = { url: String(url), headers: new Headers(init?.headers) };
    return new Response(JSON.stringify({ error: "unauthorized" }), {
      status: 401,
      headers: { "content-type": "application/json" }
    });
  };
  try {
    const request = new Request("https://bondata-gateway.tegaraowner.workers.dev/api/admin/verify-session", {
      headers: {
        Origin: "https://insurance-tameni-admin.tegaraowner.workers.dev",
        "CF-IPCountry": "SG"
      }
    });
    const response = await worker.fetch(request, env, {});
    assert.equal(response.status, 401);
    assert.equal(settingsRequested, false);
    assert.equal(captured.url, "https://bondata.cc/api/admin/verify-session");
    assert.equal(captured.headers.get("x-original-origin"), "https://insurance-tameni-admin.tegaraowner.workers.dev");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("admin Socket.IO from the admin origin bypasses geo while visitor sockets stay restricted", async () => {
  clearAllowedCountriesCache();
  const originalFetch = globalThis.fetch;
  let captured = null;
  globalThis.fetch = async (url, init) => {
    if (String(url).includes("/api/v1/public/settings")) {
      return new Response(JSON.stringify({ allowedCountries: ["SA"] }), {
        status: 200,
        headers: { "content-type": "application/json" }
      });
    }
    captured = { url: String(url), headers: new Headers(init?.headers) };
    return new Response("0{\"sid\":\"test\"}", { status: 200 });
  };
  try {
    const adminSocket = new Request(
      "https://bondata-gateway.tegaraowner.workers.dev/socket.io/?EIO=4&transport=polling",
      {
        headers: {
          Origin: "https://insurance-tameni-admin.tegaraowner.workers.dev",
          "CF-IPCountry": "SG"
        }
      }
    );
    assert.equal(isAdminSocketRequest(adminSocket, "/socket.io/"), true);
    const adminResponse = await worker.fetch(adminSocket, env, {});
    assert.equal(adminResponse.status, 200);
    assert.equal(captured.url, "https://bondata.cc/socket.io/?EIO=4&transport=polling");
    assert.equal(
      captured.headers.get("x-original-origin"),
      "https://insurance-tameni-admin.tegaraowner.workers.dev"
    );

    const visitorSocket = new Request(
      "https://bondata-gateway.tegaraowner.workers.dev/socket.io/?EIO=4&transport=polling",
      {
        headers: {
          Origin: "https://insurance-tameni-client.tegaraowner.workers.dev",
          "CF-IPCountry": "SG"
        }
      }
    );
    assert.equal(isAdminSocketRequest(visitorSocket, "/socket.io/"), false);
    const visitorResponse = await worker.fetch(visitorSocket, env, {});
    assert.equal(visitorResponse.status, 403);
    assert.equal((await visitorResponse.json()).error, "geo_not_allowed");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("allowed-country settings are cached per isolate between requests", async () => {
  clearAllowedCountriesCache();
  let settingsRequests = 0;
  const fetchImpl = async (url) => {
    settingsRequests += 1;
    assert.equal(String(url), "https://bondata.cc/api/v1/public/settings");
    return new Response(JSON.stringify({ allowedCountries: ["SA"] }), {
      status: 200,
      headers: { "content-type": "application/json" }
    });
  };
  const cachedEnv = { ...env, SETTINGS_KV_TTL_SECONDS: "60" };
  const first = await loadAllowedCountries(new Request("https://bondata-gateway.tegaraowner.workers.dev/breinit"), cachedEnv, fetchImpl);
  const second = await loadAllowedCountries(new Request("https://bondata-gateway.tegaraowner.workers.dev/breinit"), cachedEnv, fetchImpl);
  assert.deepEqual(first, ["SA"]);
  assert.deepEqual(second, ["SA"]);
  assert.equal(settingsRequests, 1);
  clearAllowedCountriesCache();
});
