import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import worker from "../../../infra/cloudflare/admin-worker.mjs";

const WORKER_ORIGIN = "https://insurance-tameni-admin.tegaraowner.workers.dev";
const adminRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ENV = {
  BACKEND_ORIGIN: "https://backend.example",
  ASSETS: { fetch: async () => new Response("asset") }
};

async function withFetch(mockFetch, run) {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = mockFetch;
  try {
    return await run();
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test("admin Worker proxies unauthenticated GET /admin/me to backend without blocking", async () => {
  let fetchCalls = 0;
  await withFetch(
    async (url, init) => {
      fetchCalls += 1;
      assert.equal(url, "https://backend.example/api/v1/admin/me");
      assert.equal(new Headers(init.headers).get("authorization"), null);
      return new Response(
        JSON.stringify({ error: { code: "ADMIN_SESSION_REQUIRED", message: "جلسة المشرف مطلوبة", requestId: "req-test" } }),
        { status: 401, headers: { "content-type": "application/json; charset=utf-8" } }
      );
    },
    async () => {
      const request = new Request(`${WORKER_ORIGIN}/api/v1/admin/me`, {
        method: "GET",
        headers: {
          Origin: WORKER_ORIGIN,
          Referer: `${WORKER_ORIGIN}/login`,
          "User-Agent":
            "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.3 Mobile/15E148 Safari/604.1"
        }
      });
      const response = await worker.fetch(request, ENV);
      const body = await response.json();
      assert.equal(response.status, 401);
      assert.match(response.headers.get("content-type") || "", /application\/json/);
      assert.equal(response.headers.get("cache-control"), "no-store");
      assert.equal(body.error.code, "ADMIN_SESSION_REQUIRED");
      assert.equal(fetchCalls, 1);
    }
  );
});

test("admin Worker forwards Bearer authorization for GET /admin/me", async () => {
  let seen = null;
  await withFetch(
    async (url, init) => {
      seen = { url, headers: new Headers(init.headers) };
      return new Response(
        JSON.stringify({ admin: { id: "admin-1", username: "Bon71", role: "SUPERADMIN" }, csrfToken: "csrf-token" }),
        { status: 200, headers: { "content-type": "application/json; charset=utf-8" } }
      );
    },
    async () => {
      const request = new Request(`${WORKER_ORIGIN}/api/v1/admin/me`, {
        method: "GET",
        headers: { authorization: "Bearer session-token" }
      });
      const response = await worker.fetch(request, ENV);
      const body = await response.json();
      assert.equal(response.status, 200);
      assert.equal(body.admin.username, "Bon71");
      assert.equal(seen.url, "https://backend.example/api/v1/admin/me");
      assert.equal(seen.headers.get("authorization"), "Bearer session-token");
      assert.equal(seen.headers.get("cookie"), null);
    }
  );
});

test("admin Worker forwards session cookie and proxy headers for GET /admin/me", async () => {
  let seen = null;
  await withFetch(
    async (url, init) => {
      seen = { url, init, headers: new Headers(init.headers) };
      return new Response(
        JSON.stringify({ error: { code: "ADMIN_SESSION_INVALID", message: "جلسة المشرف غير صالحة", requestId: "req-test" } }),
        {
          status: 401,
          headers: { "content-type": "application/json; charset=utf-8" }
        }
      );
    },
    async () => {
      const request = new Request(`${WORKER_ORIGIN}/api/v1/admin/me`, {
        method: "GET",
        headers: {
          cookie: "admin_session=session-token",
          "user-agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15"
        }
      });
      const response = await worker.fetch(request, ENV);
      assert.equal(response.status, 401);
      assert.equal(response.headers.get("content-type"), "application/json; charset=utf-8");
      assert.equal(response.headers.get("cache-control"), "no-store");
      assert.equal(seen.url, "https://backend.example/api/v1/admin/me");
      assert.equal(seen.headers.get("cookie"), "admin_session=session-token");
      assert.equal(seen.headers.get("x-forwarded-proto"), "https");
      assert.equal(seen.headers.get("x-forwarded-host"), "insurance-tameni-admin.tegaraowner.workers.dev");
    }
  );
});

test("admin Worker returns authenticated GET /admin/me payload and CSRF token", async () => {
  await withFetch(
    async () =>
      new Response(
        JSON.stringify({
          admin: { id: "admin-1", username: "admin", role: "SUPERADMIN" },
          csrfToken: "derived-csrf-token"
        }),
        { status: 200, headers: { "content-type": "application/json; charset=utf-8" } }
      ),
    async () => {
      const request = new Request(`${WORKER_ORIGIN}/api/v1/admin/me`, {
        method: "GET",
        headers: { cookie: "admin_session=session-token" }
      });
      const response = await worker.fetch(request, ENV);
      const body = await response.json();
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("cache-control"), "no-store");
      assert.equal(body.admin.username, "admin");
      assert.equal(body.csrfToken, "derived-csrf-token");
    }
  );
});

test("admin Worker preserves Secure HttpOnly SameSite cookies from admin login", async () => {
  const cookie = "admin_session=session-token; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=28800";
  await withFetch(
    async () =>
      new Response(JSON.stringify({ admin: { id: "a1", username: "admin", role: "SUPERADMIN" }, csrfToken: "csrf" }), {
        status: 200,
        headers: [
          ["content-type", "application/json; charset=utf-8"],
          ["set-cookie", cookie]
        ]
      }),
    async () => {
      const request = new Request(`${WORKER_ORIGIN}/api/v1/admin/auth/login`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ username: "admin", password: "secret", totpCode: "123456" })
      });
      const response = await worker.fetch(request, ENV);
      assert.equal(response.status, 200);
      const forwardedCookie = response.headers.get("set-cookie") || "";
      assert.match(forwardedCookie, /admin_session=session-token/);
      assert.match(forwardedCookie, /HttpOnly/);
      assert.match(forwardedCookie, /Secure/);
      assert.match(forwardedCookie, /SameSite=Strict/);
      assert.match(forwardedCookie, /Path=\//);
      assert.match(forwardedCookie, /Max-Age=28800/);
      assert.equal(response.headers.get("cache-control"), "no-store");
    }
  );
});

test("admin Worker proxies backend 500 responses without masking the backend contract", async () => {
  await withFetch(
    async () => new Response("<html><body>crash</body></html>", { status: 500, headers: { "content-type": "text/html" } }),
    async () => {
      const request = new Request(`${WORKER_ORIGIN}/api/v1/admin/me`, {
        method: "GET",
        headers: { cookie: "admin_session=stale-token" }
      });
      const response = await worker.fetch(request, ENV);
      assert.equal(response.status, 500);
      assert.match(response.headers.get("content-type") || "", /text\/html/);
    }
  );
});

test("admin static assets ship a browser cache policy for hashed bundles", () => {
  const headers = fs.readFileSync(path.join(adminRoot, "public", "_headers"), "utf8");
  assert.match(headers, /\/assets\/\*[\s\S]*Cache-Control:\s*public, max-age=86400/);
});
