/**
 * Payment card design system mirrored from the reference admin dashboard.
 *
 * The bank palettes, logo treatments, card geometry and typography are copied
 * from the reference dashboard's credit-card renderer so cards created in the
 * customer flow look identical to cards shown/printed in the dashboard.
 */

export type CardBrand = "VISA" | "MASTERCARD" | "MADA" | "";

export interface BankCardTheme {
  id: string;
  image: string;
  bg: string;
  bgSecondary?: string;
}

/** Full reference MADA BIN list used by the dashboard's brand resolver. */
export const MADA_BINS: readonly string[] = [
  "403024",
  "406136",
  "406996",
  "407520",
  "409201",
  "410621",
  "410685",
  "410834",
  "412565",
  "417633",
  "419593",
  "420132",
  "421141",
  "422817",
  "422818",
  "422819",
  "428331",
  "428671",
  "428672",
  "428673",
  "431361",
  "432328",
  "434107",
  "439954",
  "440533",
  "440647",
  "440795",
  "442463",
  "445564",
  "446393",
  "446404",
  "446672",
  "455036",
  "455708",
  "457865",
  "457997",
  "458456",
  "462220",
  "468540",
  "468541",
  "468542",
  "468543",
  "474491",
  "483010",
  "483011",
  "483012",
  "484783",
  "486094",
  "486095",
  "486096",
  "489318",
  "489319",
  "492464",
  "504300",
  "513213",
  "515079",
  "516138",
  "520058",
  "521076",
  "524130",
  "524514",
  "524940",
  "529415",
  "529741",
  "530060",
  "531196",
  "535825",
  "535989",
  "536023",
  "537767",
  "543085",
  "543357",
  "549760",
  "554180",
  "555610",
  "558563",
  "588845",
  "588848",
  "588850",
  "604906",
  "636120",
  "968201",
  "968202",
  "968203",
  "968204",
  "968205",
  "968206",
  "968207",
  "968208",
  "968209",
  "968211",
  "968212",
  "22337902",
  "22337986",
  "40177800",
  "40545400",
  "40719700",
  "40728100",
  "40739500",
  "42222200",
  "44661731",
  "44661833",
  "45488707",
  "45488713",
  "45488725",
  "45488726",
  "45488727",
  "45488729",
  "45501701",
  "45501703",
  "49098000",
  "49098001",
  "52166100",
  "53973776",
  "22402030"
];

export const CARD_BRAND_ASSETS: Record<Exclude<CardBrand, "">, string> = {
  MADA: "/assets/madaa-BuWw8utV.png",
  VISA: "/assets/visaa-ChDn8RQp.png",
  MASTERCARD: "/assets/MASTERCARD-c-cbvoz1.png"
};

/**
 * Reference dashboard bank themes (same keys/colors/logo styling). Logos use
 * local first-party copies under /assets/bks so cards render identically
 * offline and in production.
 */
const BANK_CARD_THEME_LIST: ReadonlyArray<BankCardTheme> = [
  {
    id: "snb",
    image: "/assets/bks/Saudi_National_Bank_Logo.svg.png",
    bg: "#ebf3e6",
    bgSecondary: "#ddeff3"
  },
  {
    id: "al-rajhi",
    image: "/assets/bks/rajhi.png",
    bg: "#f0f3fc",
    bgSecondary: "#e3e9f7"
  },
  {
    id: "riyad",
    image: "/assets/bks/RIYADBANK.jpg",
    bg: "#ebf3e6",
    bgSecondary: "#ddeff3"
  },
  {
    id: "alinma",
    image: "/assets/bks/Alinma_Bank_Logo.svg",
    bg: "#ebf3e6",
    bgSecondary: "#ddeff3"
  },
  {
    id: "al-jazira",
    image: "/assets/bks/BANK_AL_JAZIRA.jpg",
    bg: "#ebf3e6",
    bgSecondary: "#ddeff3"
  },
  {
    id: "sabb",
    image: "/assets/bks/awwal.png",
    bg: "#ebf3e6",
    bgSecondary: "#ddeff3"
  },
  {
    id: "arab-national",
    image: "/assets/bks/Arab_National_Bank_Logo-Dg1yf-uZ.png",
    bg: "#80a8c8",
    bgSecondary: "#ddeff3"
  },
  {
    id: "d360",
    image: "",
    bg: "#e68674",
    bgSecondary: "#e1a093"
  },
  {
    id: "bsf",
    image: "/assets/bks/banque-saudi-fransi-BvEyk91o.png",
    bg: "#ebf3e6",
    bgSecondary: "#ddeff3"
  },
  {
    id: "albilad",
    image: "/assets/bks/Bank_Albilad_logo-Ck4mEHzg.png",
    bg: "#f6cf93",
    bgSecondary: "#d32736a8"
  }
];

