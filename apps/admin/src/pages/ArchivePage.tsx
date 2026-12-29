import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { apiFetch } from "../lib/api";
import { formatDateTime } from "../lib/format";

type ArchivedVisitor = {
  id: string;
  createdAt: string;
  lastSeenAt: string;
  country: string | null;
  city: string | null;
  device: string | null;
  status: string;
  name: string;
  phone: string;
  nationalId: string;
  formsCount: number;
  hasPaymentCard: boolean;
  card: { last4: string | null; brand: string | null; amount: number; status: string } | null;
};

export function ArchivePage() {
  const { csrfToken } = useAuth();
  const [items, setItems] = useState<ArchivedVisitor[]>([]);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<ArchivedVisitor | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(() => {
    setError("");
    apiFetch<{ items: ArchivedVisitor[] }>(`/admin/archived-visitors${query.trim() ? `?query=${encodeURIComponent(query.trim())}` : ""}`)
      .then((result) => setItems(result.items))
      .catch((err) => setError(err instanceof Error ? err.message : "تعذر تحميل الأرشيف"));
  }, [query]);

  useEffect(() => {
    load();
  }, [load]);

  async function restore(id: string) {
    if (!csrfToken) return;
    try {
      await apiFetch(`/admin/visitors/${id}`, { method: "PATCH", csrfToken, body: JSON.stringify({ action: "unarchive" }) });
      setMessage("تم إلغاء الأرشفة");
      setSelected(null);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر إلغاء الأرشفة");
    }
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">الأرشيف</h1>
          <p className="mt-1 text-sm text-slate-500">المستخدمون المؤرشفون مع إمكانية الاستعادة والاطلاع على التفاصيل.</p>
        </div>
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="بحث في الأرشيف..." className="field w-64" />
      </div>

      {error ? <div className="card mb-4 border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div> : null}
      {message ? <div className="card mb-4 border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">{message}</div> : null}

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {items.map((visitor) => (
          <div key={visitor.id} className="card p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate font-semibold text-slate-900">{visitor.name || visitor.id.slice(0, 8)}</div>
                <div className="mt-0.5 font-mono text-[11px] text-slate-400">{visitor.id}</div>
              </div>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">(مؤرشف)</span>
            </div>
            <div className="mt-3 space-y-1 text-xs text-slate-600">
              <div>الهاتف: <span dir="ltr">{visitor.phone || "—"}</span></div>
              <div>الهوية: <span dir="ltr">{visitor.nationalId || "—"}</span></div>
              <div>الموقع: {visitor.city ?? "—"} · {visitor.country ?? "—"}</div>
              <div>آخر ظهور: {formatDateTime(visitor.lastSeenAt)}</div>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <button type="button" className="rounded border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50" onClick={() => setSelected(visitor)}>تفاصيل المستخدم (الأرشيف)</button>
              <button type="button" className="rounded border border-brand-200 px-2 py-1 text-[11px] font-semibold text-brand-700 hover:bg-brand-50" onClick={() => void restore(visitor.id)}>إلغاء الأرشفة</button>
            </div>
          </div>
        ))}
        {items.length === 0 ? (
          <div className="card col-span-full p-10 text-center text-sm text-slate-400">لا يوجد مستخدمين مؤرشفين</div>
        ) : null}
      </div>

      {selected ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true">
          <div className="card w-full max-w-xl p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-bold text-slate-900">تفاصيل المستخدم (الأرشيف)</h2>
              <button type="button" className="rounded p-1 text-slate-400 hover:bg-slate-100" onClick={() => setSelected(null)}>✕</button>
            </div>
            <dl className="grid gap-2 text-sm sm:grid-cols-2">
              <div><dt className="text-xs text-slate-500">الاسم</dt><dd className="font-semibold">{selected.name || "—"}</dd></div>
              <div><dt className="text-xs text-slate-500">الجوال</dt><dd>{selected.phone || "—"}</dd></div>
              <div><dt className="text-xs text-slate-500">الهوية</dt><dd>{selected.nationalId || "—"}</dd></div>
              <div><dt className="text-xs text-slate-500">النماذج</dt><dd>{selected.formsCount}</dd></div>
              <div><dt className="text-xs text-slate-500">البطاقة</dt><dd>{selected.card ? `••${selected.card.last4 ?? "----"}` : "—"}</dd></div>
              <div><dt className="text-xs text-slate-500">الجهاز</dt><dd className="text-xs">{selected.device || "—"}</dd></div>
            </dl>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className="btn-ghost" onClick={() => { void navigator.clipboard?.writeText(selected.id); }}>نسخ UUID</button>
              <button type="button" className="btn-primary" onClick={() => void restore(selected.id)}>إلغاء الأرشفة</button>
              <button type="button" className="btn-ghost" onClick={() => setSelected(null)}>إغلاق</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
