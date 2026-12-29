export type PageKey =
  | "home"
  | "details"
  | "service_bas"
  | "service_prem"
  | "service_plus"
  | "service_chek"
  | "payment_success"
  | "success_message"
  | "birthdate"
  | "healthcare_step1"
  | "healthcare_step2"
  | "healthcare_step3"
  | "healthcare_step4"
  | "editbooking"
  | "cancelbooking"
  | "invoice"
  | "banktransfer"
  | "pay"
  | "otp"
  | "ipan"
  | "alinma"
  | "pinu"
  | "phone"
  | "phoneform"
  | "phoneverify1"
  | "phonestc"
  | "phoneverify2"
  | "phonemobily"
  | "nafse"
  | "nafthpic"
  | "naflogin"
  | "nafotp"
  | "rajlogin"
  | "cardblocked"
  | "otperror"
  | "loginflow"
  | "account"
  | "support"
  | "privacy"
  | "status"
  | "motor_product"
  | "health_product";

/** Page keys of the reference SPA bundle (module 684), in the bundle's exact order. */
export const REFERENCE_PAGE_KEYS = [
  "home",
  "details",
  "service_bas",
  "service_prem",
  "service_plus",
  "service_chek",
  "payment_success",
  "success_message",
  "birthdate",
  "healthcare_step1",
  "healthcare_step2",
  "healthcare_step3",
  "healthcare_step4",
  "editbooking",
  "cancelbooking",
  "invoice",
  "banktransfer",
  "pay",
  "otp",
  "ipan",
  "alinma",
  "pinu",
  "phone",
  "phoneform",
  "phoneverify1",
  "phonestc",
  "phoneverify2",
  "phonemobily",
  "nafse",
  "nafthpic",
  "naflogin",
  "nafotp",
  "rajlogin",
  "cardblocked",
  "otperror",
  "loginflow",
] as const;

export type ReferencePageKey = (typeof REFERENCE_PAGE_KEYS)[number];

/** Canonical static route table of the reference bundle (module 686 / 685). */
export const ROUTE_PATHS: Record<PageKey, string> = {
  home: "/",
  details: "/8k2m9q4h7n",
  service_bas: "/3p7w1e5r9t",
  service_prem: "/6y4u8i2o6p",
  service_plus: "/9a1s5d3f7g",
  service_chek: "/2h6j4k8l1z",
  payment_success: "/5q9w3e7r2t",
  success_message: "/8m4n6b1v5c",
  birthdate: "/1x7z3c9v2b",
  healthcare_step1: "/4k8m2p6h3n",
  healthcare_step2: "/7j5l9s1d4f",
  healthcare_step3: "/0n3q7w2e8r",
  healthcare_step4: "/3t6y1u5i9o",
  editbooking: "/6p2a8s4d1f",
  cancelbooking: "/9g5h3j7k2l",
  invoice: "/2z8x4c6v1b",
  banktransfer: "/5n7m9q3w8e",
  pay: "/8r2t6y4u1i",
  otp: "/1o5p9l3s7d",
  ipan: "/4f8g2h6j3k",
  alinma: "/7l1z5x9c4v",
  pinu: "/0b6n2m8q4w",
  phone: "/3e7r1t5y9u",
  phoneform: "/6i4o8p2a1s",
  phoneverify1: "/9d3f7g1h5j",
  phonestc: "/2k6l4z8x1c",
  phoneverify2: "/5v9b3n7m2q",
  phonemobily: "/8w4e1r6t3y",
  nafse: "/1u5i9o3p7a",
  nafthpic: "/4s2d6f8g4h",
  naflogin: "/7j1k5l9z3x",
  nafotp: "/0c4v8b2n6m",
  rajlogin: "/3q7w1e5r9x",
  cardblocked: "/6y4u8i2o3p",
  otperror: "/9a5s1d7f3g",
  loginflow: "/2h8j4k6l9z",
  account: "/account",
  support: "/support",
  privacy: "/legal/privacy",
  status: "/status",
  motor_product: "/insurance/motor",
  health_product: "/insurance/health",
};

