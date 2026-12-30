import { isSensitiveStorageKey } from "./sensitive.ts";

export const STORAGE_KEYS = {
  // Reference visitor identity keys
  userFirstVisit: "salama_user_first_visit",
  userIp: "salama_user_ip",
  userCountry: "salama_user_country",
  userCountryCode: "salama_user_country_code",
  userCity: "salama_user_city",
  userRegion: "salama_user_region",
  userBlocked: "salama_user_blocked",
  userBlockedMessage: "salama_user_blocked_message",
  userBlockedAt: "salama_user_blocked_at",
  userBlockedReason: "salama_user_blocked_reason",
  clientUuid: "salama_client_uuid",
  userUuid: "salama_user_uuid",
  initLock: "salama_user_init_lock",
  lastPage: "lastPage",
  // Flows
  motorAppData: "motorAppData",
  selectedInsurance: "selectedInsurance",
  selectedInsuranceSavedAt: "selectedInsuranceSavedAt",
  healthSelectedQuote: "healthSelectedQuote",
  healthSelectedQuoteSavedAt: "healthSelectedQuoteSavedAt",
  healthMembers: "healthMembers",
  healthDeclarations: "healthDeclarations",
  healthStep1: "healthStep1",
  bookingData: "bookingData",
  bookingUpdates: "bookingUpdates",
  lastfour: "lastfour",
  brandType: "brandType",
  bankimage: "bankimage",
  finalPaymentAmount: "finalPaymentAmount",
  finalPaymentMethod: "finalPaymentMethod",
  blockedCardPrefixes: "blockedCardPrefixes",
  bankTransferDetails: "bankTransferDetails",
  totalpricebo: "totalpricebo",
  price: "price",
  pricetax: "pricetax",
  // Added by parity layer
  application: "taam_last_application",
  policyData: "taam_policy_data",
  chatMessages: "taam_chat_messages",
  chatLastSeenAdminMessageId: "chat:lastSeenAdminMessageId:v1",
  birthdate: "taam_birthdate",
  phoneVerification: "taam_phone_verification",
  phoneNumber: "taam_phone_number",
  nationalId: "taam_national_id",
  nationality: "taam_nationality",
  networkProvider: "salama_network_provider",
  chatEnabled: "isChatEnabled",
} as const;

const canUse = (): boolean => typeof window !== "undefined";

/**
 * Sensitive flow state stays in memory for the active tab/module lifetime.
 * Persistent browser storage is reserved for non-sensitive preferences and
 * commercial flow summary data.
 */
const volatileStorage = new Map<string, string>();

function readPersistent(key: string): string | null {
  if (!canUse()) return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function removePersistent(key: string): void {
  if (!canUse()) return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

function migrateLegacySensitive(key: string): void {
  if (!canUse()) return;
  try {
    const legacy = window.localStorage.getItem(key);
    if (legacy !== null) {
      volatileStorage.set(key, legacy);
      window.localStorage.removeItem(key);
    }
  } catch {
    /* ignore */
  }
}

export function purgeSensitiveStorage(): void {
  if (!canUse()) return;
  try {
    const keys: string[] = [];
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index);
      if (key && isSensitiveStorageKey(key)) keys.push(key);
    }
    for (const key of keys) window.localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

export function readText(key: string): string | null {
  if (isSensitiveStorageKey(key)) {
    if (!volatileStorage.has(key)) migrateLegacySensitive(key);
    return volatileStorage.get(key) ?? null;
  }
  return readPersistent(key);
}

export function writeText(key: string, value: string): void {
  if (isSensitiveStorageKey(key)) {
    volatileStorage.set(key, value);
    removePersistent(key);
    return;
  }
  if (!canUse()) return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* storage may be unavailable in private mode */
  }
}

export function removeKey(key: string): void {
  volatileStorage.delete(key);
  removePersistent(key);
}

export function readJSON<T>(key: string, fallback: T): T {
  const raw = readText(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeJSON(key: string, value: unknown): void {
  try {
    writeText(key, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}

export function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  try {
    const parts = document.cookie ? document.cookie.split(";") : [];
    for (const part of parts) {
      const [k, ...rest] = part.trim().split("=");
      if (k === name) {
        const value = rest.join("=");
        return value ? decodeURIComponent(value) : null;
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function writeCookie(name: string, value: string, days = 365): void {
  if (typeof document === "undefined") return;
  try {
    const maxAge = days * 24 * 60 * 60;
    const secure = typeof window !== "undefined" && window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}`;
  } catch {
    /* ignore */
  }
}

export function deleteCookie(name: string): void {
  if (typeof document === "undefined") return;
  try {
    document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax`;
  } catch {
    /* ignore */
  }
}

export function generateUuid(): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
  } catch {
    /* fallback below */
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}-${Math.random().toString(16).slice(2)}`;
}

export function getOrCreateUuid(): string {
  const cookieUuid = readCookie(STORAGE_KEYS.userUuid);
  if (cookieUuid) return cookieUuid;
  const localUuid = readText(STORAGE_KEYS.userUuid) ?? readText(STORAGE_KEYS.clientUuid);
  if (localUuid) return localUuid;
  const fresh = generateUuid();
  writeCookie(STORAGE_KEYS.userUuid, fresh);
  writeText(STORAGE_KEYS.clientUuid, fresh);
  return fresh;
}

export function saveUuid(uuid: string, visitTime?: string): void {
  writeCookie(STORAGE_KEYS.userUuid, uuid);
  writeText(STORAGE_KEYS.userUuid, uuid);
  writeText(STORAGE_KEYS.clientUuid, uuid);
  if (visitTime) writeCookie(STORAGE_KEYS.userFirstVisit, visitTime);
  try {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("salama:uuid-updated"));
    }
  } catch {
    /* ignore */
  }
}
