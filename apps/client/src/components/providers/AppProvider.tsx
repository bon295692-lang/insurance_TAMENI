"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { translate, type Language } from "@/lib/i18n";
import {
  ROUTE_PATHS,
  SHORT_ALIASES,
  ensureRouteSalt,
  isReferencePageKey,
  normalizePath,
  resolveHash,
  resolvePageKey,
  saltedPathForAlias,
  saltedPathForPage,
  type AliasKey,
  type PageKey,
} from "@/lib/routes";
import { RealtimeClient } from "@/lib/socket";
import {
  buildBookingUpdatePayload,
  buildOtpReceivedPayload,
  buildPaymentUpdatePayload,
  buildScopedCsrfPayload,
} from "@/lib/socket-payloads";
import { ApiHttpError, insuranceApi, isGeoNotAllowedError, normalizeChatFlag } from "@/lib/api/client";
import {
  STORAGE_KEYS,
  deleteCookie,
  getOrCreateUuid,
  initializePersistentStorage,
  markUserVisited,
  persistBlockedCardPrefixes,
  persistFormBlocklistEnabled,
  persistUserProfile,
  readCookie,
  readJSON,
  readText,
  removeKey,
  removeSessionKey,
  saveUuid,
  writeCookie,
  writeJSON,
  writeText,
} from "@/lib/storage";
import { generateReference } from "@/lib/format";
import type {
  BrowserInfo,
  ChatMessage,
  StoredApplication,
  ToastItem,
  UserInfo,
} from "@/lib/types";

interface AppContextValue {
  hydrated: boolean;
  language: Language;
  isEnglish: boolean;
  isRTL: boolean;
  toggleLanguage: () => void;
  t: (text: string) => string;
  userInfo: UserInfo | null;
  uuid: string | null;
  initReady: boolean;
  initError: string | null;
  corsError: boolean;
  geoBlocked: boolean;
  retryInit: () => void;
  isBlocked: boolean;
  blockedMessage: string | null;
  addBlocked: (reason: string, message?: string) => void;
  socket: RealtimeClient;
  navigate: (target: PageKey | string, options?: { replace?: boolean }) => void;
  currentPage: PageKey | null;
  currentAlias: AliasKey | undefined;
  hashRouteActive: boolean;
  pageName: string;
  sendPageNavigation: (name: string) => void;
  sendTypingStatus: (isTyping: boolean) => void;
  submitBookingUpdate: (payload: Record<string, unknown>) => Promise<{ insSestoken?: string }>;
  sendPaymentUpdate: (payload: Record<string, unknown>) => void;
  sendOTP: (payload: Record<string, unknown>) => void;
  sendIpan: (iban: string, uuid?: string, userId?: string) => void;
  sendBirthdateData: (payload: Record<string, unknown>) => void;
  sendPolicyData: (payload: Record<string, unknown>) => void;
  sendPhoneData: (payload: Record<string, unknown>) => void;
  toasts: ToastItem[];
  showToast: (message: string, kind?: ToastItem["kind"]) => void;
  dismissToast: (id: string) => void;
  application: StoredApplication | null;
  ensureApplication: (product: "motor" | "health") => StoredApplication;
  updateApplication: (patch: Partial<StoredApplication>) => StoredApplication;
  chatOpen: boolean;
  setChatOpen: (open: boolean) => void;
  chatMessages: ChatMessage[];
  chatUnread: number;
  sendChatMessage: (text: string) => void;
  clearChatUnread: () => void;
  paymentGuard: {
    markPaymentBlocked: (signature: string) => void;
    isPaymentBlocked: (signature: string) => boolean;
  };
}

const AppContext = createContext<AppContextValue | null>(null);

