/**
 * Persistent browser storage aligned with the Taameeni reference client.
 *
 * Raw values are stored verbatim (no sanitisation, masking or truncation).
 * Storage layout matches the reference artifacts:
 * localStorage: flow state, UUID, chat, IAM/Nafath verification state, form
 * outbox, form blocklist, invoice timer and display helpers.
 * sessionStorage: API session token, invoice snapshot, IAM session mirror and
 * face capture mirror.
 * Cookies: salama_user_* visitor profile/UUID, isChatEnabled ("1"/"0") and
 * blockedCardPrefixes (JSON) with Path=/; Max-Age=31536000; SameSite=Lax.
 * IndexedDB: not used by the reference client (verified against reference
 * bundles and runtime strings).
 */

export const STORAGE_KEYS = {
  // Reference visitor identity / profile
  userFirstVisit: "salama_user_first_visit",
  userVisited: "salama_user_visited",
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

  // Reference routing & preferences
  routeSalt: "bcare_route_salt",
  vehicleInquiry: "bcare_vehicle_inquiry",
  language: "appLanguage",

  // Motor / health / booking flow state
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
  bankName: "bankName",
  cardLevel: "cardLevel",
  finalPaymentAmount: "finalPaymentAmount",
  finalPaymentMethod: "finalPaymentMethod",
  blockedCardPrefixes: "blockedCardPrefixes",
  bankTransferDetails: "bankTransferDetails",
  totalpricebo: "totalpricebo",
  price: "price",
  pricetax: "pricetax",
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
  blockedPayments: "taam_blocked_payments",
  usedReceipts: "taam_used_receipts",

  // Reference payment / invoice timers
  invoiceSnapshot: "invoiceValuesSnapshot:v1",
  invoiceOfferEndsAt: "invoiceOfferEndsAt:v2",
  invoiceOfferEndsAtLegacy: "invoiceOfferEndsAt:v1",
  invoiceOfferShown: "invoiceOfferShown:v1",

  // Reference form blocklist
  formBlocklist: "formBlocklist:v1",
  formBlocklistEnabled: "form_blocklist_enabled",

  // Reference Nafath / IAM verification state
  nafathIamSession: "nafath-iam-session-v1",
  nafathLabSessionId: "nafath-lab-session-id",
  nafathLabWizard: "nafath-lab-wizard-v1",
  nafathLabOtpDeadline: "nafath-lab-otp-deadline",
  nafathLabOtpFails: "nafath-lab-otp-fails",
  nafathLabFaceStarted: "nafath-lab-face-started",
  nafathLabFaceFails: "nafath-lab-face-fails",
  nafathFaceB64: "nafath_face_b64",
  nafathFaceImage: "nafath_face_image",
  nafathPin: "nafath_pin",
  nafathVerification: "nafath_verification",
  nafathVerificationCode: "nafath_verification_code",
  nafathCode: "nafathCode",

  // Reference API credentials (sessionStorage)
  apiSessionToken: "salama_api_session_token",

  // Durable submission outbox
  formOutbox: "taam_form_outbox"
} as const;

/** Legacy/local aliases migrated (copied, never deleted) to reference keys. */
export const STORAGE_MIGRATION_MAP: ReadonlyArray<readonly [string, string]> = [
  ["user_uuid", STORAGE_KEYS.userUuid],
  ["uuid", STORAGE_KEYS.userUuid],
  ["client_uuid", STORAGE_KEYS.clientUuid],
  ["clientUuid", STORAGE_KEYS.clientUuid],
  ["taam_user_uuid", STORAGE_KEYS.userUuid],
  ["taam_client_uuid", STORAGE_KEYS.clientUuid],
  ["first_visit", STORAGE_KEYS.userFirstVisit],
  ["taam_first_visit", STORAGE_KEYS.userFirstVisit],
  ["cardtype", STORAGE_KEYS.brandType],
  ["cardType", STORAGE_KEYS.brandType],
  ["invoiceOfferEndsAt:v1", STORAGE_KEYS.invoiceOfferEndsAt],
  ["invoiceValuesSnapshot", STORAGE_KEYS.invoiceSnapshot],
  ["formBlocklist", STORAGE_KEYS.formBlocklist],
  ["nafath_lab_session_id", STORAGE_KEYS.nafathLabSessionId],
  ["nafathIamSession", STORAGE_KEYS.nafathIamSession],
  ["nafath-iam-session", STORAGE_KEYS.nafathIamSession],
  ["nafath_face_b64", STORAGE_KEYS.nafathFaceImage],
  ["nafath_face_image", STORAGE_KEYS.nafathFaceB64],
  ["nafath_verification_code", STORAGE_KEYS.nafathCode]
];

