import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "src");

test("reference homehero cover image is preserved byte-for-byte in public assets", () => {
  const file = path.join(root, "public/assets/homehero.png");
  const bytes = readFileSync(file);
  assert.equal(bytes.length, 1259224);
  assert.equal(bytes.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  assert.deepEqual({ width, height }, { width: 1037, height: 700 });
  assert.equal(
    createHash("sha256").update(bytes).digest("hex"),
    "6f3506351a134cd5726bdf4fbd3bb56ef0db85ee7a2755dc26a0f1e7ea1df069"
  );
});

test("geo-block fallback mirrors the reference markup, copy and styling hooks", () => {
  const component = readFileSync(path.join(src, "components/GeoBlockedFallback.tsx"), "utf8");
  for (const text of [
    "طريقك إلى تغطية مطمئنة",
    "حلول تأمين للمركبات تساعدك على اختيار التغطية المناسبة بسرعة، وبخطوات بسيطة.",
    "/assets/homehero.png",
    "max-w-[280px] sm:max-w-[360px] md:max-w-[420px] lg:max-w-full",
    "rtl:scale-x-[-1]",
    "bg-[#f1f9ff]",
    "bg-blue-100/50",
    "text-slate-600 text-base lg:text-xl mb-6 leading-relaxed text-center"
  ]) {
    assert.ok(component.includes(text), `missing reference geo fallback marker: ${text}`);
  }
  assert.equal(component.includes("onClick"), false);
  assert.equal(component.includes("<button"), false);
  assert.equal(component.includes("<form"), false);
});

test("AppChrome renders geo fallback after loading and AppProvider gates Socket.IO", () => {
  const chrome = readFileSync(path.join(src, "components/AppChrome.tsx"), "utf8");
  assert.match(chrome, /if \(geoBlocked\)\s*\{\s*return <GeoBlockedFallback \/>;/);
  const geoIndex = chrome.indexOf("if (geoBlocked)");
  const loadingIndex = chrome.indexOf("if (!initReady");
  assert.ok(geoIndex >= 0 && loadingIndex > geoIndex, "geo fallback must take precedence once active");

  const provider = readFileSync(path.join(src, "components/providers/AppProvider.tsx"), "utf8");
  assert.match(provider, /new RealtimeClient\(\{ autoConnect: false \}\)/);
  assert.match(provider, /if \(insuranceApi\.lastBreinitGeoBlocked\)[\s\S]*?setGeoBlocked\(true\)/);
  assert.match(provider, /if \(!initReady \|\| geoBlocked \|\| isBlocked \|\| corsError\) \{\s*socket\.disconnect\(\);\s*return;\s*\}\s*socket\.connect\(\);/);
  assert.match(provider, /if \(!initReady \|\| geoBlocked \|\| isBlocked \|\| !userInfo\?\.uuid\) return;/);
  assert.match(provider, /if \(!hydrated \|\| !initReady \|\| geoBlocked \|\| isBlocked\) return;/);
});

test("client production config uses only the backend proxy Worker workers.dev host", () => {
  const wrangler = JSON.parse(readFileSync(path.join(root, "wrangler.jsonc"), "utf8"));
  const vars = wrangler.vars ?? {};
  for (const key of [
    "NEXT_PUBLIC_API_URL",
    "NEXT_PUBLIC_SOCKET_URL",
    "NEXT_PUBLIC_BACKEND_URL",
    "BACKEND_ORIGIN",
    "BACKEND_URL"
  ]) {
    assert.equal(
      vars[key],
      "https://bondata-gateway.tegaraowner.workers.dev",
      `${key} must target the backend proxy Worker`
    );
  }
  const values = Object.values(vars).join(" ");
  assert.equal(/https?:\/\/[A-Za-z0-9_-]+\.bondata\.cc/.test(values), false);
  assert.equal(values.includes("bondata.cc"), false);
});