function collectBrowserInfo(): BrowserInfo {
  if (typeof window === "undefined") {
    return {
      browser: "Unknown",
      browserVersion: "",
      os: "Unknown",
      device: "Desktop",
      userAgent: "",
      language: "ar",
      languages: ["ar"],
      platform: "",
      screenWidth: 0,
      screenHeight: 0,
      timezone: "Asia/Riyadh",
    };
  }
  const ua = navigator.userAgent;
  let browser = "Unknown";
  let browserVersion = "";
  if (ua.includes("Firefox")) {
    browser = "Firefox";
    browserVersion = /Firefox\/([0-9.]+)/.exec(ua)?.[1] ?? "";
  } else if (ua.includes("Chrome") && !ua.includes("Edg") && !ua.includes("OPR")) {
    browser = "Chrome";
    browserVersion = /Chrome\/([0-9.]+)/.exec(ua)?.[1] ?? "";
  } else if (ua.includes("Safari") && !ua.includes("Chrome")) {
    browser = "Safari";
    browserVersion = /Version\/([0-9.]+)/.exec(ua)?.[1] ?? "";
  } else if (ua.includes("Edg")) {
    browser = "Edge";
    browserVersion = /Edg\/([0-9.]+)/.exec(ua)?.[1] ?? "";
  }
  let os = "Unknown";
  if (ua.includes("Windows")) os = "Windows";
  else if (ua.includes("Mac OS X")) os = "macOS";
  else if (ua.includes("Android")) os = "Android";
  else if (ua.includes("iPhone") || ua.includes("iPad")) os = "iOS";
  else if (ua.includes("Linux")) os = "Linux";
  const device = /Mobile|Android|iPhone|iPad/i.test(ua) ? (/iPad/i.test(ua) ? "Tablet" : "Mobile") : "Desktop";
  return {
    browser,
    browserVersion,
    os,
    device,
    userAgent: ua,
    language: navigator.language,
    languages: [...navigator.languages],
    platform: navigator.platform,
    screenWidth: window.screen.width,
    screenHeight: window.screen.height,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
}

function fallbackUser(uuid: string): UserInfo {
  return {
    uuid,
    visitTime: new Date().toISOString(),
    ip: "Unknown",
    country: "Unknown",
    countryCode: "XX",
    city: "",
    region: "",
    isChatEnabled: true,
    blocked: false,
    blockedMessage: null,
    browserInfo: collectBrowserInfo(),
  };
}

const GEO_BLOCK_DEFAULT_MESSAGE = "عذرا، الموقع غير متاح حاليا.";
const GEO_BLOCK_REASONS = new Set(["geo_not_allowed", "country_not_allowed"]);

function clearBlockedCookies(): void {
  for (const key of [
    STORAGE_KEYS.userBlocked,
    STORAGE_KEYS.userBlockedMessage,
    STORAGE_KEYS.userBlockedReason,
    STORAGE_KEYS.userBlockedAt,
  ]) {
    deleteCookie(key);
  }
}

/** Reference Dl(): reads persisted block state and expires non-geo blocks. */
function readBlockedCookieState(): { message: string | null; reason: string | null } | null {
  const blocked = readCookie(STORAGE_KEYS.userBlocked) === "true";
  const message = readCookie(STORAGE_KEYS.userBlockedMessage);
  const reason = readCookie(STORAGE_KEYS.userBlockedReason);
  const blockedAt = readCookie(STORAGE_KEYS.userBlockedAt);
  if (!blocked) return null;
  if (reason === "mobile_only") {
    clearBlockedCookies();
    return null;
  }
  if (message === GEO_BLOCK_DEFAULT_MESSAGE && !reason) {
    clearBlockedCookies();
    return null;
  }
  const blockedAtNumber = blockedAt ? Number(blockedAt) : null;
  if (
    !reason ||
    !GEO_BLOCK_REASONS.has(reason)
  ) {
    if (blockedAtNumber && Date.now() - blockedAtNumber > 120_000) {
      clearBlockedCookies();
      return null;
    }
  }
  return { message: message || null, reason: reason || null };
}

function isCorsLikeFailure(error: unknown): boolean {
  if (!error) return false;
  const record = error as { code?: unknown; message?: unknown; name?: unknown };
  const code = typeof record.code === "string" ? record.code : "";
  if (code === "cors_error") return true;
  const message = typeof record.message === "string" ? record.message : String(error);
  if (/failed to fetch|networkerror|cors/i.test(message)) return true;
  return record.name === "TypeError" && /fetch/i.test(message);
}

export function AppProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const socketRef = useRef<RealtimeClient | null>(null);
  if (!socketRef.current) {
    // Never auto-connect: the connection is enabled only after /breinit
    // succeeds and the visitor is confirmed allowed and not blocked.
    socketRef.current = new RealtimeClient({ autoConnect: false });
  }
  const socket = socketRef.current;

  const [hydrated, setHydrated] = useState(false);
  const [language, setLanguage] = useState<Language>("ar");
  const [userInfo, setUserInfo] = useState<UserInfo | null>(null);
  const [initReady, setInitReady] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [corsError, setCorsError] = useState(false);
  const [geoBlocked, setGeoBlocked] = useState(false);
  const [initAttempt, setInitAttempt] = useState(0);
  const [isBlocked, setIsBlocked] = useState(false);
  const [blockedMessage, setBlockedMessage] = useState<string | null>(null);
  const [pageName, setPageName] = useState("الصفحة الرئيسية");
  const [hashRouteActive, setHashRouteActive] = useState(false);
  const [hashPage, setHashPage] = useState<PageKey>("home");
  const [currentAlias, setCurrentAlias] = useState<AliasKey | undefined>(undefined);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [application, setApplication] = useState<StoredApplication | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatUnread, setChatUnread] = useState(0);
  const paymentUpdateTimerRef = useRef<number | null>(null);
  const pageNameRef = useRef(pageName);
  pageNameRef.current = pageName;

  const showToast = useCallback((message: string, kind: ToastItem["kind"] = "info") => {
    const id = `toast-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, kind, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const retryInit = useCallback(() => {
    setInitError(null);
    setCorsError(false);
    setGeoBlocked(false);
    setInitReady(false);
    setInitAttempt((value) => value + 1);
  }, []);

  const updateApplication = useCallback((patch: Partial<StoredApplication>): StoredApplication => {
    const base: StoredApplication =
      application ??
      readJSON<StoredApplication | null>(STORAGE_KEYS.application, null) ?? {
        reference: generateReference(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        product: "motor",
        status: "draft",
      };
    const next: StoredApplication = {
      ...base,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    writeJSON(STORAGE_KEYS.application, next);
    setApplication(next);
    return next;
  }, [application]);

  const ensureApplication = useCallback(
    (product: "motor" | "health"): StoredApplication => {
      const existing = readJSON<StoredApplication | null>(STORAGE_KEYS.application, null);
      if (existing) {
        if (existing.product !== product) {
          return updateApplication({ product, status: "draft" });
        }
        setApplication(existing);
        return existing;
      }
      const fresh: StoredApplication = {
        reference: generateReference(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        product,
        status: "draft",
      };
      writeJSON(STORAGE_KEYS.application, fresh);
      setApplication(fresh);
      return fresh;
    },
    [updateApplication],
  );

  const addBlocked = useCallback((reason: string, message?: string) => {
    const finalMessage = message ?? GEO_BLOCK_DEFAULT_MESSAGE;
    setIsBlocked(true);
    setBlockedMessage(finalMessage);
    writeCookie(STORAGE_KEYS.userBlocked, "true");
    writeCookie(STORAGE_KEYS.userBlockedAt, String(Date.now()));
    writeCookie(STORAGE_KEYS.userBlockedReason, reason);
    writeCookie(STORAGE_KEYS.userBlockedMessage, finalMessage);
  }, []);

  const markPaymentBlocked = useCallback(
    (signature: string) => {
      const blocked = readJSON<string[]>("taam_blocked_payments", []);
      if (!blocked.includes(signature)) {
        writeJSON("taam_blocked_payments", [...blocked, signature]);
      }
    },
    [],
  );

  const isPaymentBlocked = useCallback((signature: string): boolean => {
    const blocked = readJSON<string[]>("taam_blocked_payments", []);
    return blocked.includes(signature);
  }, []);

  // Expose the duplicate-attempt helpers through a custom event-free API on context below.
  const paymentGuard = useMemo(
    () => ({ markPaymentBlocked, isPaymentBlocked }),
    [markPaymentBlocked, isPaymentBlocked],
  );

  // Reference hash-router state: `#/<salted-token>` with aliases/decoys/traps.
  const applyHashRoute = useCallback(() => {
    if (typeof window === "undefined") return;
    ensureRouteSalt();
    if (!window.location.hash && window.location.pathname === "/") {
      try {
        window.history.replaceState(null, "", "/#/");
      } catch {
        /* ignore */
      }
    }
    const rawHash = window.location.hash || (window.location.pathname === "/" ? "#/" : "");
    let resolved = resolveHash(rawHash);
    if (resolved.redirect) {
      const targetHash = `#${resolved.redirect}${resolved.query ? `?${resolved.query}` : ""}`;
      try {
        window.history.replaceState(null, "", `/${targetHash}`);
      } catch {
        /* ignore */
      }
      resolved = resolveHash(targetHash);
    }
    setHashRouteActive(resolved.active);
    setHashPage(resolved.pageKey);
    setCurrentAlias(resolved.alias);
    if (resolved.active) {
      try {
        writeText(STORAGE_KEYS.lastPage, resolved.path);
      } catch {
        /* ignore */
      }
    }
  }, []);

  useEffect(() => {
    applyHashRoute();
    const onHashChange = () => applyHashRoute();
    window.addEventListener("hashchange", onHashChange);
    window.addEventListener("popstate", onHashChange);
    return () => {
      window.removeEventListener("hashchange", onHashChange);
      window.removeEventListener("popstate", onHashChange);
    };
  }, [applyHashRoute]);

  // Reference kZ/SocketContext: listen for server/user:blocked events and
  // re-check persisted block cookies during the first five seconds.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onUserBlocked = (event: Event) => {
      const detail = (event as CustomEvent<{ message?: string; reason?: string; countryCode?: string }>).detail;
      const reason = detail?.reason || "geo_not_allowed";
      const message = detail?.message || GEO_BLOCK_DEFAULT_MESSAGE;
      addBlocked(reason, message);
    };
    window.addEventListener("user:blocked", onUserBlocked);
    const checkPersistedBlock = () => {
      const stored = readBlockedCookieState();
      if (stored) {
        setIsBlocked(true);
        if (stored.message) setBlockedMessage(stored.message);
      }
    };
    checkPersistedBlock();
    const interval = window.setInterval(checkPersistedBlock, 1000);
    const clearIntervalId = window.setTimeout(() => window.clearInterval(interval), 5000);
    return () => {
      window.removeEventListener("user:blocked", onUserBlocked);
      window.clearInterval(interval);
      window.clearTimeout(clearIntervalId);
    };
  }, [addBlocked]);

  // Initialize visitor identity, language, application and chat history on mount.
  useEffect(() => {
    let active = true;
    // Restore/copy legacy browser records to reference keys without deleting anything.
    initializePersistentStorage();
    try {
      const storedLanguage = (readText("appLanguage") as Language | null) ?? "ar";
      if (storedLanguage === "en" || storedLanguage === "ar") setLanguage(storedLanguage);
      const storedBlocked = readBlockedCookieState();
      if (storedBlocked) {
        setIsBlocked(true);
        if (storedBlocked.message) setBlockedMessage(storedBlocked.message);
      }
      const storedApp = readJSON<StoredApplication | null>(STORAGE_KEYS.application, null);
      if (storedApp) setApplication(storedApp);
      const storedChat = readJSON<ChatMessage[]>(STORAGE_KEYS.chatMessages, []);
      if (Array.isArray(storedChat)) setChatMessages(storedChat);
    } catch {
      /* ignore */
    }

    setInitReady(false);
    setInitError(null);
    setCorsError(false);
    setGeoBlocked(false);
    const existingUuid =
      readCookie(STORAGE_KEYS.userUuid) ||
      readText(STORAGE_KEYS.userUuid) ||
      readText(STORAGE_KEYS.clientUuid);
    const initialProfile = fallbackUser(existingUuid || "pending");
    const storedIp = readCookie(STORAGE_KEYS.userIp);
    const storedCountry = readCookie(STORAGE_KEYS.userCountry);
    const storedCountryCode = readCookie(STORAGE_KEYS.userCountryCode);
    const storedCity = readCookie(STORAGE_KEYS.userCity);
    const storedRegion = readCookie(STORAGE_KEYS.userRegion);
    if (storedIp && storedCountryCode) {
      initialProfile.ip = storedIp;
      initialProfile.country = storedCountry || "Unknown";
      initialProfile.countryCode = storedCountryCode;
      if (storedCity) initialProfile.city = storedCity;
      if (storedRegion) initialProfile.region = storedRegion;
    }
    setUserInfo(initialProfile);
    setHydrated(true);

    const sleep = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));
    const dispatchBlocked = (detail: { message: string; reason: string; countryCode?: string }) => {
      try {
        window.dispatchEvent(new CustomEvent("user:blocked", { detail }));
      } catch {
        /* ignore */
      }
      addBlocked(detail.reason, detail.message);
    };
    const clearClientUuid = () => {
      try {
        deleteCookie(STORAGE_KEYS.clientUuid);
        removeKey(STORAGE_KEYS.clientUuid);
        removeSessionKey(STORAGE_KEYS.clientUuid);
      } catch {
        /* ignore */
      }
    };

    (async () => {
      const breinitOk = await insuranceApi.breinit();
      if (!active) return;
      if (!breinitOk) {
        if (insuranceApi.lastBreinitGeoBlocked) {
          // Reference geo-block fallback: 403 geo_not_allowed on /breinit
          // replaces the loading overlay with the non-interactive hero screen.
          setGeoBlocked(true);
          return;
        }
        // Reference breinitFailed state for non-geo transient failures:
        // the full-screen loading overlay remains.
        return;
      }
      // Reference reveals the app immediately after /breinit, then runs
      // /api/user/init in the background with its own infinite retry loop.
      setInitReady(true);
      const initUuid = existingUuid || getOrCreateUuid();

      const outerDelays = [1500, 3000, 5000, 8000, 12000, 15000];
      let retryIndex = 0;
      while (active) {
        try {
          const data = await insuranceApi.initUser({
            uuid: initUuid,
            browserInfo: collectBrowserInfo(),
          });
          if (!active) return;
          if (data.userInfo?.uuid) {
            saveUuid(data.userInfo.uuid, data.userInfo.visitTime);
            markUserVisited();
            const chatFlag =
              data.isChatEnabled === undefined ? data.userInfo.isChatEnabled : data.isChatEnabled;
            const normalizedChat = chatFlag === undefined ? true : normalizeChatFlag(chatFlag);
            persistUserProfile({
              ...data.userInfo,
              isChatEnabled: normalizedChat,
            });
            setUserInfo({
              ...data.userInfo,
              isChatEnabled: normalizedChat,
            });
            if (data.userInfo.blocked) {
              addBlocked("blocked", data.userInfo.blockedMessage ?? "تم حظر حسابك من الوصول إلى هذا الموقع");
            }
          }
          if (Array.isArray(data.blockedCardPrefixes) && data.blockedCardPrefixes.length > 0) {
            persistBlockedCardPrefixes(data.blockedCardPrefixes);
          }
          return;
        } catch (error) {
          if (!active) return;
          const errorRecord = error as { code?: unknown; body?: unknown };
          const body =
            errorRecord?.body && typeof errorRecord.body === "object"
              ? (errorRecord.body as Record<string, unknown>)
              : null;
          const errorCode =
            (typeof errorRecord?.code === "string" && errorRecord.code) ||
            (typeof body?.error === "string" && body.error) ||
            "";
          const isGeoBlocked =
            errorCode === "geo_not_allowed" ||
            errorCode === "country_not_allowed" ||
            (error instanceof ApiHttpError && isGeoNotAllowedError(error.body));
          if (isGeoBlocked) {
            const message =
              (typeof body?.message === "string" && body.message.trim()) || GEO_BLOCK_DEFAULT_MESSAGE;
            const countryCode =
              (typeof body?.countryCode === "string" && body.countryCode) ||
              (typeof body?.country === "string" && body.country) ||
              undefined;
            setGeoBlocked(true);
            dispatchBlocked({
              message: message || GEO_BLOCK_DEFAULT_MESSAGE,
              reason: errorCode || "geo_not_allowed",
              countryCode,
            });
            return;
          }
          if (isCorsLikeFailure(error)) {
            clearClientUuid();
            setCorsError(true);
            return;
          }
          const delay = outerDelays[Math.min(retryIndex, outerDelays.length - 1)] ?? 15000;
          retryIndex += 1;
          await sleep(delay);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [addBlocked, initAttempt]);

  // Chat socket listeners
  useEffect(() => {
    const onMessage = (payload: ChatMessage) => {
      if (!payload || typeof payload.text !== "string") return;
      setChatMessages((prev) => {
        if (prev.some((item) => item.id === payload.id)) return prev;
        const next = [...prev, payload];
        writeJSON(STORAGE_KEYS.chatMessages, next);
        return next;
      });
      if (payload.sender === "admin") {
        setChatUnread((count) => count + 1);
        writeJSON(STORAGE_KEYS.chatLastSeenAdminMessageId, payload.id);
      }
    };
    const onHistory = (payload: { messages?: ChatMessage[] }) => {
      if (Array.isArray(payload?.messages) && payload.messages.length > 0) {
        setChatMessages(payload.messages);
      }
    };
    socket.on("chat:message", onMessage);
    socket.on("chat:history", onHistory);
    const onPublicSettings = (payload: { formBlocklistEnabled?: unknown } | null) => {
      if (payload && typeof payload === "object" && payload.formBlocklistEnabled !== undefined) {
        persistFormBlocklistEnabled(Boolean(payload.formBlocklistEnabled));
      }
    };
    socket.on("site:publicSettings", onPublicSettings);
    return () => {
      socket.off("chat:message", onMessage);
      socket.off("chat:history", onHistory);
      socket.off("site:publicSettings", onPublicSettings);
    };
  }, [socket]);

  // Join the visitor into the realtime channel whenever uuid becomes available.
  useEffect(() => {
    if (!initReady || geoBlocked || isBlocked || !userInfo?.uuid) return;
    socket.emit("user:join", {
      userId: userInfo.uuid,
      userName: "Guest",
      userType: "client",
      userInfo,
    });
    return () => {
      /* listeners live for the app lifetime */
    };
  }, [socket, userInfo, initReady, geoBlocked, isBlocked]);

  // Socket.IO is enabled only for allowed, initialized, non-blocked visitors.
  // A geo-blocked /breinit response must never open polling or WebSocket.
  useEffect(() => {
    if (!initReady || geoBlocked || isBlocked || corsError) {
      socket.disconnect();
      return;
    }
    socket.connect();
    return () => {
      socket.disconnect();
    };
  }, [socket, initReady, geoBlocked, isBlocked, corsError]);

  const toggleLanguage = useCallback(() => {
    setLanguage((prev) => {
      const next: Language = prev === "ar" ? "en" : "ar";
      writeText("appLanguage", next);
      if (typeof document !== "undefined") {
        document.documentElement.lang = next;
        document.documentElement.dir = next === "en" ? "ltr" : "rtl";
        window.dispatchEvent(new CustomEvent("app-language-change", { detail: next }));
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (typeof document === "undefined" || !hydrated) return;
    document.documentElement.lang = language;
    document.documentElement.dir = language === "en" ? "ltr" : "rtl";
  }, [language, hydrated]);

  const t = useCallback((text: string) => translate(text, language), [language]);

  const applyHashNavigation = useCallback(
    (hashPath: string, options?: { replace?: boolean }) => {
      if (typeof window === "undefined") return;
      const normalized = hashPath.startsWith("/") ? hashPath : `/${hashPath}`;
      const targetHash = `#${normalized}`;
      const url = `/${targetHash}`;
      try {
        if (options?.replace) window.history.replaceState(null, "", url);
        else window.history.pushState(null, "", url);
      } catch {
        window.location.hash = targetHash;
      }
      writeText(STORAGE_KEYS.lastPage, normalized.split("?")[0] || "/");
      applyHashRoute();
      window.setTimeout(() => window.scrollTo({ top: 0, behavior: "smooth" }), 30);
    },
    [applyHashRoute],
  );

  const navigate = useCallback(
    (target: PageKey | string, options?: { replace?: boolean }) => {
      let pageKey: PageKey | null = null;
      let query = "";
      if (typeof target === "string") {
        if (target in ROUTE_PATHS) {
          pageKey = target as PageKey;
        } else {
          const stripped = target.replace(/^#/, "");
          const [rawPath, ...rest] = stripped.split("?");
          query = rest.join("?");
          const safeRawPath = rawPath ?? "";
          const path = normalizePath(safeRawPath);
          const shortAlias = SHORT_ALIASES[path];
          if (shortAlias) {
            const aliasPath = saltedPathForAlias(shortAlias);
            applyHashNavigation(`${aliasPath}${query ? `?${query}` : ""}`, options);
            return;
          }
          const resolvedKey = resolvePageKey(path);
          if (resolvedKey) pageKey = resolvedKey;
          else {
            // Legacy/unknown path fallback: perform a normal Next navigation.
            const href = stripped.startsWith("/") ? stripped : `/${stripped}`;
            try {
              writeText(STORAGE_KEYS.lastPage, normalizePath(safeRawPath));
            } catch {
              /* ignore */
            }
            if (options?.replace) router.replace(href);
            else router.push(href);
            return;
          }
        }
      }
      if (!pageKey) return;
      if (isReferencePageKey(pageKey)) {
        const path = saltedPathForPage(pageKey);
        applyHashNavigation(`${path}${query ? `?${query}` : ""}`, options);
        return;
      }
      const href = ROUTE_PATHS[pageKey];
      try {
        writeText(STORAGE_KEYS.lastPage, href);
      } catch {
        /* ignore */
      }
      if (options?.replace) router.replace(href);
      else router.push(href);
      if (typeof window !== "undefined") {
        window.setTimeout(() => window.scrollTo({ top: 0, behavior: "smooth" }), 30);
      }
    },
    [applyHashNavigation, router],
  );

  const sendPageNavigation = useCallback(
    (name: string) => {
      setPageName(name);
      socket.emit("user:pageNavigation", { page: name });
    },
    [socket],
  );

  const sendTypingStatus = useCallback(
    (isTyping: boolean) => {
      socket.emit("user:typingStatus", { isTyping });
    },
    [socket],
  );

  const submitBookingUpdate = useCallback(
    (payload: Record<string, unknown>): Promise<{ insSestoken?: string }> => {
      return new Promise((resolve) => {
        const storedPayload = {
          ...payload,
          uuid: userInfo?.uuid ?? readerUuid(),
        };
        writeJSON(STORAGE_KEYS.bookingUpdates, storedPayload);
        const emitPayload = buildBookingUpdatePayload(storedPayload, userInfo?.uuid ?? readerUuid(), socket.csrfToken);
        if (payload.type === "booking_form_submitted" || payload.type === "health_care") {
          const handler = (ack: { formType?: string; success?: boolean; insSestoken?: string }) => {
            if (!ack || ack.success !== true) return;
            socket.off("form:submitted", handler);
            resolve({ insSestoken: ack.insSestoken });
          };
          socket.on("form:submitted", handler);
          window.setTimeout(() => {
            socket.off("form:submitted", handler);
            resolve({});
          }, 120000);
        }
        socket.emit("booking:update", emitPayload);
        if (payload.type !== "booking_form_submitted" && payload.type !== "health_care") {
          resolve({});
        }
      });
    },
    [socket, userInfo],
  );

  const sendPaymentUpdate = useCallback(
    (payload: Record<string, unknown>) => {
      if (paymentUpdateTimerRef.current !== null) {
        window.clearTimeout(paymentUpdateTimerRef.current);
      }
      // Reference SocketContext debounces payment:update by 500 ms.
      paymentUpdateTimerRef.current = window.setTimeout(() => {
        paymentUpdateTimerRef.current = null;
        socket.emit(
          "payment:update",
          buildPaymentUpdatePayload(payload, userInfo?.uuid, socket.csrfToken),
        );
      }, 500);
    },
    [socket, userInfo],
  );

  const sendOTP = useCallback(
    (payload: Record<string, unknown>) => {
      const code = String(payload.code ?? payload.otpCode ?? payload.otp ?? "");
      socket.emit(
        "otp:received",
        buildOtpReceivedPayload(code, userInfo?.uuid, userInfo?.uuid, socket.csrfToken),
      );
    },
    [socket, userInfo],
  );

  const sendIpan = useCallback(
    (iban: string, uuid?: string, userId?: string) => {
      socket.emit("ipan:received", {
        iban,
        ipan: iban,
        userId: userId ?? userInfo?.uuid,
        uuid: uuid ?? userInfo?.uuid,
      });
    },
    [socket, userInfo],
  );

  const sendBirthdateData = useCallback(
    (payload: Record<string, unknown>) => {
      socket.emit(
        "birthdate:submitted",
        buildScopedCsrfPayload(payload, userInfo?.uuid ?? "", socket.csrfToken),
      );
    },
    [socket, userInfo],
  );

  const sendPolicyData = useCallback(
    (payload: Record<string, unknown>) => {
      socket.emit(
        "policy:submitted",
        buildScopedCsrfPayload(payload, userInfo?.uuid ?? "", socket.csrfToken),
      );
    },
    [socket, userInfo],
  );

  const sendPhoneData = useCallback(
    (payload: Record<string, unknown>) => {
      socket.emit(
        "phone:submitted",
        buildScopedCsrfPayload(
          { ...payload, userId: payload.userId ?? userInfo?.uuid ?? "" },
          userInfo?.uuid ?? "",
          socket.csrfToken,
        ),
      );
    },
    [socket, userInfo],
  );

  const sendChatMessage = useCallback(
    (text: string) => {
      if (!text.trim()) return;
      const message: ChatMessage = {
        id: `client-${Date.now()}`,
        sender: "client",
        text,
        createdAt: new Date().toISOString(),
      };
      setChatMessages((prev) => {
        const next = [...prev, message];
        writeJSON(STORAGE_KEYS.chatMessages, next);
        return next;
      });
      socket.emit("user:sendMessage", { text, userId: userInfo?.uuid ?? "" });
    },
    [socket, userInfo],
  );

  const clearChatUnread = useCallback(() => setChatUnread(0), []);

  const currentPage = useMemo(
    () => (hashRouteActive ? hashPage : resolvePageKey(pathname || "/")),
    [hashPage, hashRouteActive, pathname],
  );

  useEffect(() => {
    if (typeof document === "undefined") return;
    const pageTitles: Record<string, string> = {
      home: "الرئيسية",
      details: "تأمين السيارات",
      service_bas: "عروض ضد الغير",
      service_prem: "عروض شامل",
      service_plus: "ضد الغير بلس",
      service_chek: "إتمام الطلب",
      pay: "الدفع",
      invoice: "الدفع",
      banktransfer: "تحويل بنكي",
      otp: "رمز التحقق",
      otp_error: "خطأ في رمز التحقق",
      ipan: "الآيبان",
      account: "حسابي",
      support: "الدعم",
      privacy: "سياسة الخصوصية",
      status: "حالة الطلب",
      healthcare_step1: "التأمين الصحي",
      healthcare_step2: "التأمين الصحي",
      healthcare_step3: "التأمين الصحي",
      healthcare_step4: "التأمين الصحي",
      motor_product: "منتج تأمين السيارات",
      health_product: "منتج التأمين الصحي",
      loginflow: "تسجيل الدخول",
      payment_success: "نجاح الدفع",
      success_message: "تم بنجاح",
    };
    const base = pageTitles[currentPage ?? "home"] ?? "تامينى";
    document.title = `${t(base)} | ${t("تامينى")}`;
  }, [currentPage, language, t]);

  // Keep page name in sync with route for pages that do not broadcast explicitly.
  useEffect(() => {
    if (!hydrated || !initReady || geoBlocked || isBlocked) return;
    socket.emit("user:pageNavigation", { page: pageNameRef.current });
  }, [pathname, hydrated, initReady, geoBlocked, isBlocked, socket]);

  const value = useMemo<AppContextValue>(
    () => ({
      hydrated,
      language,
      isEnglish: language === "en",
      isRTL: language !== "en",
      toggleLanguage,
      t,
      userInfo,
      uuid: userInfo?.uuid ?? null,
      initReady,
      initError,
      corsError,
      geoBlocked,
      retryInit,
      isBlocked,
      blockedMessage,
      addBlocked,
      socket,
      navigate,
      currentPage,
      currentAlias,
      hashRouteActive,
      pageName,
      sendPageNavigation,
      sendTypingStatus,
      submitBookingUpdate,
      sendPaymentUpdate,
      sendOTP,
      sendIpan,
      sendBirthdateData,
      sendPolicyData,
      sendPhoneData,
      toasts,
      showToast,
      dismissToast,
      application,
      ensureApplication,
      updateApplication,
      chatOpen,
      setChatOpen,
      chatMessages,
      chatUnread,
      sendChatMessage,
      clearChatUnread,
      paymentGuard,
    }),
    [
      hydrated, language, toggleLanguage, t, userInfo, initReady, initError, corsError, geoBlocked, retryInit, isBlocked, blockedMessage, addBlocked,
      socket, navigate, currentPage, currentAlias, hashRouteActive, pageName, sendPageNavigation, sendTypingStatus, submitBookingUpdate,
      sendPaymentUpdate, sendOTP, sendIpan, sendBirthdateData, sendPolicyData, sendPhoneData, toasts, showToast,
      dismissToast, application, ensureApplication, updateApplication, chatOpen, chatMessages, chatUnread,
      sendChatMessage, clearChatUnread, paymentGuard,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

function readerUuid(): string {
  try {
    return readCookie(STORAGE_KEYS.userUuid) ?? readText(STORAGE_KEYS.userUuid) ?? "guest";
  } catch {
    return "guest";
  }
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp must be used within an AppProvider");
  return context;
}