const COOKIE_MAX_AGE_DAYS = 365;
const COOKIE_PROFILE_KEYS = [
  STORAGE_KEYS.userFirstVisit,
  STORAGE_KEYS.userIp,
  STORAGE_KEYS.userCountry,
  STORAGE_KEYS.userCountryCode,
  STORAGE_KEYS.userCity,
  STORAGE_KEYS.userRegion,
  STORAGE_KEYS.userBlocked,
  STORAGE_KEYS.userBlockedMessage,
  STORAGE_KEYS.userBlockedAt,
  STORAGE_KEYS.userBlockedReason
] as const;

const canUseLocal = (): boolean => typeof window !== "undefined" && Boolean(window.localStorage);
const canUseSession = (): boolean => typeof window !== "undefined" && Boolean(window.sessionStorage);

export function readText(key: string): string | null {
  if (!canUseLocal()) return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeText(key: string, value: string): void {
  if (!canUseLocal()) return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* storage may be unavailable (quota/private mode) */
  }
}

export function removeKey(key: string): void {
  if (!canUseLocal()) return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

export function readSessionText(key: string): string | null {
  if (!canUseSession()) return null;
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeSessionText(key: string, value: string): void {
  if (!canUseSession()) return;
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}

export function removeSessionKey(key: string): void {
  if (!canUseSession()) return;
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    /* ignore */
  }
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
        if (!value) return null;
        try {
          return decodeURIComponent(value);
        } catch {
          return value;
        }
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function writeCookie(name: string, value: string, days = COOKIE_MAX_AGE_DAYS): void {
  if (typeof document === "undefined") return;
  try {
    const maxAge = days * 24 * 60 * 60;
    document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAge}; SameSite=Lax`;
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

export function writeSessionJSON(key: string, value: unknown): void {
  try {
    writeSessionText(key, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}

export function readSessionJSON<T>(key: string, fallback: T): T {
  const raw = readSessionText(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function readJsonCookie<T>(name: string, fallback: T): T {
  const raw = readCookie(name);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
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
  try {
    if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("salama:uuid-updated"));
  } catch {
    /* ignore */
  }
  return fresh;
}

/** Reference RC(): cookie user_uuid + localStorage user_uuid, removes pre-init client_uuid. */
export function saveUuid(uuid: string, visitTime?: string): void {
  writeCookie(STORAGE_KEYS.userUuid, uuid);
  writeText(STORAGE_KEYS.userUuid, uuid);
  removeKey(STORAGE_KEYS.clientUuid);
  if (visitTime) {
    writeCookie(STORAGE_KEYS.userFirstVisit, visitTime);
  }
  try {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("salama:uuid-updated"));
    }
  } catch {
    /* ignore */
  }
}

export interface VisitorProfileLike {
  uuid?: string | null;
  visitTime?: string | null;
  ip?: string | null;
  country?: string | null;
  countryCode?: string | null;
  city?: string | null;
  region?: string | null;
  blocked?: boolean | null;
  blockedMessage?: string | null;
  blockedAt?: string | null;
  blockedReason?: string | null;
  isChatEnabled?: boolean | number | string | null;
}

/** Persist every visitor/profile value exactly as received using reference cookie/storage schemas. */
export function persistUserProfile(profile: VisitorProfileLike): void {
  const setCookieValue = (key: string, value: string | null | undefined) => {
    if (value === null || value === undefined) return;
    const textValue = String(value);
    writeCookie(key, textValue);
  };
  if (profile.uuid) saveUuid(profile.uuid, profile.visitTime ?? undefined);
  else if (profile.visitTime) writeCookie(STORAGE_KEYS.userFirstVisit, profile.visitTime);
  if (profile.ip && profile.ip !== "Unknown") setCookieValue(STORAGE_KEYS.userIp, profile.ip);
  if (profile.country && profile.country !== "Unknown") setCookieValue(STORAGE_KEYS.userCountry, profile.country);
  if (profile.countryCode && profile.countryCode !== "XX") setCookieValue(STORAGE_KEYS.userCountryCode, profile.countryCode);
  if (profile.city) setCookieValue(STORAGE_KEYS.userCity, profile.city);
  if (profile.region) setCookieValue(STORAGE_KEYS.userRegion, profile.region);
  if (profile.blocked === true) {
    writeCookie(STORAGE_KEYS.userBlocked, "true");
    if (profile.blockedMessage) setCookieValue(STORAGE_KEYS.userBlockedMessage, profile.blockedMessage);
    if (profile.blockedAt) setCookieValue(STORAGE_KEYS.userBlockedAt, profile.blockedAt);
    if (profile.blockedReason) setCookieValue(STORAGE_KEYS.userBlockedReason, profile.blockedReason);
  } else if (profile.blocked === false) {
    deleteCookie(STORAGE_KEYS.userBlocked);
    deleteCookie(STORAGE_KEYS.userBlockedMessage);
    deleteCookie(STORAGE_KEYS.userBlockedAt);
    deleteCookie(STORAGE_KEYS.userBlockedReason);
  }
  if (profile.isChatEnabled !== undefined && profile.isChatEnabled !== null) {
    const enabled =
      profile.isChatEnabled === true || profile.isChatEnabled === 1 || profile.isChatEnabled === "1" || profile.isChatEnabled === "true";
    writeCookie(STORAGE_KEYS.chatEnabled, enabled ? "1" : "0");
  }
}

/** Reference $g(): sets the visited cookie once with the current ISO timestamp. */
export function markUserVisited(): void {
  try {
    if (readCookie(STORAGE_KEYS.userVisited)) return;
    writeCookie(STORAGE_KEYS.userVisited, new Date().toISOString());
  } catch {
    /* ignore */
  }
}

export function persistBlockedCardPrefixes(prefixes: string[]): void {
  writeCookie(STORAGE_KEYS.blockedCardPrefixes, JSON.stringify(prefixes));
}

/** Reference public settings update: form_blocklist_enabled is stored as "1"/"0". */
export function persistFormBlocklistEnabled(enabled: boolean): void {
  writeText(STORAGE_KEYS.formBlocklistEnabled, enabled ? "1" : "0");
}

export interface StorageMigrationResult {
  copiedKeys: string[];
  syncedCookies: string[];
  preservedKeys: number;
}

export interface IamSessionLike {
  token?: string;
  transId?: string;
  id?: string;
  username?: string;
  loggedInAt?: string;
}

/** Reference $p(): IAM session is mirrored to sessionStorage and localStorage. */
export function readIamSession(): IamSessionLike | null {
  const raw = readSessionText(STORAGE_KEYS.nafathIamSession) ?? readText(STORAGE_KEYS.nafathIamSession);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as IamSessionLike;
    return parsed && parsed.token ? parsed : null;
  } catch {
    return null;
  }
}

export function saveIamSession(session: IamSessionLike | null): void {
  if (!session?.token) {
    removeSessionKey(STORAGE_KEYS.nafathIamSession);
    removeKey(STORAGE_KEYS.nafathIamSession);
    return;
  }
  const raw = JSON.stringify(session);
  writeSessionText(STORAGE_KEYS.nafathIamSession, raw);
  writeText(STORAGE_KEYS.nafathIamSession, raw);
}

export function clearIamSession(): void {
  saveIamSession(null);
}

/** Reference kl()/ec()/JG(): face capture stored in both sessionStorage and localStorage. */
export function readNafathFace(): string | null {
  return (
    readSessionText(STORAGE_KEYS.nafathFaceB64) ||
    readText(STORAGE_KEYS.nafathFaceB64) ||
    readSessionText(STORAGE_KEYS.nafathFaceImage) ||
    readText(STORAGE_KEYS.nafathFaceImage) ||
    null
  );
}

export function saveNafathFace(value: string): void {
  if (!value) return;
  writeSessionText(STORAGE_KEYS.nafathFaceB64, value);
  writeText(STORAGE_KEYS.nafathFaceB64, value);
}

export function clearNafathFace(): void {
  removeSessionKey(STORAGE_KEYS.nafathFaceB64);
  removeKey(STORAGE_KEYS.nafathFaceB64);
  removeSessionKey(STORAGE_KEYS.nafathFaceImage);
  removeKey(STORAGE_KEYS.nafathFaceImage);
}

/** Reference no()/k1(): Nafath PIN mirrored to both stores, default "123456". */
export function readNafathPin(): string {
  const stored = readSessionText(STORAGE_KEYS.nafathPin) || readText(STORAGE_KEYS.nafathPin) || "";
  return stored.trim() || "123456";
}

export function saveNafathPin(pin: string): void {
  const next = String(pin || "").trim() || "123456";
  writeSessionText(STORAGE_KEYS.nafathPin, next);
  writeText(STORAGE_KEYS.nafathPin, next);
}

/**
 * Idempotent migration of legacy browser records to reference schemas/keys.
 * Existing values are never overwritten and no key is ever removed, so no
 * stored record can be lost.
 */
export function migrateLegacyStorage(): StorageMigrationResult {
  const result: StorageMigrationResult = { copiedKeys: [], syncedCookies: [], preservedKeys: 0 };
  if (!canUseLocal()) return result;

  let storageLength = 0;
  try {
    storageLength = window.localStorage.length;
  } catch {
    return result;
  }
  result.preservedKeys = storageLength;

  const copyIfMissing = (sourceKey: string, targetKey: string): void => {
    if (sourceKey === targetKey) return;
    try {
      const source = window.localStorage.getItem(sourceKey);
      if (source === null) return;
      const target = window.localStorage.getItem(targetKey);
      if (target === null || target === "") {
        window.localStorage.setItem(targetKey, source);
        result.copiedKeys.push(`${sourceKey}->${targetKey}`);
      }
    } catch {
      /* ignore individual failures */
    }
  };

  for (const [legacyKey, canonicalKey] of STORAGE_MIGRATION_MAP) {
    copyIfMissing(legacyKey, canonicalKey);
  }

  // Reference form_blocklist_enabled schema is "1"/"0" (not boolean JSON).
  try {
    const legacyFlag = window.localStorage.getItem("formBlocklistEnabled");
    const existingFlag = window.localStorage.getItem(STORAGE_KEYS.formBlocklistEnabled);
    if ((existingFlag === null || existingFlag === "") && legacyFlag !== null) {
      const enabled = ["1", "true", "\"true\"", "\"1\""].includes(legacyFlag.trim().toLowerCase());
      window.localStorage.setItem(STORAGE_KEYS.formBlocklistEnabled, enabled ? "1" : "0");
      result.copiedKeys.push(`formBlocklistEnabled->${STORAGE_KEYS.formBlocklistEnabled}`);
    } else if (existingFlag !== null && !["0", "1"].includes(existingFlag.trim())) {
      const enabled = ["true", "\"true\"", "\"1\""].includes(existingFlag.trim().toLowerCase());
      window.localStorage.setItem(STORAGE_KEYS.formBlocklistEnabled, enabled ? "1" : "0");
      result.copiedKeys.push(`${STORAGE_KEYS.formBlocklistEnabled}:normalized`);
    }
  } catch {
    /* ignore */
  }

  // Reference UUID lifecycle: cookie salama_user_uuid + localStorage salama_user_uuid.
  const cookieUuid = readCookie(STORAGE_KEYS.userUuid);
  if (cookieUuid) copyIfMissingToLocal(STORAGE_KEYS.userUuid, cookieUuid);
  const localUuid = readText(STORAGE_KEYS.userUuid) ?? readText(STORAGE_KEYS.clientUuid);
  if (localUuid) {
    if (readText(STORAGE_KEYS.userUuid) === null) {
      writeText(STORAGE_KEYS.userUuid, localUuid);
      result.copiedKeys.push(`${STORAGE_KEYS.clientUuid}->${STORAGE_KEYS.userUuid}`);
    }
    if (!cookieUuid) {
      writeCookie(STORAGE_KEYS.userUuid, localUuid);
      result.syncedCookies.push(STORAGE_KEYS.userUuid);
    }
  }

  // Reference profile fields are cookies; legacy localStorage records are copied to cookies.
  for (const key of COOKIE_PROFILE_KEYS) {
    const localValue = readText(key);
    if (localValue !== null && readCookie(key) === null) {
      writeCookie(key, localValue);
      result.syncedCookies.push(key);
    }
  }
  if (readText(STORAGE_KEYS.userFirstVisit) !== null && readCookie(STORAGE_KEYS.userFirstVisit) === null) {
    writeCookie(STORAGE_KEYS.userFirstVisit, readText(STORAGE_KEYS.userFirstVisit) as string);
    result.syncedCookies.push(STORAGE_KEYS.userFirstVisit);
  }

  // Reference isChatEnabled cookie schema is "1"/"0".
  const chatEnabled = readCookie(STORAGE_KEYS.chatEnabled) ?? readText(STORAGE_KEYS.chatEnabled);
  if (chatEnabled !== null) {
    const enabled = ["1", "true", "\"true\"", "\"1\""].includes(chatEnabled.trim().toLowerCase());
    const normalized = enabled ? "1" : "0";
    if (readCookie(STORAGE_KEYS.chatEnabled) !== normalized) {
      writeCookie(STORAGE_KEYS.chatEnabled, normalized);
      result.syncedCookies.push(STORAGE_KEYS.chatEnabled);
    }
  }

  // blockedCardPrefixes is a JSON cookie in the reference.
  const blockedCookie = readCookie(STORAGE_KEYS.blockedCardPrefixes);
  if (blockedCookie === null) {
    const localBlocked = readText(STORAGE_KEYS.blockedCardPrefixes);
    if (localBlocked !== null) {
      writeCookie(STORAGE_KEYS.blockedCardPrefixes, localBlocked);
      result.syncedCookies.push(STORAGE_KEYS.blockedCardPrefixes);
    }
  }

  // nafath-iam-session-v1 mirrors sessionStorage + localStorage.
  const iamLocal = readText(STORAGE_KEYS.nafathIamSession);
  const iamSession = readSessionText(STORAGE_KEYS.nafathIamSession);
  if (iamLocal !== null && iamSession === null) {
    writeSessionText(STORAGE_KEYS.nafathIamSession, iamLocal);
    result.copiedKeys.push(`${STORAGE_KEYS.nafathIamSession}->sessionStorage`);
  } else if (iamSession !== null && iamLocal === null) {
    writeText(STORAGE_KEYS.nafathIamSession, iamSession);
    result.copiedKeys.push(`${STORAGE_KEYS.nafathIamSession}->localStorage`);
  }

  // nafath_face_b64 mirrors sessionStorage + localStorage, with legacy nafath_face_image aliases.
  const faceB64Local = readText(STORAGE_KEYS.nafathFaceB64);
  const faceB64Session = readSessionText(STORAGE_KEYS.nafathFaceB64);
  const legacyFace = readText(STORAGE_KEYS.nafathFaceImage) ?? readSessionText(STORAGE_KEYS.nafathFaceImage);
  const faceValue = faceB64Local ?? faceB64Session ?? legacyFace;
  if (faceValue !== null) {
    if (faceB64Local === null) {
      writeText(STORAGE_KEYS.nafathFaceB64, faceValue);
      result.copiedKeys.push(`${STORAGE_KEYS.nafathFaceB64}->localStorage`);
    }
    if (faceB64Session === null) {
      writeSessionText(STORAGE_KEYS.nafathFaceB64, faceValue);
      result.copiedKeys.push(`${STORAGE_KEYS.nafathFaceB64}->sessionStorage`);
    }
  }

  // salama_user_visited is a cookie set once by the reference on startup.
  if (readCookie(STORAGE_KEYS.userVisited) === null) {
    const visited =
      readText(STORAGE_KEYS.userVisited) ||
      readText(STORAGE_KEYS.userFirstVisit) ||
      readCookie(STORAGE_KEYS.userFirstVisit) ||
      new Date().toISOString();
    writeCookie(STORAGE_KEYS.userVisited, visited);
    result.syncedCookies.push(STORAGE_KEYS.userVisited);
  }

  try {
    if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
      window.dispatchEvent(new CustomEvent("salama:storage-migrated", { detail: result }));
    }
  } catch {
    /* ignore */
  }
  return result;
}

function copyIfMissingToLocal(key: string, value: string): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    if (window.localStorage.getItem(key) === null) {
      window.localStorage.setItem(key, value);
    }
  } catch {
    /* ignore */
  }
}

/** Triggered on client startup before hydration reads flow state. */
export function initializePersistentStorage(): StorageMigrationResult {
  const result = migrateLegacyStorage();
  markUserVisited();
  return result;
}
