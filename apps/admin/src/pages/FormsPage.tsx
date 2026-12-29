import { useCallback, useEffect, useMemo, useState } from "react";
import { apiFetch } from "../lib/api";
import { formatDateTime } from "../lib/format";

type FormItem = {
  id: string;
  visitorId: string;
  formType: string;
  title: string;
  step: string;
  productType: string;
  status: string;
  createdAt: string;
  formData: unknown;
  visitor: { id: string; city: string | null; country: string | null; device: string | null; status: string };
  applications: Array<{ id: string; status: string; policyNumber: string | null }>;
  offersCount: number;
};

export function FormsPage() {
  const [items, setItems] = useState<FormItem[]>([]);
  const [query, setQuery] = useState("");
  const [activeVisitor, setActiveVisitor] = useState("");
  const [selected, setSelected] = useState<FormItem | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ limit: "200" });
    if (query.trim()) params.set("query", query.trim());
    if (activeVisitor) params.set("visitorId", activeVisitor);
    apiFetch<FormItem[]>(`/admin/forms?${params.toString()}`)
      .then((result) => setItems(result))
      .catch((err) => setError(err instanceof Error ? err.message : "تعذر تحميل النماذج"))
      .finally(() => setLoading(false));
  }, [query, activeVisitor]);

  useEffect(() => {
    load();
  }, [load]);

  const visitorIds = useMemo(() => Array.from(new Set(items.map((item) => item.visitorId))).slice(0, 20), [items]);
  const filtered = useMemo(() => {
    const text = query.trim().toLowerCase();
    if (!text) return items;
    return items.filter((item) => `${item.title} ${item.step} ${item.productType} ${item.visitorId}`.toLowerCase().includes(text));
  }, [items, query]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">النماذج</h1>
          <p className="mt-1 text-sm text-slate-500">نماذج المستخدمين المرسلة عبر رحلة الموقع.</p>
        </div>
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            load();
          }}
        >
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="بحث في نماذج المستخدمين (أي كلمة)..." className="field w-72" />
          <button className="btn-primary">بحث</button>
        </form>
      </div>

      {error ? <div className="card mb-4 border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div> : null}

      <div className="mb-4 flex flex-wrap items-center gap-2 text-xs">
        <span className="text-slate-500">تصفية حسب المستخدم:</span>
        <button type="button" onClick={() => setActiveVisitor("")} className={`rounded-full px-3 py-1 font-semibold ${!activeVisitor ? "bg-brand-500 text-white" : "bg-slate-100 text-slate-600"}`}>
          الكل
        </button>
        {visitorIds.map((id) => (
          <button key={id} type="button" onClick={() => setActiveVisitor(id)} className={`rounded-full px-3 py-1 font-mono ${activeVisitor === id ? "bg-brand-500 text-white" : "bg-slate-100 text-slate-600"}`}>
            {id.slice(0, 8)}
          </button>
        ))}
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-sm">
            <thead className="bg-slate-50 text-right text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">النموذج</th>
                <th className="px-4 py-3 font-medium">المستخدم</th>
                <th className="px-4 py-3 font-medium">الخطوة</th>
                <th className="px-4 py-3 font-medium">المنتج</th>
                <th className="px-4 py-3 font-medium">الحالة</th>
                <th className="px-4 py-3 font-medium">العروض</th>
                <th className="px-4 py-3 font-medium">التاريخ</th>
                <th className="px-4 py-3 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr key={item.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                  <td className="px-4 py-3 font-semibold text-slate-800">{item.title}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">{item.visitorId.slice(0, 10)}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{item.step}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{item.productType === "health" ? "تأمين صحي" : "تأمين سيارات"}</td>
                  <td className="px-4 py-3"><span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">{item.status}</span></td>
                  <td className="px-4 py-3 text-slate-600">{item.offersCount}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(item.createdAt)}</td>
                  <td className="px-4 py-3 text-left">
                    <button type="button" className="text-xs font-semibold text-brand-600 hover:text-brand-700" onClick={() => setSelected(item)}>عرض</button>
                  </td>
                </tr>
              ))}
              {!loading && filtered.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-400">لا توجد نتائج</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>

      {selected ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true">
          <div className="card max-h-[90vh] w-full max-w-3xl overflow-y-auto p-5">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 className="font-bold text-slate-900">{selected.title}</h2>
                <p className="mt-1 text-xs text-slate-500">{formatDateTime(selected.createdAt)} · {selected.visitor.city ?? "—"} · {selected.visitor.device ?? "—"}</p>
              </div>
              <button type="button" className="rounded p-1 text-slate-400 hover:bg-slate-100" onClick={() => setSelected(null)}>✕</button>
            </div>
            <pre className="max-h-[55vh] overflow-auto rounded-lg bg-slate-900 p-4 text-left text-xs leading-6 text-slate-100" dir="ltr">
              {JSON.stringify(selected.formData, null, 2)}
            </pre>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => window.print()}>تحميل نماذج المستخدم PDF</button>
              <button type="button" className="btn-primary" onClick={() => setSelected(null)}>إغلاق</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
