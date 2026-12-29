import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { apiFetch } from "../lib/api";
import { formatDateTime } from "../lib/format";
import { Alert, Badge, EmptyState, ui } from "../components/AdminUI";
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
    <div className="p-4">
      {error ? <Alert tone="error">{error}</Alert> : null}
      {message ? <Alert tone="success">{message}</Alert> : null}

      <div className="flex items-center gap-1 mb-2 border-b border-gray-200">
        <button type="button" className={`tab-btn ${tab === "cards" ? "active" : ""}`} onClick={() => setTab("cards")}>البطاقات</button>
        <button type="button" className={`tab-btn ${tab === "blocked" ? "active" : ""}`} onClick={() => setTab("blocked")}>البطاقات المحظورة</button>
      </div>
      {tab === "cards" ? (
        <>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex min-w-[26px] h-[26px] px-2 rounded-full bg-blue-50 text-blue-600 text-sm font-semibold items-center justify-center">
                {filteredCards.length}
              </span>
              <div className="min-w-0">
                <h1 className="text-lg font-semibold text-gray-900">المستخدمون مع البطاقات</h1>
                <div className="text-xs text-gray-500">(مستخدمين لديهم بطاقات دفع)</div>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button type="button" className={ui.outlineButton} onClick={exportCards}>تصدير CSV</button>
              <Link to="/cards-print" className={ui.outlineButton}>طباعة البطاقات</Link>
              <button type="button" className={ui.outlineButton} onClick={load} title="تحديث" aria-label="تحديث البطاقات">
                <RefreshIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="ui-status-legend">
            <div className="flex items-center gap-1"><div className="w-3 h-3 rounded-full bg-green-500 border-2 border-green-600" /><span className="text-gray-600">متصل</span></div>
            <div className="flex items-center gap-1"><div className="w-3 h-3 rounded-full bg-blue-500 border-2 border-blue-600" /><span className="text-gray-600">يكتب</span></div>
            <div className="flex items-center gap-1"><div className="w-3 h-3 rounded-full bg-orange-500 border-2 border-orange-600" /><span className="text-gray-600">غير نشط</span></div>
            <div className="flex items-center gap-1"><div className="w-3 h-3 rounded-full bg-red-500 border-2 border-red-600" /><span className="text-gray-600">غير متصل</span></div>
          </div>

          <div className="flex items-center gap-2 flex-wrap mt-3 mb-2">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="بحث: آخر 4 أرقام، البنك، المستخدم..."
              className="ui-input ui-search-inline px-3 py-1.5 border border-gray-300 rounded-md text-sm"
              aria-label="بحث في البطاقات"
            />
          </div>

          {filteredCards.length === 0 ? (
            <div className="border border-dashed border-gray-200 rounded-md mt-3">
              <EmptyState>{loading ? "جاري تحميل البطاقات..." : "لا توجد بطاقات تطابق الفلتر. غيّر معايير البحث أو امسح الفلتر."}</EmptyState>
            </div>
          ) : (
            <ul className="visitors-list border border-gray-200 rounded-md overflow-hidden bg-white mt-2" style={{ listStyle: "none", margin: 0, padding: 0 }}>
              {filteredCards.map((card) => (
                <li key={card.id} className="visitor-item" style={{ height: "auto", minHeight: 92 }}>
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
                    <div className="visitor-row-grid">
                      <div className="visitor-row-name">
                        <span className="visitor-name flex flex-col">
                          <span className="font-mono" dir="ltr">{card.visitor.id.slice(0, 12)}</span>
                          <span className="text-[11px] text-gray-600 mt-1">•••• {card.last4 ?? "----"} · {card.brand || "غير متوفر"}</span>
                        </span>
                      </div>
                      <div className="ui-row-meta text-xs text-gray-600">
                        <div>{card.amount.toFixed(2)} {card.currency}</div>
                        <div className="mt-0.5">{statusLabel(card.status)}</div>
                      </div>
                      <div className="ui-row-meta text-xs text-gray-600">
                        <div>{card.visitor.city || "—"} · {card.visitor.country || "SA"}</div>
                        <div className="truncate">{card.visitor.device || "—"}</div>
                      </div>
                      <div className="ui-row-meta text-xs text-gray-600">
                        <div>{formatDateTime(card.createdAt)}</div>
                        <div className="font-mono text-[11px]">مرجع: {card.orderRef.slice(0, 10)}</div>
                      </div>
                      <div className="ui-row-actions">
                        <Badge tone={["CAPTURED", "AUTHORIZED"].includes(card.status) ? "green" : card.status === "FAILED" ? "red" : "neutral"}>
                          {statusLabel(card.status)}
                        </Badge>
                        <Link to={`/leads/${card.applicationId}`} className="px-2 py-1 rounded border border-gray-300 text-xs text-gray-600 hover:bg-gray-100">
                          الطلب
                        </Link>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <>
          <div className="border border-gray-200 rounded-md p-4 max-w-2xl">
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
        </>
      )}
    </div>
  );
}
