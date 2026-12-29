import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";
import { formatDateTime, leadStatusLabels } from "../lib/format";
import { Alert, Badge, EmptyState, PageHeader } from "../components/AdminUI";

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
    return () => { active = false; };
  }, []);

  const verifiedStatuses = new Set(["PAID", "POLICY_ISSUED", "COMPLETED", "CONFIRMED"]);
  const rows = (data?.items ?? []).filter((lead) => {
    const done = verifiedStatuses.has(lead.status.toUpperCase());
    if (filter === "done") return done;
    if (filter === "pending") return !done;
    return true;
  });

  return (
    <div className="p-4">
      <PageHeader
        title="التحقق"
        description="متابعة تحقق الهوية والبيانات للطلبات الواردة."
        actions={
          <div className="flex gap-1.5">
            {([["all", "الكل"], ["pending", "بانتظار التحقق"], ["done", "مكتمل"]] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setFilter(value)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition ${filter === value ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
              >
                {label}
              </button>
            ))}
          </div>
        }
      />
      {error ? <Alert tone="error">{error}</Alert> : null}
      <div className="border border-gray-200 rounded-md bg-white overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState>{data ? "لا توجد طلبات تحقق في هذا التصنيف." : "جاري التحميل..."}</EmptyState>
        ) : (
          <ul className="ui-row-list">
            {rows.map((lead) => {
              const done = verifiedStatuses.has(lead.status.toUpperCase());
              return (
                <li key={lead.id} className="ui-row !grid-cols-1 md:!grid-cols-[1fr_1.2fr_1fr_1fr_1fr_auto]">
                  <div className="ui-row-title font-mono">{lead.id.slice(0, 8)}</div>
                  <div className="ui-row-meta"><span className="md:hidden text-gray-500">المنتج: </span>{productLabels[lead.productType] ?? lead.productType}</div>
                  <div className="ui-row-meta"><span className="md:hidden text-gray-500">المدينة: </span>{lead.visitor.city ?? "—"}</div>
                  <div className="ui-row-meta"><span className="md:hidden text-gray-500">الدولة: </span>{lead.visitor.country ?? "—"}</div>
                  <div className="ui-row-meta text-xs">{formatDateTime(lead.createdAt)}</div>
                  <div className="ui-row-actions">
                    <Badge tone={done ? "green" : "orange"}>{done ? "مكتمل" : "بانتظار التحقق"}</Badge>
                    <Badge tone="neutral">{leadStatusLabels[lead.status] ?? lead.status}</Badge>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
