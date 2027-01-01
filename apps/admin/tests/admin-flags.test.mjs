import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const adminRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const bundleRel = "assets/index-B4oqRzqd.js";

test("admin flag helper uses self-hosted local flag assets instead of flagsapi.com", () => {
  for (const root of ["public", "dist"]) {
    const bundle = fs.readFileSync(path.join(adminRoot, root, bundleRel), "utf8");
    assert.equal(bundle.includes("https://flagsapi.com"), false, `${root} bundle must not call flagsapi.com`);
    assert.match(bundle, /\/assets\/flags\/\$\{[A-Za-z]\}\.png/);
    assert.match(bundle, /\/assets\/sa\.svg/);
  }
});

test("admin ships local flag images for ISO country codes including SA", () => {
  for (const root of ["public", "dist"]) {
    const flagsDir = path.join(adminRoot, root, "assets", "flags");
    const files = fs.readdirSync(flagsDir).filter((name) => name.endsWith(".png"));
    assert.ok(files.length >= 240, `${root} should ship a complete flag set`);
    assert.ok(files.includes("SA.png"));
    const header = fs.readFileSync(path.join(flagsDir, "SA.png")).subarray(0, 8);
    assert.deepEqual([...header], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  }
});

test("admin bundle connects only to the apex bondata.cc origin, never a bondata.cc subdomain", () => {
  for (const root of ["public", "dist"]) {
    const bundle = fs.readFileSync(path.join(adminRoot, root, bundleRel), "utf8");
    assert.ok(bundle.includes('||"https://bondata.cc"'), `${root} bundle must use the apex API origin`);
    assert.equal(/https?:\/\/[A-Za-z0-9_-]+\.bondata\.cc/.test(bundle), false);
  }
});

test("admin Worker binds bonsar.cc while keeping bondata.cc as the backend", () => {
  const config = JSON.parse(
    fs.readFileSync(path.resolve(adminRoot, "../../infra/cloudflare/admin.wrangler.jsonc"), "utf8")
  );
  assert.equal(config.vars.BACKEND_URL, "https://bondata.cc");
  const patterns = (config.routes || []).filter((route) => route.custom_domain).map((route) => route.pattern);
  assert.ok(patterns.includes("bonsar.cc"));
  assert.ok(patterns.includes("www.bonsar.cc"));
});

test("reference-origin shim routes admin API fetches through the same-origin Worker", async () => {
  const shim = fs.readFileSync(path.join(adminRoot, "public/assets/reference-origin.js"), "utf8");
  assert.equal(shim, fs.readFileSync(path.join(adminRoot, "dist/assets/reference-origin.js"), "utf8"));
  const calls = [];
  const sandbox = {
    window: {
      location: { href: "https://insurance-tameni-admin.tegaraowner.workers.dev/" },
      fetch: async (input, init) => {
        calls.push({ input, init });
        return new Response("ok", { status: 200 });
      }
    },
    URL,
    Request,
    Response,
    console
  };
  vm.runInNewContext(shim, sandbox);
  await sandbox.window.fetch("https://bondata.cc/api/admin/form-submissions?userId=u1", {
    method: "GET",
    headers: { Authorization: "Bearer token" }
  });
  await sandbox.window.fetch(new URL("https://bondata.cc/api/admin/verify-session"));
  await sandbox.window.fetch("https://bondata.cc/socket.io/?EIO=4&transport=polling");
  assert.equal(calls[0].input, "/api/admin/form-submissions?userId=u1");
  assert.equal(calls[0].init.method, "GET");
  assert.equal(calls[0].init.credentials, "same-origin");
  assert.equal(calls[0].init.headers.Authorization, "Bearer token");
  assert.equal(calls[1].input, "/api/admin/verify-session");
  assert.equal(calls[2].input, "https://bondata.cc/socket.io/?EIO=4&transport=polling");
});
