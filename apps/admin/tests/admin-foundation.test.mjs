import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { ADMIN_ROLES, ROLE_PERMISSIONS, permissionsFor, hasPermission } from "../src/lib/permissions.ts";
import { ADMIN_TRANSLATIONS, adminDir, adminLocale, translateAdmin } from "../src/lib/i18n.ts";
import {
  ADMIN_STORAGE_KEYS,
  cacheBankTransferDetails,
  cacheChatPremadeMessages,
  cacheFormBlocklistEnabled,
  clearAdminToken,
  migrateAdminLegacyStorage,
  readAdminToken,
  readBankTransferDetails,
  readCardsPrintView,
  readChatPremadeMessages,
  readFormBlocklistEnabled,
  writeAdminToken,
  writeCardsPrintView,
} from "../src/lib/adminStorage.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const adminRoot = path.resolve(here, "..");
const repoRoot = path.resolve(adminRoot, "..", "..");
const srcRoot = path.join(adminRoot, "src");

function sourceFiles(dir = srcRoot, suffix = ".tsx") {
  const output = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) output.push(...sourceFiles(full, suffix));
    else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) output.push(full);
  }
  return output;
}

function read(relative) {
  return fs.readFileSync(path.join(adminRoot, relative), "utf8");
}

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
    dump() {
      return Object.fromEntries(map.entries());
    },
  };
}

test("admin RBAC mirror is identical to the server permissions matrix", () => {
  const server = fs.readFileSync(path.join(repoRoot, "apps/server/src/admin/admin.permissions.ts"), "utf8");
  for (const role of ADMIN_ROLES) {
    const block = server.match(new RegExp(`${role}:\\s*\\[([\\s\\S]*?)\\]`));
    assert.ok(block, `server role missing: ${role}`);
    const expected = [...block[1].matchAll(/"([^"]+)"/g)].map((match) => match[1]).sort();
    assert.deepEqual([...permissionsFor(role)].sort(), expected);
    assert.deepEqual([...ROLE_PERMISSIONS[role]].sort(), expected);
  }
  assert.equal(hasPermission("SUPERADMIN", "admins:manage"), true);
  assert.equal(hasPermission("OPS_MANAGER", "admins:manage"), false);
  assert.equal(hasPermission("SUPPORT", "chat:write"), true);
  assert.equal(hasPermission("AUDITOR", "leads:write"), false);
  assert.equal(hasPermission("VIEWER", "settings:read"), false);
});

test("every admin route is lazy, permission-wrapped and preserves legacy paths", () => {
  const app = read("src/App.tsx");
  const routes = [
    "/dashboard",
    "/visitors",
    "/forms",
    "/leads",
    "/leads/:id",
    "/archive",
    "/cards-print",
    "/sp",
    "/payments",
    "/verifications",
    "/chat",
    "/admins",
    "/ops",
    "/audit",
    "/settings",
  ];
  for (const route of routes) assert.ok(app.includes(`path="${route}"`), `missing route ${route}`);
  assert.ok(app.includes('path="/admin"'));
  assert.ok(app.includes("<RequireAuth"));
  assert.ok(app.includes("<RequirePermission"));
  assert.ok(app.includes("lazyPage("));
  const shell = read("src/components/AdminShell.tsx");
  for (const label of ["الزوار (", "البطاقات (", "الأرشيف"]) {
    assert.ok(shell.includes(label), `missing reference tab ${label}`);
  }
});

test("admin UI uses semantic controls, accessible dialogs and no hardcoded RTL", () => {
  for (const file of sourceFiles()) {
    const text = fs.readFileSync(file, "utf8");
    const relative = path.relative(adminRoot, file);
    assert.equal(text.includes('dir="rtl"'), false, `hardcoded rtl in ${relative}`);
    assert.equal(/<div[^>]*onClick=/.test(text), false, `clickable div in ${relative}`);
    assert.equal(text.includes("window.confirm"), false, `window.confirm in ${relative}`);
    assert.equal(text.includes("dangerouslySetInnerHTML"), false, `dangerous html in ${relative}`);
  }
  const ui = read("src/components/AdminUI.tsx");
  for (const token of ['role="dialog"', 'aria-modal="true"', "aria-labelledby", "useFocusTrap", "admin-backdrop-button", "ConfirmDialog", "AdminDrawer"]) {
    assert.ok(ui.includes(token), `AdminUI missing ${token}`);
  }
  const hook = read("src/hooks/useFocusTrap.ts");
  for (const token of ['event.key !== "Tab"', 'event.key === "Escape"', "previousFocus", "overflow"]) {
    assert.ok(hook.includes(token), `useFocusTrap missing ${token}`);
  }
  const login = read("src/pages/LoginPage.tsx");
  assert.ok(login.includes("useAdminI18n"));
  assert.ok(login.includes('searchParams.get("expired") === "1"'));
  assert.ok(login.includes("autoComplete"));
});

