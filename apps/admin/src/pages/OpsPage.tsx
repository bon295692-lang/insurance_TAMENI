import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../lib/api";
import { Alert, Badge, PageHeader } from "../components/AdminUI";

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
    return () => { active = false; };
  }, []);

  return (
    <div className="p-4">
      <PageHeader title="العمليات" description="حالة المنصة ومفاتيح التشغيل." />
      {error ? <Alert tone="error">{error}</Alert> : null}
      <div className="ui-section-grid">
        <section className="border border-gray-200 rounded-md bg-white">
          <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 font-semibold text-sm">مفاتيح التشغيل</div>
          <div className="p-4">
            {flags.length === 0 ? (
              <p className="text-sm text-gray-500">لا توجد مفاتيح تشغيل مسجلة.</p>
            ) : (
              <ul className="divide-y divide-gray-100">
                {flags.map((flag) => (
                  <li key={flag.key} className="flex items-center justify-between gap-2 py-2 text-sm">
                    <span className="font-mono text-xs text-gray-700 break-all">{flag.key}</span>
                    <Badge tone={flag.enabled ? "green" : "neutral"}>{flag.enabled ? "مفعّل" : "معطّل"}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="border border-gray-200 rounded-md bg-white">
          <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 font-semibold text-sm">إجراءات سريعة</div>
          <div className="p-4 grid gap-2 text-sm">
            <Link className="rounded-md border border-gray-200 px-3 py-2 font-medium text-blue-700 hover:bg-blue-50" to="/settings">إعدادات المنصة</Link>
            <Link className="rounded-md border border-gray-200 px-3 py-2 font-medium text-blue-700 hover:bg-blue-50" to="/audit">سجل التدقيق</Link>
            <Link className="rounded-md border border-gray-200 px-3 py-2 font-medium text-blue-700 hover:bg-blue-50" to="/leads">إدارة الطلبات</Link>
          </div>
        </section>

        <section className="border border-gray-200 rounded-md bg-white">
          <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 font-semibold text-sm">حالة الخدمات</div>
          <div className="p-4 space-y-2 text-sm text-gray-600">
            <div className="flex items-center justify-between"><span>واجهة الإدارة</span><Badge tone="green">جاهزة</Badge></div>
            <div className="flex items-center justify-between"><span>خدمة الطلبات</span><Badge tone="green">جاهزة</Badge></div>
            <div className="flex items-center justify-between"><span>خدمة الجلسات</span><Badge tone="green">جاهزة</Badge></div>
          </div>
        </section>
      </div>
    </div>
  );
}
