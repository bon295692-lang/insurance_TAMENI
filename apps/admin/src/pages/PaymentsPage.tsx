import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { apiFetch } from "../lib/api";
import { formatDateTime } from "../lib/format";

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
        setCards(cardsResult.items);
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
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">المدفوعات والبطاقات</h1>
          <p className="mt-1 text-sm text-slate-500">محاولات الدفع بالبطاقات وإدارة البطاقات المحظورة.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn-ghost" onClick={() => void exportCards()}>تصدير CSV</button>
          <a className="btn-ghost" href="/cards-print">طباعة البطاقات</a>
        </div>
      </div>

      {error ? <div className="card mb-4 border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div> : null}
      {message ? <div className="card mb-4 border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">{message}</div> : null}

      <div className="mb-4 flex gap-2">
        <button type="button" className={`rounded-lg px-4 py-2 text-sm font-semibold ${tab === "cards" ? "bg-brand-500 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"}`} onClick={() => setTab("cards")}>بطاقات المستخدمين</button>
        <button type="button" className={`rounded-lg px-4 py-2 text-sm font-semibold ${tab === "blocked" ? "bg-brand-500 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"}`} onClick={() => setTab("blocked")}>البطاقات المحظورة</button>
      </div>

      {tab === "cards" ? (
        <>
          <div className="card mb-4 flex flex-wrap items-center gap-3 p-4">
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="بحث: آخر 4 أرقام، البنك، المستخدم..." className="field max-w-md" />
            <span className="text-xs text-slate-500">{filteredCards.length} بطاقة</span>
            <button type="button" className="btn-ghost mr-auto" onClick={load}>{loading ? "جاري التحميل..." : "تحديث"}</button>
          </div>
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-sm">
                <thead className="bg-slate-50 text-right text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-medium">المستخدم</th>
                    <th className="px-4 py-3 font-medium">البطاقة</th>
                    <th className="px-4 py-3 font-medium">الماركة</th>
                    <th className="px-4 py-3 font-medium">المبلغ</th>
                    <th className="px-4 py-3 font-medium">الحالة</th>
                    <th className="px-4 py-3 font-medium">المرجع</th>
                    <th className="px-4 py-3 font-medium">التاريخ</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCards.map((card) => (
                    <tr key={card.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="font-mono text-xs text-slate-500">{card.visitor.id.slice(0, 10)}</div>
                        <div className="text-[11px] text-slate-400">{card.visitor.city ?? "—"} · {card.visitor.country ?? "—"}</div>
                      </td>
                      <td className="px-4 py-3 font-mono" dir="ltr">•••• {card.last4 ?? "----"}</td>
                      <td className="px-4 py-3">{card.brand ?? "غير متوفر"}</td>
                      <td className="px-4 py-3">{card.amount.toFixed(2)} {card.currency}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${["CAPTURED", "AUTHORIZED"].includes(card.status) ? "bg-emerald-50 text-emerald-700" : card.status === "FAILED" ? "bg-red-50 text-red-700" : "bg-slate-100 text-slate-600"}`}>
                          {card.status === "CAPTURED" ? "✓ مؤكد" : card.status === "FAILED" ? "✗ ملغي" : card.status === "PENDING" ? "⏳ قيد الانتظار" : card.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">{card.orderRef.slice(0, 10)}</td>
                      <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(card.createdAt)}</td>
                    </tr>
                  ))}
                  {!loading && filteredCards.length === 0 ? (
                    <tr><td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-400">لا توجد بطاقات تطابق الفلتر. غيّر معايير البحث أو امسح الفلتر.</td></tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="card max-w-2xl p-5">
          <h2 className="font-semibold text-slate-900">البطاقات المحظورة</h2>
          <p className="mt-1 text-xs text-slate-500">أدخل أول 4 أرقام من رقم البطاقة. سيتم إلغاء أي دفعة تبدأ بهذه الأرقام تلقائياً.</p>
          <form
            className="mt-4 flex gap-2"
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
            <input value={newPrefix} onChange={(event) => setNewPrefix(event.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="أضف أول 4 أرقام من البطاقة (مثال: 1234)" className="field max-w-sm" dir="ltr" />
            <button className="btn-primary">إضافة</button>
          </form>
          <div className="mt-4 flex flex-wrap gap-2">
            {blocked.map((prefix) => (
              <span key={prefix} className="inline-flex items-center gap-2 rounded-full bg-red-50 px-3 py-1 font-mono text-xs font-semibold text-red-700">
                {prefix}
                <button type="button" className="text-red-500 hover:text-red-700" onClick={() => void saveBlocked(blocked.filter((item) => item !== prefix))} aria-label={`إلغاء حظر ${prefix}`}>✕</button>
              </span>
            ))}
            {blocked.length === 0 ? <p className="text-sm text-slate-400">لا توجد بطاقات محظورة. أضف أول 4 أرقام من البطاقات التي تريد حظرها.</p> : null}
          </div>
        </div>
      )}
    </div>
  );
}
