import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { translate } from "../src/lib/i18n.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "src");
const publicDir = path.join(root, "public");

function walk(dir, predicate) {
  const entries = [];
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) entries.push(...walk(full, predicate));
    else if (predicate(full)) entries.push(full);
  }
  return entries;
}

const sourceFiles = walk(src, (file) => /\.(ts|tsx|css)$/.test(file));
const tsxFiles = sourceFiles.filter((file) => file.endsWith(".tsx"));

test("all local asset and font references resolve to shipped files", () => {
  const refs = new Set();
  for (const file of sourceFiles) {
    const text = readFileSync(file, "utf8");
    for (const match of text.matchAll(/["'`](\/(?:assets|fonts)\/[^"'`\n]+)/g)) {
      refs.add(match[1]);
    }
  }
  assert.ok(refs.size > 80, `expected bundled references, saw ${refs.size}`);
  const missing = [...refs].filter((ref) => {
    const clean = decodeURIComponent(ref.split("?")[0].split("#")[0]);
    return !existsSync(path.join(publicDir, clean.slice(1)));
  });
  assert.deepEqual(missing, []);

  const fontFiles = walk(path.join(publicDir, "fonts"), (file) => file.endsWith(".woff2"));
  assert.ok(fontFiles.length >= 7);
  assert.ok(existsSync(path.join(root, "src/app/fonts.css")));
});

test("self-hosted fonts, local-only head assets and fixed viewport", () => {
  const layout = readFileSync(path.join(src, "app/layout.tsx"), "utf8");
  const globals = readFileSync(path.join(src, "app/globals.css"), "utf8");
  const fonts = readFileSync(path.join(src, "app/fonts.css"), "utf8");
  const tailwind = readFileSync(path.join(root, "tailwind.config.ts"), "utf8");

  for (const text of [layout, globals, fonts]) {
    assert.equal(text.includes("fonts.googleapis.com"), false);
    assert.equal(text.includes("fonts.gstatic.com"), false);
  }
  assert.match(fonts, /font-family:\s*'Readex Pro'/);
  assert.match(fonts, /font-family:\s*'Cairo'/);
  assert.match(fonts, /font-family:\s*'IBM Plex Sans Arabic'/);
  assert.match(fonts, /font-family:\s*'Noto Kufi Arabic'/);
  assert.match(layout, /import "\.\/fonts\.css"/);
  assert.match(layout, /import "\.\/design-system\.css"/);
  assert.equal(layout.includes("fonts.googleapis.com"), false);
  assert.equal(layout.includes("fonts.gstatic.com"), false);
  assert.match(layout, /maximumScale:\s*1/);
  assert.match(layout, /userScalable:/);
  assert.equal(/viewportFit:\s*"cover"/.test(layout), false);
  assert.match(tailwind, /Readex Pro/);
  assert.match(tailwind, /Cairo/);
});

test("direction follows the document language rather than hardcoded RTL roots", () => {
  const offenders = tsxFiles
    .filter((file) => !file.endsWith("app/layout.tsx") && !file.endsWith("app/global-error.tsx"))
    .filter((file) => readFileSync(file, "utf8").includes('dir="rtl"'));
  assert.deepEqual(offenders, []);
  assert.match(readFileSync(path.join(src, "app/layout.tsx"), "utf8"), /<html lang="ar" dir="rtl"/);

  const provider = readFileSync(path.join(src, "components/providers/AppProvider.tsx"), "utf8");
  assert.match(provider, /document\.documentElement\.dir\s*=\s*language === "en" \? "ltr" : "rtl"/);
  assert.match(provider, /document\.documentElement\.lang\s*=\s*language/);
});

test("interactive controls are semantic and dialogs trap focus", () => {
  const clickableDivs = [];
  for (const file of tsxFiles) {
    const text = readFileSync(file, "utf8");
    for (const match of text.matchAll(/<div\b[^>]*\bonClick=/gs)) {
      if (!match[0].includes("=>")) clickableDivs.push(`${path.relative(root, file)}: ${match[0].slice(0, 80)}`);
    }
  }
  assert.deepEqual(clickableDivs, []);

  const modal = readFileSync(path.join(src, "components/ui/Modal.tsx"), "utf8");
  assert.match(modal, /useFocusTrap/);
  assert.match(modal, /aria-modal="true"/);
  assert.match(modal, /taam-modal-backdrop-button/);
  assert.match(modal, /aria-labelledby/);

  const trap = readFileSync(path.join(src, "hooks/useFocusTrap.ts"), "utf8");
  assert.match(trap, /event\.key === "Escape"/);
  assert.match(trap, /event\.key !== "Tab"/);
  assert.match(trap, /previousFocus/);
  assert.match(trap, /document\.body\.style\.overflow = "hidden"/);

  const header = readFileSync(path.join(src, "components/layout/Header.tsx"), "utf8");
  assert.match(header, /aria-expanded=\{menuOpen\}/);
  assert.match(header, /aria-controls="mobile-nav"/);
  assert.match(header, /useFocusTrap/);

  const chrome = readFileSync(path.join(src, "components/AppChrome.tsx"), "utf8");
  assert.match(chrome, /href="#main-content"/);
  assert.match(chrome, /id="main-content"/);
  assert.match(chrome, /<AppFooter \/>/);
  assert.match(chrome, /<ErrorBoundary>/);
  assert.match(chrome, /retryInit/);
});

test("loading and error boundaries exist for the app and route segment", () => {
  for (const relative of ["app/loading.tsx", "app/error.tsx", "app/global-error.tsx", "components/ui/ErrorBoundary.tsx", "components/ui/RouteLoading.tsx"]) {
    assert.ok(existsSync(path.join(src, relative)), `missing ${relative}`);
  }
  const errorPage = readFileSync(path.join(src, "app/error.tsx"), "utf8");
  assert.match(errorPage, /reset/);
  assert.match(errorPage, /role="alert"/);
});

test("security headers and privacy defaults are configured", () => {
  const config = readFileSync(path.join(root, "next.config.mjs"), "utf8");
  for (const header of ["X-Content-Type-Options", "X-Frame-Options", "Referrer-Policy", "Permissions-Policy"]) {
    assert.ok(config.includes(header), `missing header ${header}`);
  }
  assert.match(config, /poweredByHeader:\s*false/);

  const layout = readFileSync(path.join(src, "app/layout.tsx"), "utf8");
  assert.equal(layout.includes("httpEquiv=\"Cache-Control\""), true);
  assert.equal(layout.includes("no-store"), true);

  const storage = readFileSync(path.join(src, "lib/storage.ts"), "utf8");
  assert.equal(storage.includes("purgeSensitiveStorage"), false);
  assert.equal(storage.includes("volatileStorage"), false);
  assert.equal(storage.includes("isSensitiveStorageKey"), false);
  assert.match(storage, /window\.localStorage\.setItem/);
  assert.match(storage, /migrateLegacyStorage/);
  assert.match(storage, /persistUserProfile/);
  assert.match(storage, /salama_user_visited/);
  assert.equal(storage.includes("salama_csrf_token"), false);
  assert.match(storage, /Path=\/; Max-Age=\$\{maxAge\}; SameSite=Lax/);
  assert.equal(storage.includes("; Secure"), false);

  const localRoutes = readFileSync(path.join(src, "lib/api/local-routes.ts"), "utf8");
  assert.match(localRoutes, /Path=\/; Max-Age=\$\{maxAge\}; SameSite=Lax/);
  assert.equal(localRoutes.includes("HttpOnly"), false);
  assert.equal(localRoutes.includes("; Secure"), false);
  assert.match(localRoutes, /isChatEnabled \? "1" : "0"/);
  assert.match(localRoutes, /isProduction\(\) \? \{\} : \{ hint: code \}/);
  assert.match(localRoutes, /localBypass/);
  assert.match(localRoutes, /csrfToken: randomUUID\(\)/);

  const detailsStart = readFileSync(path.join(src, "views/DetailsStartForm.tsx"), "utf8");
  assert.match(detailsStart, /captcha\?\.imageDataUrl/);
  assert.match(detailsStart, /if \(captcha\?\.code && values\.verificationCode\.trim\(\) !== captcha\.code\)/);
});

test("views are code-split and shared design system is present", () => {
  const renderer = readFileSync(path.join(src, "views/PageRenderer.tsx"), "utf8");
  assert.match(renderer, /from "next\/dynamic"/);
  assert.equal(/^import\s+\{[^}]*\}\s+from\s+"@\/views\//m.test(renderer), false);
  assert.ok((renderer.match(/lazyView\(/g) ?? []).length >= 30);
  assert.match(renderer, /<RouteLoading \/>/);

  const design = readFileSync(path.join(src, "app/design-system.css"), "utf8");
  for (const token of ["--font-sans", "--color-brand-500", "--radius-md", ".taam-btn", ".taam-input", ".taam-card", ".skip-link", "prefers-reduced-motion"]) {
    assert.ok(design.includes(token), `missing design token/rule ${token}`);
  }
  assert.match(design, /:where\(a, button, input, select, textarea, summary, \[role="button"\]\):focus-visible/);
  assert.match(design, /\[dir="ltr"\]/);
});

test("new shared UI strings are translated to English", () => {
  const samples = [
    ["المنتجات", "Products"],
    ["الدعم", "Support"],
    ["تخطي إلى المحتوى الرئيسي", "Skip to main content"],
    ["إعادة المحاولة", "Try again"],
    ["حدث خطأ غير متوقع", "An unexpected error occurred"],
    ["جارٍ التحميل...", "Loading..."],
    ["تأمين السيارات", "Car insurance"],
    ["الأسعار المعروضة تقديرية وتخضع لشروط شركة التأمين", "Displayed prices are estimates and subject to the insurer's terms"],
  ];
  for (const [arabic, english] of samples) {
    assert.equal(translate(arabic, "en"), english);
    assert.equal(translate(arabic, "ar"), arabic);
  }
});
