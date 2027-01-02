import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, "..");
const repoRoot = path.resolve(appRoot, "..", "..");
const referenceRoot = path.join(repoRoot, "reference", "tamencar-vipsa2");
const distRoot = path.join(appRoot, "dist");

const REFERENCE_API = "https://doctamworkerme.mysemitgo.workers.dev";
const PUBLIC_API = "https://bondata-gateway.tegaraowner.workers.dev";
const REFERENCE_SITE_KEY = "6LdBVyAtAAAAAGd0sLVB5wM2g-nFnvDCrZJyKGzE";
const PUBLIC_SITE_KEY = "6LeqTFUuAAAAADzhRqSpdEi_umGtPP8XQyZxM3qo";

function sha256(file) {
  return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

function walkFiles(dir, base = dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walkFiles(full, base));
    else if (entry.isFile()) files.push(path.relative(base, full));
  }
  return files.sort();
}

test("client dist serves the exact reference HTML and CSS with reference root files", () => {
  assert.equal(
    sha256(path.join(distRoot, "index.html")),
    sha256(path.join(referenceRoot, "index.html")),
  );
  assert.equal(
    sha256(path.join(distRoot, "assets", "index-22_yRkXo.css")),
    sha256(path.join(referenceRoot, "index-22_yRkXo.css")),
  );
  for (const rootFile of ["favicon.svg", "robots.txt"]) {
    assert.equal(
      sha256(path.join(distRoot, rootFile)),
      sha256(path.join(referenceRoot, "root", rootFile)),
    );
  }
  assert.equal(fs.existsSync(path.join(distRoot, "vite.svg")), false);
});

test("client dist ships browser caching and baseline security response headers", () => {
  const headers = fs.readFileSync(path.join(distRoot, "_headers"), "utf8");
  assert.match(headers, /X-Content-Type-Options:\s*nosniff/);
  assert.match(headers, /X-Frame-Options:\s*SAMEORIGIN/);
  assert.match(headers, /Referrer-Policy:\s*no-referrer/);
  assert.match(headers, /Strict-Transport-Security:\s*max-age=31536000/);
  assert.match(headers, /\/assets\/\*[\s\S]*Cache-Control:\s*public, max-age=86400/);
});

test("client dist JavaScript matches the reference bundle except API origin and site key", () => {
  const reference = fs.readFileSync(path.join(referenceRoot, "index-B6ijBjLX.js"), "utf8");
  const expected = reference
    .replace(REFERENCE_API, PUBLIC_API)
    .replace(REFERENCE_SITE_KEY, PUBLIC_SITE_KEY);
  const builtPath = path.join(distRoot, "assets", "index-B6ijBjLX.js");
  const built = fs.readFileSync(builtPath, "utf8");
  assert.equal(built, expected);
  assert.equal(
    sha256(builtPath),
    "a8c14d08d2bdc6c82096ebef6a9bbf9cffc31a6a93f4a3cbb8f7ab972fbec85f",
  );
  assert.equal(built.includes(REFERENCE_API), false);
  assert.equal(built.includes(REFERENCE_SITE_KEY), false);
});

test("client dist ships exactly the 110 original reference assets plus the reference JS/CSS", () => {
  const referenceAssets = walkFiles(path.join(referenceRoot, "assets"));
  const distAssets = walkFiles(path.join(distRoot, "assets"));
  assert.equal(referenceAssets.length, 110);
  assert.deepEqual(
    distAssets,
    [...referenceAssets, "index-B6ijBjLX.js", "index-22_yRkXo.css"].sort(),
  );
  for (const relative of referenceAssets) {
    assert.equal(
      sha256(path.join(distRoot, "assets", relative)),
      sha256(path.join(referenceRoot, "assets", relative)),
      `asset mismatch: ${relative}`,
    );
  }
});
