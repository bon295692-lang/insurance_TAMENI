import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";
import { formatDateTime } from "../lib/format";
import { Alert, EmptyState, PageHeader } from "../components/AdminUI";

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
    return () => { active = false; };
  }, []);

  return (
    <div className="p-4">
      <PageHeader title="سجل التدقيق" description="العمليات الإدارية الحساسة." />
      {error ? <Alert tone="error">{error}</Alert> : null}
      <div className="border border-gray-200 rounded-md bg-white overflow-hidden">
        {!data ? (
          <EmptyState>جاري التحميل...</EmptyState>
        ) : data.items.length === 0 ? (
          <EmptyState>لا توجد سجلات بعد.</EmptyState>
        ) : (
          <ul className="ui-row-list">
            {data.items.map((entry) => (
              <li key={entry.id} className="ui-row !grid-cols-1 md:!grid-cols-[1fr_1fr_1.2fr_1fr_auto]">
                <div className="ui-row-title font-mono">{entry.action}</div>
                <div className="ui-row-meta"><span className="md:hidden text-gray-500">المشرف: </span>{entry.actor?.username ?? "نظام"}</div>
                <div className="ui-row-meta text-xs"><span className="md:hidden text-gray-500">الهدف: </span>{entry.targetType}:{entry.targetId.slice(0, 8)}</div>
                <div className="ui-row-meta text-xs">{entry.reason ?? "—"}</div>
                <div className="ui-row-meta text-xs text-gray-500 whitespace-nowrap">{formatDateTime(entry.createdAt)}</div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
