import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../lib/api";
import { formatDateTime, leadStatusLabels } from "../lib/format";
import { useAdminI18n } from "../context/LanguageContext";
import { Alert, Badge, EmptyState, LoadingBlock, PageHeader, ui } from "../components/AdminUI";
import { RefreshIcon } from "../components/AdminIcons";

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
const statuses = ["NEW", "REVIEWING", "QUOTED", "CONVERTED", "LOST"];

function toneFor(status: string): "green" | "orange" | "red" | "blue" | "neutral" {
  if (status === "CONVERTED") return "green";
  if (status === "REVIEWING") return "orange";
  if (status === "LOST") return "red";
  if (status === "QUOTED") return "blue";
  return "neutral";
}

export function LeadsPage() {
  const { t } = useAdminI18n();
  const [data, setData] = useState<LeadsResponse | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [productFilter, setProductFilter] = useState("all");

  const load = useCallback((cursor?: string) => {
    if (cursor) setLoadingMore(true);
    else setLoading(true);
    setError("");
    apiFetch<LeadsResponse>(`/admin/leads?limit=50${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`)
      .then((result) => {
        setData((current) => {
          if (!cursor) return result;
          const previous = current?.items ?? [];
          const seen = new Set(previous.map((item) => item.id));
          return { items: [...previous, ...(result.items ?? []).filter((item) => !seen.has(item.id))], nextCursor: result.nextCursor };
        });
      })
      .catch((err) => setError(err instanceof Error ? err.message : "تعذر تحميل الطلبات"))
      .finally(() => {
        if (cursor) setLoadingMore(false);
        else setLoading(false);
      });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const rows = useMemo(() => {
    const all = data?.items ?? [];
    const text = query.trim().toLowerCase();
    return all.filter((lead) => {
      if (statusFilter !== "all" && lead.status !== statusFilter) return false;
      if (productFilter !== "all" && lead.productType !== productFilter) return false;
      if (!text) return true;
      return `${lead.id} ${lead.visitor?.city ?? ""} ${lead.visitor?.country ?? ""} ${lead.productType} ${lead.status}`.toLowerCase().includes(text);
    });
  }, [data, query, statusFilter, productFilter]);

  return (
    <div className="p-4 admin-page-padding">
      <PageHeader
        title={t("الطلبات")}
        description={t("طلبات عروض التأمين الواردة من موقع العملاء.")}
        actions={
          <>
            <span className="ui-chip">{rows.length} {t("طلب")}</span>
            <button type="button" className={ui.outlineButton} onClick={() => load()} disabled={loading}>
              <RefreshIcon className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> {t("تحديث")}
            </button>
          </>
        }
      />
      {error ? <Alert tone="error" onRetry={() => load()}>{error}</Alert> : null}

      <div className="admin-filter-bar">
        <label className="admin-filter-field flex-[2_1_15rem]" htmlFor="leads-search">
          <span>{t("بحث")}</span>
          <input
            id="leads-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("بحث في المرجع، المدينة، المنتج...")}
          />
        </label>
        <label className="admin-filter-field" htmlFor="leads-status">
          <span>{t("الحالة")}</span>
          <select id="leads-status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="all">{t("الكل")}</option>
            {statuses.map((status) => (
              <option key={status} value={status}>{t(leadStatusLabels[status] ?? status)}</option>
            ))}
          </select>
        </label>
        <label className="admin-filter-field" htmlFor="leads-product">
          <span>{t("المنتج")}</span>
          <select id="leads-product" value={productFilter} onChange={(event) => setProductFilter(event.target.value)}>
            <option value="all">{t("الكل")}</option>
            <option value="motor">{t("تأمين سيارات")}</option>
            <option value="health">{t("تأمين صحي")}</option>
          </select>
        </label>
        {query || statusFilter !== "all" || productFilter !== "all" ? (
          <button
            type="button"
            className={ui.outlineButton}
            onClick={() => { setQuery(""); setStatusFilter("all"); setProductFilter("all"); }}
          >
            {t("مسح الفلتر")}
          </button>
        ) : null}
      </div>

      <div className="border border-gray-200 rounded-md bg-white overflow-hidden">
        <div className="hidden md:grid grid-cols-[1fr_1.2fr_1fr_1fr_1fr_auto] gap-2 px-4 py-2 bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-700">
          <div>{t("المرجع")}</div><div>{t("المنتج")}</div><div>{t("الحالة")}</div><div>{t("المدينة")}</div><div>{t("التاريخ")}</div><div>{t("العروض")}</div>
        </div>
        {loading && !data ? (
          <LoadingBlock>{t("جاري تحميل الطلبات...")}</LoadingBlock>
        ) : rows.length === 0 ? (
          <EmptyState>{data && (query || statusFilter !== "all" || productFilter !== "all") ? t("لا توجد نتائج مطابقة") : t("لا توجد طلبات بعد.")}</EmptyState>
        ) : (
          <ul className="ui-row-list">
            {rows.map((lead) => (
              <li key={lead.id} className="ui-row !grid-cols-1 md:!grid-cols-[1fr_1.2fr_1fr_1fr_1fr_auto]">
                <div className="min-w-0">
                  <div className="ui-row-title font-mono break-all">{lead.id}</div>
                  <div className="ui-row-sub md:hidden">{t(productLabels[lead.productType] ?? lead.productType)}</div>
                </div>
                <div className="ui-row-meta hidden md:block">{t(productLabels[lead.productType] ?? lead.productType)}</div>
                <div className="ui-row-meta"><Badge tone={toneFor(lead.status)}>{t(leadStatusLabels[lead.status] ?? lead.status)}</Badge></div>
                <div className="ui-row-meta">
                  <span className="md:hidden text-gray-500">{t("المدينة")}: </span>{lead.visitor?.city ?? "—"}
                </div>
                <div className="ui-row-meta text-xs">
                  <span className="md:hidden text-gray-500">{t("التاريخ")}: </span>{formatDateTime(lead.createdAt)}
                  <span className="md:hidden"> · {t("العروض")}: {lead.offersCount}</span>
                </div>
                <div className="ui-row-actions">
                  <span className="hidden md:inline text-xs text-gray-500">{lead.offersCount}</span>
                  <Link className="px-2.5 py-1.5 bg-blue-600 text-white rounded text-xs font-medium hover:bg-blue-700" to={`/leads/${lead.id}`}>{t("فتح")}</Link>
                </div>
              </li>
            ))}
          </ul>
        )}
        {data?.nextCursor ? (
          <div className="p-4 flex justify-center border-t border-gray-100">
            <button type="button" className={ui.outlineButton} disabled={loadingMore} onClick={() => load(data.nextCursor ?? undefined)}>
              {loadingMore ? t("جاري التحميل...") : t("عرض المزيد")}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
