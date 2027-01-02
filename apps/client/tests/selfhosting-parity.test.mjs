import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { API_ENDPOINTS } from "../src/lib/api/protocol.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, "..");
const repoRoot = path.resolve(appRoot, "..", "..");
const referenceRoot = path.join(repoRoot, "reference", "tamencar-vipsa2");
const clientPublic = path.join(appRoot, "public");

function walk(dir, predicate) {
  if (!fs.existsSync(dir)) return [];
  const result = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) result.push(...walk(full, predicate));
    else if (predicate(full)) result.push(full);
  }
  return result;
}

function sha256(file) {
  return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

test("all original reference assets, fonts and root files are shipped locally byte-identically", () => {
  const referenceAssets = walk(path.join(referenceRoot, "assets"), () => true);
  assert.equal(referenceAssets.length, 110);
  for (const referenceFile of referenceAssets) {
    const relative = path.relative(path.join(referenceRoot, "assets"), referenceFile);
    const localFile = path.join(clientPublic, "assets", relative);
    assert.ok(fs.existsSync(localFile), `missing local asset ${relative}`);
    assert.equal(sha256(localFile), sha256(referenceFile), `asset hash mismatch ${relative}`);
  }

  const referenceFontHashes = new Set(walk(path.join(referenceRoot, "fonts"), (file) => file.endsWith(".woff2")).map(sha256));
  const localFontHashes = new Set(walk(path.join(clientPublic, "fonts"), (file) => file.endsWith(".woff2")).map(sha256));
  assert.equal(referenceFontHashes.size, 40);
  assert.deepEqual([...localFontHashes].sort(), [...referenceFontHashes].sort());

  for (const rootFile of ["favicon.svg", "robots.txt"]) {
    assert.equal(
      sha256(path.join(clientPublic, rootFile)),
      sha256(path.join(referenceRoot, "root", rootFile)),
      `root file mismatch ${rootFile}`,
    );
  }
});

test("frontend and admin sources contain no external asset or third-party backend URLs", () => {
  const allowed =
    /^https:\/\/www\.google\.com\/recaptcha\/(?:api\.js\?render=|api\/siteverify$)/;
  const allowedOwn = /^https:\/\/(?:insurance-tameni-admin\.tegaraowner\.workers\.dev|(?:www\.)?bonsar\.cc)$/;
  const allowedLocalDev = /^http:\/\/(?:localhost|127\.0\.0\.1):4000$/;
  const allowedNamespaces = /^http:\/\/www\.w3\.org\/(?:2000\/svg|1999\/xlink|2000\/xmlns)$/;
  const sourceFiles = [
    ...walk(path.join(appRoot, "src"), (file) => /\.(ts|tsx|css)$/.test(file)),
    ...walk(path.join(repoRoot, "apps", "admin", "src"), (file) => /\.(ts|tsx|css)$/.test(file)),
    path.join(repoRoot, "apps", "admin", "index.html"),
  ];
  for (const file of sourceFiles) {
    const text = fs.readFileSync(file, "utf8");
    for (const match of text.matchAll(/https?:\/\/[^\s"'`<>)]+/g)) {
      const url = match[0].replace(/[.,;]+$/, "");
      assert.ok(
        allowed.test(url) || allowedOwn.test(url) || allowedLocalDev.test(url) || allowedNamespaces.test(url),
        `external URL ${url} in ${path.relative(repoRoot, file)}`,
      );
    }
    for (const forbidden of [
      "tamencar-vipsa2.web.app",
      "doctamworkerme",
      "mysemitgo",
      "hellopeloha.cc",
      "fonts.googleapis.com",
      "fonts.gstatic.com",
    ]) {
      assert.equal(text.includes(forbidden), false, `forbidden reference ${forbidden} in ${path.relative(repoRoot, file)}`);
    }
  }

  const adminApi = fs.readFileSync(path.join(repoRoot, "apps", "admin", "src", "lib", "api.ts"), "utf8");
  assert.equal(adminApi.includes("localhost:4000"), false);
  assert.ok(adminApi.includes('(import.meta.env.VITE_API_URL ?? "")'));
});

test("every reference API endpoint is served from our own route tree", () => {
  assert.deepEqual(Object.keys(API_ENDPOINTS).sort(), [
    "breinit",
    "captcha",
    "chatEnabled",
    "health",
    "iam",
    "socketIo",
    "userInit",
    "vehicleCreateRequest",
  ]);
  const routeMap = {
    "/breinit": "src/app/breinit/route.ts",
    "/api/user/init": "src/app/api/user/init/route.ts",
    "/api/health": "src/app/api/health/route.ts",
    "/api/chat/enabled": "src/app/api/chat/enabled/route.ts",
    "/api/vicinfomain/captcha": "src/app/api/vicinfomain/captcha/route.ts",
    "/api/vicinfomain/createRequest": "src/app/api/vicinfomain/createRequest/route.ts",
    "/api/iam": "src/app/api/iam/route.ts",
    "/socket.io/": "src/app/socket.io/route.ts",
  };
  for (const [endpoint, routeFile] of Object.entries(routeMap)) {
    assert.ok(Object.values(API_ENDPOINTS).includes(endpoint), `unmapped endpoint ${endpoint}`);
    assert.ok(fs.existsSync(path.join(appRoot, routeFile)), `missing route handler for ${endpoint}`);
  }
});
