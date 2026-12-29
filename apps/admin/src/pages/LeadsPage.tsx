import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../lib/api";
import { formatDateTime, leadStatusLabels } from "../lib/format";
import { Alert, Badge, EmptyState, PageHeader } from "../components/AdminUI";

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

function toneFor(status: string): "green" | "orange" | "red" | "blue" | "neutral" {
  if (status === "CONVERTED") return "green";
  if (status === "REVIEWING") return "orange";
  if (status === "LOST") return "red";
  if (status === "QUOTED") return "blue";
  return "neutral";
}

export function LeadsPage() {
  const [data, setData] = useState<LeadsResponse | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiFetch<LeadsResponse>("/admin/leads?limit=50")
      .then((result) => active && setData(result))
      .catch((err) => active && setError(err instanceof Error ? err.message : "تعذر تحميل الطلبات"));
    return () => { active = false; };
  }, []);

  const rows = data?.items ?? [];
  return (
    <div className="p-4">
      <PageHeader
        title="الطلبات"
        description="طلبات عروض التأمين الواردة من موقع العملاء."
        actions={<span className="ui-chip">{rows.length} طلب</span>}
      />
      {error ? <Alert tone="error">{error}</Alert> : null}
      <div className="border border-gray-200 rounded-md bg-white overflow-hidden">
        <div className="hidden md:grid grid-cols-[1fr_1.2fr_1fr_1fr_1fr_auto] gap-2 px-4 py-2 bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-700">
          <div>المرجع</div><div>المنتج</div><div>الحالة</div><div>المدينة</div><div>التاريخ</div><div>العروض</div>
        </div>
        {rows.length === 0 ? (
          <EmptyState>لا توجد طلبات بعد.</EmptyState>
        ) : (
          <ul className="ui-row-list">
            {rows.map((lead) => (
              <li key={lead.id} className="ui-row !grid-cols-1 md:!grid-cols-[1fr_1.2fr_1fr_1fr_1fr_auto]">
                <div className="min-w-0">
                  <div className="ui-row-title font-mono">{lead.id.slice(0, 8)}</div>
                  <div className="ui-row-sub md:hidden">{productLabels[lead.productType] ?? lead.productType}</div>
                </div>
                <div className="ui-row-meta hidden md:block">{productLabels[lead.productType] ?? lead.productType}</div>
                <div className="ui-row-meta"><Badge tone={toneFor(lead.status)}>{leadStatusLabels[lead.status] ?? lead.status}</Badge></div>
                <div className="ui-row-meta">
                  <span className="md:hidden text-gray-500">المدينة: </span>{lead.visitor.city ?? "—"}
                </div>
                <div className="ui-row-meta text-xs">
                  <span className="md:hidden text-gray-500">التاريخ: </span>{formatDateTime(lead.createdAt)}
                  <span className="md:hidden"> · العروض: {lead.offersCount}</span>
                </div>
                <div className="ui-row-actions">
                  <Link className="px-2 py-1 bg-blue-600 text-white rounded text-xs font-medium hover:bg-blue-700" to={`/leads/${lead.id}`}>فتح</Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
