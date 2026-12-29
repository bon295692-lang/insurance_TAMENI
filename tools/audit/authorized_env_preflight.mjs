#!/usr/bin/env node
/**
 * Safe preflight for an explicitly authorized backend test environment.
 *
 * This script:
 * - refuses to run without both --authorized-test-env and --base-url;
 * - performs only GET /breinit (no writes, no credentials, no geo/auth/CAPTCHA bypass);
 * - does not spoof geo headers, ORIGIN, or cookies;
 * - reports geo/CORS/auth restrictions as blockers instead of retrying around them.
 *
 * Usage:
 *   node tools/audit/authorized_env_preflight.mjs \
 *     --authorized-test-env --base-url=https://test.example.invalid
 */
const args = new Map();
for (const arg of process.argv.slice(2)) {
  if (!arg.startsWith("--")) continue;
  const eq = arg.indexOf("=");
  if (eq > 0) args.set(arg.slice(2, eq), arg.slice(eq + 1));
  else args.set(arg.slice(2), true);
}

function finish(status, payload, exitCode) {
  process.stdout.write(`${JSON.stringify({ status, ...payload }, null, 2)}\n`);
  process.exit(exitCode);
}

if (args.get("help")) {
  finish("help", {
    usage: "node tools/audit/authorized_env_preflight.mjs --authorized-test-env --base-url=<url>",
    note: "Runs only GET /breinit against an explicitly authorized test environment; no bypasses.",
  }, 0);
}

if (!args.get("authorized-test-env")) {
  finish("not_run", {
    reason: "No authorized test environment was explicitly confirmed (missing --authorized-test-env).",
    external_integration: "blocked_pending_authorized_environment",
  }, 2);
}
const rawBase = args.get("base-url");
if (!rawBase || typeof rawBase !== "string") {
  finish("not_run", {
    reason: "Missing --base-url for the authorized test environment.",
    external_integration: "blocked_pending_authorized_environment",
  }, 2);
}

let baseUrl;
try {
  baseUrl = new URL(rawBase);
} catch {
  finish("error", { reason: "Invalid --base-url" }, 2);
}
const loopback = ["127.0.0.1", "localhost", "::1"].includes(baseUrl.hostname);
if (baseUrl.protocol !== "https:" && !(loopback && baseUrl.protocol === "http:")) {
  finish("error", { reason: "Authorized environments must use https (http allowed only for loopback test servers)." }, 2);
}

const endpoint = new URL("/breinit", baseUrl);
const controller = new AbortController();
const timer = setTimeout(() => controller.abort(), 15000);
try {
  const response = await fetch(endpoint, {
    method: "GET",
    headers: { accept: "*/*" },
    redirect: "manual",
    signal: controller.signal,
  });
  const text = await response.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }
  const result = {
    base_url: baseUrl.origin,
    endpoint: endpoint.pathname,
    http_status: response.status,
    content_type: response.headers.get("content-type"),
    error_code: body && typeof body === "object" && typeof body.error === "string" ? body.error : null,
    success_body: body === true || Boolean(body && typeof body === "object" && body.ok === true),
  };
  if (response.status === 403 && ["geo_not_allowed", "country_not_allowed", "cors_not_allowed"].includes(result.error_code)) {
    finish("blocked_by_environment_restriction", {
      ...result,
      note: "The environment enforces geo/CORS restriction. No bypass was attempted; use an authorized region/origin environment.",
    }, 3);
  }
  if (response.status === 401 || response.status === 403) {
    finish("blocked_by_auth_or_policy", {
      ...result,
      note: "The environment requires authorization/policy acceptance. No auth/CAPTCHA bypass was attempted.",
    }, 3);
  }
  if (!response.ok) {
    finish("unexpected_http_status", result, 1);
  }
  if (!result.success_body) {
    finish("unexpected_success_schema", result, 1);
  }
  finish("ok", result, 0);
} catch (error) {
  const aborted = error && typeof error === "object" && error.name === "AbortError";
  finish(aborted ? "timeout" : "network_error", {
    base_url: baseUrl.origin,
    endpoint: endpoint.pathname,
    error_name: error && typeof error === "object" ? error.name : "Error",
    note: "Preflight stopped; no retry bypass or header spoofing performed.",
  }, 1);
} finally {
  clearTimeout(timer);
}