test("admin reference shell loads reference fonts and all referenced assets exist", () => {
  const index = read("index.html");
  assert.match(index, /https:\/\/fonts\.googleapis\.com\/css2\?family=Readex\+Pro/);
  assert.match(index, /<script type="module" crossorigin src="\/assets\/index-B4oqRzqd\.js"><\/script>/);
  assert.match(index, /<link rel="stylesheet" crossorigin href="\/assets\/index-BnZPYbDX\.css">/);
  assert.equal(index.includes("fonts.css"), false);
  assert.equal(index.includes("reference-origin.js"), false);
  const assetRefs = new Set();
  for (const file of [...sourceFiles(), path.join(adminRoot, "index.html")]) {
    const text = fs.readFileSync(file, "utf8");
    for (const match of text.matchAll(/\/assets\/[A-Za-z0-9._-]+/g)) assetRefs.add(match[0]);
  }
  for (const asset of assetRefs) {
    const target = path.join(adminRoot, "public", asset.replace(/^\//, ""));
    assert.ok(fs.existsSync(target), `missing asset ${asset}`);
  }
  for (const asset of ["motor_bg_ar.png", "smecover.png", "sa.svg", "madaa-BuWw8utV.png", "visaa-ChDn8RQp.png"]) {
    assert.ok(fs.statSync(path.join(adminRoot, "public", "assets", asset)).size > 100);
  }
  assert.ok(fs.existsSync(path.join(adminRoot, "public", "assets", "manifest.json")));
});

test("admin raw data display does not redact, mask or truncate stored fields", () => {
  const card = read("src/components/FormDataCard.tsx");
  assert.equal(card.includes("safeRawValue"), false);
  assert.equal(card.includes(".slice("), false);
  assert.ok(card.includes("JSON.stringify(rawSource, null, 2)"));
  assert.ok(card.includes("record.clientUuid"));
  assert.ok(card.includes("<ObjectFields value={value} depth={2} />"));
  assert.equal(card.includes("Object.fromEntries(Object.entries(value).filter"), false);
  const schemas = read("src/lib/formSchemas.ts");
  assert.equal(/sanitize|redact|maskCardNumber|cardLast4|credentialsRedacted/.test(schemas), false);
  for (const file of sourceFiles().filter((file) => file.endsWith(".tsx"))) {
    const text = fs.readFileSync(file, "utf8");
    const relative = path.relative(adminRoot, file);
    assert.equal(text.includes("truncate"), false, `truncation class in ${relative}`);
    assert.equal(text.includes("••"), false, `masked bullets in ${relative}`);
    assert.equal(/(?:\.id|clientUuid|visitorId|targetId)\.slice\(/.test(text), false, `ID slice in ${relative}`);
  }
  const formsSchemasTest = read("src/lib/formSchemas.ts");
  assert.ok(formsSchemasTest.includes('maskedMobile: "الجوال (maskedMobile)"'));
  assert.equal(formsSchemasTest.includes("cardLast4"), false);
});

test("admin reference browser storage keys, schemas and legacy migration match", () => {
  const previousWindow = globalThis.window;
  const localStorage = createMemoryStorage({
    adminLanguage: "en",
    quickReplies: JSON.stringify(["قديم"]),
    form_blocklist_enabled: "true",
    legacy_keep: "kept",
  });
  globalThis.window = {
    localStorage,
    dispatchEvent() {},
  };
  try {
    const migration = migrateAdminLegacyStorage();
    const after = localStorage.dump();
    assert.equal(after.appLanguage, "en");
    assert.equal(after.chat_premade_messages, JSON.stringify(["قديم"]));
    assert.equal(after.form_blocklist_enabled, "1");
    assert.equal(after.adminLanguage, "en");
    assert.equal(after.quickReplies, JSON.stringify(["قديم"]));
    assert.equal(after.legacy_keep, "kept");
    assert.ok(migration.copiedKeys.includes("adminLanguage->appLanguage"));
    assert.ok(migration.copiedKeys.includes("quickReplies->chat_premade_messages"));
    assert.ok(migration.preservedKeys >= 4);

    writeAdminToken("token-1");
    assert.equal(localStorage.getItem("admin_token"), "token-1");
    assert.equal(readAdminToken(), "token-1");
    clearAdminToken();
    assert.equal(readAdminToken(), null);

    cacheBankTransferDetails({ bankName: "البنك", accountName: "اسم", iban: "SA00", accountNumber: "1", swiftCode: "SW" });
    assert.equal(localStorage.getItem("bankTransferDetails"), JSON.stringify({ bankName: "البنك", accountName: "اسم", iban: "SA00", accountNumber: "1", swiftCode: "SW" }));
    assert.equal(readBankTransferDetails({}).iban, "SA00");

    cacheFormBlocklistEnabled(true);
    assert.equal(localStorage.getItem("form_blocklist_enabled"), "1");
    assert.equal(readFormBlocklistEnabled(), true);
    cacheFormBlocklistEnabled(false);
    assert.equal(localStorage.getItem("form_blocklist_enabled"), "0");
    assert.equal(readFormBlocklistEnabled(), false);

    cacheChatPremadeMessages(["رد 1", "رد 2"]);
    assert.equal(localStorage.getItem("chat_premade_messages"), JSON.stringify(["رد 1", "رد 2"]));
    assert.deepEqual(readChatPremadeMessages(), ["رد 1", "رد 2"]);

    assert.equal(readCardsPrintView(), "grid");
    writeCardsPrintView("table");
    assert.equal(localStorage.getItem("admin_cards_print_view"), "table");
    assert.equal(readCardsPrintView(), "table");
    assert.equal(ADMIN_STORAGE_KEYS.language, "appLanguage");
    assert.equal(ADMIN_STORAGE_KEYS.formBlocklistEnabled, "form_blocklist_enabled");
  } finally {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  }

  for (const file of sourceFiles()) {
    const text = fs.readFileSync(file, "utf8");
    const relative = path.relative(adminRoot, file);
    assert.equal(text.includes("indexedDB"), false, `IndexedDB in ${relative}`);
    assert.equal(text.includes("sessionStorage"), false, `admin sessionStorage in ${relative}`);
  }
  const auth = read("src/context/AuthContext.tsx");
  assert.ok(auth.includes("writeAdminToken(data.csrfToken)"));
  assert.ok(auth.includes("writeAdminToken(null)"));
  assert.ok(auth.includes("ADMIN_STORAGE_KEYS.adminToken"));
  const language = read("src/context/LanguageContext.tsx");
  assert.ok(language.includes('STORAGE_KEY = "appLanguage"'));
  assert.ok(language.includes('LEGACY_STORAGE_KEY = "adminLanguage"'));
  const settings = read("src/pages/SettingsPage.tsx");
  assert.ok(settings.includes("cacheBankTransferDetails"));
  assert.ok(settings.includes("cacheFormBlocklistEnabled"));
  assert.ok(settings.includes("cacheChatPremadeMessages"));
  const chat = read("src/pages/ChatPage.tsx");
  assert.ok(chat.includes("readChatPremadeMessages"));
  const shell = read("src/components/AdminShell.tsx");
  assert.ok(shell.includes("cacheChatPremadeMessages"));
  const cardsPrint = read("src/pages/CardsPrintPage.tsx");
  assert.ok(cardsPrint.includes("readCardsPrintView"));
  assert.ok(cardsPrint.includes("writeCardsPrintView"));
});

test("admin i18n dictionary translates every used literal key without duplicates", () => {
  const dictionarySource = read("src/lib/i18n.ts");
  const rawKeys = [...dictionarySource.matchAll(/^\s*"((?:[^"\\]|\\.)+)":/gm)].map((match) => JSON.parse(`"${match[1]}"`));
  assert.equal(new Set(rawKeys).size, rawKeys.length, "duplicate translation keys");
  const used = new Set();
  for (const file of sourceFiles()) {
    const text = fs.readFileSync(file, "utf8");
    for (const match of text.matchAll(/\bt\(\s*"((?:[^"\\]|\\.)+)"/g)) used.add(JSON.parse(`"${match[1]}"`));
  }
  for (const key of used) assert.ok(Object.prototype.hasOwnProperty.call(ADMIN_TRANSLATIONS, key), `missing translation: ${key}`);
  assert.equal(translateAdmin("الإعدادات", "en"), "Settings");
  assert.equal(translateAdmin("الإعدادات", "ar"), "الإعدادات");
  assert.equal(adminDir("ar"), "rtl");
  assert.equal(adminDir("en"), "ltr");
  assert.equal(adminLocale("en"), "en-US");
  assert.match(adminLocale("ar"), /^ar-SA/);
  assert.ok(Object.keys(ADMIN_TRANSLATIONS).length > 350);
});
