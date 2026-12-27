import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../lib/api";
import { formatDateTime, leadStatusClass, leadStatusLabels } from "../lib/format";

type Lead = {
  id: string;
  productType: string;
  status: string;
  createdAt: string;
  visitor: { id: string; city: string | null; country: string | null; status: string };
  offersCount: number;
  applicationsCount: number;
};

type LeadsResponse = { items: Lead[]; nextCursor: string | null };
const productLabels: Record<string, string> = { motor: "تأمين سيارات", health: "تأمين صحي" };

export function LeadsPage() {
  const [data, setData] = useState<LeadsResponse | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiFetch<LeadsResponse>("/admin/leads?limit=50")
      .then((result) => active && setData(result))
      .catch((err) => active && setError(err instanceof Error ? err.message : "تعذر تحميل الطلبات"));
    return () => {
      active = false;
    };
  }, []);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">الطلبات</h1>
          <p className="mt-1 text-sm text-slate-500">طلبات عروض التأمين الواردة من موقع العملاء.</p>
        </div>
        <span className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{data?.items.length ?? 0} طلب</span>
      </div>

      {error ? <div className="card mb-4 border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div> : null}

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="bg-slate-50 text-right text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">المرجع</th>
                <th className="px-4 py-3 font-medium">المنتج</th>
                <th className="px-4 py-3 font-medium">الحالة</th>
                <th className="px-4 py-3 font-medium">المدينة</th>
                <th className="px-4 py-3 font-medium">العروض</th>
                <th className="px-4 py-3 font-medium">التاريخ</th>
                <th className="px-4 py-3 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {data?.items.map((lead) => (
                <tr key={lead.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">{lead.id.slice(0, 8)}</td>
                  <td className="px-4 py-3">{productLabels[lead.productType] ?? lead.productType}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${leadStatusClass(lead.status)}`}>
                      {leadStatusLabels[lead.status] ?? lead.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{lead.visitor.city ?? "—"}</td>
                  <td className="px-4 py-3 text-slate-600">{lead.offersCount}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(lead.createdAt)}</td>
                  <td className="px-4 py-3 text-left">
                    <Link className="text-xs font-semibold text-brand-600 hover:text-brand-700" to={`/leads/${lead.id}`}>فتح</Link>
                  </td>
                </tr>
              ))}
              {data && data.items.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-400">لا توجد طلبات بعد.</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