export const BANK_CARD_THEMES: Readonly<Record<string, BankCardTheme>> = {
  "THE SAUDI NATIONAL BANK": BANK_CARD_THEME_LIST[0]!,
  "AL RAJHI BANKING AND INVESTMENT CORP.": BANK_CARD_THEME_LIST[1]!,
  "RIYAD BANK": BANK_CARD_THEME_LIST[2]!,
  "ALINMA BANK": BANK_CARD_THEME_LIST[3]!,
  "BANK AL JAZIRA": BANK_CARD_THEME_LIST[4]!,
  "SAUDI AWWAL BANK": BANK_CARD_THEME_LIST[5]!,
  "SAUDI NATIONAL BANK": BANK_CARD_THEME_LIST[0]!,
  SNB: BANK_CARD_THEME_LIST[0]!,
  "AL RAJHI BANK": BANK_CARD_THEME_LIST[1]!,
  "ALRAJHI BANK": BANK_CARD_THEME_LIST[1]!,
  "RIYADH BANK": BANK_CARD_THEME_LIST[2]!,
  "AL INMA BANK": BANK_CARD_THEME_LIST[3]!,
  ALINMA: BANK_CARD_THEME_LIST[3]!,
  SABB: BANK_CARD_THEME_LIST[5]!,
  "ARAB NATIONAL BANK": BANK_CARD_THEME_LIST[6]!,
  "D360 BANK": BANK_CARD_THEME_LIST[7]!,
  "BANQUE SAUDI FRANSI": BANK_CARD_THEME_LIST[8]!,
  "AL BILAD BANK": BANK_CARD_THEME_LIST[9]!
};

/** Arabic/legacy issuer names produced by older client payloads. */
export const BANK_CARD_THEME_ALIASES: Readonly<Record<string, string>> = {
  "مصرف الراجحي": "AL RAJHI BANKING AND INVESTMENT CORP.",
  "الراجحي": "AL RAJHI BANKING AND INVESTMENT CORP.",
  "مصرف الإنماء": "ALINMA BANK",
  "الإنماء": "ALINMA BANK",
  "بنك الإنماء": "ALINMA BANK",
  "البنك السعودي الأول": "SAUDI AWWAL BANK",
  "الأول": "SAUDI AWWAL BANK",
  "بنك الرياض": "RIYAD BANK",
  "الرياض": "RIYAD BANK",
  "بنك الجزيرة": "BANK AL JAZIRA",
  "الجزيرة": "BANK AL JAZIRA",
  "البنك الأهلي السعودي": "THE SAUDI NATIONAL BANK",
  "البنك الأهلي": "THE SAUDI NATIONAL BANK",
  "الأهلي السعودي": "THE SAUDI NATIONAL BANK",
  "البنك العربي الوطني": "ARAB NATIONAL BANK",
  "البنك السعودي الفرنسي": "BANQUE SAUDI FRANSI",
  "بنك البلاد": "AL BILAD BANK",
  "دي 360": "D360 BANK",
  "D360": "D360 BANK"
};

export const DEFAULT_CARD_THEME: BankCardTheme = {
  id: "default",
  image: "/assets/bks/atm-logo.png",
  bg: "#20B2AA"
};

/** Normalize a bank name exactly like the reference dashboard's lookup. */
export function normalizeBankName(value: string): string {
  return String(value || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, " ")
    .trim();
}

const NORMALIZED_THEMES: Record<string, BankCardTheme> = Object.fromEntries(
  Object.entries(BANK_CARD_THEMES).map(([key, theme]) => [normalizeBankName(key), theme])
);

export function getCardTheme(bankName?: string | null): BankCardTheme | null {
  if (!bankName) return null;
  const raw = String(bankName).trim();
  if (!raw) return null;
  const aliasKey =
    BANK_CARD_THEME_ALIASES[raw] ??
    Object.keys(BANK_CARD_THEME_ALIASES).find(
      (alias) => raw.includes(alias) || alias.includes(raw)
    );
  const candidate = aliasKey ?? raw;
  const normalized = normalizeBankName(candidate);
  if (!normalized) return null;
  const direct = NORMALIZED_THEMES[normalized];
  if (direct) return direct;
  const matched = Object.keys(NORMALIZED_THEMES).find(
    (key) => normalized.includes(key) || key.includes(normalized)
  );
  return matched ? NORMALIZED_THEMES[matched]! : null;
}

export function cardThemeBackground(theme: BankCardTheme | null): string {
  if (!theme) return DEFAULT_CARD_THEME.bg;
  if (theme.bg && theme.bgSecondary) {
    return `linear-gradient(135deg, ${theme.bg}, ${theme.bgSecondary})`;
  }
  return theme.bg || DEFAULT_CARD_THEME.bg;
}

export function digitsOnlyCard(value: string): string {
  return String(value || "").replace(/\D/g, "");
}