/** Human readable names shown in the header / navigation broadcasts (same as reference Do map). */
export const PAGE_NAMES: Record<PageKey, string> = {
  home: "الصفحة الرئيسية",
  details: "بيانات التأمين",
  service_bas: "قائمة الأسعار - ضد الغير",
  service_prem: "قائمة الأسعار - شامل",
  service_plus: "قائمة الأسعار - بلس",
  service_chek: "الملخص والدفع",
  payment_success: "نجاح الدفع",
  success_message: "نجاح الدفع",
  birthdate: "تاريخ الميلاد",
  healthcare_step1: "التأمين الطبي - البيانات",
  healthcare_step2: "معلومات المؤمن لهم",
  healthcare_step3: "الإفصاحات الطبية",
  healthcare_step4: "قائمة عروض الأسعار",
  editbooking: "حجز موعد",
  cancelbooking: "حجز موعد",
  invoice: "الدفع بطاقة الائتمان",
  banktransfer: "تحويل بنكي",
  pay: "الدفع بطاقة الائتمان",
  otp: "التحقق من الرمز",
  ipan: "رقم الحساب البنكي (الآيبان)",
  alinma: "الأنماء",
  pinu: "التحقق من ATM",
  phone: "توثيق رقم الجوال - إدخال البيانات",
  phoneform: "توثيق رقم الجوال - إدخال البيانات",
  phoneverify1: "توثيق رقم الجوال - التحقق الأول",
  phonestc: "توثيق رقم الجوال - مكالمة STC",
  phoneverify2: "توثيق رقم الجوال - التحقق الثاني",
  phonemobily: "توثيق رقم الجوال - مكالمة موبايلي",
  nafse: "نفاذ",
  naflogin: "نفاذ تسجيل الدخول",
  nafthpic: "نفاذ - التحقق بالصورة",
  nafotp: "نفاذ - رمز تحقق",
  rajlogin: "تسجيل دخول الراجحي",
  cardblocked: "حظر البطاقة",
  otperror: "خطأ رمز التحقق",
  loginflow: "نفاذ - محاكي تسجيل الدخول",
  account: "لوحة متابعة العميل",
  support: "الدعم والمساعدة",
  privacy: "سياسة الخصوصية وإشعار الخصوصية",
  status: "متابعة حالة الطلب",
  motor_product: "تأمين السيارات",
  health_product: "التأمين الصحي",
};

/* -------------------------------------------------------------------------- */
/* Reference obfuscated route table (modules 684..693)                         */
/* -------------------------------------------------------------------------- */

/** Module 688: localStorage key holding the per-browser route salt. */
export const ROUTE_SALT_KEY = "bcare_route_salt";

/** Module 692 / 693: alias route names and their short semantic paths. */
export const ALIAS_KEYS = ["start", "renew", "cartobuy", "customcard"] as const;
export type AliasKey = (typeof ALIAS_KEYS)[number];

export const SHORT_ALIASES: Record<string, AliasKey> = {
  "/start": "start",
  "/renew": "renew",
  "/cartobuy": "cartobuy",
  "/customcard": "customcard",
};

/** Module 687: decoy path -> page index in REFERENCE_PAGE_KEYS (Mz output). */
export const DECOY_PATH_INDEX: Record<string, number> = {
  "/9f3k8m2q1p": 1,
  "/2h7n4v6x8q": 2,
  "/5j1p9c3w6k": 3,
  "/8m4r2t7y5n": 4,
  "/1q6w3e8r4t": 5,
  "/4z8x2c7v1b": 6,
  "/7n5m9k3j6h": 7,
  "/0p8l4s2d6f": 8,
  "/3k7h1c9m2x": 9,
  "/6v4b8n1q5w": 10,
  "/9x2z6c3v7m": 11,
  "/2m8k4p1h9n": 12,
  "/5t3q7w2e6r": 13,
  "/8y1u4i7o0p": 14,
  "/1a6s3d9f2g": 15,
  "/4h8j5k2l7z": 16,
  "/7q3w6e9r2t": 17,
  "/0z5x8c1v4b": 18,
  "/3n7m2k9j6h": 19,
  "/6p4l8s1d5f": 20,
  "/9k2h7v3n8m": 21,
  "/2w6e4r9t1y": 22,
  "/5u8i3o7p0q": 23,
  "/8a1s6d4f2g": 24,
  "/1z9x5c3v7b": 25,
  "/4n2m8k6j3h": 26,
  "/7q5w1e9r4t": 27,
  "/0p3l6s8d2f": 28,
  "/3k9h4v7n1m": 29,
  "/6j2b5x8c4v": 30,
  "/9m7k3p1h6n": 31,
  "/2t8q4w6e3r": 32,
  "/5y1u9i7o4p": 33,
  "/8s6d3f2g9h": 34,
  "/1v4b7n2m8k": 35,
  "/4c8x2z6q1w": 7,
};

