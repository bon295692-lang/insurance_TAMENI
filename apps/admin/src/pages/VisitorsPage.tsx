import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useAdminI18n } from "../context/LanguageContext";
import { apiFetch } from "../lib/api";
import { formatDateTime } from "../lib/format";
import { FormDataCard } from "../components/FormDataCard";
import type { AdminFormRecord } from "../lib/formSchemas";
import { AdminDrawer, Alert, ConfirmDialog, EmptyState, LoadingBlock, ui } from "../components/AdminUI";
import {
  BookmarkIcon, CheckBubbleIcon, ChatIcon, EyeOffIcon, PinIcon, RefreshIcon,
  TrashIcon, UserIcon
} from "../components/AdminIcons";

type VisitorItem = {
  id: string;
  createdAt: string;
  lastSeenAt: string;
  ipHash: string | null;
  country: string | null;
  city: string | null;
  device: string | null;
  status: string;
  hasSession: boolean;
  formsCount: number;
  chatsCount: number;
  hasPaymentCard: boolean;
  card: { last4: string | null; brand: string | null; status: string; amount: number; createdAt: string } | null;
  name: string;
  phone: string;
  nationalId: string;
  productType: string | null;
  currentPage: string;
  statusNote: string;
};
type VisitorForm = AdminFormRecord & { id: string; title?: string; step?: string; createdAt?: string; status?: string };
type VisitorsResponse = { items: VisitorItem[] };
type PendingConfirm =
  | { kind: "delete"; visitor: VisitorItem }
  | { kind: "archive"; visitor: VisitorItem }
  | { kind: "bulk-archive"; ids: string[] }
  | null;

const statusLabels: Record<string, string> = { active: "نشط", blocked: "محظور", archived: "مؤرشف" };

function formTitleFor(productType: string | null) {
  if (productType === "motor") return "تأمين المركبات";
  if (productType === "health") return "تأمين صحي";
  if (productType === "travel") return "تأمين السفر";
  if (productType === "home") return "تأمين المنزل";
  return productType || "نموذج جديد";
}

function isOnline(visitor: VisitorItem) {
  return visitor.status === "active" && visitor.hasSession;
}

function relativeTime(value: string, isEnglish: boolean) {
  const diff = Date.now() - new Date(value).getTime();
  if (!Number.isFinite(diff) || diff < 0) return "";
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return isEnglish ? "Just now" : "الآن";
  if (mins < 60) return isEnglish ? `${mins} min ago` : `${mins} دقيقة`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return isEnglish ? `${hours} h ago` : `${hours} ساعة`;
  return isEnglish ? `${Math.floor(hours / 24)} d ago` : `${Math.floor(hours / 24)} يوم`;
}

