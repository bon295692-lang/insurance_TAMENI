import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";
import { formatDateTime } from "../lib/format";

type AuditEntry = {
  id: string;
  action: string;
  targetType: string;
  targetId: string;
  reason: string | null;
  createdAt: string;
  actor: { id: string; username: string; role: string } | null;
};
type AuditResponse = { items: AuditEntry[]; nextCursor: string | null };

export function AuditPage() {
  const [data, setData] = useState<AuditResponse | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiFetch<AuditResponse>("/admin/audit?limit=50")
      .then((result) => active && setData(result))
      .catch((err) => active && setError(err instanceof Error ? err.message : "تعذر تحميل السجل"));
    return () => {
      active = false;
    };
  }, []);

  return (
    <div>
      <h1 className="text-lg font-bold text-slate-900">سجل التدقيق</h1>
      <p className="mt-1 text-sm text-slate-500">العمليات الإدارية الحساسة.</p>
      {error ? <div className="card mt-4 border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div> : null}
      <div className="card mt-4 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-slate-50 text-right text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">الوقت</th>
                <th className="px-4 py-3 font-medium">المشرف</th>
                <th className="px-4 py-3 font-medium">الإجراء</th>
                <th className="px-4 py-3 font-medium">الهدف</th>
                <th className="px-4 py-3 font-medium">السبب</th>
              </tr>
            </thead>
            <tbody>
              {data?.items.map((entry) => (
                <tr key={entry.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(entry.createdAt)}</td>
                  <td className="px-4 py-3">{entry.actor?.username ?? "نظام"}</td>
                  <td className="px-4 py-3 font-mono text-xs">{entry.action}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">{entry.targetType}:{entry.targetId.slice(0, 8)}</td>
                  <td className="px-4 py-3 text-slate-600">{entry.reason ?? "—"}</td>
                </tr>
              ))}
              {data && data.items.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-10 text-center text-sm text-slate-400">لا توجد سجلات بعد.</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