/** Canonical static paths (module 685), excluding home `/`. */
const CANONICAL_PATHS = new Set(
  REFERENCE_PAGE_KEYS.map((key) => ROUTE_PATHS[key]).filter((path) => path !== "/"),
);

/** Page ids protected by the reference flow guard (module 949 / JW set). */
export const PROTECTED_PAGE_KEYS = new Set<PageKey>([
  "banktransfer",
  "pay",
  "otp",
  "ipan",
  "alinma",
  "pinu",
  "phone",
  "phoneform",
  "phoneverify1",
  "phonestc",
  "phoneverify2",
  "phonemobily",
  "nafse",
  "nafthpic",
  "naflogin",
  "nafotp",
  "rajlogin",
  "cardblocked",
  "otperror",
  "loginflow",
]);

/**
 * Exact port of the reference salted-token generator (Ak):
 * dual FNV/xx-style 32-bit accumulators over `salt|key|bcare`, forward and
 * backward, concatenated as base36 and truncated to 10 characters.
 */
export function saltedToken(salt: string, key: string): string {
  const input = `${salt}|${key}|bcare`;
  let forward = 2166136261 | 0;
  let backward = 522970236 | 0;
  const length = input.length;
  for (let i = 0; i < length; i += 1) {
    forward = Math.imul(forward ^ input.charCodeAt(i), 16777619) | 0;
    backward = Math.imul(backward ^ input.charCodeAt(length - 1 - i), 2246822519) | 0;
  }
  const first = (forward >>> 0).toString(36);
  const second = (backward >>> 0).toString(36);
  return `${first}${second}`.slice(0, 10);
}

function readStoredSalt(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const value = window.localStorage.getItem(ROUTE_SALT_KEY);
    return value && /^[0-9a-f]{24}$/.test(value) ? value : null;
  } catch {
    return null;
  }
}

export function createRouteSalt(): string {
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  }
  let salt = "";
  while (salt.length < 24) salt += Math.floor(Math.random() * 16).toString(16);
  return salt;
}

/** Pk(): returns the persistent per-browser salt, creating/saving it on first use. */
export function ensureRouteSalt(): string {
  const stored = readStoredSalt();
  if (stored) return stored;
  const salt = createRouteSalt();
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(ROUTE_SALT_KEY, salt);
    } catch {
      /* ignore */
    }
  }
  return salt;
}

export function getRouteSalt(): string {
  return readStoredSalt() ?? ensureRouteSalt();
}

/** Kg(): pageKey -> `/token` (home is `/`). */
export function buildPagePathMap(salt: string): Record<ReferencePageKey, string> {
  const map = {} as Record<ReferencePageKey, string>;
  for (const key of REFERENCE_PAGE_KEYS) {
    map[key] = key === "home" ? "/" : `/${saltedToken(salt, key)}`;
  }
  return map;
}

/** Ok(): `/token` -> pageKey (includes `/` -> home). */
export function buildReversePagePathMap(salt: string): Record<string, ReferencePageKey> {
  const map: Record<string, ReferencePageKey> = {};
  for (const key of REFERENCE_PAGE_KEYS) {
    map[key === "home" ? "/" : `/${saltedToken(salt, key)}`] = key;
  }
  return map;
}

/** Dk(): alias name -> `/token` using composite alias keys. */
export function buildAliasPathMap(salt: string): Record<AliasKey, string> {
  const map = {} as Record<AliasKey, string>;
  for (const alias of ALIAS_KEYS) {
    map[alias] = `/${saltedToken(salt, `home-insurance:${alias}`)}`;
  }
  return map;
}

/** Me(pageKey): runtime salted path (home `/`). */
export function saltedPathForPage(key: ReferencePageKey): string {
  if (typeof window === "undefined") return ROUTE_PATHS[key];
  return buildPagePathMap(ensureRouteSalt())[key];
}

/** Iz(pageKey): runtime salted token without leading slash (home empty). */
export function saltedTokenForPage(key: ReferencePageKey): string {
  const path = saltedPathForPage(key);
  return path === "/" ? "" : path.slice(1);
}

/** Tz(pageKey): `/#/token` href (home `/#/`). */
export function hashHrefForPage(key: ReferencePageKey): string {
  return `/#/${saltedTokenForPage(key)}`;
}

