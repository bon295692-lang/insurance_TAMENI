import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { apiFetch } from "../lib/api";
import { formatDateTime } from "../lib/format";
import { AdminModal, Alert, EmptyState, ui } from "./AdminUI";
import {
  BellIcon, CardIcon, ChatIcon, ChevronDownIcon, CloseIcon, LogoutIcon, MailIcon,
  SearchIcon, ShieldIcon, SparklesIcon, UserCircleIcon, UsersIcon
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

const menuLinks = [
  ["/dashboard", "الزوار والرئيسية"],
  ["/forms", "النماذج"],
  ["/leads", "الطلبات"],
  ["/chat", "الدردشة"],
  ["/payments", "المدفوعات والبطاقات"],
  ["/verifications", "التحقق"],
  ["/archive", "الأرشيف"],
  ["/cards-print", "طباعة البطاقات"],
  ["/sp", "طلبات SP"],
  ["/admins", "المشرفون"],
  ["/ops", "العمليات"],
  ["/audit", "سجل التدقيق"],
  ["/settings", "الإعدادات"]
] as const;

export function AdminShell() {
  const { admin, csrfToken, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [summary, setSummary] = useState<DashboardSummary>({});
  const [siteStatus, setSiteStatus] = useState<"checking" | "live" | "problem">("checking");
  const [menuOpen, setMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [chatsOpen, setChatsOpen] = useState(false);
  const [threads, setThreads] = useState<ChatThreadLite[]>([]);
  const [threadsLoaded, setThreadsLoaded] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickReplies, setQuickReplies] = useState<string[]>([]);
  const [newReply, setNewReply] = useState("");
  const [quickLoading, setQuickLoading] = useState(false);
  const [quickError, setQuickError] = useState("");
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const searchWrapRef = useRef<HTMLDivElement>(null);
  const searchTimer = useRef<number | null>(null);
  const headerMenusRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    apiFetch<DashboardSummary>("/admin/dashboard")
      .then((data) => {
        if (!active) return;
        setSummary(data);
        setSiteStatus("live");
      })
      .catch(() => {
        if (active) setSiteStatus("problem");
      });
    return () => {
      active = false;
    };
  }, []);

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
    if (searchTimer.current) window.clearTimeout(searchTimer.current);
    const text = query.trim();
    if (!text) {
      setSearchResults([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    searchTimer.current = window.setTimeout(() => {
      const formsPromise = apiFetch<SearchResult[]>(`/admin/forms?query=${encodeURIComponent(text)}&limit=40`)
        .then((rows) => (Array.isArray(rows) ? rows.slice(0, 12).map((row) => ({ ...row, _kind: "form" as const })) : []))
        .catch(() => [] as SearchResult[]);
      const visitorsPromise = apiFetch<{ items: VisitorSearchRow[] }>(`/admin/visitors?limit=20&query=${encodeURIComponent(text)}`)
        .then((result) => (result.items ?? []).slice(0, 8).map((row) => ({
          id: row.id,
          title: row.name || "زائر",
          visitorId: row.id,
          name: row.phone || "",
          _kind: "visitor" as const
        })))
        .catch(() => [] as SearchResult[]);
      Promise.all([formsPromise, visitorsPromise])
        .then(([forms, visitors]) => {
          setSearchResults([...visitors, ...forms].slice(0, 20));
          setSearchOpen(true);
        })
        .finally(() => setSearching(false));
    }, 250);
    return () => {
      if (searchTimer.current) window.clearTimeout(searchTimer.current);
    };
  }, [query]);

  const loadThreads = useCallback(() => {
    setChatsOpen((open) => {
      const next = !open;
      if (next && !threadsLoaded) {
        apiFetch<{ items: ChatThreadLite[] }>("/admin/chat/threads")
          .then((result) => {
            setThreads(result.items ?? []);
            setThreadsLoaded(true);
          })
          .catch(() => setThreads([]));
      }
      return next;
    });
    setNotificationsOpen(false);
    setMenuOpen(false);
  }, [threadsLoaded]);

  const openQuickReplies = useCallback(async () => {
    setQuickOpen(true);
    setQuickError("");
    setMenuOpen(false);
    setNotificationsOpen(false);
    setChatsOpen(false);
    try {
      const result = await apiFetch<{ value: unknown }>("/admin/settings/quickReplies");
      setQuickReplies(Array.isArray(result.value) ? result.value.map(String) : []);
    } catch (err) {
      setQuickError(err instanceof Error ? err.message : "تعذر تحميل الردود السريعة");
    }
  }, []);

  async function saveQuickReplies(next: string[]) {
    if (!csrfToken) return;
    setQuickLoading(true);
    setQuickError("");
    try {
      await apiFetch("/admin/settings/quickReplies", {
        method: "PATCH",
        csrfToken,
        body: JSON.stringify({ value: next })
      });
      setQuickReplies(next);
      setNewReply("");
    } catch (err) {
      setQuickError(err instanceof Error ? err.message : "تعذر حفظ الردود السريعة");
    } finally {
      setQuickLoading(false);
    }
  }

  async function onLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  const totals = summary.totals ?? {};
  const visitorCount = totals.visitors ?? 0;
  const paymentsCount = totals.payments ?? 0;
  const otpCount = totals.verifications ?? 0;
  const roleLabel = admin?.role === "SUPERADMIN" ? "مدير رئيسي" : "مشرف";
  const isVisitorsActive = location.pathname === "/dashboard" || location.pathname === "/visitors";
  const isCardsActive = location.pathname === "/payments" || location.pathname === "/forms";
  const recentLeads = useMemo(() => summary.recentLeads ?? [], [summary.recentLeads]);

  return (
    <div className="admin-panel nexa-style" dir="rtl">
      <header className="h-12 bg-white shadow-sm flex justify-between items-center px-4 z-50 sticky top-0 admin-header">
        <div className="flex items-center gap-3 min-w-0 admin-header-left">
          <div className="flex items-center gap-3 text-md admin-stats">
            <div className="flex items-center gap-1 px-2 py-1 bg-blue-50 rounded" title="الزوار">
              <UsersIcon className="w-4 h-4 text-blue-600" />
              <span className="text-blue-700 font-medium">{visitorCount}</span>
              <span className="text-blue-600 admin-stat-label">اليوم</span>
            </div>
            <div className="flex items-center gap-1 px-2 py-1 bg-green-50 rounded" title="البطاقات">
              <CardIcon className="w-4 h-4 text-green-600" />
              <span className="text-green-700 font-medium">{paymentsCount}</span>
              <span className="text-green-600 admin-stat-label">بطاقات</span>
            </div>
            <div className="flex items-center gap-1 px-2 py-1 bg-purple-50 rounded" title="OTP">
              <ShieldIcon className="w-4 h-4 text-purple-600" />
              <span className="text-purple-700 font-medium">{otpCount}</span>
              <span className="text-purple-600 admin-stat-label">OTP</span>
            </div>
          </div>
          <div className="w-px h-6 bg-gray-300 hidden sm:block" />
          <button
            type="button"
            className="bg-gradient-to-r from-cyan-400 to-blue-600 text-white px-2 py-1 rounded transition-all hover:shadow-md"
            aria-label="الإعدادات"
            onClick={() => navigate("/settings")}
          >
            <SparklesIcon className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 flex justify-center min-w-0 admin-header-center">
          <div ref={searchWrapRef} className="relative w-full max-w-[520px] px-2 admin-search-wrap">
            <div className="relative">
              <input
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setSearchOpen(true);
                }}
                onFocus={() => {
                  setSearchOpen(true);
                  if (query.trim()) setSearchOpen(true);
                }}
                placeholder="بحث في نماذج المستخدمين (أي كلمة)..."
                className="admin-search-input w-full h-9 rounded-md border border-gray-200 bg-white pr-10 pl-3 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                dir="rtl"
                aria-label="بحث في نماذج المستخدمين"
              />
              <div className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none">
                {searching ? <span className="animate-pulse">⌛</span> : <SearchIcon className="w-4 h-4" />}
              </div>
            </div>
            {searchOpen && query.trim() ? (
              <div className="absolute left-2 right-2 top-11 bg-white border border-gray-200 rounded-md shadow-lg z-[9999] overflow-hidden">
                <div className="px-3 py-2 text-sm text-gray-500 border-b border-gray-100 flex items-center justify-between">
                  <span>نتائج البحث</span>
                  <button type="button" className="text-gray-500 hover:text-gray-800" onClick={() => setSearchOpen(false)} aria-label="إغلاق نتائج البحث">
                    <CloseIcon className="w-4 h-4" />
                  </button>
                </div>
                <div style={{ maxHeight: 360, overflowY: "auto" }}>
                  {searchResults.length === 0 ? (
                    <div className="px-3 py-3 text-sm text-gray-600">{searching ? "جاري البحث..." : "لا توجد نتائج"}</div>
                  ) : (
                    searchResults.map((result) => (
                      <button
                        key={result.id}
                        type="button"
                        className="w-full text-right px-3 py-2 hover:bg-gray-50 transition-colors"
                        onClick={() => {
                          setSearchOpen(false);
                          const text = query.trim();
                          navigate(result._kind === "visitor" ? `/visitors?query=${encodeURIComponent(text)}` : `/forms?query=${encodeURIComponent(text)}`);
                        }}
                      >
                        <div className="text-sm font-semibold text-gray-900 truncate">
                          {result._kind === "visitor" ? `زائر: ${result.title || result.name || "زائر"}` : (result.title || "نموذج")}
                        </div>
                        <div className="text-xs text-gray-500 mt-0.5 truncate">
                          {result._kind === "visitor" ? `ID: ${result.visitorId || result.id}${result.name ? ` · ${result.name}` : ""}` : `ID: ${result.visitorId || result.id}`}
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            ) : null}
          </div>
          <div className={`flex items-center gap-2 px-3 py-1 rounded text-sm font-medium shrink-0 ${siteStatus !== "problem" ? "text-green-600" : "text-red-600"}`}>
            <span className="animate-pulse">📶</span>
            <span>متصل</span>
          </div>
        </div>

        <div ref={headerMenusRef} className="flex items-center gap-1 admin-header-right">
          <div
            className={`hidden md:flex items-center gap-2 px-2 py-1 rounded admin-site-status ${siteStatus === "live" ? "text-green-600" : siteStatus === "problem" ? "text-red-600" : "text-yellow-600"}`}
            title={siteStatus === "live" ? "الموقع يعمل" : siteStatus === "problem" ? "الموقع لا يعمل" : "جاري التحقق"}
          >
            <div className={`w-2 h-2 rounded-full ${siteStatus === "live" ? "bg-green-500" : siteStatus === "problem" ? "bg-red-500" : "bg-yellow-500"} ${siteStatus === "checking" ? "animate-pulse" : ""}`} />
            <span className="text-xs text-gray-600 hidden sm:inline">
              {siteStatus === "live" ? "الموقع يعمل" : siteStatus === "problem" ? "مشكلة" : "جاري التحقق"}
            </span>
          </div>
          <div className="hidden md:block w-px h-6 bg-gray-300 mx-1" />

          <button
            type="button"
            className="relative flex-shrink-0 bg-transparent border-none cursor-pointer p-2 rounded hover:bg-gray-100 transition-colors admin-header-icon-btn"
            aria-label="الإشعارات"
            aria-expanded={notificationsOpen}
            onClick={() => {
              setNotificationsOpen((open) => !open);
              setChatsOpen(false);
              setMenuOpen(false);
            }}
          >
            <BellIcon className="w-5 h-5 text-gray-700" />
          </button>
          {notificationsOpen ? (
            <div className="admin-dropdown admin-dropdown--end" role="menu" aria-label="الإشعارات">
              <div className="admin-dropdown-header">
                <div className="text-sm font-bold">الإشعارات</div>
                <div className="text-xs text-gray-500">آخر الطلبات والنشاط</div>
              </div>
              {recentLeads.length === 0 ? (
                <div className="px-3 py-3 text-sm text-gray-600">لا توجد إشعارات حالياً</div>
              ) : (
                recentLeads.slice(0, 10).map((lead) => (
                  <button
                    key={lead.id}
                    type="button"
                    className="admin-dropdown-item"
                    onClick={() => {
                      setNotificationsOpen(false);
                      navigate(`/leads/${lead.id}`);
                    }}
                  >
                    <span className="min-w-0 text-right">
                      <span className="block font-semibold truncate">{lead.productType === "health" ? "طلب تأمين صحي" : "طلب تأمين سيارة"}</span>
                      <span className="block text-xs text-gray-500 truncate">{lead.visitor?.city || "—"} · {formatDateTime(lead.createdAt)}</span>
                    </span>
                    <span className="text-xs text-blue-600 shrink-0">{lead.status}</span>
                  </button>
                ))
              )}
            </div>
          ) : null}

          <div className="w-px h-6 bg-gray-300 mx-1 hidden sm:block" />
          <button
            type="button"
            className="relative flex-shrink-0 bg-transparent border-none cursor-pointer p-2 rounded hover:bg-gray-100 transition-colors admin-header-icon-btn"
            aria-label="المحادثات"
            aria-expanded={chatsOpen}
            onClick={loadThreads}
          >
            <MailIcon className="w-5 h-5 text-gray-700" />
          </button>
          {chatsOpen ? (
            <div className="admin-dropdown admin-dropdown--end" role="menu" aria-label="المحادثات">
              <div className="admin-dropdown-header">
                <div className="text-sm font-bold">آخر الرسائل</div>
                <div className="text-xs text-gray-500">انقر لفتح محادثة المستخدم</div>
              </div>
              {threads.length === 0 ? (
                <div className="px-3 py-3 text-sm text-gray-600">لا توجد رسائل بعد</div>
              ) : (
                threads.slice(0, 25).map((thread) => {
                  const last = thread.messages?.[thread.messages.length - 1];
                  return (
                    <button
                      key={thread.id}
                      type="button"
                      className="admin-dropdown-item"
                      onClick={() => {
                        setChatsOpen(false);
                        navigate(`/chat?thread=${encodeURIComponent(thread.id)}`);
                      }}
                    >
                      <span className="min-w-0 text-right">
                        <span className="block font-semibold truncate">{thread.visitor?.city || thread.visitorId.slice(0, 8)}</span>
                        <span className="block text-xs text-gray-500 truncate">{last?.body || "..."}</span>
                      </span>
                      <span className="text-[10px] text-gray-400 whitespace-nowrap">{formatDateTime(thread.updatedAt)}</span>
                    </button>
                  );
                })
              )}
            </div>
          ) : null}

          <div className="w-px h-6 bg-gray-300 mx-1 hidden sm:block" />
          <button
            type="button"
            className="flex items-center gap-1.5 px-2 py-1.5 rounded text-sm text-gray-700 hover:bg-violet-50 hover:text-violet-800 transition-colors shrink-0"
            title="الرسائل الجاهزة للدردشة"
            aria-label="ردود سريعة"
            onClick={() => void openQuickReplies()}
          >
            <ChatIcon className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline max-w-[8rem] truncate admin-quick-label">ردود سريعة</span>
          </button>
          <button
            type="button"
            className="flex items-center gap-1.5 px-2 py-1.5 rounded text-sm text-gray-700 hover:bg-indigo-50 hover:text-indigo-800 transition-colors shrink-0"
            title="إدارة المشرفين"
            aria-label="المشرفين"
            onClick={() => navigate("/admins")}
          >
            <UsersIcon className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline admin-admins-label">المشرفين</span>
          </button>
          <span className="hidden md:inline text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 admin-role-badge">
            {roleLabel}
          </span>
          <div className="w-px h-6 bg-gray-300 mx-1 hidden sm:block" />
          <div className="admin-profile-wrap">
            <button
              type="button"
              className="flex items-center gap-2 px-2 py-1 rounded transition-colors hover:bg-blue-50 outline-none admin-profile-btn"
              aria-label="حساب المشرف"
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
              <ChevronDownIcon className="w-5 h-5 text-gray-600 profile-chevron" />
            </button>
            {menuOpen ? (
              <div className="admin-dropdown admin-dropdown--end w-64 text-right" role="menu" aria-label="قائمة الحساب">
                <div className="admin-dropdown-header">
                  <div className="text-sm font-semibold text-gray-900 truncate">{admin?.username || "مشرف"}</div>
                  <div className="text-xs text-gray-500">{roleLabel}</div>
                </div>
                <div className="py-1 max-h-[60vh] overflow-y-auto">
                  {menuLinks.map(([to, label]) => (
                    <Link key={to} to={to} className="admin-dropdown-item" onClick={() => setMenuOpen(false)}>
                      <span>{label}</span>
                    </Link>
                  ))}
                  <button type="button" className="admin-dropdown-item admin-profile-logout" onClick={() => void onLogout()}>
                    <LogoutIcon className="w-4 h-4" />
                    <span>تسجيل الخروج</span>
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </header>

      <div className="admin-layout">
        <div className="dashboard-content">
          <div className="content-tabs" role="tablist" aria-label="أقسام لوحة التحكم">
            <Link to="/dashboard" className={`tab-btn ${isVisitorsActive ? "active" : ""}`} role="tab" aria-selected={isVisitorsActive}>
              الزوار ({visitorCount})
            </Link>
            <Link to="/payments" className={`tab-btn ${isCardsActive ? "active" : ""}`} role="tab" aria-selected={isCardsActive}>
              البطاقات ({paymentsCount})
            </Link>
            <Link to="/archive" className="tab-btn" role="tab" aria-selected={false}>
              الأرشيف
            </Link>
          </div>
          <div className="content-area">
            <Outlet />
          </div>
        </div>
      </div>

      <AdminModal
        open={quickOpen}
        title="الرسائل الجاهزة للدردشة (ردود سريعة)"
        onClose={() => setQuickOpen(false)}
        size="max-w-lg"
      >
        <Alert tone="error">{quickError}</Alert>
        <div className="ui-stack">
          <div className="text-xs text-gray-500">تُستخدم هذه الردود السريعة داخل صفحة الدردشة. التعديلات هنا تُحفظ في إعدادات النظام.</div>
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const text = newReply.trim();
              if (!text) return;
              void saveQuickReplies([...quickReplies, text]);
            }}
          >
            <input
              value={newReply}
              onChange={(event) => setNewReply(event.target.value)}
              className={ui.inputRef}
              placeholder="أضف رداً سريعاً جديداً..."
            />
            <button type="submit" className={ui.primaryButton} disabled={quickLoading || !newReply.trim()}>
              إضافة
            </button>
          </form>
          {quickReplies.length === 0 ? (
            <EmptyState>لا توجد رسائل جاهزة حالياً</EmptyState>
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
                    حذف
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex justify-end">
            <Link to="/settings" className={ui.secondaryButton} onClick={() => setQuickOpen(false)}>
              فتح الإعدادات كاملة
            </Link>
          </div>
        </div>
      </AdminModal>
    </div>
  );
}
