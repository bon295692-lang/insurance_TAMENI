import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../lib/api";
import { formatDateTime, leadStatusClass, leadStatusLabels } from "../lib/format";

type DashboardData = {
  totals: { visitors: number; leads: number; payments: number; verifications: number };
  leadsByStatus: Record<string, number>;
  recentLeads: Array<{
    id: string;
    productType: string;
    status: string;
    createdAt: string;
    visitor: { id: string; city: string | null; country: string | null };
  }>;
};

const productLabels: Record<string, string> = { motor: "تأمين سيارات", health: "تأمين صحي" };

export function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiFetch<DashboardData>("/admin/dashboard")
      .then((result) => active && setData(result))
      .catch((err) => active && setError(err instanceof Error ? err.message : "تعذر تحميل البيانات"));
    return () => {
      active = false;
    };
  }, []);

  const cards = [
    { label: "إجمالي الزوار", value: data?.totals.visitors ?? 0, tone: "text-brand-600" },
    { label: "إجمالي الطلبات", value: data?.totals.leads ?? 0, tone: "text-slate-900" },
    { label: "الطلبات الجديدة", value: data?.leadsByStatus.NEW ?? 0, tone: "text-amber-600" },
    { label: "مدفوعات", value: data?.totals.payments ?? 0, tone: "text-emerald-600" }
  ];

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">نظرة عامة</h1>
          <p className="mt-1 text-sm text-slate-500">ملخص تشغيلي مباشر للمنصة.</p>
        </div>
        <span className="rounded-lg bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">P3 admin API</span>
      </div>

      {error ? <div className="card mb-4 border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div> : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="card p-4">
            <div className="text-xs text-slate-500">{card.label}</div>
            <div className={`mt-2 text-2xl font-bold ${card.tone}`}>{card.value}</div>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">آخر الطلبات</h2>
            <Link className="text-xs font-semibold text-brand-600 hover:text-brand-700" to="/leads">عرض الكل</Link>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[680px] text-sm">
              <thead className="bg-slate-50 text-right text-xs text-slate-500">
                <tr>
                  <th className="px-3 py-2 font-medium">المرجع</th>
                  <th className="px-3 py-2 font-medium">المنتج</th>
                  <th className="px-3 py-2 font-medium">الحالة</th>
                  <th className="px-3 py-2 font-medium">المدينة</th>
                  <th className="px-3 py-2 font-medium">التاريخ</th>
                </tr>
              </thead>
              <tbody>
                {data?.recentLeads.length ? (
                  data.recentLeads.map((lead) => (
                    <tr key={lead.id} className="border-b border-slate-100 last:border-0">
                      <td className="px-3 py-3 font-mono text-xs text-slate-500">{lead.id.slice(0, 8)}</td>
                      <td className="px-3 py-3">{productLabels[lead.productType] ?? lead.productType}</td>
                      <td className="px-3 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${leadStatusClass(lead.status)}`}>
                          {leadStatusLabels[lead.status] ?? lead.status}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-slate-600">{lead.visitor.city ?? "—"}</td>
                      <td className="px-3 py-3 text-xs text-slate-500">{formatDateTime(lead.createdAt)}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td className="px-3 py-8 text-center text-sm text-slate-400" colSpan={5}>لا توجد طلبات بعد.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card p-5">
          <h2 className="font-semibold text-slate-900">حالة النظام</h2>
          <div className="mt-4 space-y-3 text-sm text-slate-600">
            <div className="flex items-center justify-between"><span>الـ API</span><span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700">جاهز</span></div>
            <div className="flex items-center justify-between"><span>قاعدة البيانات</span><span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-500">مطلوبة للتشغيل الكامل</span></div>
            <div className="flex items-center justify-between"><span>المدفوعات</span><span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-500">مؤجلة</span></div>
            <div className="flex items-center justify-between"><span>التحقق</span><span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-500">مؤجل</span></div>
          </div>
        </div>
      </div>
    </div>
  );
}
