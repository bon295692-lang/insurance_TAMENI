import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";
import { formatDateTime, leadStatusClass, leadStatusLabels } from "../lib/format";

type Lead = {
  id: string;
  productType: string;
  status: string;
  createdAt: string;
  offersCount: number;
  visitor: { city: string | null; country: string | null };
};
type LeadsResponse = { items: Lead[]; nextCursor: string | null };
const productLabels: Record<string, string> = { motor: "تأمين سيارات", health: "تأمين صحي" };

export function VerificationsPage() {
  const [data, setData] = useState<LeadsResponse | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<"all" | "pending" | "done">("all");

  useEffect(() => {
    let active = true;
    apiFetch<LeadsResponse>("/admin/leads?limit=50")
      .then((result) => active && setData(result))
      .catch((err) => active && setError(err instanceof Error ? err.message : "تعذر تحميل التحقق"));
    return () => {
      active = false;
    };
  }, []);

  const verifiedStatuses = new Set(["PAID", "POLICY_ISSUED", "COMPLETED", "CONFIRMED"]);
  const rows = (data?.items ?? []).filter((lead) => {
    const done = verifiedStatuses.has(lead.status.toUpperCase());
    if (filter === "done") return done;
    if (filter === "pending") return !done;
    return true;
  });

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">التحقق</h1>
          <p className="mt-1 text-sm text-slate-500">متابعة تحقق الهوية والبيانات للطلبات الواردة.</p>
        </div>
        <div className="flex gap-2">
          {([
            ["all", "الكل"],
            ["pending", "بانتظار التحقق"],
            ["done", "مكتمل"],
          ] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                filter === value ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error ? <div className="card mb-4 border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div> : null}

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-slate-50 text-right text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">المرجع</th>
                <th className="px-4 py-3 font-medium">المنتج</th>
                <th className="px-4 py-3 font-medium">المدينة</th>
                <th className="px-4 py-3 font-medium">الدولة</th>
                <th className="px-4 py-3 font-medium">الحالة</th>
                <th className="px-4 py-3 font-medium">حالة التحقق</th>
                <th className="px-4 py-3 font-medium">التاريخ</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((lead) => {
                const done = verifiedStatuses.has(lead.status.toUpperCase());
                return (
                  <tr key={lead.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{lead.id.slice(0, 8)}</td>
                    <td className="px-4 py-3">{productLabels[lead.productType] ?? lead.productType}</td>
                    <td className="px-4 py-3 text-slate-600">{lead.visitor.city ?? "—"}</td>
                    <td className="px-4 py-3 text-slate-600">{lead.visitor.country ?? "—"}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${leadStatusClass(lead.status)}`}>
                        {leadStatusLabels[lead.status] ?? lead.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${done ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                        {done ? "مكتمل" : "بانتظار التحقق"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(lead.createdAt)}</td>
                  </tr>
                );
              })}
              {data && rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-400">لا توجد طلبات تحقق في هذا التصنيف.</td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