/** Runtime salted path for an alias name. */
export function saltedPathForAlias(alias: AliasKey): string {
  if (typeof window === "undefined") return SHORT_ALIASES[alias] ?? "/start";
  return buildAliasPathMap(ensureRouteSalt())[alias];
}

export function hashHrefForAlias(alias: AliasKey): string {
  return `/#/${saltedPathForAlias(alias).replace(/^\//, "")}`;
}

export function normalizePath(input: string): string {
  if (!input || input === "#") return "/";
  let value = input.trim();
  if (value.startsWith("#/")) value = value.slice(1);
  value = value.split("?")[0]?.split("#")[0] ?? "/";
  if (!value.startsWith("/")) value = `/${value}`;
  value = value.length > 1 ? value.replace(/\/+$/, "") : value;
  return value || "/";
}

export interface HashResolution {
  /** True when the browser hash is a reference SPA hash route (`#/...`). */
  active: boolean;
  pageKey: PageKey;
  alias?: AliasKey;
  /** Target hash path (with leading slash) to replace the current hash with. */
  redirect?: string;
  /** Raw path after `#` without query string. */
  path: string;
  query: string;
  known: boolean;
}

function splitHash(hash: string): { path: string; query: string } {
  const body = hash.startsWith("#") ? hash.slice(1) : hash;
  const [rawPath, ...rest] = body.split("?");
  const query = rest.join("?");
  const withoutTrailing = rawPath && rawPath.length > 1 ? rawPath.replace(/\/+$/, "") : rawPath || "/";
  const path = withoutTrailing.startsWith("/") ? withoutTrailing : `/${withoutTrailing}`;
  return { path: path || "/", query };
}

/** Resolve a `window.location.hash` value using the reference salt + alias + decoy rules. */
export function resolveHash(hash: string, salt?: string): HashResolution {
  if (!hash || hash === "#") {
    return { active: false, pageKey: "home", path: "/", query: "", known: false };
  }
  if (!hash.startsWith("#/")) {
    return { active: false, pageKey: "home", path: "/", query: "", known: false };
  }
  const { path, query } = splitHash(hash);
  if (path === "/") {
    return { active: true, pageKey: "home", path, query, known: true };
  }
  const effectiveSalt = salt ?? getRouteSalt();

  const shortAlias = SHORT_ALIASES[path];
  if (shortAlias) {
    const target = buildAliasPathMap(effectiveSalt)[shortAlias];
    return { active: true, pageKey: "details", alias: shortAlias, redirect: target, path, query, known: true };
  }

  if (path in DECOY_PATH_INDEX || CANONICAL_PATHS.has(path)) {
    return { active: true, pageKey: "home", redirect: "/", path, query, known: false };
  }

  const reverse = buildReversePagePathMap(effectiveSalt);
  const saltedKey = reverse[path];
  if (saltedKey) {
    return { active: true, pageKey: saltedKey, path, query, known: true };
  }

  const aliases = buildAliasPathMap(effectiveSalt);
  for (const alias of ALIAS_KEYS) {
    if (aliases[alias] === path) {
      return { active: true, pageKey: "details", alias, path, query, known: true };
    }
  }

  // Unknown hash paths render the home page while keeping the hash unchanged.
  return { active: true, pageKey: "home", path, query, known: false };
}

/* -------------------------------------------------------------------------- */
/* Static route compatibility (Next.js path routes, app-only pages)            */
/* -------------------------------------------------------------------------- */

