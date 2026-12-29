import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { apiFetch } from "../lib/api";
import { formatDateTime } from "../lib/format";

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

type VisitorsResponse = { items: VisitorItem[] };
const statusLabels: Record<string, string> = { active: "نشط", blocked: "محظور", archived: "مؤرشف" };

export function VisitorsPage() {
  const { csrfToken } = useAuth();
  const [items, setItems] = useState<VisitorItem[]>([]);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<VisitorItem | null>(null);
  const [selectedForms, setSelectedForms] = useState<Array<{ id: string; title: string; step: string; createdAt: string; status: string }>>([]);

  const load = useCallback((search = "") => {
    setLoading(true);
    setError("");
    apiFetch<VisitorsResponse>(`/admin/visitors?limit=200${search ? `&query=${encodeURIComponent(search)}` : ""}`)
      .then((result) => setItems(result.items))
      .catch((err) => setError(err instanceof Error ? err.message : "تعذر تحميل الزوار"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openDetails = (visitor: VisitorItem) => {
    setSelected(visitor);
    setSelectedForms([]);
    apiFetch<Array<{ id: string; title: string; step: string; createdAt: string; status: string }>>(`/admin/forms?visitorId=${encodeURIComponent(visitor.id)}&limit=50`)
      .then((rows) => setSelectedForms(rows))
      .catch(() => undefined);
  };

  async function mutate(id: string, action: string) {
    if (!csrfToken) return;
    setError("");
    setMessage("");
    try {
      await apiFetch(`/admin/visitors/${id}`, { method: "PATCH", csrfToken, body: JSON.stringify({ action }) });
      setMessage("تم تحديث حالة المستخدم");
      if (action === "delete") setSelected(null);
      load(query);
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر تحديث المستخدم");
    }
  }

  const activeCount = items.filter((item) => item.status === "active").length;
  const blockedCount = items.filter((item) => item.status === "blocked").length;
  const cardsCount = items.filter((item) => item.hasPaymentCard).length;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">الزوار</h1>
          <p className="mt-1 text-sm text-slate-500">جميع الزوار والجلسات والنماذج ومحاولات الدفع.</p>
        </div>
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            load(query);
          }}
        >
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="بحث في الزوار..."
            className="field w-56"
          />
          <button className="btn-primary">بحث</button>
        </form>
      </div>

      {error ? <div className="card mb-4 border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div> : null}
      {message ? <div className="card mb-4 border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">{message}</div> : null}

      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card p-4"><div className="text-xs text-slate-500">إجمالي الزوار</div><div className="mt-1 text-2xl font-bold text-slate-900">{items.length}</div></div>
        <div className="card p-4"><div className="text-xs text-slate-500">متصل</div><div className="mt-1 text-2xl font-bold text-emerald-600">{activeCount}</div></div>
        <div className="card p-4"><div className="text-xs text-slate-500">المستخدمون مع البطاقات</div><div className="mt-1 text-2xl font-bold text-brand-600">{cardsCount}</div></div>
        <div className="card p-4"><div className="text-xs text-slate-500">المستخدم محظور</div><div className="mt-1 text-2xl font-bold text-red-600">{blockedCount}</div></div>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1100px] text-sm">
            <thead className="bg-slate-50 text-right text-xs text-slate-500">
              <tr>
                <th className="px-3 py-3 font-medium">المستخدم</th>
                <th className="px-3 py-3 font-medium">الحالة</th>
                <th className="px-3 py-3 font-medium">الجوال</th>
                <th className="px-3 py-3 font-medium">الهوية</th>
                <th className="px-3 py-3 font-medium">الصفحة الحالية</th>
                <th className="px-3 py-3 font-medium">البطاقة</th>
                <th className="px-3 py-3 font-medium">النماذج</th>
                <th className="px-3 py-3 font-medium">آخر ظهور</th>
                <th className="px-3 py-3 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {items.map((visitor) => (
                <tr key={visitor.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                  <td className="px-3 py-3">
                    <button type="button" className="text-right font-semibold text-brand-700 hover:underline" onClick={() => openDetails(visitor)}>
                      {visitor.name || visitor.id.slice(0, 8)}
                    </button>
                    <div className="mt-0.5 font-mono text-[11px] text-slate-400">{visitor.id.slice(0, 12)}</div>
                    <div className="text-[11px] text-slate-400">{visitor.city ?? "—"} · {visitor.country ?? "—"}</div>
                  </td>
                  <td className="px-3 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                      visitor.status === "blocked" ? "bg-red-50 text-red-700" : visitor.hasSession ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
                    }`}>
                      {statusLabels[visitor.status] ?? visitor.status}
                    </span>
                    {visitor.statusNote ? <div className="mt-1 text-[11px] text-red-500">{visitor.statusNote}</div> : null}
                  </td>
                  <td className="px-3 py-3 font-mono text-xs text-slate-600" dir="ltr">{visitor.phone || "—"}</td>
                  <td className="px-3 py-3 font-mono text-xs text-slate-600" dir="ltr">{visitor.nationalId || "—"}</td>
                  <td className="max-w-[180px] truncate px-3 py-3 text-xs text-slate-600">{visitor.currentPage || "—"}</td>
                  <td className="px-3 py-3 text-xs text-slate-600">
                    {visitor.card ? `${visitor.card.brand ?? "بطاقة"} ••${visitor.card.last4 ?? "----"}` : "—"}
                  </td>
                  <td className="px-3 py-3 text-slate-600">{visitor.formsCount}</td>
                  <td className="px-3 py-3 text-xs text-slate-500">{formatDateTime(visitor.lastSeenAt)}</td>
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap gap-1">
                      <button type="button" className="rounded border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100" onClick={() => openDetails(visitor)}>تفاصيل</button>
                      <button type="button" className="rounded border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100" onClick={() => void mutate(visitor.id, visitor.status === "blocked" ? "unblock" : "block")}>
                        {visitor.status === "blocked" ? "إلغاء الحظر" : "حظر"}
                      </button>
                      <button type="button" className="rounded border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100" onClick={() => void mutate(visitor.id, "archive")}>أرشفة</button>
                      <button type="button" className="rounded border border-red-200 px-2 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50" onClick={() => { if (window.confirm("حذف المستخدم؟")) void mutate(visitor.id, "delete"); }}>حذف</button>
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && items.length === 0 ? (
                <tr><td colSpan={9} className="px-4 py-10 text-center text-sm text-slate-400">لا يوجد زوار</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>

      {selected ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true">
          <div className="card max-h-[90vh] w-full max-w-2xl overflow-y-auto p-5">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 className="font-bold text-slate-900">لوحة تفاصيل المستخدم والمحادثة والنماذج</h2>
                <p className="mt-1 font-mono text-xs text-slate-400">{selected.id}</p>
              </div>
              <button type="button" className="rounded p-1 text-slate-400 hover:bg-slate-100" onClick={() => setSelected(null)}>✕</button>
            </div>
            <div className="grid gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-lg border border-slate-100 p-3"><div className="text-xs text-slate-500">الاسم</div><div className="mt-1 font-semibold">{selected.name || "غير متوفر"}</div></div>
              <div className="rounded-lg border border-slate-100 p-3"><div className="text-xs text-slate-500">الجوال</div><div className="mt-1 font-mono">{selected.phone || "غير متوفر"}</div></div>
              <div className="rounded-lg border border-slate-100 p-3"><div className="text-xs text-slate-500">الهوية</div><div className="mt-1 font-mono">{selected.nationalId || "غير متوفر"}</div></div>
              <div className="rounded-lg border border-slate-100 p-3"><div className="text-xs text-slate-500">الموقع</div><div className="mt-1">{selected.city ?? "—"} · {selected.country ?? "—"}</div></div>
              <div className="rounded-lg border border-slate-100 p-3"><div className="text-xs text-slate-500">نظام التشغيل / الجهاز</div><div className="mt-1 text-xs">{selected.device || "غير متوفر"}</div></div>
              <div className="rounded-lg border border-slate-100 p-3"><div className="text-xs text-slate-500">عنوان IP</div><div className="mt-1 font-mono text-xs">{selected.ipHash || "غير متوفر"}</div></div>
              <div className="rounded-lg border border-slate-100 p-3"><div className="text-xs text-slate-500">الصفحة الحالية</div><div className="mt-1 text-xs">{selected.currentPage || "غير متوفر"}</div></div>
              <div className="rounded-lg border border-slate-100 p-3"><div className="text-xs text-slate-500">الحالة</div><div className="mt-1">{statusLabels[selected.status] ?? selected.status}</div></div>
              <div className="rounded-lg border border-slate-100 p-3 sm:col-span-2">
                <div className="text-xs text-slate-500">البطاقة</div>
                <div className="mt-1 font-mono text-xs">
                  {selected.card ? `${selected.card.brand ?? "بطاقة"} ••${selected.card.last4 ?? "----"} · ${selected.card.status} · ${selected.card.amount} SAR` : "لا توجد بطاقة دفع"}
                </div>
              </div>
            </div>
            <div className="mt-4 rounded-lg border border-slate-100 p-3">
              <div className="mb-2 text-xs font-semibold text-slate-600">النماذج ({selectedForms.length})</div>
              {selectedForms.length === 0 ? (
                <p className="text-xs text-slate-400">لا توجد نماذج مقدمة من هذا المستخدم</p>
              ) : (
                <ul className="max-h-40 space-y-1 overflow-y-auto text-xs">
                  {selectedForms.map((form) => (
                    <li key={form.id} className="flex items-center justify-between gap-2 rounded border border-slate-100 px-2 py-1">
                      <span className="font-semibold text-slate-700">{form.title}</span>
                      <span className="text-slate-400">{form.step} · {formatDateTime(form.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className="btn-ghost" onClick={() => { void navigator.clipboard?.writeText(selected.id); }}>نسخ UUID</button>
              <button type="button" className="btn-ghost" onClick={() => window.print()}>تحميل نماذج المستخدم PDF</button>
              <a className="btn-ghost" href="/chat">فتح المحادثة</a>
              <button type="button" className="btn-primary" onClick={() => setSelected(null)}>إغلاق</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
