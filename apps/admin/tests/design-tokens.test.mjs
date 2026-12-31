import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const adminRoot = path.resolve(here, "..");
const repoRoot = path.resolve(adminRoot, "..", "..");

function sha(file) {
  return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

test("admin reference stylesheet matches reference CSS without external font imports", () => {
  const stripExternalFontImports = (value) =>
    value.replace(/@import\s*"https:\/\/fonts\.googleapis\.com[^"]*";?/g, "");
  const localCss = fs.readFileSync(path.join(adminRoot, "src", "reference.css"), "utf8");
  const referenceCss = fs.readFileSync(path.join(repoRoot, "reference", "decompiled", "reference.css"), "utf8");
  assert.equal(stripExternalFontImports(localCss), stripExternalFontImports(referenceCss));
  assert.equal(/fonts\.googleapis\.com|fonts\.gstatic\.com/.test(localCss), false);
});

test("design tokens carry the extracted reference palette and typography", () => {
  const tokens = fs.readFileSync(path.join(adminRoot, "src", "lib", "designTokens.ts"), "utf8");
  for (const expected of ["#0088eb", "#1db97d", "#166aea", "#000624", "#dfe5eb", "Noto Kufi Arabic", "48px", "0.8"]) {
    assert.ok(tokens.includes(expected), `missing token ${expected}`);
  }
});

test("admin shell implements the three reference tabs and preserves every legacy route", () => {
  const app = fs.readFileSync(path.join(adminRoot, "src", "App.tsx"), "utf8");
  const shell = fs.readFileSync(path.join(adminRoot, "src", "components", "AdminShell.tsx"), "utf8");
  for (const route of ["/dashboard","/visitors","/forms","/leads","/leads/:id","/archive","/cards-print","/sp","/payments","/verifications","/chat","/admins","/ops","/audit","/settings"]) {
    assert.ok(app.includes(`path="${route}"`), `route missing: ${route}`);
  }
  for (const label of ["الزوار (", "البطاقات (", "الأرشيف"]) {
    assert.ok(shell.includes(label), `reference tab missing: ${label}`);
  }
});

test("reference CSS assets required for visual parity are packaged with the admin app", () => {
  for (const asset of ["sa.svg", "madaa-BuWw8utV.png", "visaa-ChDn8RQp.png"]) {
    assert.ok(fs.statSync(path.join(adminRoot, "public", "assets", asset)).size > 100);
  }
});
