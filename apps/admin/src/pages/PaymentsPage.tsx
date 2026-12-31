import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useAdminI18n } from "../context/LanguageContext";
import { apiFetch } from "../lib/api";
import { downloadCsv } from "../lib/download";
import { formatDateTime } from "../lib/format";
import { Alert, EmptyState, LoadingBlock, PageHeader, ui } from "../components/AdminUI";
import { CardIcon, RefreshIcon, UserIcon } from "../components/AdminIcons";

type CardRow = {
  id: string;
  pspRef: string;
  amount: number;
  currency: string;
  status: string;
  last4: string | null;
  brand: string | null;
  createdAt: string;
  applicationId: string;
  orderRef: string;
  productType: string;
  visitor: { id: string; city: string | null; country: string | null; status: string; device: string | null };
};

const defaultBlockedCards = ["400000"];

function cardLogo(brand: string | null) {
  return (brand ?? "").toLowerCase().includes("visa")
    ? "/assets/visaa-ChDn8RQp.png"
    : "/assets/madaa-BuWw8utV.png";
}

function statusLabel(status: string, t: (value: string) => string) {
  if (status === "CAPTURED") return `✓ ${t("مؤكد")}`;
  if (status === "FAILED") return `✗ ${t("ملغي")}`;
  if (status === "PENDING") return `⏳ ${t("قيد الانتظار")}`;
  return status;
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

export function PaymentsPage() {
  const { csrfToken, can } = useAuth();
  const { t, language } = useAdminI18n();
  const canWrite = can("settings:write");
  const canExport = can("settings:read");
  const [cards, setCards] = useState<CardRow[]>([]);
  const [blocked, setBlocked] = useState<string[]>(defaultBlockedCards);
  const [tab, setTab] = useState<"cards" | "blocked">("cards");
  const [query, setQuery] = useState("");
  const [newPrefix, setNewPrefix] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [savingBlocked, setSavingBlocked] = useState(false);
  const [exporting, setExporting] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    Promise.all([
      apiFetch<{ items: CardRow[] }>("/admin/cards"),
      apiFetch<{ value: unknown }>("/admin/settings/blockedCards")
    ])
      .then(([cardsResult, blockedResult]) => {
        setCards(cardsResult.items ?? []);
        if (Array.isArray(blockedResult.value)) setBlocked(blockedResult.value.map(String));
        setLoaded(true);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "تعذر تحميل المدفوعات"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    let timer: number | undefined;
    const onSocketEvent = (event: Event) => {
      const name = (event as CustomEvent<{ event?: string }>).detail?.event;
      if (name !== "form:submission" && name !== "payment:update" && name !== "payment:duplicateAttempt") return;
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => load(), 700);
    };
    window.addEventListener("admin:socket:event", onSocketEvent);
    return () => {
      window.removeEventListener("admin:socket:event", onSocketEvent);
      if (timer) window.clearTimeout(timer);
    };
  }, [load]);

  const saveBlocked = async (next: string[]) => {
    if (!csrfToken || !canWrite) return;
    setError("");
    setMessage("");
    setSavingBlocked(true);
    try {
      await apiFetch("/admin/settings/blockedCards", { method: "PATCH", csrfToken, body: JSON.stringify({ value: next }) });
      setBlocked(next);
      setMessage(t("تم حفظ البطاقات المحظورة"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر حفظ البطاقات المحظورة");
    } finally {
      setSavingBlocked(false);
    }
  };

  const filteredCards = useMemo(() => {
    const text = query.trim().toLowerCase();
    if (!text) return cards;
    return cards.filter((card) =>
      `${card.last4 ?? ""} ${card.brand ?? ""} ${card.visitor?.id ?? ""} ${card.pspRef} ${card.status} ${card.orderRef} ${card.productType}`.toLowerCase().includes(text)
    );
  }, [cards, query]);

  async function exportCards() {
    if (!canExport) return;
    setExporting(true);
    setError("");
    try {
      const result = await apiFetch<{ filename: string; content: string }>("/admin/export?table=cards");
      downloadCsv(result.filename, result.content);
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر تصدير البطاقات");
    } finally {
      setExporting(false);
    }
  }

  const addPrefix = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const prefix = newPrefix.replace(/\D/g, "").slice(0, 4);
    if (prefix.length !== 4) {
      setError(t("أدخل أول 4 أرقام من البطاقة (مثال: 1234)"));
      return;
    }
    if (blocked.includes(prefix)) {
      setError(t("البطاقة موجودة مسبقاً"));
      return;
    }
    setError("");
    setNewPrefix("");
    void saveBlocked([...blocked, prefix]);
  };

  return (
    <div className="visitors-view">
      <div className="visitors-list-container admin-page-padding" style={{ padding: "1rem" }}>
        <PageHeader
          title={t("المدفوعات والبطاقات")}
          description={t("بطاقات المستخدمين وحالة العمليات والبادئات المحظورة.")}
          actions={
            <>
              <span className="visitor-count">{filteredCards.length}</span>
              {canExport ? (
                <button type="button" className={ui.outlineButton} onClick={() => void exportCards()} disabled={exporting}>
                  {exporting ? t("جاري التصدير...") : t("تصدير CSV")}
                </button>
              ) : null}
              <Link to="/cards-print" className={ui.outlineButton}>{t("طباعة البطاقات")}</Link>
              <button type="button" className={ui.outlineButton} onClick={load} disabled={loading} aria-label={t("تحديث البطاقات")}>
                <RefreshIcon className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              </button>
            </>
          }
        />

        {error ? <Alert tone="error" onRetry={load}>{error}</Alert> : null}
        {message ? <Alert tone="success">{message}</Alert> : null}

        <div className="flex flex-wrap items-center gap-1 mb-3 border-b border-gray-200" role="tablist" aria-label={t("أقسام البطاقات")}>
          <button type="button" role="tab" aria-selected={tab === "cards"} className={`tab-btn ${tab === "cards" ? "active" : ""}`} onClick={() => setTab("cards")}>
            {t("البطاقات")} ({cards.length})
          </button>
          <button type="button" role="tab" aria-selected={tab === "blocked"} className={`tab-btn ${tab === "blocked" ? "active" : ""}`} onClick={() => setTab("blocked")}>
            {t("البطاقات المحظورة")} ({blocked.length})
          </button>
        </div>

        {tab === "cards" ? (
          <>
            <div className="admin-filter-bar">
              <label className="admin-filter-field flex-[2_1_16rem]" htmlFor="cards-search">
                <span>{t("بحث")}</span>
                <input
                  id="cards-search"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={t("بحث: آخر 4 أرقام، البنك، المستخدم...")}
                />
              </label>
              {query ? (
                <button type="button" className={ui.outlineButton} onClick={() => setQuery("")}>{t("مسح")}</button>
              ) : null}
            </div>

            {loading && !loaded ? (
              <LoadingBlock>{t("جاري تحميل البطاقات...")}</LoadingBlock>
            ) : (
              <ul className="visitors-list" style={{ display: "flex", flexDirection: "column", gap: "0.5rem", padding: 0, listStyle: "none", margin: 0 }}>
                {filteredCards.length === 0 ? (
                  <li className="empty-state-item">
                    <EmptyState>{loaded ? (query ? t("لا توجد نتائج مطابقة") : t("لا توجد بطاقات بعد")) : t("جاري تحميل البطاقات...")}</EmptyState>
                  </li>
                ) : (
                  filteredCards.map((card) => (
                    <li key={card.id} className="visitor-item" style={{ height: "auto" }}>
                      <div className="visitor-profile-icon">
                        <div className={`profile-avatar ${card.visitor?.status === "active" ? "status-online" : "status-offline"}`}>
                          <UserIcon />
                          <div className="avatar-overlay" />
                        </div>
                        <div className={`status-text-indicator ${card.visitor?.status === "active" ? "status-online" : "status-offline"}`}>
                          {card.visitor?.status === "active" ? t("متصل") : t("غير متصل")}
                        </div>
                        <img src="/assets/sa.svg" alt={card.visitor?.country || "SA"} className="country-flag" />
                        <div className="card-icon-indicator" title={card.brand || t("بطاقة")}>
                          <img src={cardLogo(card.brand)} alt={card.brand || t("بطاقة")} style={{ height: 22, width: "auto", objectFit: "contain", padding: 4, borderRadius: 8 }} />
                        </div>
                      </div>
                      <div className="visitor-info">
                        <div className="card-row-grid flex items-center grid grid-cols-1 md:grid-cols-5 gap-2">
                          <div className="min-w-0">
                            <span className="visitor-name flex flex-col items-start">
                              <span className="font-mono">{t("آخر 4 أرقام")}: {card.last4 ?? "—"} · {card.brand ?? "—"}</span>
                              <span className="visitor-time" title={t("وقت العملية")}>{relativeTime(card.createdAt, language === "en")}</span>
                              <span className="visitor-time">{formatDateTime(card.createdAt)}</span>
                            </span>
                          </div>
                          <span className="min-w-0">
                            <span className="current-page">📍 /quote/{card.productType || "motor"}</span>
                          </span>
                          <span className="min-w-0 text-md text-red-500" style={{ marginTop: 2 }}>
                            {t("آخر عملية")}: {statusLabel(card.status, t)} · {card.amount.toFixed(2)} {card.currency}
                          </span>
                          <div className="flex flex-col min-w-0" style={{ fontSize: "0.75rem", color: "rgb(102, 102, 102)", marginTop: "0.25rem" }}>
                            <span title={t("الموقع")} className="inline-flex items-center gap-1 min-w-0">
                              📍 {card.visitor?.country || "SA"}, {card.visitor?.city || t("غير محدد")}
                            </span>
                            <span>{card.visitor?.device || "—"}</span>
                            <span className="font-mono">UUID: {card.visitor?.id}</span>
                            <span className="font-mono">PSP: {card.pspRef}</span>
                          </div>
                          <div className="visitor-row-actions flex items-center gap-2 justify-end">
                            <Link
                              to={`/leads/${card.orderRef || card.applicationId}`}
                              className="inline-flex items-center justify-center px-2.5 h-8 bg-blue-600 text-white rounded-[10px] text-xs font-medium hover:bg-blue-700 whitespace-nowrap"
                            >
                              {t("الطلب")}
                            </Link>
                          </div>
                        </div>
                      </div>
                    </li>
                  ))
                )}
              </ul>
            )}
          </>
        ) : (
          <div className="border border-gray-200 rounded-md p-4 bg-white">
            <div className="flex items-center gap-2 mb-1">
              <CardIcon className="w-5 h-5 text-gray-700" />
              <h2 className="font-semibold text-gray-900">{t("البطاقات المحظورة")}</h2>
            </div>
            <p className="text-xs text-gray-500">{t("أدخل أول 4 أرقام من رقم البطاقة. سيتم إلغاء أي دفعة تبدأ بهذه الأرقام تلقائياً.")}</p>
            {!canWrite ? (
              <div className="admin-readonly-banner mt-3" role="note">{t("الوضع للقراءة فقط")}: {t("دورك الحالي لا يملك صلاحية التعديل في هذا القسم.")}</div>
            ) : (
              <form className="mt-4 flex gap-2 flex-wrap" onSubmit={addPrefix}>
                <label className="sr-only" htmlFor="blocked-prefix">{t("أضف أول 4 أرقام من البطاقة (مثال: 1234)")}</label>
                <input
                  id="blocked-prefix"
                  value={newPrefix}
                  onChange={(event) => setNewPrefix(event.target.value.replace(/\D/g, "").slice(0, 4))}
                  placeholder={t("أضف أول 4 أرقام من البطاقة (مثال: 1234)")}
                  className="ui-input flex-1 min-w-[200px] px-3 py-2 border border-gray-300 rounded-md text-sm"
                  dir="ltr"
                  inputMode="numeric"
                  maxLength={4}
                />
                <button className={ui.primaryButton} disabled={savingBlocked}>{t("إضافة")}</button>
              </form>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              {blocked.map((prefix) => (
                <span key={prefix} className="inline-flex items-center gap-2 rounded-full bg-red-50 px-3 py-1 font-mono text-xs font-semibold text-red-700">
                  {prefix}
                  {canWrite ? (
                    <button type="button" className="text-red-500 hover:text-red-700" disabled={savingBlocked} onClick={() => void saveBlocked(blocked.filter((item) => item !== prefix))} aria-label={`${t("إلغاء حظر")} ${prefix}`}>×</button>
                  ) : null}
                </span>
              ))}
              {blocked.length === 0 ? <p className="text-sm text-gray-500">{t("لا توجد بطاقات محظورة. أضف أول 4 أرقام من البطاقات التي تريد حظرها.")}</p> : null}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