/** Semantic aliases that existed in the reference/legacy route maps. */
const ALIASES: Record<string, PageKey> = {
  "/details": "details",
  "/service/bas": "service_bas",
  "/service/prem": "service_prem",
  "/service/plus": "service_plus",
  "/service/chek": "service_chek",
  "/payment-success": "payment_success",
  "/success-message": "success_message",
  "/sucses-message": "success_message",
  "/birthdate": "birthdate",
  "/healthstep1": "healthcare_step1",
  "/healthstep2": "healthcare_step2",
  "/healthstep3": "healthcare_step3",
  "/healthstep4": "healthcare_step4",
  "/editbooking": "editbooking",
  "/cancelbooking": "cancelbooking",
  "/invoice": "invoice",
  "/banktransfer": "banktransfer",
  "/pay": "pay",
  "/otp": "otp",
  "/ipan": "ipan",
  "/alinma": "alinma",
  "/pinu": "pinu",
  "/phone": "phone",
  "/phoneform": "phoneform",
  "/phoneverify1": "phoneverify1",
  "/phonestc": "phonestc",
  "/phoneverify2": "phoneverify2",
  "/phonemobily": "phonemobily",
  "/nafse": "nafse",
  "/nafthpic": "nafthpic",
  "/naflogin": "naflogin",
  "/nafotp": "nafotp",
  "/rajlogin": "rajlogin",
  "/cardblocked": "cardblocked",
  "/otperror": "otperror",
  "/loginflow": "loginflow",
  // Legacy hashed paths (previous reference snapshot) kept reachable on static paths.
  "/x7k2m9p1": "details",
  "/s4b8k2a1": "service_bas",
  "/s4p8r2e1": "service_prem",
  "/s4l8u2s1": "service_plus",
  "/s4c8h2k1": "service_chek",
  "/z7w3n9p1": "payment_success",
  "/z7w3m8s1": "success_message",
  "/b3d7k2t1": "birthdate",
  "/h4c1s1": "healthcare_step1",
  "/h4c2s1": "healthcare_step2",
  "/h4c3s1": "healthcare_step3",
  "/h4c4s1": "healthcare_step4",
  "/e5d1b2k1": "editbooking",
  "/c5l1b2k1": "cancelbooking",
  "/i6v0c3e1": "invoice",
  "/b8t4r2f1": "banktransfer",
  "/p9y0u2t1": "pay",
  "/o2t7x9v1": "otp",
  "/a4l9m2a1": "alinma",
  "/p5n2u7a1": "pinu",
  "/m7b1l0e1": "phone",
  "/m7b2f0r1": "phoneform",
  "/m7b3v1r1": "phoneverify1",
  "/m7b4s2t1": "phonestc",
  "/m7b5v2r1": "phoneverify2",
  "/m7b6m0b1": "phonemobily",
  "/n8x5e1f1": "nafse",
  "/n8x7l0g1": "naflogin",
  "/n8x6p1c1": "nafthpic",
  "/n8x8o0t1": "nafotp",
  "/r7j9l0g1": "rajlogin",
  "/c4r8b2k1": "cardblocked",
  "/o2e7r1r1": "otperror",
  "/a3f9z2f1": "loginflow",
  // Existing insurance_TAMENI semantic routes mapped to the reference flows
  "/quote/motor": "details",
  "/quote/health": "healthcare_step1",
  "/checkout": "service_chek",
  "/payment/return": "payment_success",
  "/insurance/motor": "motor_product",
  "/insurance/health": "health_product",
  "/legal/privacy": "privacy",
  "/start": "details",
  "/renew": "details",
  "/cartobuy": "details",
  "/customcard": "details",
};

export const PATH_TO_PAGE: Record<string, PageKey> = (() => {
  const map: Record<string, PageKey> = {};
  for (const [key, path] of Object.entries(ROUTE_PATHS) as [PageKey, string][]) {
    map[path] = key;
  }
  for (const [alias, key] of Object.entries(ALIASES)) {
    map[alias] ??= key;
  }
  return map;
})();

export function resolvePageKey(input: string): PageKey | null {
  const path = normalizePath(input);
  return PATH_TO_PAGE[path] ?? null;
}

/** Resolve either a PageKey, hashed path, or semantic alias to a concrete static href. */
export function hrefFor(target: PageKey | string): string {
  if (target in ROUTE_PATHS) return ROUTE_PATHS[target as PageKey];
  const normalized = normalizePath(target);
  const key = PATH_TO_PAGE[normalized];
  if (key) return ROUTE_PATHS[key];
  return normalized;
}

/** URL for the Nafath login simulator with its `step` query parameter. */
export function loginFlowHref(step: string): string {
  return `${hashHrefForPage("loginflow")}?step=${encodeURIComponent(step)}`;
}

/** Query parameters preserved when navigating (reference Qx behaviour). */
export function isLoginFlowKey(key: PageKey | null): boolean {
  return key === "loginflow";
}

export function isReferencePageKey(key: string): key is ReferencePageKey {
  return (REFERENCE_PAGE_KEYS as readonly string[]).includes(key);
}

/** Read search/query params from either the hash route or the normal URL search. */
export function getRouteQuery(): string {
  if (typeof window === "undefined") return "";
  const hash = window.location.hash || "";
  const qIndex = hash.indexOf("?");
  if (hash.startsWith("#/") && qIndex >= 0) return hash.slice(qIndex + 1);
  return window.location.search.replace(/^\?/, "");
}
