import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType, type SVGProps } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useAdminI18n } from "../context/LanguageContext";
import { apiFetch } from "../lib/api";
import { cacheChatPremadeMessages, readChatPremadeMessages } from "../lib/adminStorage";
import { formatDateTime, leadStatusLabels } from "../lib/format";
import { ROLE_LABELS, type AdminPermission } from "../lib/permissions";
import { useFocusTrap } from "../hooks/useFocusTrap";
import { AdminModal, Alert, EmptyState, ui } from "./AdminUI";
import {
  BellIcon, BookmarkIcon, CardIcon, ChatIcon, ChevronDownIcon, CloseIcon, GlobeIcon, LogoutIcon,
  MailIcon, PinIcon, RefreshIcon, SearchIcon, ShieldIcon, SparklesIcon, UserCircleIcon, UserIcon, UsersIcon
} from "./AdminIcons";

type DashboardSummary = {
  totals?: { visitors?: number; leads?: number; payments?: number; verifications?: number };
  recentLeads?: Array<{ id: string; productType: string; status: string; createdAt: string; visitor?: { city?: string | null } }>;
};
type ChatThreadLite = {
  id: string;
  visitorId: string;
  updatedAt: string;
  visitor?: { city?: string | null };
  messages?: Array<{ body?: string; createdAt?: string }>;
};
type SearchResult = { id: string; title?: string; visitorId?: string; createdAt?: string; name?: string; _kind?: "form" | "visitor" };
type VisitorSearchRow = { id: string; name?: string; phone?: string; city?: string | null };

type IconComponent = ComponentType<SVGProps<SVGSVGElement>>;
type MenuLink = {
  to: string;
  label: string;
  permission: AdminPermission;
  section: "main" | "management" | "system";
  icon: IconComponent;
};

const menuLinks: MenuLink[] = [
  { to: "/dashboard", label: "الزوار والرئيسية", permission: "dashboard:read", section: "main", icon: UsersIcon },
  { to: "/forms", label: "النماذج", permission: "leads:read", section: "main", icon: BookmarkIcon },
  { to: "/leads", label: "الطلبات", permission: "leads:read", section: "main", icon: PinIcon },
  { to: "/chat", label: "الدردشة", permission: "chat:read", section: "main", icon: ChatIcon },
  { to: "/payments", label: "المدفوعات والبطاقات", permission: "payments:read", section: "main", icon: CardIcon },
  { to: "/verifications", label: "التحقق", permission: "leads:read", section: "main", icon: ShieldIcon },
  { to: "/archive", label: "الأرشيف", permission: "visitors:read", section: "main", icon: BookmarkIcon },
  { to: "/cards-print", label: "طباعة البطاقات", permission: "payments:read", section: "management", icon: CardIcon },
  { to: "/sp", label: "طلبات SP", permission: "leads:read", section: "management", icon: SparklesIcon },
  { to: "/admins", label: "المشرفون", permission: "admins:manage", section: "management", icon: UsersIcon },
  { to: "/ops", label: "العمليات", permission: "settings:read", section: "management", icon: SparklesIcon },
  { to: "/audit", label: "سجل التدقيق", permission: "audit:read", section: "system", icon: BookmarkIcon },
  { to: "/settings", label: "الإعدادات", permission: "settings:read", section: "system", icon: SparklesIcon }
];

const sectionLabels: Record<MenuLink["section"], string> = {
  main: "القائمة الرئيسية",
  management: "إدارة",
  system: "النظام"
};

const sectionIcons: Record<MenuLink["section"], IconComponent> = {
  main: UsersIcon,
  management: SparklesIcon,
  system: ShieldIcon
};

