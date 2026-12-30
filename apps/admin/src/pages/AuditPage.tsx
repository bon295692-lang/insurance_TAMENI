import { useCallback, useEffect, useMemo, useState } from "react";
import { useAdminI18n } from "../context/LanguageContext";
import { apiFetch } from "../lib/api";
import { formatDateTime } from "../lib/format";
import { AdminModal, Alert, Badge, EmptyState, LoadingBlock, PageHeader, ui } from "../components/AdminUI";
import { RefreshIcon } from "../components/AdminIcons";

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
  const { t } = useAdminI18n();
  const [data, setData] = useState<AuditResponse | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [query, setQuery] = useState("");
  const [actionFilter, setActionFilter] = useState("all");
  const [selected, setSelected] = useState<AuditEntry | null>(null);

  const load = useCallback((cursor?: string) => {
    if (cursor) setLoadingMore(true);
    else setLoading(true);
    setError("");
    apiFetch<AuditResponse>(`/admin/audit?limit=50${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`)
      .then((result) => {
        setData((current) => {
          if (!cursor) return result;
          const previous = current?.items ?? [];
          const seen = new Set(previous.map((entry) => entry.id));
          return {
            items: [...previous, ...(result.items ?? []).filter((entry) => !seen.has(entry.id))],
            nextCursor: result.nextCursor
          };
        });
      })
      .catch((err) => setError(err instanceof Error ? err.message : "تعذر تحميل السجل"))
      .finally(() => {
        if (cursor) setLoadingMore(false);
        else setLoading(false);
      });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const actions = useMemo(() => Array.from(new Set((data?.items ?? []).map((entry) => entry.action))).sort(), [data]);
  const rows = useMemo(() => {
    const text = query.trim().toLowerCase();
    return (data?.items ?? []).filter((entry) => {
      if (actionFilter !== "all" && entry.action !== actionFilter) return false;
      if (!text) return true;
      return `${entry.id} ${entry.action} ${entry.targetType} ${entry.targetId} ${entry.reason ?? ""} ${entry.actor?.username ?? ""}`.toLowerCase().includes(text);
    });
  }, [data, query, actionFilter]);

  return (
    <div className="p-4 admin-page-padding">
      <PageHeader
        title={t("سجل التدقيق")}
        description={t("العمليات الإدارية الحساسة.")}
        actions={
          <>
            <span className="ui-chip">{rows.length} {t("سجل")}</span>
            <button type="button" className={ui.outlineButton} onClick={() => load()} disabled={loading}>
              <RefreshIcon className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> {t("تحديث")}
            </button>
          </>
        }
      />
      {error ? <Alert tone="error" onRetry={() => load()}>{error}</Alert> : null}

      <div className="admin-filter-bar">
        <label className="admin-filter-field flex-[2_1_15rem]" htmlFor="audit-search">
          <span>{t("بحث")}</span>
          <input
            id="audit-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("بحث في سجل التدقيق")}
          />
        </label>
        <label className="admin-filter-field" htmlFor="audit-action">
          <span>{t("العملية")}</span>
          <select id="audit-action" value={actionFilter} onChange={(event) => setActionFilter(event.target.value)}>
            <option value="all">{t("كل العمليات")}</option>
            {actions.map((action) => <option key={action} value={action}>{action}</option>)}
          </select>
        </label>
        {query || actionFilter !== "all" ? (
          <button type="button" className={ui.outlineButton} onClick={() => { setQuery(""); setActionFilter("all"); }}>{t("مسح الفلتر")}</button>
        ) : null}
      </div>

      <div className="border border-gray-200 rounded-md bg-white overflow-hidden">
        <div className="hidden md:grid grid-cols-[1.1fr_1fr_1.4fr_1.2fr_1fr] gap-2 px-4 py-2 bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-700">
          <div>{t("العملية")}</div><div>{t("المشرف")}</div><div>{t("الهدف")}</div><div>{t("السبب")}</div><div>{t("التاريخ")}</div>
        </div>
        {loading && !data ? (
          <LoadingBlock>{t("جاري التحميل...")}</LoadingBlock>
        ) : rows.length === 0 ? (
          <EmptyState>{data ? t("لا توجد سجلات بعد.") : t("جاري التحميل...")}</EmptyState>
        ) : (
          <ul className="ui-row-list">
            {rows.map((entry) => (
              <li key={entry.id} className="ui-row !grid-cols-1 md:!grid-cols-[1.1fr_1fr_1.4fr_1.2fr_1fr]">
                <div className="ui-row-title">
                  <button type="button" className="font-mono text-xs text-blue-700 hover:underline text-start" onClick={() => setSelected(entry)}>
                    {entry.action}
                  </button>
                </div>
                <div className="ui-row-meta"><span className="md:hidden text-gray-500">{t("المشرف")}: </span>{entry.actor?.username ?? t("نظام")}</div>
                <div className="ui-row-meta text-xs"><span className="md:hidden text-gray-500">{t("الهدف")}: </span>{entry.targetType}:{entry.targetId}</div>
                <div className="ui-row-meta text-xs">{entry.reason ?? "—"}</div>
                <div className="ui-row-meta text-xs text-gray-500 whitespace-nowrap">{formatDateTime(entry.createdAt)}</div>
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

      <AdminModal
        open={Boolean(selected)}
        title={selected ? `${t("تفاصيل العملية")}: ${selected.action}` : t("تفاصيل العملية")}
        onClose={() => setSelected(null)}
        size="max-w-xl"
        footer={<button type="button" className={ui.primaryButton} onClick={() => setSelected(null)}>{t("إغلاق")}</button>}
      >
        {selected ? (
          <div className="space-y-3 text-sm">
            <dl className="grid gap-2 sm:grid-cols-2">
              <div><dt className="text-xs text-gray-500">{t("العملية")}</dt><dd className="font-mono break-all">{selected.action}</dd></div>
              <div><dt className="text-xs text-gray-500">{t("المشرف")}</dt><dd>{selected.actor?.username ?? t("نظام")} {selected.actor?.role ? `(${selected.actor.role})` : ""}</dd></div>
              <div><dt className="text-xs text-gray-500">{t("الهدف")}</dt><dd className="font-mono break-all">{selected.targetType}:{selected.targetId}</dd></div>
              <div><dt className="text-xs text-gray-500">{t("التاريخ")}</dt><dd>{formatDateTime(selected.createdAt)}</dd></div>
              <div className="sm:col-span-2"><dt className="text-xs text-gray-500">{t("السبب")}</dt><dd>{selected.reason ?? "—"}</dd></div>
            </dl>
            <div>
              <div className="text-xs text-gray-500 mb-1">{t("البيانات الخام")}</div>
              <pre className="ui-form-raw-json text-xs" dir="ltr">{JSON.stringify(selected, null, 2)}</pre>
            </div>
            <Badge tone="neutral">UUID: {selected.id}</Badge>
          </div>
        ) : null}
      </AdminModal>
    </div>
  );
}
