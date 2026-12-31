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
import { ApiHttpError, insuranceApi, isGeoNotAllowedError, normalizeChatFlag } from "@/lib/api/client";
import {
  STORAGE_KEYS,
  getOrCreateUuid,
  initializePersistentStorage,
  persistBlockedCardPrefixes,
  persistFormBlocklistEnabled,
  persistUserProfile,
  readCookie,
  readJSON,
  readText,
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
    ip: "127.0.0.1",
    country: "Saudi Arabia",
    countryCode: "SA",
    city: "Riyadh",
    region: "Riyadh",
    isChatEnabled: true,
    blocked: false,
    blockedMessage: null,
    browserInfo: collectBrowserInfo(),
  };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const socketRef = useRef<RealtimeClient | null>(null);
  if (!socketRef.current) {
    socketRef.current = new RealtimeClient();
  }
  const socket = socketRef.current;

  const [hydrated, setHydrated] = useState(false);
  const [language, setLanguage] = useState<Language>("ar");
  const [userInfo, setUserInfo] = useState<UserInfo | null>(null);
  const [initReady, setInitReady] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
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
    setIsBlocked(true);
    setBlockedMessage(message ?? "تم حظر حسابك من الوصول إلى هذا الموقع");
    writeCookie(STORAGE_KEYS.userBlocked, reason);
    const blockedAt = new Date().toISOString();
    writeCookie(STORAGE_KEYS.userBlockedAt, blockedAt);
    writeCookie(STORAGE_KEYS.userBlockedReason, reason);
    if (message) {
      writeCookie(STORAGE_KEYS.userBlockedMessage, message);
    }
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

  // Initialize visitor identity, language, application and chat history on mount.
  useEffect(() => {
    let active = true;
    // Restore/copy legacy browser records to reference keys without deleting anything.
    initializePersistentStorage();
    try {
      const storedLanguage = (readText("appLanguage") as Language | null) ?? "ar";
      if (storedLanguage === "en" || storedLanguage === "ar") setLanguage(storedLanguage);
      const storedBlocked = readCookie(STORAGE_KEYS.userBlocked) ?? readText(STORAGE_KEYS.userBlocked);
      if (storedBlocked === "true" || storedBlocked) {
        setIsBlocked(true);
        setBlockedMessage(
          readCookie(STORAGE_KEYS.userBlockedMessage) ||
            readText(STORAGE_KEYS.userBlockedMessage) ||
            "تم حظر حسابك من الوصول إلى هذا الموقع"
        );
      }
      const storedApp = readJSON<StoredApplication | null>(STORAGE_KEYS.application, null);
      if (storedApp) setApplication(storedApp);
      const storedChat = readJSON<ChatMessage[]>(STORAGE_KEYS.chatMessages, []);
      if (Array.isArray(storedChat)) setChatMessages(storedChat);
    } catch {
      /* ignore */
    }

    const uuid = getOrCreateUuid();
    const fallback = fallbackUser(uuid);
    setUserInfo(fallback);
    setHydrated(true);

    (async () => {
      try {
        setInitError(null);
        const breinitOk = await insuranceApi.breinit();
        if (!breinitOk) {
          if (insuranceApi.lastBreinitGeoBlocked) {
            if (active) {
              setGeoBlocked(true);
              setInitReady(true);
            }
            return;
          }
          throw new Error("breinit_failed");
        }
        const data = await insuranceApi.initUser({ uuid, browserInfo: collectBrowserInfo() });
        if (!active) return;
        if (data.userInfo?.uuid) {
          saveUuid(data.userInfo.uuid, data.userInfo.visitTime);
          const chatFlag =
            data.isChatEnabled === undefined ? data.userInfo.isChatEnabled : data.isChatEnabled;
          persistUserProfile({
            ...data.userInfo,
            isChatEnabled: chatFlag === undefined ? true : normalizeChatFlag(chatFlag),
          });
          setUserInfo({
            ...data.userInfo,
            isChatEnabled: chatFlag === undefined ? true : normalizeChatFlag(chatFlag),
          });
          if (data.userInfo.blocked) {
            addBlocked("blocked", data.userInfo.blockedMessage ?? "تم حظر حسابك من الوصول إلى هذا الموقع");
          }
        }
        if (Array.isArray(data.blockedCardPrefixes) && data.blockedCardPrefixes.length > 0) {
          persistBlockedCardPrefixes(data.blockedCardPrefixes);
        }
      } catch (error) {
        if (active) {
          const geoRestricted =
            (error instanceof ApiHttpError &&
              (error.code === "geo_not_allowed" ||
                error.code === "country_not_allowed" ||
                isGeoNotAllowedError(error.body))) ||
            /geo_not_allowed|country_not_allowed/.test(String(error));
          if (geoRestricted) {
            setGeoBlocked(true);
            setInitReady(true);
            return;
          }
          setUserInfo(fallback);
          saveUuid(uuid, fallback.visitTime);
          persistUserProfile(fallback);
          setInitError("تعذر الاتصال بالخدمة. تم تشغيل الوضع المحلي المؤقت.");
        }
      } finally {
        if (active) setInitReady(true);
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
    if (!userInfo?.uuid) return;
    socket.emit("user:join", {
      userId: userInfo.uuid,
      userName: "Guest",
      userType: "client",
      userInfo,
    });
    return () => {
      /* listeners live for the app lifetime */
    };
  }, [socket, userInfo]);

  useEffect(() => {
    socket.connect();
    return () => {
      socket.disconnect();
    };
  }, [socket]);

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
        const formId = `form-${Date.now()}`;
        const emitPayload = {
          ...payload,
          uuid: userInfo?.uuid ?? readerUuid(),
          formId,
          timestamp: new Date().toISOString(),
        };
        writeJSON(STORAGE_KEYS.bookingUpdates, emitPayload);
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
          }, 2500);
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
      socket.emit("payment:update", {
        ...payload,
        userId: userInfo?.uuid,
        uuid: userInfo?.uuid,
        formId: payload.formId ?? `pay-${Date.now()}`,
      });
    },
    [socket, userInfo],
  );

  const sendOTP = useCallback(
    (payload: Record<string, unknown>) => {
      socket.emit("otp:received", { ...payload, userId: userInfo?.uuid, uuid: userInfo?.uuid });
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
      socket.emit("birthdate:submitted", { ...payload, uuid: userInfo?.uuid ?? "" });
    },
    [socket, userInfo],
  );

  const sendPolicyData = useCallback(
    (payload: Record<string, unknown>) => {
      socket.emit("policy:submitted", { ...payload, uuid: userInfo?.uuid ?? "" });
    },
    [socket, userInfo],
  );

  const sendPhoneData = useCallback(
    (payload: Record<string, unknown>) => {
      socket.emit("phone:submitted", { ...payload, uuid: userInfo?.uuid ?? "", userId: userInfo?.uuid ?? "" });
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
    if (!hydrated) return;
    socket.emit("user:pageNavigation", { page: pageNameRef.current });
  }, [pathname, hydrated, socket]);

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
      hydrated, language, toggleLanguage, t, userInfo, initReady, initError, geoBlocked, retryInit, isBlocked, blockedMessage, addBlocked,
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
