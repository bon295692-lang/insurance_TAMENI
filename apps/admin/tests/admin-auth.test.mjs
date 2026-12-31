import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { isLoginPath } from "../src/lib/authRoute.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const adminRoot = path.resolve(here, "..");
const repoRoot = path.resolve(adminRoot, "../..");
const read = (relative) => fs.readFileSync(path.join(adminRoot, relative), "utf8");

test("login route helper detects only the login page", () => {
  assert.equal(isLoginPath("/login"), true);
  assert.equal(isLoginPath("/login/"), true);
  assert.equal(isLoginPath("/dashboard"), false);
  assert.equal(isLoginPath("/loginx"), false);
  assert.equal(isLoginPath("/"), false);
});

test("AuthProvider skips /admin/me for logged-out visitors on /login and ignores login-route 401 events", () => {
  const auth = read("src/context/AuthContext.tsx");
  assert.ok(auth.includes("isLoginPath(initialPathRef.current) && !readAdminToken()"));
  assert.ok(auth.includes("setLoading(false)"));
  assert.ok(auth.includes("isLoginPath(window.location.pathname)"));
  assert.ok(auth.includes("!isLoginPath(window.location.pathname)"));

  const api = read("src/lib/api.ts");
  assert.ok(api.includes("const onLoginPage"));
  assert.ok(api.includes("!onLoginPage"));
});

test("GET /admin/me backend handler does not rotate or write CSRF state", () => {
  const controller = fs.readFileSync(path.join(repoRoot, "apps/server/src/admin/admin.controller.ts"), "utf8");
  const service = fs.readFileSync(path.join(repoRoot, "apps/server/src/admin/admin.service.ts"), "utf8");
  assert.equal(controller.includes("rotateCsrf"), false);
  assert.equal(service.includes("rotateCsrf"), false);
  assert.ok(controller.includes("csrfTokenForSession(session.sessionId, session.tokenHash)"));
  assert.ok(controller.includes('sameSite: "strict"'));
  assert.ok(controller.includes("httpOnly: true"));
  assert.ok(controller.includes("secure: env.NODE_ENV === \"production\""));
  const main = fs.readFileSync(path.join(repoRoot, "apps/server/src/main.ts"), "utf8");
  assert.ok(main.includes("trustProxy: true"));
  assert.ok(main.includes("credentials: true"));
});
