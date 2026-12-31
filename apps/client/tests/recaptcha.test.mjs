import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  DEFAULT_RECAPTCHA_SITE_KEY,
  recaptchaScriptUrl,
  recaptchaSiteKey,
} from "../src/lib/recaptcha-config.ts";
import { API_HEADERS } from "../src/lib/api/protocol.ts";
import { handleIamPost, handleUserInitPost } from "../src/lib/api/local-routes.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const uuid = "11111111-1111-4111-8111-111111111111";

async function withRecaptchaEnv(secret, mockFetch, run) {
  const previousSecret = process.env.RECAPTCHA_SECRET_KEY;
  const originalFetch = globalThis.fetch;
  if (secret) process.env.RECAPTCHA_SECRET_KEY = secret;
  else delete process.env.RECAPTCHA_SECRET_KEY;
  globalThis.fetch = mockFetch;
  try {
    return await run();
  } finally {
    globalThis.fetch = originalFetch;
    if (previousSecret === undefined) delete process.env.RECAPTCHA_SECRET_KEY;
    else process.env.RECAPTCHA_SECRET_KEY = previousSecret;
  }
}

function initRequest(headers = {}) {
  return new Request("https://insurance-tameni-client.tegaraowner.workers.dev/api/user/init", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify({ uuid }),
  });
}

test("reCAPTCHA public site key is rendered with the Google render script", () => {
  const layout = fs.readFileSync(path.join(root, "src/app/layout.tsx"), "utf8");
  const config = fs.readFileSync(path.join(root, "src/lib/recaptcha-config.ts"), "utf8");
  assert.equal(DEFAULT_RECAPTCHA_SITE_KEY, "6LeqTFUuAAAAADzhRqSpdEi_umGtPP8XQyZxM3qo");
  assert.equal(recaptchaSiteKey(), DEFAULT_RECAPTCHA_SITE_KEY);
  assert.equal(
    recaptchaScriptUrl(),
    "https://www.google.com/recaptcha/api.js?render=6LeqTFUuAAAAADzhRqSpdEi_umGtPP8XQyZxM3qo"
  );
  assert.ok(layout.includes("recaptchaScriptUrl(siteKey)"));
  assert.ok(config.includes("https://www.google.com/recaptcha/api.js?render="));
  assert.ok(config.includes(DEFAULT_RECAPTCHA_SITE_KEY));
  // The secret is server-only and must never be shipped in client source.
  const sourceFiles = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(ts|tsx|js|mjs)$/.test(entry.name)) sourceFiles.push(full);
    }
  };
  walk(path.join(root, "src"));
  for (const file of sourceFiles) {
    const content = fs.readFileSync(file, "utf8");
    for (const match of content.matchAll(/6Leq[A-Za-z0-9_-]{30,}/g)) {
      assert.equal(match[0], DEFAULT_RECAPTCHA_SITE_KEY, `unexpected Google key in ${file}`);
    }
  }
});

test("init and IAM verification enforce Google reCAPTCHA when a server secret is configured", async () => {
  const calls = [];
  const validFetch = async (url, init) => {
    const body = new URLSearchParams(String(init?.body));
    calls.push({ url: String(url), body });
    if (body.get("response") === "bad-token") {
      return Response.json({ success: false, "error-codes": ["invalid-input-response"] });
    }
    return Response.json({ success: true });
  };
  await withRecaptchaEnv("server-secret", validFetch, async () => {
    const missing = await handleUserInitPost(initRequest());
    assert.equal(missing.status, 403);
    assert.equal((await missing.json()).error, "recaptcha_required");

    const invalid = await handleUserInitPost(
      initRequest({ [API_HEADERS.recaptchaToken]: "bad-token" })
    );
    assert.equal(invalid.status, 403);
    assert.equal((await invalid.json()).error, "recaptcha_required");
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, "https://www.google.com/recaptcha/api/siteverify");
    assert.equal(calls[0].body.get("secret"), "server-secret");

    const valid = await handleUserInitPost(
      initRequest({ [API_HEADERS.recaptchaToken]: "good-token" })
    );
    assert.equal(valid.status, 200);
    assert.equal(calls.length, 2);
    assert.equal(calls[1].body.get("response"), "good-token");

    const iamMissing = await handleIamPost(
      new Request("https://insurance-tameni-client.tegaraowner.workers.dev/api/iam", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ envelope: { Action: "SubmitLogin", Parameters: {} } }),
      })
    );
    assert.equal(iamMissing.status, 403);
    assert.equal((await iamMissing.json()).error, "recaptcha_required");
  });

  await withRecaptchaEnv(
    "server-secret",
    async () => Response.json({ success: false, "error-codes": ["invalid-input-response"] }),
    async () => {
      const rejected = await handleUserInitPost(
        initRequest({ [API_HEADERS.recaptchaToken]: "rejected-token" })
      );
      assert.equal(rejected.status, 403);
      assert.equal((await rejected.json()).error, "recaptcha_required");
    }
  );

  await withRecaptchaEnv(
    "server-secret",
    async () => Response.json({ success: false, "error-codes": ["invalid-input-secret"] }),
    async () => {
      const misconfigured = await handleUserInitPost(
        initRequest({ [API_HEADERS.recaptchaToken]: "some-token" })
      );
      assert.equal(misconfigured.status, 403);
      assert.equal((await misconfigured.json()).error, "recaptcha_misconfigured");
    }
  );
});