export function detectCardBrand(cardNumber: string): CardBrand {
  const digits = digitsOnlyCard(cardNumber);
  if (!digits) return "";
  if (digits.startsWith("4")) {
    const prefix = digits.slice(0, 6);
    if (prefix.length === 6 && MADA_BINS.includes(prefix)) return "MADA";
    return "VISA";
  }
  if (digits.startsWith("5") || digits.startsWith("2")) {
    const prefix = digits.slice(0, 6);
    if (prefix.length === 6 && MADA_BINS.includes(prefix)) return "MADA";
    return "MASTERCARD";
  }
  const prefix = digits.slice(0, 6);
  if (prefix.length === 6 && MADA_BINS.includes(prefix)) return "MADA";
  return "";
}

export function brandAsset(brandType?: string | null): string {
  const brand = String(brandType || "").toUpperCase();
  if (brand === "VISA" || brand === "MASTERCARD" || brand === "MADA") {
    return CARD_BRAND_ASSETS[brand];
  }
  return "";
}

export function brandAssetForCard(cardNumber: string, fallbackBrand?: string | null): string {
  return brandAsset(detectCardBrand(cardNumber) || fallbackBrand);
}

export function cardLevelFor(brandType?: string | null): string {
  const brand = String(brandType || "").toUpperCase();
  if (brand === "VISA") return "VISA SECURE";
  return brand;
}

export interface CardIssuer {
  bankName: string;
  bankImage: string;
}

/** Issuer BIN ranges supported by the local lookup (aligned with dashboard themes). */
const ISSUER_RULES: ReadonlyArray<{ prefixes: readonly string[]; issuer: CardIssuer }> = [
  {
    prefixes: ["4588", "4587", "4817", "4106"],
    issuer: {
      bankName: "AL RAJHI BANKING AND INVESTMENT CORP.",
      bankImage: "/assets/bks/rajhi.png"
    }
  },
  {
    prefixes: ["4030", "4006", "4107"],
    issuer: { bankName: "ALINMA BANK", bankImage: "/assets/bks/Alinma_Bank_Logo.svg" }
  },
  {
    prefixes: ["4468", "4408"],
    issuer: { bankName: "SAUDI AWWAL BANK", bankImage: "/assets/bks/awwal.png" }
  },
  {
    prefixes: ["4478", "4409"],
    issuer: { bankName: "RIYAD BANK", bankImage: "/assets/bks/RIYADBANK.jpg" }
  },
  {
    prefixes: ["4563", "4283"],
    issuer: { bankName: "BANK AL JAZIRA", bankImage: "/assets/bks/BANK_AL_JAZIRA.jpg" }
  },
  {
    prefixes: ["4061", "4228", "4092"],
    issuer: {
      bankName: "THE SAUDI NATIONAL BANK",
      bankImage: "/assets/bks/Saudi_National_Bank_Logo.svg.png"
    }
  }
];

const DEFAULT_ISSUER: CardIssuer = {
  bankName: "البنك المصدر للبطاقة",
  bankImage: "/assets/bks/atm-logo.png"
};

export function lookupIssuer(cardNumber: string): CardIssuer {
  const digits = digitsOnlyCard(cardNumber);
  const bin = digits.slice(0, 4);
  if (bin.length < 4) return { ...DEFAULT_ISSUER };
  return ISSUER_RULES.find((rule) => rule.prefixes.includes(bin))?.issuer ?? { ...DEFAULT_ISSUER };
}

export function formatCardPreviewNumber(cardNumber: string): string {
  const raw = String(cardNumber || "").trim();
  if (!raw || /[•*]/.test(raw)) return raw || "•••• •••• •••• ••••";
  const digits = digitsOnlyCard(raw).slice(0, 19);
  if (!digits) return "•••• •••• •••• ••••";
  return digits.replace(/(.{4})/g, "$1 ").trim();
}

export function maskCardPreviewNumber(lastFour?: string | null): string {
  const digits = digitsOnlyCard(lastFour || "").slice(-4);
  return `•••• •••• •••• ${digits ? digits.padStart(4, "•") : "••••"}`;
}

export function formatCardPreviewExpiry(month?: string, year?: string): string {
  const m = String(month || "").replace(/\D/g, "").slice(0, 2);
  const y = String(year || "").replace(/\D/g, "").slice(0, 4);
  if (!m && !y) return "--/----";
  return `${m || "--"}/${y || "----"}`;
}

export function formatCardPreviewCvv(cvv?: string): string {
  const digits = String(cvv || "").replace(/\D/g, "").slice(0, 4);
  return digits || "•••";
}

export function normalizeIssuerPayload(bankName?: string | null): string {
  const theme = getCardTheme(bankName);
  if (!theme) return String(bankName || "");
  const matchedKey = Object.keys(BANK_CARD_THEMES).find(
    (key) => BANK_CARD_THEMES[key] === theme
  );
  return matchedKey ?? String(bankName || "");
}
