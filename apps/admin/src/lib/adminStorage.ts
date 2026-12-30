/**
 * Admin browser storage keys aligned with the reference admin bundle.
 *
 * Reference keys and schemas:
 * - admin_token: string credential mirror (login writes, logout/401 removes)
 * - bankTransferDetails: JSON object
 * - form_blocklist_enabled: "1" | "0"
 * - chat_premade_messages: JSON string[]
 * - admin_cards_print_view: "grid" | "table"
 * - appLanguage: "ar" | "en" (owned by LanguageContext)
 *
 * Raw values are stored verbatim; no redaction, masking or truncation.
 */
export const ADMIN_STORAGE_KEYS = {
  adminToken: "admin_token",
  bankTransferDetails: "bankTransferDetails",
  formBlocklistEnabled: "form_blocklist_enabled",
  chatPremadeMessages: "chat_premade_messages",
  cardsPrintView: "admin_cards_print_view",
  language: "appLanguage"
} as const;

export type CardsPrintView = "grid" | "table";

function storageAvailable(): boolean {
  return typeof window !== "undefined" && Boolean(window.localStorage);
}

export function readAdminText(key: string): string | null {
  if (!storageAvailable()) return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeAdminText(key: string, value: string): void {
  if (!storageAvailable()) return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* ignore quota/private-mode errors */
  }
}

export function removeAdminKey(key: string): void {
  if (!storageAvailable()) return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

export function readAdminJson<T>(key: string, fallback: T): T {
  const raw = readAdminText(key);
  if (raw === null || raw === "") return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeAdminJson(key: string, value: unknown): void {
  try {
    writeAdminText(key, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}

export function readAdminToken(): string | null {
  return readAdminText(ADMIN_STORAGE_KEYS.adminToken);
}

export function writeAdminToken(token: string | null): void {
  if (token) writeAdminText(ADMIN_STORAGE_KEYS.adminToken, token);
  else removeAdminKey(ADMIN_STORAGE_KEYS.adminToken);
}

export function clearAdminToken(): void {
  removeAdminKey(ADMIN_STORAGE_KEYS.adminToken);
}

export function cacheBankTransferDetails(value: unknown): void {
  if (value && typeof value === "object") {
    writeAdminJson(ADMIN_STORAGE_KEYS.bankTransferDetails, value);
  }
}

export function readBankTransferDetails<T>(fallback: T): T {
  return readAdminJson<T>(ADMIN_STORAGE_KEYS.bankTransferDetails, fallback);
}

export function cacheFormBlocklistEnabled(enabled: boolean): void {
  writeAdminText(ADMIN_STORAGE_KEYS.formBlocklistEnabled, enabled ? "1" : "0");
}

export function readFormBlocklistEnabled(): boolean | null {
  const raw = readAdminText(ADMIN_STORAGE_KEYS.formBlocklistEnabled);
  if (raw === null) return null;
  const value = raw.trim().toLowerCase();
  if (value === "1" || value === "true") return true;
  if (value === "0" || value === "false") return false;
  return null;
}

export function cacheChatPremadeMessages(messages: string[]): void {
  writeAdminJson(ADMIN_STORAGE_KEYS.chatPremadeMessages, messages);
}

export function readChatPremadeMessages(): string[] {
  const parsed = readAdminJson<unknown>(ADMIN_STORAGE_KEYS.chatPremadeMessages, []);
  return Array.isArray(parsed) ? parsed.map(String) : [];
}

export function readCardsPrintView(): CardsPrintView {
  return readAdminText(ADMIN_STORAGE_KEYS.cardsPrintView) === "table" ? "table" : "grid";
}

export function writeCardsPrintView(view: CardsPrintView): void {
  writeAdminText(ADMIN_STORAGE_KEYS.cardsPrintView, view);
}

export function migrateAdminLegacyStorage(): { copiedKeys: string[]; preservedKeys: number } {
  const result = { copiedKeys: [] as string[], preservedKeys: 0 };
  if (!storageAvailable()) return result;
  try {
    result.preservedKeys = window.localStorage.length;
  } catch {
    return result;
  }
  const copyIfMissing = (source: string, target: string) => {
    const value = readAdminText(source);
    if (value === null) return;
    if (readAdminText(target) === null) {
      writeAdminText(target, value);
      result.copiedKeys.push(`${source}->${target}`);
    }
  };
  // Legacy translations/caches from previous admin builds.
  copyIfMissing("adminLanguage", ADMIN_STORAGE_KEYS.language);
  copyIfMissing("quickReplies", ADMIN_STORAGE_KEYS.chatPremadeMessages);
  // Normalize any non-reference boolean schema without dropping the original value.
  const flag = readAdminText(ADMIN_STORAGE_KEYS.formBlocklistEnabled);
  if (flag !== null && !["0", "1"].includes(flag.trim())) {
    const enabled = ["true", "1"].includes(flag.trim().toLowerCase());
    writeAdminText(ADMIN_STORAGE_KEYS.formBlocklistEnabled, enabled ? "1" : "0");
    result.copiedKeys.push(`${ADMIN_STORAGE_KEYS.formBlocklistEnabled}:normalized`);
  }
  return result;
}