function MapPinGlyph({ className = "w-3.5 h-3.5 shrink-0" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}

function ChevronDownGlyph({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function cardLogo(brand: string | null) {
  return (brand ?? "").toLowerCase().includes("visa")
    ? "/assets/visaa-ChDn8RQp.png"
    : "/assets/madaa-BuWw8utV.png";
}

export function VisitorsPage() {
  const { csrfToken, can } = useAuth();
  const { t, language } = useAdminI18n();
  const canWrite = can("visitors:write");
  const canReadForms = can("leads:read");
  const canReadChat = can("chat:read");
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get("query") ?? "";
  const [searchText, setSearchText] = useState(query);
  const [statusFilter, setStatusFilter] = useState<"all" | "online" | "offline" | "blocked">("all");
  const [items, setItems] = useState<VisitorItem[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [selected, setSelected] = useState<VisitorItem | null>(null);
  const [selectedForms, setSelectedForms] = useState<VisitorForm[]>([]);
  const [formsLoading, setFormsLoading] = useState(false);
  const [formsError, setFormsError] = useState("");
  const [detailTab, setDetailTab] = useState<"forms" | "sp">("forms");
  const [showInfo, setShowInfo] = useState(false);
  const [multiSelect, setMultiSelect] = useState(false);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState<PendingConfirm>(null);
  const [mutating, setMutating] = useState(false);

  useEffect(() => {
    setSearchText(query);
  }, [query]);

  const load = useCallback((search = query) => {
    setLoading(true);
    setError("");
    apiFetch<VisitorsResponse>(`/admin/visitors?limit=200${search.trim() ? `&query=${encodeURIComponent(search.trim())}` : ""}`)
      .then((result) => {
        setItems(result.items ?? []);
        setLoaded(true);
        setSelected((current) => (current ? (result.items ?? []).find((row) => row.id === current.id) ?? current : current));
      })
      .catch((err) => setError(err instanceof Error ? err.message : "تعذر تحميل الزوار"))
      .finally(() => setLoading(false));
  }, [query]);

  useEffect(() => {
    load(query);
  }, [load, query]);

  const openDetails = (visitor: VisitorItem) => {
    setSelected(visitor);
    setSelectedForms([]);
    setFormsError("");
    setDetailTab("forms");
    setShowInfo(false);
    if (!canReadForms) return;
    setFormsLoading(true);
    apiFetch<VisitorForm[]>(`/admin/forms?visitorId=${encodeURIComponent(visitor.id)}&limit=50`)
      .then((rows) => setSelectedForms(Array.isArray(rows) ? rows : []))
      .catch((err) => setFormsError(err instanceof Error ? err.message : "تعذر تحميل البيانات"))
      .finally(() => setFormsLoading(false));
  };

  async function mutate(id: string, action: string) {
    if (!csrfToken || !canWrite) return;
    setError("");
    setMessage("");
    try {
      await apiFetch(`/admin/visitors/${id}`, { method: "PATCH", csrfToken, body: JSON.stringify({ action }) });
      setMessage("تم تحديث حالة المستخدم");
      if (action === "delete" && selected?.id === id) setSelected(null);
      if (action === "archive" && selected?.id === id) setSelected(null);
      load(query);
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر تحديث المستخدم");
    }
  }

  async function archiveSelected(ids: string[]) {
    if (!csrfToken || !canWrite || ids.length === 0) return;
    setError("");
    setMessage("");
    try {
      for (const id of ids) {
        await apiFetch(`/admin/visitors/${id}`, { method: "PATCH", csrfToken, body: JSON.stringify({ action: "archive" }) });
      }
      setChecked(new Set());
      setMultiSelect(false);
      setMessage("تمت أرشفة المستخدمين المحددين");
      load(query);
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر أرشفة المحددين");
    }
  }

  const handleConfirm = async () => {
    if (!confirm) return;
    setMutating(true);
    try {
      if (confirm.kind === "delete") await mutate(confirm.visitor.id, "delete");
      else if (confirm.kind === "archive") await mutate(confirm.visitor.id, "archive");
      else await archiveSelected(confirm.ids);
      setConfirm(null);
    } finally {
      setMutating(false);
    }
  };

  const toggleChecked = (id: string) => {
    setChecked((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const filteredItems = useMemo(() => {
    if (statusFilter === "all") return items;
    return items.filter((visitor) => {
      if (statusFilter === "online") return isOnline(visitor);
      if (statusFilter === "blocked") return visitor.status === "blocked";
      return !isOnline(visitor) && visitor.status !== "blocked";
    });
  }, [items, statusFilter]);

  const onlineCount = useMemo(() => items.filter(isOnline).length, [items]);

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = new URLSearchParams(searchParams);
    const value = searchText.trim();
    if (value) next.set("query", value);
    else next.delete("query");
    setSearchParams(next, { replace: true });
  };

  const clearSearch = () => {
    setSearchText("");
    const next = new URLSearchParams(searchParams);
    next.delete("query");
    setSearchParams(next, { replace: true });
  };

  const confirmTitle =
    confirm?.kind === "delete"
      ? "حذف المستخدم"
      : confirm?.kind === "archive"
        ? "أرشفة المستخدم"
        : "أرشفة المحددين";
  const confirmMessage =
    confirm?.kind === "delete"
      ? `هل أنت متأكد من حذف المستخدم ${confirm.visitor.name || confirm.visitor.id}؟ لا يمكن التراجع عن هذا الإجراء.`
      : confirm?.kind === "archive"
        ? `هل أنت متأكد من أرشفة المستخدم ${confirm.visitor.name || confirm.visitor.id}؟ يمكن استعادته لاحقاً من الأرشيف.`
        : confirm?.kind === "bulk-archive"
          ? `أرشفة ${confirm.ids.length} مستخدم محدد؟`
          : "";

  return (
    <div className="visitors-view">
      <div className="visitors-list-container admin-page-padding" style={{ padding: "1rem" }}>
        <div className="sidebar-header flex-wrap gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-semibold text-gray-900">{t("جميع الزوار")}</h1>
            <span className="visitor-count">{items.length}</span>
            <span className="text-sm text-gray-500">({onlineCount} {t("متصل")})</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canWrite ? (
              <button
                type="button"
                className={ui.outlineButton}
                onClick={() => {
                  setMultiSelect((current) => !current);
                  setChecked(new Set());
                }}
              >
                {multiSelect ? t("إنهاء الاختيار") : t("اختيار متعدد")}
              </button>
            ) : null}
            {canWrite && multiSelect ? (
              <>
                <button
                  type="button"
                  className={ui.primaryButton}
                  disabled={checked.size === 0}
                  onClick={() => setConfirm({ kind: "bulk-archive", ids: Array.from(checked) })}
                >
                  <BookmarkIcon className="w-4 h-4" />
                  {t("أرشفة")} ({checked.size})
                </button>
                <button
                  type="button"
                  className={ui.secondaryButton}
                  onClick={() => { setMultiSelect(false); setChecked(new Set()); }}
                >
                  {t("إلغاء")}
                </button>
              </>
            ) : null}
            <button
              type="button"
              className={ui.outlineButton}
              onClick={() => load(query)}
              title={t("تحديث")}
              aria-label={t("تحديث الزوار")}
              disabled={loading}
            >
              <RefreshIcon className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {!canWrite ? (
          <div className="admin-readonly-banner m-4" role="note">
            <span>{t("الوضع للقراءة فقط")}: {t("دورك الحالي لا يملك صلاحية التعديل في هذا القسم.")}</span>
          </div>
        ) : null}

        <div className="px-4 pt-4">
          <form className="admin-filter-bar" onSubmit={submitSearch} role="search">
            <label className="admin-filter-field flex-[2_1_16rem]" htmlFor="visitor-search">
              <span>{t("بحث")}</span>
              <input
                id="visitor-search"
                type="search"
                value={searchText}
                onChange={(event) => setSearchText(event.target.value)}
                placeholder={t("بحث: الاسم، الجوال، المدينة، UUID...")}
              />
            </label>
            <label className="admin-filter-field" htmlFor="visitor-status-filter">
              <span>{t("الحالة")}</span>
              <select
                id="visitor-status-filter"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}
              >
                <option value="all">{t("الكل")}</option>
                <option value="online">{t("متصل")}</option>
                <option value="offline">{t("غير متصل")}</option>
                <option value="blocked">{t("محظور")}</option>
              </select>
            </label>
            <div className="flex items-center gap-2">
              <button type="submit" className={ui.primaryButton}>{t("تطبيق")}</button>
              {query ? (
                <button type="button" className={ui.outlineButton} onClick={clearSearch}>{t("مسح")}</button>
              ) : null}
            </div>
          </form>
        </div>

        {error ? (
          <div className="px-4">
            <Alert tone="error" onRetry={() => load(query)}>{error}</Alert>
          </div>
        ) : null}
        {message ? <div className="px-4"><Alert tone="success">{message}</Alert></div> : null}

        <div className="status-legend mt-2 flex items-center gap-3 text-sm px-4 flex-wrap">
          <div className="flex items-center gap-1"><div className="w-3 h-3 rounded-full bg-green-500 border-2 border-green-600" /><span className="text-gray-600">{t("متصل")}</span></div>
          <div className="flex items-center gap-1"><div className="w-3 h-3 rounded-full bg-blue-500 border-2 border-blue-600" /><span className="text-gray-600">{t("يكتب")}</span></div>
          <div className="flex items-center gap-1"><div className="w-3 h-3 rounded-full bg-orange-500 border-2 border-orange-600" /><span className="text-gray-600">{t("غير نشط")}</span></div>
          <div className="flex items-center gap-1"><div className="w-3 h-3 rounded-full bg-red-500 border-2 border-red-600" /><span className="text-gray-600">{t("غير متصل")}</span></div>
        </div>

        {loading && !loaded ? (
          <LoadingBlock>{t("جاري تحميل الزوار...")}</LoadingBlock>
        ) : (
          <ul className="visitors-list" style={{ display: "flex", flexDirection: "column", gap: "0.5rem", padding: "1rem", listStyle: "none", margin: 0 }}>
            {filteredItems.length === 0 ? (
              <li className="empty-state-item">
                <EmptyState>{loading ? t("جاري تحميل الزوار...") : query || statusFilter !== "all" ? t("لا توجد نتائج مطابقة") : t("لا يوجد زوار")}</EmptyState>
              </li>
            ) : (
              filteredItems.map((visitor) => {
                const online = isOnline(visitor);
                const blocked = visitor.status === "blocked";
                const statusClass = online ? "status-online" : "status-offline";
                const statusText = online ? t("متصل") : blocked ? t("محظور") : t("غير متصل");
                const statusTitle = online ? t("المستخدم متصل الآن") : blocked ? t("المستخدم محظور") : t("المستخدم غير متصل");
                const key = visitor.id;
                const checkedNow = checked.has(key);
                return (
                  <li
                    key={visitor.id}
                    className={`visitor-item ${selected?.id === visitor.id ? "active" : ""} ${online ? "" : "opacity-70"}`}
                  >
                    <button
                      type="button"
                      className="visitor-open-overlay"
                      aria-label={multiSelect ? `${checkedNow ? "إلغاء تحديد" : "تحديد"} ${visitor.name || visitor.id}` : `${t("عرض")} ${t("تفاصيل المستخدم")} ${visitor.name || visitor.id}`}
                      aria-pressed={multiSelect ? checkedNow : undefined}
                      onClick={() => (multiSelect ? toggleChecked(key) : openDetails(visitor))}
                    />
                    {multiSelect ? (
                      <label className="multi-select-checkbox mr-2">
                        <input
                          type="checkbox"
                          className="w-4 h-4 text-blue-600 rounded cursor-pointer"
                          checked={checkedNow}
                          onChange={() => toggleChecked(key)}
                          aria-label={`${t("تحديد")} ${visitor.name || visitor.id}`}
                        />
                      </label>
                    ) : null}
                    <div className="visitor-profile-icon">
                      <div className={`profile-avatar ${statusClass}`} title={statusTitle}>
                        <UserIcon />
                        <div className="avatar-overlay" />
                      </div>
                      <div className={`status-text-indicator ${statusClass}`} title={statusTitle}>{statusText}</div>
                      <img src="/assets/sa.svg" alt={visitor.country || "SA"} className="country-flag" />
                      {visitor.hasPaymentCard || visitor.card ? (
                        <div className="card-icon-indicator" title={t("لديه بطاقة دفع")}>
                          <img
                            src={cardLogo(visitor.card?.brand ?? null)}
                            alt={visitor.card?.brand || t("بطاقة")}
                            style={{ height: 22, width: "auto", objectFit: "contain", padding: 4, borderRadius: 8 }}
                          />
                        </div>
                      ) : null}
                      {blocked ? (
                        <div className="blocked-indicator" title={t("المستخدم محظور")}>
                          <CheckBubbleIcon className="w-4 h-4" />
                        </div>
                      ) : null}
                    </div>
                    <div className="visitor-info">
                      <div className="visitor-row-grid">
                        <div className="visitor-row-name">
                          <span className="visitor-name flex flex-col items-start">
                            <span>{visitor.name || t("زائر")} {blocked ? <span className="text-red-600 text-xs">({t("محظور")})</span> : null}</span>
                            <span className="visitor-time" title={t("آخر ظهور")}>{relativeTime(visitor.lastSeenAt, language === "en")}</span>
                            <span className="visitor-time" title={t("آخر ظهور")}>{formatDateTime(visitor.lastSeenAt)}</span>
                          </span>
                        </div>
                        <span className="visitor-row-page">
                          <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                            <span className="current-page">📍 {visitor.currentPage || t("غير محدد")}</span>
                          </div>
                        </span>
                        <span
                          className="visitor-row-lastform text-md"
                          title={`${t("النماذج")}: ${visitor.formsCount}${visitor.statusNote ? ` · ${visitor.statusNote}` : ""}`}
                          style={{ marginTop: 2, color: visitor.formsCount > 0 ? "rgb(239, 68, 68)" : "rgb(102, 102, 102)" }}
                        >
                          {visitor.formsCount > 0 ? `${t("آخر نموذج")}: ${formTitleFor(visitor.productType)}` : "—"}
                        </span>
                        <div className="visitor-row-meta flex flex-col" style={{ fontSize: "0.75rem", color: "rgb(102, 102, 102)", marginTop: "0.25rem" }}>
                          <span title={t("الموقع")} className="inline-flex items-center gap-1">
                            <MapPinGlyph />
                            {visitor.country || "SA"}, {visitor.city || t("غير محدد")}
                          </span>
                        </div>
                        <div className="visitor-row-actions flex items-center gap-2 justify-end">
                          {canWrite ? (
                            <button
                              type="button"
                              className="w-8 h-8 inline-flex items-center justify-center rounded text-red-500 hover:bg-red-50"
                              title={t("حذف")}
                              aria-label={`${t("حذف")} ${visitor.name || visitor.id}`}
                              onClick={() => setConfirm({ kind: "delete", visitor })}
                            >
                              <TrashIcon className="w-4 h-4" />
                            </button>
                          ) : null}
                          <button
                            type="button"
                            className="px-2.5 h-8 bg-blue-600 text-white rounded-[10px] text-xs font-medium hover:bg-blue-700"
                            onClick={() => openDetails(visitor)}
                          >
                            {t("تفاصيل")}
                          </button>
                          {canWrite ? (
                            <>
                              <button
                                type="button"
                                className="w-8 h-8 inline-flex items-center justify-center rounded text-gray-500 hover:bg-gray-100"
                                title={t("أرشفة")}
                                aria-label={`${t("أرشفة")} ${visitor.name || visitor.id}`}
                                onClick={() => setConfirm({ kind: "archive", visitor })}
                              >
                                <BookmarkIcon className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                className="w-8 h-8 inline-flex items-center justify-center rounded text-gray-500 hover:bg-gray-100"
                                title={blocked ? t("إلغاء الحظر") : t("حظر")}
                                aria-label={blocked ? `${t("إلغاء الحظر")} ${visitor.name || visitor.id}` : `${t("حظر")} ${visitor.name || visitor.id}`}
                                onClick={() => void mutate(visitor.id, blocked ? "unblock" : "block")}
                              >
                                {blocked ? <CheckBubbleIcon className="w-4 h-4" /> : <EyeOffIcon className="w-4 h-4" />}
                              </button>
                            </>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })
            )}
          </ul>
        )}
      </div>

      <AdminDrawer
        open={Boolean(selected)}
        title={selected ? (
          <span className="inline-flex items-center gap-2 min-w-0">
            <UserIcon className="w-5 h-5 text-gray-700 shrink-0" />
            <span className="break-all">{selected.name || t("زائر")}</span>
            <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full shrink-0 ${isOnline(selected) ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
              <span className="w-2 h-2 rounded-full bg-current" />
              {isOnline(selected) ? t("متصل") : selected.status === "blocked" ? t("محظور") : t("غير متصل")}
            </span>
          </span>
        ) : ""}
        onClose={() => setSelected(null)}
        size="max-w-2xl"
      >
        {selected ? (
          <>
            <div className="ui-detail-actions flex items-center gap-1 flex-wrap mb-3">
              <button type="button" className="inline-flex items-center gap-1 px-2 py-2 rounded hover:bg-gray-100 leading-4 text-xs" onClick={() => { void navigator.clipboard?.writeText(selected.id); setMessage(t("تم نسخ UUID")); }}>
                <PinIcon className="w-4 h-4" /> {t("نسخ UUID")}
              </button>
              <button type="button" className="inline-flex items-center gap-1 px-2 py-2 rounded hover:bg-gray-100 leading-4 text-xs" onClick={() => window.print()}>
                {t("تحميل PDF")}
              </button>
              {canWrite ? (
                <>
                  <button type="button" className="inline-flex items-center gap-1 px-2 py-2 rounded hover:bg-gray-100 leading-4 text-xs" onClick={() => void mutate(selected.id, selected.status === "blocked" ? "unblock" : "block")}>
                    <EyeOffIcon className="w-4 h-4" /> {selected.status === "blocked" ? t("إلغاء الحظر") : t("حظر")}
                  </button>
                  <button type="button" className="inline-flex items-center gap-1 px-2 py-2 rounded hover:bg-gray-100 leading-4 text-xs" onClick={() => setConfirm({ kind: "archive", visitor: selected })}>
                    <BookmarkIcon className="w-4 h-4" /> {t("أرشفة")}
                  </button>
                </>
              ) : null}
              <button type="button" className={`inline-flex items-center gap-1 px-2 py-2 rounded hover:bg-gray-100 leading-4 text-xs ${showInfo ? "text-blue-600" : ""}`} onClick={() => setShowInfo((open) => !open)} aria-expanded={showInfo}>
                {t("معلومات")}
              </button>
              {canWrite ? (
                <button type="button" className="inline-flex items-center gap-1 px-2 py-2 rounded text-red-600 hover:bg-red-50 leading-4 text-xs" onClick={() => setConfirm({ kind: "delete", visitor: selected })}>
                  <TrashIcon className="w-4 h-4" /> {t("حذف")}
                </button>
              ) : null}
            </div>

            <div className="ui-detail-page-row">
              <span className="ui-detail-page-label">{t("الصفحة الحالية")}</span>
              <div className="ui-detail-page-box">
                <span className="break-all">{selected.currentPage || t("غير محدد")}</span>
                <ChevronDownGlyph className="w-4 h-4 text-gray-500 shrink-0" />
              </div>
              <button type="button" className="ui-detail-refresh text-gray-500 hover:text-gray-700 p-1 shrink-0" title={t("تحديث")} aria-label={t("تحديث تفاصيل المستخدم")} onClick={() => openDetails(selected)}>
                <RefreshIcon className="w-4 h-4" />
              </button>
            </div>

            <div className="content-tabs flex gap-1 my-3" role="tablist" aria-label={t("تفاصيل المستخدم")}>
              <button
                type="button"
                role="tab"
                aria-selected={detailTab === "forms"}
                className={`tab-btn ${detailTab === "forms" ? "active" : ""}`}
                onClick={() => setDetailTab("forms")}
              >
                {t("النماذج")}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={detailTab === "sp"}
                className={`tab-btn ${detailTab === "sp" ? "active" : ""}`}
                onClick={() => setDetailTab("sp")}
              >
                {t("طلبات SP")}
              </button>
            </div>

            {detailTab === "forms" ? (
              <div className="visitor-forms-section">
                {showInfo ? (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 mb-4 text-sm">
                    {([
                      ["الاسم", selected.name || "غير متوفر"],
                      ["الجوال", selected.phone || "غير متوفر"],
                      ["الهوية", selected.nationalId || "غير متوفر"],
                      ["الموقع", `${selected.city ?? "—"} · ${selected.country ?? "—"}`],
                      ["الجهاز", selected.device || "غير متوفر"],
                      ["IP", selected.ipHash || "غير متوفر"],
                      ["الحالة", t(statusLabels[selected.status] ?? selected.status)],
                      ["النماذج", String(selected.formsCount)],
                      ["المحادثات", String(selected.chatsCount)],
                      ["البطاقة", selected.card ? `${selected.card.brand ?? "بطاقة"} ${selected.card.last4 ?? "----"} · ${selected.card.status} · ${selected.card.amount} SAR` : "لا توجد بطاقة دفع"],
                      ["UUID", selected.id]
                    ] as Array<[string, string]>).map(([label, value]) => {
                      const ltr = label === "الجوال" || label === "الهوية" || label === "IP" || label === "UUID";
                      return (
                        <div key={label} className="bg-gray-50 border border-gray-100 rounded-md p-2.5 min-w-0">
                          <div className="text-xs text-gray-500 mb-1">{t(label)}</div>
                          <div className="text-sm text-gray-900 break-words" dir={ltr ? "ltr" : undefined} style={{ overflowWrap: "anywhere" }}>{value}</div>
                        </div>
                      );
                    })}
                  </div>
                ) : null}
                {formsError ? <Alert tone="error" onRetry={() => openDetails(selected)}>{formsError}</Alert> : null}
                {formsLoading ? (
                  <LoadingBlock>{t("جاري تحميل النماذج...")}</LoadingBlock>
                ) : selectedForms.length === 0 ? (
                  <div className="flex flex-col gap-2 justify-center items-center">
                    <EmptyState>{t("لا توجد نماذج مقدمة من هذا المستخدم")}</EmptyState>
                  </div>
                ) : (
                  <div className="visitor-form-cards">
                    {selectedForms.map((form) => (
                      <FormDataCard key={form.id} record={form} />
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="visitor-forms-section">
                <div className="border border-gray-200 rounded-md bg-gray-50 p-4 text-sm text-gray-600">
                  <div className="font-semibold text-gray-900 mb-1">{t("طلبات SP")}</div>
                  <p>{t("يمكن إرسال أوامر SP التجريبية من صفحة طلبات SP بعد اختيار هذا المستخدم.")}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link className={ui.primaryButton} to={`/sp?visitorId=${encodeURIComponent(selected.id)}`}>{t("فتح طلبات SP")}</Link>
                  </div>
                </div>
              </div>
            )}
            {canReadChat ? (
              <Link className="ui-floating-chat" to={`/chat?visitor=${encodeURIComponent(selected.id)}`}>
                <ChatIcon className="w-4 h-4" /> {t("فتح المحادثة")}
              </Link>
            ) : null}
          </>
        ) : null}
      </AdminDrawer>

      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirmTitle}
        message={confirmMessage}
        confirmLabel={confirm?.kind === "delete" ? "حذف" : "أرشفة"}
        tone={confirm?.kind === "delete" ? "danger" : "primary"}
        loading={mutating}
        onConfirm={() => void handleConfirm()}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}
