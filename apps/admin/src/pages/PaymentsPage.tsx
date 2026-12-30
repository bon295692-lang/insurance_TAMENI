import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { apiFetch } from "../lib/api";
import { Alert, ui } from "../components/AdminUI";
import { CardIcon, MoreIcon, RefreshIcon, UserIcon } from "../components/AdminIcons";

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

function downloadCsv(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function cardLogo(brand: string | null) {
  return (brand ?? "").toLowerCase().includes("visa")
    ? "/assets/visaa-ChDn8RQp.png"
    : "/assets/madaa-BuWw8utV.png";
}

function statusLabel(status: string) {
  if (status === "CAPTURED") return "✓ مؤكد";
  if (status === "FAILED") return "✗ ملغي";
  if (status === "PENDING") return "⏳ قيد الانتظار";
  return status;
}

function relativeTime(value: string) {
  const diff = Date.now() - new Date(value).getTime();
  if (!Number.isFinite(diff) || diff < 0) return "";
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "الآن";
  if (mins < 60) return `${mins} دقيقة`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} ساعة`;
  return `${Math.floor(hours / 24)} يوم`;
}

function MapPinGlyph({ className = "w-3.5 h-3.5 shrink-0" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}

export function PaymentsPage() {
  const { csrfToken } = useAuth();
  const [cards, setCards] = useState<CardRow[]>([]);
  const [blocked, setBlocked] = useState<string[]>(defaultBlockedCards);
  const [tab, setTab] = useState<"cards" | "blocked">("cards");
  const [query, setQuery] = useState("");
  const [newPrefix, setNewPrefix] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);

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
      })
      .catch((err) => setError(err instanceof Error ? err.message : "تعذر تحميل المدفوعات"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const saveBlocked = async (next: string[]) => {
    if (!csrfToken) return;
    setError("");
    try {
      await apiFetch("/admin/settings/blockedCards", { method: "PATCH", csrfToken, body: JSON.stringify({ value: next }) });
      setBlocked(next);
      setMessage("تم حفظ البطاقات المحظورة");
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر حفظ البطاقات المحظورة");
    }
  };

  const filteredCards = useMemo(() => {
    const text = query.trim().toLowerCase();
    if (!text) return cards;
    return cards.filter((card) =>
      `${card.last4 ?? ""} ${card.brand ?? ""} ${card.visitor.id} ${card.pspRef} ${card.status}`.toLowerCase().includes(text)
    );
  }, [cards, query]);

  async function exportCards() {
    try {
      const result = await apiFetch<{ filename: string; content: string }>("/admin/export?table=cards");
      downloadCsv(result.filename, result.content);
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر تصدير البطاقات");
    }
  }

  return (
    <div className="visitors-view">
      <div className="visitors-list-container" style={{ padding: "1rem" }}>
        {error ? <Alert tone="error">{error}</Alert> : null}
        {message ? <Alert tone="success">{message}</Alert> : null}

        <div className="sidebar-header">
          <h2>المستخدمون مع البطاقات</h2>
          <div className="flex items-center gap-2">
            <span className="visitor-count">{filteredCards.length}</span>
            <span className="text-md text-gray-500">(مستخدمين لديهم بطاقات دفع)</span>
          </div>
          <div className="status-legend mt-2 flex items-center gap-3 text-md flex-wrap">
            <div className="flex items-center gap-1"><div className="w-3 h-3 rounded-full bg-green-500 border-2 border-green-600" /><span className="text-gray-600">متصل</span></div>
            <div className="flex items-center gap-1"><div className="w-3 h-3 rounded-full bg-blue-500 border-2 border-blue-600" /><span className="text-gray-600">يكتب</span></div>
            <div className="flex items-center gap-1"><div className="w-3 h-3 rounded-full bg-orange-500 border-2 border-orange-600" /><span className="text-gray-600">غير نشط</span></div>
            <div className="flex items-center gap-1"><div className="w-3 h-3 rounded-full bg-red-500 border-2 border-red-600" /><span className="text-gray-600">غير متصل</span></div>
          </div>
        </div>
        <button
          type="button"
          className="card-tools-toggle"
          aria-label="أدوات البطاقات"
          aria-expanded={toolsOpen}
          onClick={() => setToolsOpen((open) => !open)}
        >
          <MoreIcon className="w-4 h-4" />
          <span className="sr-only">أدوات</span>
        </button>

        {toolsOpen ? (
          <div className="border border-gray-200 rounded-md p-3 mt-3 bg-gray-50">
            <div className="flex items-center gap-1 mb-2 border-b border-gray-200">
              <button type="button" className={`tab-btn ${tab === "cards" ? "active" : ""}`} onClick={() => setTab("cards")}>البطاقات</button>
              <button type="button" className={`tab-btn ${tab === "blocked" ? "active" : ""}`} onClick={() => setTab("blocked")}>البطاقات المحظورة</button>
            </div>
            {tab === "cards" ? (
              <>
                <div className="flex items-center gap-2 flex-wrap">
                  <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="بحث: آخر 4 أرقام، البنك، المستخدم..."
                    className="ui-input ui-search-inline px-3 py-1.5 border border-gray-300 rounded-md text-sm"
                    aria-label="بحث في البطاقات"
                  />
                  <button type="button" className={ui.outlineButton} onClick={exportCards}>تصدير CSV</button>
                  <Link to="/cards-print" className={ui.outlineButton}>طباعة البطاقات</Link>
                  <button type="button" className={ui.outlineButton} onClick={load} title="تحديث" aria-label="تحديث البطاقات">
                    <RefreshIcon className="w-4 h-4" />
                  </button>
                </div>
              </>
            ) : (
              <button type="button" className={ui.outlineButton} onClick={() => setTab("cards")}>رجوع إلى البطاقات</button>
            )}
          </div>
        ) : null}

        {tab === "blocked" ? (
          <div className="border border-gray-200 rounded-md p-4 mt-3 bg-white">
            <div className="flex items-center gap-2 mb-1">
              <CardIcon className="w-5 h-5 text-gray-700" />
              <h2 className="font-semibold text-gray-900">البطاقات المحظورة</h2>
            </div>
            <p className="text-xs text-gray-500">أدخل أول 4 أرقام من رقم البطاقة. سيتم إلغاء أي دفعة تبدأ بهذه الأرقام تلقائياً.</p>
            <form
              className="mt-4 flex gap-2 flex-wrap"
              onSubmit={(event) => {
                event.preventDefault();
                const prefix = newPrefix.replace(/\D/g, "").slice(0, 4);
                if (prefix.length !== 4) { setError("أدخل أول 4 أرقام من البطاقة (مثال: 1234)"); return; }
                if (blocked.includes(prefix)) { setError("البطاقة موجودة مسبقاً"); return; }
                setError("");
                setNewPrefix("");
                void saveBlocked([...blocked, prefix]);
              }}
            >
              <input
                value={newPrefix}
                onChange={(event) => setNewPrefix(event.target.value.replace(/\D/g, "").slice(0, 4))}
                placeholder="أضف أول 4 أرقام من البطاقة (مثال: 1234)"
                className="ui-input flex-1 min-w-[200px] px-3 py-2 border border-gray-300 rounded-md text-sm"
                dir="ltr"
              />
              <button className={ui.primaryButton}>إضافة</button>
            </form>
            <div className="mt-4 flex flex-wrap gap-2">
              {blocked.map((prefix) => (
                <span key={prefix} className="inline-flex items-center gap-2 rounded-full bg-red-50 px-3 py-1 font-mono text-xs font-semibold text-red-700">
                  {prefix}
                  <button type="button" className="text-red-500 hover:text-red-700" onClick={() => void saveBlocked(blocked.filter((item) => item !== prefix))} aria-label={`إلغاء حظر ${prefix}`}>×</button>
                </span>
              ))}
              {blocked.length === 0 ? <p className="text-sm text-gray-500">لا توجد بطاقات محظورة. أضف أول 4 أرقام من البطاقات التي تريد حظرها.</p> : null}
            </div>
          </div>
        ) : (
          <ul className="visitors-list" style={{ display: "flex", flexDirection: "column", gap: "0.5rem", padding: "1rem 0", listStyle: "none", margin: 0 }}>
            {filteredCards.length === 0 ? (
              <li className="empty-state-item">
                <p>{loading ? "جاري تحميل البطاقات..." : query ? "لا توجد نتائج مطابقة" : "لا توجد بطاقات بعد"}</p>
              </li>
            ) : (
              filteredCards.map((card) => (
                <li key={card.id} className="visitor-item" style={{ height: "auto" }}>
                  <div className="visitor-profile-icon">
                    <div className={`profile-avatar ${card.visitor.status === "active" ? "status-online" : "status-offline"}`}>
                      <UserIcon />
                      <div className="avatar-overlay" />
                    </div>
                    <div className={`status-text-indicator ${card.visitor.status === "active" ? "status-online" : "status-offline"}`}>
                      {card.visitor.status === "active" ? "متصل" : "غير متصل"}
                    </div>
                    <img src="/assets/sa.svg" alt={card.visitor.country || "SA"} className="country-flag" />
                    <div className="card-icon-indicator" title={card.brand || "بطاقة"}>
                      <img src={cardLogo(card.brand)} alt={card.brand || "بطاقة"} style={{ height: 22, width: "auto", objectFit: "contain", padding: 4, borderRadius: 8 }} />
                    </div>
                  </div>
                  <div className="visitor-info">
                    <div className="card-row-grid flex items-center grid grid-cols-5 gap-2">
                      <div className="min-w-0">
                        <span className="visitor-name flex flex-col">
                          <span>بطاقة ••{card.last4 ?? "----"}</span>
                          <span className="visitor-time" title="وقت العملية">{relativeTime(card.createdAt)}</span>
                        </span>
                      </div>
                      <span className="min-w-0">
                        <span className="current-page">📍 /quote/{card.productType || "motor"}</span>
                      </span>
                      <span className="min-w-0 text-md text-red-500" style={{ marginTop: 2 }}>
                        آخر عملية: {statusLabel(card.status)} · {card.amount.toFixed(2)} {card.currency}
                      </span>
                      <div className="flex flex-col min-w-0" style={{ fontSize: "0.75rem", color: "rgb(102, 102, 102)", marginTop: "0.25rem" }}>
                        <span title="الموقع" className="inline-flex items-center gap-1 min-w-0">
                          <MapPinGlyph className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{card.visitor.country || "SA"}, {card.visitor.city || "غير محدد"}</span>
                        </span>
                        <span className="truncate">{card.brand || "بطاقة"} · {card.visitor.device || "—"}</span>
                      </div>
                      <div className="visitor-row-actions flex items-center gap-2 justify-end">
                        <Link
                          to={`/leads/${card.applicationId}`}
                          className="inline-flex items-center justify-center px-2.5 h-8 bg-blue-600 text-white rounded-[10px] text-xs font-medium hover:bg-blue-700 whitespace-nowrap"
                        >
                          الطلب
                        </Link>
                      </div>
                    </div>
                  </div>
                </li>
              ))
            )}
          </ul>
        )}
      </div>
    </div>
  );
}
