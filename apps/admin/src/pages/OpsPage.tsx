import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../lib/api";

type FeatureFlag = { key: string; enabled: boolean; description?: string | null };
type FlagsResponse = { items?: FeatureFlag[] } | FeatureFlag[];

export function OpsPage() {
  const [flags, setFlags] = useState<FeatureFlag[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiFetch<FlagsResponse>("/admin/feature-flags")
      .then((result) => {
        if (!active) return;
        setFlags(Array.isArray(result) ? result : result.items ?? []);
      })
      .catch((err) => active && setError(err instanceof Error ? err.message : "تعذر تحميل إعدادات التشغيل"));
    return () => {
      active = false;
    };
  }, []);

  return (
    <div>
      <div className="mb-4">
        <h1 className="text-lg font-bold text-slate-900">العمليات</h1>
        <p className="mt-1 text-sm text-slate-500">حالة المنصة ومفاتيح التشغيل.</p>
      </div>

      {error ? <div className="card mb-4 border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div> : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card p-5">
          <h2 className="font-semibold text-slate-900">مفاتيح التشغيل</h2>
          {flags.length === 0 ? (
            <p className="mt-3 text-sm text-slate-400">لا توجد مفاتيح تشغيل مسجلة.</p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm">
              {flags.map((flag) => (
                <li key={flag.key} className="flex items-center justify-between gap-2">
                  <span className="text-slate-600">{flag.key}</span>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${flag.enabled ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                    {flag.enabled ? "مفعّل" : "معطّل"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card p-5">
          <h2 className="font-semibold text-slate-900">إجراءات سريعة</h2>
          <div className="mt-3 grid gap-2 text-sm">
            <Link className="rounded-lg border border-slate-200 px-3 py-2 font-semibold text-brand-700 hover:bg-brand-50" to="/settings">إعدادات المنصة</Link>
            <Link className="rounded-lg border border-slate-200 px-3 py-2 font-semibold text-brand-700 hover:bg-brand-50" to="/audit">سجل التدقيق</Link>
            <Link className="rounded-lg border border-slate-200 px-3 py-2 font-semibold text-brand-700 hover:bg-brand-50" to="/leads">إدارة الطلبات</Link>
          </div>
        </div>

        <div className="card p-5">
          <h2 className="font-semibold text-slate-900">حالة الخدمات</h2>
          <div className="mt-3 space-y-2 text-sm text-slate-600">
            <div className="flex items-center justify-between"><span>واجهة الإدارة</span><span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700">جاهزة</span></div>
            <div className="flex items-center justify-between"><span>خدمة الطلبات</span><span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700">جاهزة</span></div>
            <div className="flex items-center justify-between"><span>خدمة الجلسات</span><span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700">جاهزة</span></div>
          </div>
        </div>
      </div>
    </div>
  );
}