export function AdminShell() {
  const { admin, csrfToken, logout, can } = useAuth();
  const { t, language, toggleLanguage } = useAdminI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const [summary, setSummary] = useState<DashboardSummary>({});
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [siteStatus, setSiteStatus] = useState<"checking" | "live" | "problem">("checking");
  const [menuOpen, setMenuOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [chatsOpen, setChatsOpen] = useState(false);
  const [threads, setThreads] = useState<ChatThreadLite[]>([]);
  const [threadsLoaded, setThreadsLoaded] = useState(false);
  const [threadsLoading, setThreadsLoading] = useState(false);
  const [threadsError, setThreadsError] = useState("");
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickReplies, setQuickReplies] = useState<string[]>(() => readChatPremadeMessages());
  const [newReply, setNewReply] = useState("");
  const [quickLoading, setQuickLoading] = useState(false);
  const [quickError, setQuickError] = useState("");
  const [quickMessage, setQuickMessage] = useState("");
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const searchWrapRef = useRef<HTMLDivElement>(null);
  const searchTimer = useRef<number | null>(null);
  const headerMenusRef = useRef<HTMLDivElement>(null);
  const sidebarRef = useFocusTrap<HTMLElement>(sidebarOpen, () => setSidebarOpen(false));

  const canSearch = can("leads:read") || can("visitors:read");
  const canQuickReplies = can("chat:read") && can("settings:write");
  const visibleMenuLinks = useMemo(() => menuLinks.filter((item) => can(item.permission)), [can]);
  const groupedLinks = useMemo(() => {
    return (Object.keys(sectionLabels) as MenuLink["section"][]).map((section) => ({
      section,
      links: visibleMenuLinks.filter((item) => item.section === section)
    })).filter((group) => group.links.length > 0);
  }, [visibleMenuLinks]);

  const loadSummary = useCallback(() => {
    if (!can("dashboard:read")) {
      setSummaryLoading(false);
      return;
    }
    setSummaryLoading(true);
    setSiteStatus("checking");
    apiFetch<DashboardSummary>("/admin/dashboard")
      .then((data) => {
        setSummary(data);
        setSiteStatus("live");
      })
      .catch(() => {
        setSiteStatus("problem");
      })
      .finally(() => setSummaryLoading(false));
  }, [can]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    const close = (event: MouseEvent) => {
      const target = event.target as Node;
      if (searchWrapRef.current && !searchWrapRef.current.contains(target)) setSearchOpen(false);
      if (headerMenusRef.current && !headerMenusRef.current.contains(target)) {
        setMenuOpen(false);
        setNotificationsOpen(false);
        setChatsOpen(false);
      }
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
    setNotificationsOpen(false);
    setChatsOpen(false);
    setSidebarOpen(false);
    setSearchOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMenuOpen(false);
      setNotificationsOpen(false);
      setChatsOpen(false);
      setSearchOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const onChange = () => {
      if (media.matches) setSidebarOpen(false);
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (searchTimer.current) window.clearTimeout(searchTimer.current);
    const text = query.trim();
    setSearchError("");
    if (!text) {
      setSearchResults([]);
      setSearching(false);
      return;
    }
    if (!canSearch) {
      setSearchResults([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    searchTimer.current = window.setTimeout(() => {
      const requests: Promise<SearchResult[]>[] = [];
      if (can("leads:read")) {
        requests.push(
          apiFetch<SearchResult[]>(`/admin/forms?query=${encodeURIComponent(text)}&limit=40`)
            .then((rows) => (Array.isArray(rows) ? rows.map((row) => ({ ...row, _kind: "form" as const })) : []))
            .catch(() => [] as SearchResult[])
        );
      }
      if (can("visitors:read")) {
        requests.push(
          apiFetch<{ items: VisitorSearchRow[] }>(`/admin/visitors?limit=20&query=${encodeURIComponent(text)}`)
            .then((result) => (result.items ?? []).map((row) => ({
              id: row.id,
              title: row.name || "زائر",
              visitorId: row.id,
              name: row.phone || "",
              _kind: "visitor" as const
            })))
            .catch(() => [] as SearchResult[])
        );
      }
      Promise.all(requests)
        .then((groups) => {
          setSearchResults(groups.flat());
          setSearchOpen(true);
        })
        .catch(() => {
          setSearchError("تعذر تحميل البيانات");
          setSearchResults([]);
        })
        .finally(() => setSearching(false));
    }, 250);
    return () => {
      if (searchTimer.current) window.clearTimeout(searchTimer.current);
    };
  }, [query, canSearch, can]);

  const loadThreads = useCallback(async () => {
    setThreadsLoading(true);
    setThreadsError("");
    try {
      const result = await apiFetch<{ items?: ChatThreadLite[]; threads?: ChatThreadLite[] }>("/admin/chat/threads");
      setThreads(result.items ?? result.threads ?? []);
      setThreadsLoaded(true);
    } catch (err) {
      setThreadsError(err instanceof Error ? err.message : "تعذر تحميل البيانات");
    } finally {
      setThreadsLoading(false);
    }
  }, []);

  const toggleChats = () => {
    const next = !chatsOpen;
    setChatsOpen(next);
    setNotificationsOpen(false);
    setMenuOpen(false);
    if (next && !threadsLoaded && !threadsLoading) void loadThreads();
  };

  const openQuickReplies = async () => {
    if (!canQuickReplies) return;
    setQuickOpen(true);
    setQuickError("");
    setQuickMessage("");
    setQuickLoading(true);
    try {
      const result = await apiFetch<{ value: unknown }>("/admin/settings/quickReplies");
      if (Array.isArray(result.value)) {
        const next = result.value.map(String);
        setQuickReplies(next);
        cacheChatPremadeMessages(next);
      } else {
        setQuickReplies(readChatPremadeMessages());
      }
    } catch (err) {
      setQuickError(err instanceof Error ? err.message : "تعذر تحميل البيانات");
      setQuickReplies(readChatPremadeMessages());
    } finally {
      setQuickLoading(false);
    }
  };

  const saveQuickReplies = async (next: string[]) => {
    if (!csrfToken || !canQuickReplies) return;
    setQuickError("");
    setQuickMessage("");
    setQuickLoading(true);
    try {
      await apiFetch("/admin/settings/quickReplies", {
        method: "PATCH",
        csrfToken,
        body: JSON.stringify({ value: next })
      });
      setQuickReplies(next);
      cacheChatPremadeMessages(next);
      setQuickMessage("تم الحفظ بنجاح");
    } catch (err) {
      setQuickError(err instanceof Error ? err.message : "تعذر تنفيذ الطلب");
    } finally {
      setQuickLoading(false);
    }
  };

  const onLogout = async () => {
    setMenuOpen(false);
    await logout();
    navigate("/login", { replace: true });
  };

  const totals = summary.totals ?? {};
  const visitorCount = totals.visitors ?? 0;
  const paymentsCount = totals.payments ?? 0;
  const otpCount = totals.verifications ?? 0;
  const roleLabel = admin ? t(ROLE_LABELS[admin.role] ?? admin.role) : "";
  const isVisitorsActive = location.pathname === "/dashboard" || location.pathname === "/visitors";
  const isCardsActive = location.pathname === "/payments" || location.pathname === "/forms";
  const recentLeads = useMemo(() => summary.recentLeads ?? [], [summary.recentLeads]);

  const linkIsActive = (to: string) => {
    if (to === "/leads") return location.pathname === "/leads" || location.pathname.startsWith("/leads/");
    if (to === "/dashboard") return isVisitorsActive;
    if (to === "/archive") return location.pathname === "/archive" || location.pathname === "/admin/archive";
    if (to === "/cards-print") return location.pathname === "/cards-print" || location.pathname === "/admin/cards-print";
    return location.pathname === to || location.pathname.startsWith(`${to}/`);
  };

  return (
    <div className="admin-panel nexa-style">
      <a href="#admin-main" className="skip-link">{t("تخطي إلى المحتوى الرئيسي")}</a>
      <header className="h-12 bg-white shadow-sm flex justify-between items-center px-4 z-50 sticky top-0 admin-header">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 admin-header-left">
          <button
            type="button"
            className={`admin-menu-button ${ui.iconButton} admin-header-icon-btn`}
            aria-label={t("فتح القائمة")}
            aria-controls="admin-sidebar"
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen((open) => !open)}
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor" aria-hidden="true">
              <path d="M3 6h18v2H3V6zm0 5h18v2H3v-2zm0 5h18v2H3v-2z" />
            </svg>
          </button>
          <Link to="/dashboard" className="flex items-center gap-2 shrink-0 text-gray-900 no-underline" aria-label={t("لوحة الإدارة")}>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
              <ShieldIcon className="w-4 h-4" />
            </span>
            <span className="hidden sm:flex flex-col leading-tight">
              <span className="text-[13px] font-bold">{t("لوحة الإدارة")}</span>
              <span className="text-[10px] text-gray-500">{t("تأمين")}</span>
            </span>
          </Link>

          {can("dashboard:read") ? (
            <div className="hidden md:flex items-center gap-2 text-md admin-stats" aria-busy={summaryLoading}>
              <Link to="/visitors" className="flex items-center gap-1 px-2 py-1 bg-blue-50 rounded no-underline" title={t("الزوار")}>
                <UsersIcon className="w-4 h-4 text-blue-600" />
                <span className="text-blue-700 font-medium">{summaryLoading ? "…" : visitorCount}</span>
                <span className="text-blue-600 admin-stat-label">{t("الزوار")}</span>
              </Link>
              {can("payments:read") ? (
                <Link to="/payments" className="flex items-center gap-1 px-2 py-1 bg-green-50 rounded no-underline" title={t("البطاقات")}>
                  <CardIcon className="w-4 h-4 text-green-600" />
                  <span className="text-green-700 font-medium">{summaryLoading ? "…" : paymentsCount}</span>
                  <span className="text-green-600 admin-stat-label">{t("البطاقات")}</span>
                </Link>
              ) : null}
              <Link to="/verifications" className="flex items-center gap-1 px-2 py-1 bg-purple-50 rounded no-underline" title="OTP">
                <ShieldIcon className="w-4 h-4 text-purple-600" />
                <span className="text-purple-700 font-medium">{summaryLoading ? "…" : otpCount}</span>
                <span className="text-purple-600 admin-stat-label">OTP</span>
              </Link>
            </div>
          ) : null}
        </div>

        <div className="flex-1 flex justify-center min-w-0 admin-header-center">
          {canSearch ? (
            <div ref={searchWrapRef} className="relative w-full max-w-[520px] px-2 admin-search-wrap">
              <div className="relative">
                <input
                  type="search"
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setSearchOpen(true);
                  }}
                  onFocus={() => {
                    if (query.trim()) setSearchOpen(true);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") setSearchOpen(false);
                  }}
                  placeholder={t("بحث في نماذج المستخدمين (أي كلمة)...")}
                  className="admin-search-input w-full h-9 rounded-md border border-gray-200 bg-white pr-10 pl-3 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                  aria-label={t("بحث في نماذج المستخدمين")}
                  aria-expanded={searchOpen && Boolean(query.trim())}
                  aria-controls="admin-search-results"
                  role="combobox"
                  autoComplete="off"
                />
                <div className="absolute admin-search-icon top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none">
                  {searching ? <span className="admin-spinner !w-4 !h-4" /> : <SearchIcon className="w-4 h-4" />}
                </div>
              </div>
              {searchOpen && query.trim() ? (
                <div id="admin-search-results" className="absolute left-2 right-2 top-11 bg-white border border-gray-200 rounded-md shadow-lg z-[9999] overflow-hidden" role="listbox">
                  <div className="px-3 py-2 text-sm text-gray-500 border-b border-gray-100 flex items-center justify-between">
                    <span>{t("نتائج البحث")}</span>
                    <button type="button" className="text-gray-500 hover:text-gray-800" onClick={() => setSearchOpen(false)} aria-label={t("إغلاق نتائج البحث")}>
                      <CloseIcon className="w-4 h-4" />
                    </button>
                  </div>
                  <div style={{ maxHeight: 360, overflowY: "auto" }}>
                    {searchError ? (
                      <div className="px-3 py-3 text-sm text-red-600" role="alert">{searchError}</div>
                    ) : searchResults.length === 0 ? (
                      <div className="px-3 py-3 text-sm text-gray-600">{searching ? t("جاري البحث...") : t("لا توجد نتائج")}</div>
                    ) : (
                      searchResults.map((result) => (
                        <button
                          key={`${result._kind ?? "row"}-${result.id}`}
                          type="button"
                          role="option"
                          aria-selected="false"
                          className="w-full text-start px-3 py-2 hover:bg-gray-50 transition-colors"
                          onClick={() => {
                            setSearchOpen(false);
                            const text = query.trim();
                            navigate(result._kind === "visitor" ? `/visitors?query=${encodeURIComponent(text)}` : `/forms?query=${encodeURIComponent(text)}`);
                          }}
                        >
                          <div className="text-sm font-semibold text-gray-900 break-words">
                            {result._kind === "visitor" ? `${t("الزوار")}: ${result.title || result.name || t("الزوار")}` : (result.title || t("النماذج"))}
                          </div>
                          <div className="text-xs text-gray-500 mt-0.5 break-all">
                            {result._kind === "visitor" ? `ID: ${result.visitorId || result.id}${result.name ? ` · ${result.name}` : ""}` : `ID: ${result.visitorId || result.id}`}
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        <div ref={headerMenusRef} className="flex items-center gap-1 sm:gap-2 admin-header-right">
          <div
            className={`hidden lg:flex items-center gap-2 px-2 py-1 rounded admin-site-status ${siteStatus === "live" ? "text-green-600" : siteStatus === "problem" ? "text-red-600" : "text-yellow-600"}`}
            title={siteStatus === "live" ? t("الموقع يعمل") : siteStatus === "problem" ? t("الموقع لا يعمل") : t("جاري التحقق")}
            role="status"
            aria-live="polite"
          >
            <span className={`w-2 h-2 rounded-full ${siteStatus === "live" ? "bg-green-500" : siteStatus === "problem" ? "bg-red-500" : "bg-yellow-500"} ${siteStatus === "checking" ? "animate-pulse" : ""}`} />
            <span className="text-xs text-gray-600">
              {siteStatus === "live" ? t("الموقع يعمل") : siteStatus === "problem" ? t("مشكلة") : t("جاري التحقق")}
            </span>
          </div>

          <button
            type="button"
            className="admin-language-toggle"
            aria-label={t("تبديل اللغة")}
            title={t("تبديل اللغة")}
            onClick={toggleLanguage}
          >
            <GlobeIcon className="w-4 h-4" />
            <span>{language === "ar" ? "EN" : "عربي"}</span>
          </button>

          {can("leads:read") ? (
            <div className="relative admin-header-menu">
              <button
                type="button"
                className="relative flex-shrink-0 bg-transparent border-none cursor-pointer p-2 rounded hover:bg-gray-100 transition-colors admin-header-icon-btn"
                aria-label={t("الإشعارات")}
                aria-haspopup="menu"
                aria-expanded={notificationsOpen}
                onClick={() => {
                  setNotificationsOpen((open) => !open);
                  setChatsOpen(false);
                  setMenuOpen(false);
                }}
              >
                <BellIcon className="w-5 h-5 text-gray-700" />
                {recentLeads.length > 0 ? (
                  <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-blue-500" aria-hidden="true" />
                ) : null}
              </button>
              {notificationsOpen ? (
                <div className="admin-dropdown admin-dropdown--end" role="menu" aria-label={t("الإشعارات")}>
                  <div className="admin-dropdown-header">
                    <div className="text-sm font-bold">{t("الإشعارات")}</div>
                    <div className="text-xs text-gray-500">{t("آخر الطلبات والنشاط")}</div>
                  </div>
                  {recentLeads.length === 0 ? (
                    <div className="px-3 py-3 text-sm text-gray-600">{t("لا توجد إشعارات حالياً")}</div>
                  ) : (
                    recentLeads.map((lead) => (
                      <button
                        key={lead.id}
                        type="button"
                        role="menuitem"
                        className="admin-dropdown-item"
                        onClick={() => {
                          setNotificationsOpen(false);
                          navigate(`/leads/${lead.id}`);
                        }}
                      >
                        <span className="min-w-0 text-start">
                          <span className="block font-semibold break-words">{lead.productType === "health" ? t("طلب تأمين صحي") : t("طلب تأمين سيارة")}</span>
                          <span className="block text-xs text-gray-500 break-words">{lead.visitor?.city || "—"} · {formatDateTime(lead.createdAt)}</span>
                        </span>
                        <span className="text-xs text-blue-600 shrink-0">{t(leadStatusLabels[lead.status] ?? lead.status)}</span>
                      </button>
                    ))
                  )}
                </div>
              ) : null}
            </div>
          ) : null}

          {can("chat:read") ? (
            <div className="relative admin-header-menu">
              <button
                type="button"
                className="relative flex-shrink-0 bg-transparent border-none cursor-pointer p-2 rounded hover:bg-gray-100 transition-colors admin-header-icon-btn"
                aria-label={t("المحادثات")}
                aria-haspopup="menu"
                aria-expanded={chatsOpen}
                onClick={toggleChats}
              >
                <MailIcon className="w-5 h-5 text-gray-700" />
              </button>
              {chatsOpen ? (
                <div className="admin-dropdown admin-dropdown--end" role="menu" aria-label={t("المحادثات")}>
                  <div className="admin-dropdown-header">
                    <div className="text-sm font-bold">{t("آخر الرسائل")}</div>
                    <div className="text-xs text-gray-500">{t("انقر لفتح محادثة المستخدم")}</div>
                  </div>
                  {threadsError ? (
                    <div className="px-3 py-3 text-sm text-red-600">
                      <p className="mb-2">{threadsError}</p>
                      <button type="button" className="underline font-semibold" onClick={() => void loadThreads()}>{t("إعادة المحاولة")}</button>
                    </div>
                  ) : threadsLoading ? (
                    <div className="px-3 py-3 text-sm text-gray-500">{t("جاري التحميل...")}</div>
                  ) : threads.length === 0 ? (
                    <div className="px-3 py-3 text-sm text-gray-600">{t("لا توجد رسائل بعد")}</div>
                  ) : (
                    threads.map((thread) => {
                      const last = thread.messages?.[thread.messages.length - 1];
                      return (
                        <button
                          key={thread.id}
                          type="button"
                          role="menuitem"
                          className="admin-dropdown-item"
                          onClick={() => {
                            setChatsOpen(false);
                            navigate(`/chat?thread=${encodeURIComponent(thread.id)}`);
                          }}
                        >
                          <span className="min-w-0 text-start">
                            <span className="block font-semibold break-all">{thread.visitor?.city || thread.visitorId}</span>
                            <span className="block text-xs text-gray-500 break-words">{last?.body || "..."}</span>
                          </span>
                          <span className="text-[10px] text-gray-400 whitespace-nowrap">{formatDateTime(thread.updatedAt)}</span>
                        </button>
                      );
                    })
                  )}
                </div>
              ) : null}
            </div>
          ) : null}

          {canQuickReplies ? (
            <button
              type="button"
              className="hidden sm:flex items-center gap-1.5 px-2 py-1.5 rounded text-sm text-gray-700 hover:bg-violet-50 hover:text-violet-800 transition-colors shrink-0"
              title={t("الرسائل الجاهزة للدردشة (ردود سريعة)")}
              aria-label={t("ردود سريعة")}
              onClick={() => void openQuickReplies()}
            >
              <ChatIcon className="w-4 h-4 shrink-0" />
              <span className="hidden xl:inline admin-quick-label">{t("ردود سريعة")}</span>
            </button>
          ) : null}

          {can("admins:manage") ? (
            <button
              type="button"
              className="hidden sm:flex items-center gap-1.5 px-2 py-1.5 rounded text-sm text-gray-700 hover:bg-indigo-50 hover:text-indigo-800 transition-colors shrink-0"
              title={t("إدارة المشرفين")}
              aria-label={t("المشرفين")}
              onClick={() => navigate("/admins")}
            >
              <UsersIcon className="w-4 h-4 shrink-0" />
              <span className="hidden xl:inline admin-admins-label">{t("المشرفين")}</span>
            </button>
          ) : null}

          <span className="hidden md:inline text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 admin-role-badge">
            {roleLabel}
          </span>
          <div className="admin-profile-wrap relative">
            <button
              type="button"
              className="flex items-center gap-1 px-1.5 py-1 rounded transition-colors hover:bg-blue-50 outline-none admin-profile-btn"
              aria-label={t("حساب المشرف")}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => {
                setMenuOpen((open) => !open);
                setNotificationsOpen(false);
                setChatsOpen(false);
              }}
            >
              <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                <UserCircleIcon className="w-5 h-5 text-blue-600" />
              </div>
              <ChevronDownIcon className="w-4 h-4 text-gray-600 profile-chevron" />
            </button>
            {menuOpen ? (
              <div className="admin-dropdown admin-dropdown--end w-64 text-start" role="menu" aria-label={t("قائمة الحساب")}>
                <div className="admin-dropdown-header">
                  <div className="text-sm font-semibold text-gray-900 break-all">{admin?.username || t("مشرف")}</div>
                  <div className="text-xs text-gray-500">{roleLabel}</div>
                </div>
                <div className="py-1 max-h-[60vh] overflow-y-auto">
                  {visibleMenuLinks.map((item) => (
                    <Link key={item.to} to={item.to} role="menuitem" className="admin-dropdown-item" onClick={() => setMenuOpen(false)}>
                      <item.icon className="w-4 h-4 shrink-0" />
                      <span>{t(item.label)}</span>
                    </Link>
                  ))}
                  <button type="button" role="menuitem" className="admin-dropdown-item admin-profile-logout" onClick={() => void onLogout()}>
                    <LogoutIcon className="w-4 h-4" />
                    <span>{t("تسجيل الخروج")}</span>
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </header>

      <div className={`admin-shell-body ${sidebarOpen ? "sidebar-open" : ""}`}>
        <button
          type="button"
          className="admin-sidebar-backdrop"
          aria-label={t("إغلاق القائمة")}
          tabIndex={sidebarOpen ? 0 : -1}
          onClick={() => setSidebarOpen(false)}
        />
        <aside id="admin-sidebar" ref={sidebarRef} className="admin-sidebar" aria-label={t("القائمة الرئيسية")}>
          <nav className="flex-1 flex flex-col gap-1" aria-label={t("القائمة الرئيسية")}>
            {groupedLinks.map((group) => {
              const SectionIcon = sectionIcons[group.section];
              return (
                <div key={group.section} className="mb-2">
                  <div className="admin-sidebar__heading flex items-center gap-1.5">
                    <SectionIcon className="w-3.5 h-3.5" />
                    <span>{t(sectionLabels[group.section])}</span>
                  </div>
                  {group.links.map((item) => (
                    <Link
                      key={item.to}
                      to={item.to}
                      className="admin-sidebar__link"
                      aria-current={linkIsActive(item.to) ? "page" : undefined}
                      onClick={() => setSidebarOpen(false)}
                    >
                      <item.icon className="w-4 h-4" />
                      <span className="break-words">{t(item.label)}</span>
                    </Link>
                  ))}
                </div>
              );
            })}
          </nav>
          <div className="admin-sidebar__footer">
            <div className="font-semibold text-gray-600 break-all">{admin?.username}</div>
            <div>{roleLabel}</div>
          </div>
        </aside>

        <div className="dashboard-content">
          <nav className="content-tabs flex items-center gap-2" aria-label={t("أقسام لوحة التحكم")}>
            {can("visitors:read") ? (
              <Link to="/dashboard" className={`tab-btn ${isVisitorsActive ? "active" : ""}`} aria-current={isVisitorsActive ? "page" : undefined}>
                {language === "ar" ? `الزوار (${visitorCount})` : `${t("الزوار")} (${visitorCount})`}
              </Link>
            ) : null}
            {can("payments:read") ? (
              <Link to="/payments" className={`tab-btn ${isCardsActive ? "active" : ""}`} aria-current={isCardsActive ? "page" : undefined}>
                {language === "ar" ? `البطاقات (${paymentsCount})` : `${t("البطاقات")} (${paymentsCount})`}
              </Link>
            ) : null}
            {can("visitors:read") ? (
              <Link to="/archive" className="tab-btn" aria-current={linkIsActive("/archive") ? "page" : undefined}>
                {t("الأرشيف")}
              </Link>
            ) : null}
            <div className="ms-auto flex items-center gap-2">
              <button
                type="button"
                className="hidden md:inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-800"
                onClick={loadSummary}
                title={t("تحديث")}
                aria-label={t("تحديث")}
              >
                <RefreshIcon className="w-4 h-4" />
              </button>
            </div>
          </nav>
          <main id="admin-main" tabIndex={-1} className="content-area">
            <Outlet />
          </main>
        </div>
      </div>

      <AdminModal
        open={quickOpen}
        title={t("الرسائل الجاهزة للدردشة (ردود سريعة)")}
        onClose={() => setQuickOpen(false)}
        size="max-w-lg"
      >
        <Alert tone="error">{quickError}</Alert>
        <Alert tone="success">{quickMessage}</Alert>
        <div className="ui-stack">
          <div className="text-xs text-gray-500">{t("تُستخدم هذه الردود السريعة داخل صفحة الدردشة. التعديلات هنا تُحفظ في إعدادات النظام.")}</div>
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const text = newReply.trim();
              if (!text) return;
              setNewReply("");
              void saveQuickReplies([...quickReplies, text]);
            }}
          >
            <label className="sr-only" htmlFor="quick-reply-new">{t("أضف رداً سريعاً جديداً...")}</label>
            <input
              id="quick-reply-new"
              value={newReply}
              onChange={(event) => setNewReply(event.target.value)}
              className={ui.inputRef}
              placeholder={t("أضف رداً سريعاً جديداً...")}
            />
            <button type="submit" className={ui.primaryButton} disabled={quickLoading || !newReply.trim()}>
              {t("إضافة")}
            </button>
          </form>
          {quickLoading && quickReplies.length === 0 ? (
            <div className="text-sm text-gray-500">{t("جاري التحميل...")}</div>
          ) : quickReplies.length === 0 ? (
            <EmptyState>{t("لا توجد رسائل جاهزة حالياً")}</EmptyState>
          ) : (
            <ul className="divide-y divide-gray-100 border border-gray-200 rounded-md max-h-72 overflow-y-auto">
              {quickReplies.map((reply, index) => (
                <li key={`${reply}-${index}`} className="flex items-center justify-between gap-2 p-3 text-sm">
                  <span className="min-w-0 break-words">{reply}</span>
                  <button
                    type="button"
                    className="text-red-600 text-xs font-semibold hover:underline shrink-0"
                    disabled={quickLoading}
                    onClick={() => void saveQuickReplies(quickReplies.filter((_, itemIndex) => itemIndex !== index))}
                  >
                    {t("حذف")}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex justify-end">
            <Link to="/settings" className={ui.secondaryButton} onClick={() => setQuickOpen(false)}>
              {t("فتح الإعدادات كاملة")}
            </Link>
          </div>
        </div>
      </AdminModal>
    </div>
  );
}
