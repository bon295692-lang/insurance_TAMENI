import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const adminRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const bundleRel = "assets/index-B4oqRzqd.js";
const EXPECTED_BUNDLE_SHA = "cf76c33107c97d3bb490b6bc53c077f31fbfab5ab2dd22a1b544a0cb2b50ae96";
const EXPECTED_HTML_SHA = "1a9f7a8bd54e6cb00db099aa46643df15c7c694f693923aab4f56f4275141507";
const EXPECTED_CSS_SHA = "0d9ed8d335e8f1ecdb327de3b4476292671dd56d87516223a74435d2147a8a72";

function sha256(file) {
  return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

test("admin bundle preserves the reference flagsapi helper and only substitutes the API origin to same-origin", () => {
  for (const root of ["public", "dist"]) {
    const file = path.join(adminRoot, root, bundleRel);
    const bundle = fs.readFileSync(file, "utf8");
    assert.equal(sha256(file), EXPECTED_BUNDLE_SHA, `${root} bundle hash mismatch`);
    assert.ok(bundle.includes("https://flagsapi.com/"), `${root} bundle must preserve the reference flag URL`);
    assert.ok(bundle.includes('||""'), `${root} bundle must use the same-origin API base`);
    assert.equal(bundle.includes("https://nxmo-apidat.cc"), false, `${root} bundle must not call the blocked reference origin`);
    assert.equal(bundle.includes("/assets/flags/${"), false, `${root} bundle must not use local flag replacement assets`);
  }
});

test("admin reference HTML and stylesheet are shipped verbatim", () => {
  for (const root of ["public", "dist"]) {
    const indexFile = root === "public" ? path.join(adminRoot, "index.html") : path.join(adminRoot, "dist", "index.html");
    const cssFile = path.join(adminRoot, root, "assets", "index-BnZPYbDX.css");
    assert.equal(sha256(indexFile), EXPECTED_HTML_SHA, `${root} HTML hash mismatch`);
    assert.equal(sha256(cssFile), EXPECTED_CSS_SHA, `${root} CSS hash mismatch`);
    const index = fs.readFileSync(indexFile, "utf8");
    assert.match(index, /https:\/\/fonts\.googleapis\.com\/css2\?family=Readex\+Pro/);
    assert.equal(index.includes("fonts.css"), false);
    assert.equal(index.includes("reference-origin.js"), false);
  }
});

test("admin public inventory matches the reference host asset set", () => {
  const expected = [
    "Arab_National_Bank_Logo-Dg1yf-uZ.png",
    "BANK_AL_JAZIRA-DNW_PAo0.jpg",
    "Bank_Albilad_logo-Ck4mEHzg.png",
    "RIYADBANK-AsseQc3N.jpg",
    "Saudi_National_Bank_Logo.svg-C6HhcFKE.png",
    "awwal-DDrEHkHo.png",
    "banque-saudi-fransi-BvEyk91o.png",
    "index-B4oqRzqd.js",
    "index-BnZPYbDX.css",
    "madaa-BuWw8utV.png",
    "manifest.json",
    "motor_bg_ar.png",
    "rajhi-BWKvTXPV.png",
    "sa.svg",
    "smecover.png",
    "success-fanfare-trumpets-6185.mp3",
    "visaa-ChDn8RQp.png"
  ];
  const actual = fs.readdirSync(path.join(adminRoot, "public", "assets")).sort();
  assert.deepEqual(actual, expected.sort());
  assert.equal(fs.existsSync(path.join(adminRoot, "public", "fonts")), false);
  assert.equal(fs.existsSync(path.join(adminRoot, "public", "assets", "flags")), false);
  assert.equal(fs.existsSync(path.join(adminRoot, "public", "assets", "reference-origin.js")), false);
  assert.equal(fs.existsSync(path.join(adminRoot, "public", "assets", "fonts.css")), false);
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
