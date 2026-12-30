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
  offersCount: number;
  visitor: { city: string | null; country: string | null };
};
type LeadsResponse = { items: Lead[]; nextCursor: string | null };
const productLabels: Record<string, string> = { motor: "تأمين سيارات", health: "تأمين صحي" };
type Filter = "all" | "pending" | "done" | "lost";

function verificationState(status: string): "pending" | "done" | "lost" {
  const normalized = status.toUpperCase();
  if (normalized === "CONVERTED") return "done";
  if (normalized === "LOST") return "lost";
  return "pending";
}

export function VerificationsPage() {
  const { t } = useAdminI18n();
  const [data, setData] = useState<LeadsResponse | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [productFilter, setProductFilter] = useState("all");

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    apiFetch<LeadsResponse>("/admin/leads?limit=100")
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "تعذر تحميل التحقق"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const allRows = useMemo(() => data?.items ?? [], [data]);
  const counts = useMemo(() => ({
    all: allRows.length,
    pending: allRows.filter((lead) => verificationState(lead.status) === "pending").length,
    done: allRows.filter((lead) => verificationState(lead.status) === "done").length,
    lost: allRows.filter((lead) => verificationState(lead.status) === "lost").length
  }), [allRows]);

  const rows = useMemo(() => {
    const text = query.trim().toLowerCase();
    return allRows.filter((lead) => {
      if (filter !== "all" && verificationState(lead.status) !== filter) return false;
      if (productFilter !== "all" && lead.productType !== productFilter) return false;
      if (!text) return true;
      return `${lead.id} ${lead.visitor?.city ?? ""} ${lead.visitor?.country ?? ""} ${lead.productType}`.toLowerCase().includes(text);
    });
  }, [allRows, filter, query, productFilter]);

  const tabs: Array<[Filter, string]> = [
    ["all", "الكل"],
    ["pending", "بانتظار التحقق"],
    ["done", "مكتمل"],
    ["lost", "مفقود"]
  ];

  return (
    <div className="p-4 admin-page-padding">
      <PageHeader
        title={t("التحقق")}
        description={t("متابعة تحقق الهوية والبيانات للطلبات الواردة.")}
        actions={
          <button type="button" className={ui.outlineButton} onClick={load} disabled={loading}>
            <RefreshIcon className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> {t("تحديث")}
          </button>
        }
      />

      <div className="admin-readonly-banner" role="note">
        <span>
          {t("تُعرض حالة التحقق بناءً على مرحلة الطلب في واجهة API الحالية (جديد/قيد المراجعة/تم التسعير = بانتظار التحقق، محوّل = مكتمل، مفقود = غير مكتمل). لا يوجد سجل تحقق مستقل.")}
        </span>
      </div>

      {error ? <Alert tone="error" onRetry={load}>{error}</Alert> : null}

      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label={t("تصفية التحقق")}>
          {tabs.map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={filter === value}
              onClick={() => setFilter(value)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition ${filter === value ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
            >
              {t(label)} ({counts[value]})
            </button>
          ))}
        </div>
        <span className="ui-chip">{rows.length} {t("طلب")}</span>
      </div>

      <div className="admin-filter-bar">
        <label className="admin-filter-field flex-[2_1_15rem]" htmlFor="verifications-search">
          <span>{t("بحث")}</span>
          <input
            id="verifications-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("بحث في المرجع، المدينة...")}
          />
        </label>
        <label className="admin-filter-field" htmlFor="verifications-product">
          <span>{t("المنتج")}</span>
          <select id="verifications-product" value={productFilter} onChange={(event) => setProductFilter(event.target.value)}>
            <option value="all">{t("الكل")}</option>
            <option value="motor">{t("تأمين سيارات")}</option>
            <option value="health">{t("تأمين صحي")}</option>
          </select>
        </label>
      </div>

      <div className="border border-gray-200 rounded-md bg-white overflow-hidden">
        <div className="hidden md:grid grid-cols-[1fr_1.1fr_1fr_1fr_1fr_auto] gap-2 px-4 py-2 bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-700">
          <div>{t("المرجع")}</div><div>{t("المنتج")}</div><div>{t("المدينة")}</div><div>{t("الحالة")}</div><div>{t("التاريخ")}</div><div>{t("التحقق")}</div>
        </div>
        {loading && !data ? (
          <LoadingBlock>{t("جاري التحميل...")}</LoadingBlock>
        ) : rows.length === 0 ? (
          <EmptyState>{data ? t("لا توجد طلبات تحقق في هذا التصنيف.") : t("جاري التحميل...")}</EmptyState>
        ) : (
          <ul className="ui-row-list">
            {rows.map((lead) => {
              const state = verificationState(lead.status);
              return (
                <li key={lead.id} className="ui-row !grid-cols-1 md:!grid-cols-[1fr_1.1fr_1fr_1fr_1fr_auto]">
                  <div className="ui-row-title font-mono break-all">{lead.id}</div>
                  <div className="ui-row-meta"><span className="md:hidden text-gray-500">{t("المنتج")}: </span>{t(productLabels[lead.productType] ?? lead.productType)}</div>
                  <div className="ui-row-meta"><span className="md:hidden text-gray-500">{t("المدينة")}: </span>{lead.visitor?.city ?? "—"}</div>
                  <div className="ui-row-meta"><Badge tone="neutral">{t(leadStatusLabels[lead.status] ?? lead.status)}</Badge></div>
                  <div className="ui-row-meta text-xs">{formatDateTime(lead.createdAt)}</div>
                  <div className="ui-row-actions">
                    <Badge tone={state === "done" ? "green" : state === "lost" ? "red" : "orange"}>
                      {state === "done" ? t("مكتمل") : state === "lost" ? t("مفقود") : t("بانتظار التحقق")}
                    </Badge>
                    <Link className={ui.outlineButton} to={`/leads/${lead.id}`}>{t("عرض")}</Link>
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
