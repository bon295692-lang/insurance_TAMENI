import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(scriptDir, "..");
const siteRoot = path.join(appRoot, "site");
const publicRoot = path.join(appRoot, "public");
const distRoot = path.join(appRoot, "dist");

const REFERENCE_API_ORIGIN = "https://doctamworkerme.mysemitgo.workers.dev";
const PUBLIC_API_ORIGIN = (
  process.env.PUBLIC_API_URL || "https://bondata-gateway.tegaraowner.workers.dev"
).replace(/\/+$/, "");
const REFERENCE_RECAPTCHA_SITE_KEY = "6LdBVyAtAAAAAGd0sLVB5wM2g-nFnvDCrZJyKGzE";
const PUBLIC_RECAPTCHA_SITE_KEY =
  process.env.PUBLIC_RECAPTCHA_SITE_KEY || "6LeqTFUuAAAAADzhRqSpdEi_umGtPP8XQyZxM3qo";

const EXPECTED_REFERENCE_INDEX_SHA =
  "b3578afd892225fee3e180a2fe26271577fb637e5ccbc742c2350bd40aeb5de0";
const EXPECTED_REFERENCE_CSS_SHA =
  "e8c40cf280ef3f1d78ae47872241b00d13c63113a04433184875895f979bea21";
const EXPECTED_REFERENCE_JS_SHA =
  "703d97fefed68b125f2a84caf20a46cc0c20c0be0f801414671629e4e860ea6e";
const EXPECTED_FAVICON_SHA =
  "61bc9a161de58248288e6905425d7180f0624c2865007b97d763fdac12043a66";
const EXPECTED_ROBOTS_SHA =
  "83fb7cee1443035ebf0cdd7e9cdc0646207c9834e70d34f36640783eb626cb47";

// Local compatibility/reconstructed assets are intentionally excluded: the
// reference host serves the SPA index.html for these paths.
const NON_REFERENCE_PUBLIC_ASSETS = new Set([
  "alinma_bank_logo.png",
  "bks/Arab_National_Bank_Logo-Dg1yf-uZ.png",
  "bks/Bank_Albilad_logo-Ck4mEHzg.png",
  "bks/alinma.png",
  "bks/banque-saudi-fransi-BvEyk91o.png",
  "bks/mada.png",
  "bks/visa-secure.png",
  "mojaz.png",
  "mutakamela.png",
  "nfico.png",
  "photos/alsagr.png",
  "photos/arabian_shield.png",
  "photos/rajhi.png",
  "photos/tawuniya.png",
  "photos/wataniya.png",
]);

function sha256(file) {
  return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

function replaceExactlyOnce(source, from, to, label) {
  const parts = source.split(from);
  if (parts.length !== 2) {
    throw new Error(`${label}: expected exactly one occurrence, found ${parts.length - 1}`);
  }
  return parts.join(to);
}

fs.rmSync(distRoot, { recursive: true, force: true });
fs.mkdirSync(path.join(distRoot, "assets"), { recursive: true });

const referenceIndex = path.join(siteRoot, "index.html");
const referenceCss = path.join(siteRoot, "assets", "index-22_yRkXo.css");
const referenceJs = path.join(siteRoot, "assets", "index-B6ijBjLX.js");

if (sha256(referenceIndex) !== EXPECTED_REFERENCE_INDEX_SHA) {
  throw new Error("reference index.html hash mismatch");
}
if (sha256(referenceCss) !== EXPECTED_REFERENCE_CSS_SHA) {
  throw new Error("reference CSS hash mismatch");
}
if (sha256(referenceJs) !== EXPECTED_REFERENCE_JS_SHA) {
  throw new Error("reference JS hash mismatch");
}

fs.copyFileSync(referenceIndex, path.join(distRoot, "index.html"));
fs.copyFileSync(referenceCss, path.join(distRoot, "assets", "index-22_yRkXo.css"));
const faviconPath = path.join(publicRoot, "favicon.svg");
const robotsPath = path.join(publicRoot, "robots.txt");
if (sha256(faviconPath) !== EXPECTED_FAVICON_SHA) {
  throw new Error("public favicon.svg hash mismatch");
}
if (sha256(robotsPath) !== EXPECTED_ROBOTS_SHA) {
  throw new Error("public robots.txt hash mismatch");
}
fs.copyFileSync(faviconPath, path.join(distRoot, "favicon.svg"));
fs.copyFileSync(robotsPath, path.join(distRoot, "robots.txt"));
const headersPath = path.join(publicRoot, "_headers");
if (!fs.existsSync(headersPath)) {
  throw new Error("public _headers file missing");
}
fs.copyFileSync(headersPath, path.join(distRoot, "_headers"));

let copiedAssets = 0;
function copyPublicAssets(sourceDir, relativeBase = "") {
  for (const entry of fs.readdirSync(sourceDir, { withFileTypes: true })) {
    const relative = relativeBase ? `${relativeBase}/${entry.name}` : entry.name;
    const source = path.join(sourceDir, entry.name);
    if (entry.isDirectory()) {
      copyPublicAssets(source, relative);
      continue;
    }
    if (!entry.isFile()) continue;
    if (NON_REFERENCE_PUBLIC_ASSETS.has(relative)) continue;
    fs.mkdirSync(path.dirname(path.join(distRoot, "assets", relative)), { recursive: true });
    fs.copyFileSync(source, path.join(distRoot, "assets", relative));
    copiedAssets += 1;
  }
}
copyPublicAssets(path.join(publicRoot, "assets"));
if (copiedAssets !== 110) {
  throw new Error(`expected 110 original reference assets, copied ${copiedAssets}`);
}

let bundle = fs.readFileSync(referenceJs, "utf8");
bundle = replaceExactlyOnce(bundle, REFERENCE_API_ORIGIN, PUBLIC_API_ORIGIN, "API origin");
bundle = replaceExactlyOnce(
  bundle,
  REFERENCE_RECAPTCHA_SITE_KEY,
  PUBLIC_RECAPTCHA_SITE_KEY,
  "reCAPTCHA site key",
);
fs.writeFileSync(path.join(distRoot, "assets", "index-B6ijBjLX.js"), bundle, "utf8");

if (bundle.includes(REFERENCE_API_ORIGIN)) {
  throw new Error("reference API origin still present in built bundle");
}
if (bundle.includes(REFERENCE_RECAPTCHA_SITE_KEY)) {
  throw new Error("reference reCAPTCHA site key still present in built bundle");
}

const assetFiles = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.isFile()) assetFiles.push(full);
  }
}
walk(path.join(distRoot, "assets"));
if (assetFiles.length !== 112) {
  throw new Error(`expected 112 files in dist/assets (110 originals + JS + CSS), found ${assetFiles.length}`);
}

console.log(
  JSON.stringify(
    {
      dist: distRoot,
      files: assetFiles.length,
      apiOrigin: PUBLIC_API_ORIGIN,
      recaptchaSiteKey: PUBLIC_RECAPTCHA_SITE_KEY,
      indexSha256: sha256(path.join(distRoot, "index.html")),
      cssSha256: sha256(path.join(distRoot, "assets", "index-22_yRkXo.css")),
      jsSha256: sha256(path.join(distRoot, "assets", "index-B6ijBjLX.js")),
    },
    null,
    2,
  ),
);
