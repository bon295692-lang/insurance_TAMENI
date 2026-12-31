import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import postcss from "postcss";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const workspace = path.resolve(root, "../..");

function splitSelectors(selector) {
  const parts = [];
  let depth = 0;
  let current = "";
  for (const char of selector) {
    if (char === "(" || char === "[") depth += 1;
    if (char === ")" || char === "]") depth -= 1;
    if (char === "," && depth === 0) {
      parts.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  if (current.trim()) parts.push(current);
  return parts.map((part) => part.replace(/\s+/g, ""));
}

function collectRules(css) {
  const map = new Map();
  const parsed = postcss.parse(css);
  parsed.walkRules((rule) => {
    if (rule.parent.type === "atrule" && /keyframes$/.test(rule.parent.name)) return;
    for (const selector of splitSelectors(rule.selector)) {
      if (!map.has(selector)) map.set(selector, new Set());
      rule.walkDecls((decl) => {
        map.get(selector).add(`${decl.prop}:${decl.value.replace(/\s+/g, "")}${decl.important ? "!important" : ""}`);
      });
    }
  });
  return map;
}

test("production source CSS contains every reference selector and declaration", () => {
  const sourceCss = ["globals.css", "design-system.css", "reference-gap-parity.css"]
    .map((file) => readFileSync(path.join(root, "src/app", file), "utf8"))
    .join("\n");
  const referenceCss = readFileSync(
    path.join(workspace, "reference/tamencar-vipsa2/index-22_yRkXo.css"),
    "utf8",
  );
  const production = collectRules(sourceCss);
  const missing = [];
  postcss.parse(referenceCss).walkRules((rule) => {
    if (rule.parent.type === "atrule" && /keyframes$/.test(rule.parent.name)) return;
    const declarations = [];
    rule.walkDecls((decl) => {
      declarations.push(`${decl.prop}:${decl.value.replace(/\s+/g, "")}${decl.important ? "!important" : ""}`);
    });
    for (const selector of splitSelectors(rule.selector)) {
      const available = production.get(selector);
      for (const declaration of declarations) {
        if (!available || !available.has(declaration)) missing.push(`${selector}|${declaration}`);
      }
    }
  });
  assert.deepEqual(missing, []);
});
