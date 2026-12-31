import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useAdminI18n } from "../context/LanguageContext";
import { apiFetch } from "../lib/api";
import { downloadCsv } from "../lib/download";
import { formatDateTime } from "../lib/format";
import { FormDataCard } from "../components/FormDataCard";
import type { AdminFormRecord } from "../lib/formSchemas";
import {
  getFormDisplayTitle,
  getFormTypeLabel,
  searchableFormText
} from "../lib/formSchemas";
import { AdminModal, Alert, Badge, ConfirmDialog, EmptyState, LoadingBlock, PageHeader, ui } from "../components/AdminUI";
import { RefreshIcon, TrashIcon, UserIcon } from "../components/AdminIcons";

type AdminFormRow = AdminFormRecord & {
  id: string;
  title?: string;
  step?: string;
  createdAt: string;
  status?: string;
  offersCount?: number;
};

export function FormsPage() {
  const { can, csrfToken } = useAuth();
  const { t } = useAdminI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryParam = searchParams.get("query") ?? "";
  const [searchText, setSearchText] = useState(queryParam);
  const [items, setItems] = useState<AdminFormRow[]>([]);
  const [selected, setSelected] = useState<AdminFormRow | null>(null);
  const [activeVisitor, setActiveVisitor] = useState("");
  const [productFilter, setProductFilter] = useState("all");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [message, setMessage] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<AdminFormRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setSearchText(queryParam);
  }, [queryParam]);

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    apiFetch<AdminFormRow[]>("/admin/forms?limit=200")
      .then((rows) => {
        setItems(Array.isArray(rows) ? rows : []);
        setLoaded(true);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "تعذر تحميل النماذج"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    let timer: number | undefined;
    const onSocketEvent = (event: Event) => {
      const name = (event as CustomEvent<{ event?: string }>).detail?.event;
      if (name !== "form:submission") return;
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => load(), 600);
    };
    window.addEventListener("admin:socket:event", onSocketEvent);
    return () => {
      window.removeEventListener("admin:socket:event", onSocketEvent);
      if (timer) window.clearTimeout(timer);
    };
  }, [load]);

  const visitorIds = useMemo(
    () => Array.from(new Set(items.map((item) => item.visitorId).filter((id): id is string => Boolean(id)))),
    [items]
  );

  const filtered = useMemo(() => {
    const text = queryParam.trim().toLowerCase();
    return items.filter((item) => {
      if (activeVisitor && item.visitorId !== activeVisitor) return false;
      if (productFilter !== "all" && item.productType !== productFilter) return false;
      if (!text) return true;
      return searchableFormText(item).includes(text);
    });
  }, [items, activeVisitor, productFilter, queryParam]);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = new URLSearchParams(searchParams);
    const value = searchText.trim();
    if (value) next.set("query", value);
    else next.delete("query");
    setSearchParams(next, { replace: true });
  }

  async function exportForms() {
    if (!can("settings:read")) return;
    setExporting(true);
    setError("");
    try {
      const result = await apiFetch<{ filename: string; content: string; count: number }>("/admin/export?table=forms");
      downloadCsv(result.filename, result.content);
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر التصدير");
    } finally {
      setExporting(false);
    }
  }

  async function deleteForm() {
    if (!csrfToken || !deleteTarget || deleteTarget.source !== "form_submission") return;
    setDeleting(true);
    setError("");
    setMessage("");
    try {
      await apiFetch(`/admin/forms/${deleteTarget.id}`, { method: "DELETE", csrfToken });
      setMessage(t("تم حذف النموذج"));
      if (selected?.id === deleteTarget.id) setSelected(null);
      setDeleteTarget(null);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("تعذر حذف النموذج"));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="p-4 admin-page-padding">
      <PageHeader
        title={t("النماذج")}
        description={t("النماذج المرسلة من الزوار مع البيانات الخام الكاملة.")}
        actions={
          <>
            <span className="ui-chip">{filtered.length} {t("نموذج")}</span>
            {can("settings:read") ? (
              <button type="button" className={ui.outlineButton} onClick={() => void exportForms()} disabled={exporting}>
                {exporting ? t("جاري التصدير...") : t("تصدير CSV")}
              </button>
            ) : null}
            <button type="button" className={ui.outlineButton} onClick={load} disabled={loading}>
              <RefreshIcon className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> {t("تحديث النماذج")}
            </button>
          </>
        }
      />

      {error ? <Alert tone="error" onRetry={load}>{error}</Alert> : null}
      {message ? <Alert tone="success">{message}</Alert> : null}

      <form className="admin-filter-bar" onSubmit={submitSearch} role="search">
        <label className="admin-filter-field flex-[2_1_16rem]" htmlFor="forms-search">
          <span>{t("بحث")}</span>
          <input
            id="forms-search"
            type="search"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            placeholder={t("بحث في بيانات النماذج الخام...")}
          />
        </label>
        <label className="admin-filter-field" htmlFor="forms-product">
          <span>{t("المنتج")}</span>
          <select id="forms-product" value={productFilter} onChange={(event) => setProductFilter(event.target.value)}>
            <option value="all">{t("الكل")}</option>
            <option value="motor">{t("تأمين سيارات")}</option>
            <option value="health">{t("تأمين صحي")}</option>
            <option value="payment">{t("الدفع")}</option>
          </select>
        </label>
        <div className="flex items-center gap-2">
          <button type="submit" className={ui.primaryButton}>{t("تطبيق")}</button>
          {queryParam ? (
            <button
              type="button"
              className={ui.outlineButton}
              onClick={() => {
                setSearchText("");
                const next = new URLSearchParams(searchParams);
                next.delete("query");
                setSearchParams(next, { replace: true });
              }}
            >
              {t("مسح")}
            </button>
          ) : null}
        </div>
      </form>

      <div className="mb-3 flex flex-wrap items-center gap-1.5 text-xs">
        <span className="text-gray-500">{t("تصفية حسب المستخدم")}:</span>
        <button type="button" onClick={() => setActiveVisitor("")} className={`rounded-full px-3 py-1 font-semibold ${!activeVisitor ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
          {t("الكل")}
        </button>
        {visitorIds.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveVisitor(id)}
            className={`rounded-full px-3 py-1 font-mono ${activeVisitor === id ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
          >
            {id}
          </button>
        ))}
      </div>

      {loading && !loaded ? (
        <LoadingBlock>{t("جاري تحميل النماذج...")}</LoadingBlock>
      ) : filtered.length === 0 ? (
        <div className="border border-dashed border-gray-200 rounded-md bg-white">
          <EmptyState>{loaded ? t("لا توجد نتائج") : t("جاري تحميل النماذج...")}</EmptyState>
        </div>
      ) : (
        <ul className="visitors-list border border-gray-200 rounded-md overflow-hidden bg-white" style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {filtered.map((item) => (
            <li key={item.id} className="visitor-item" style={{ height: "auto", minHeight: 88 }}>
              <button
                type="button"
                className="visitor-open-overlay"
                aria-label={`${t("عرض")} ${getFormDisplayTitle(item as AdminFormRecord)}`}
                onClick={() => setSelected(item)}
              />
              <div className="visitor-profile-icon">
                <div className={`profile-avatar ${item.visitor?.status === "active" ? "status-online" : "status-offline"}`}>
                  <UserIcon />
                </div>
              </div>
              <div className="visitor-info">
                <div className="visitor-row-grid">
                  <div className="visitor-row-name">
                    <span className="visitor-name flex flex-col items-start">
                      <span>{getFormDisplayTitle(item as AdminFormRecord)}</span>
                      <span className="text-[11px] text-gray-500 mt-1 font-mono">ID: {item.visitorId}</span>
                    </span>
                  </div>
                  <div className="ui-row-meta text-xs text-gray-600">
                    <div>{t("الخطوة")}: <span className="font-medium text-gray-800">{item.step}</span></div>
                    <div>{item.productType === "health" ? t("تأمين صحي") : item.productType === "motor" ? t("تأمين سيارات") : t(getFormTypeLabel(item as AdminFormRecord))}</div>
                  </div>
                  <div className="ui-row-meta text-xs text-gray-600">
                    <div>{item.visitor?.city || "—"} · {item.visitor?.country || "SA"}</div>
                    <div>{item.visitor?.device || t("جهاز غير معروف")}</div>
                  </div>
                  <div className="ui-row-meta text-xs text-gray-600">
                    <div>{formatDateTime(item.createdAt)}</div>
                    <div>{t("العروض")}: <span className="font-semibold">{item.offersCount ?? 0}</span></div>
                  </div>
                  <div className="ui-row-actions">
                    <Badge tone="blue">{item.status ?? "—"}</Badge>
                    <button
                      type="button"
                      className="px-2 py-1 bg-blue-600 text-white rounded text-xs font-medium hover:bg-blue-700"
                      onClick={() => setSelected(item)}
                    >
                      {t("عرض")}
                    </button>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <AdminModal
        open={Boolean(selected)}
        title={selected ? getFormDisplayTitle(selected as AdminFormRecord) : t("تفاصيل النموذج")}
        onClose={() => setSelected(null)}
        size="max-w-3xl"
        footer={selected ? (
          <>
            {can("leads:write") && selected.source === "form_submission" ? (
              <button
                type="button"
                className={ui.dangerButton}
                onClick={() => setDeleteTarget(selected)}
              >
                <TrashIcon className="w-4 h-4" /> {t("حذف النموذج")}
              </button>
            ) : null}
            <button type="button" className={ui.outlineButton} onClick={() => window.print()}>{t("تحميل نماذج المستخدم PDF")}</button>
            <button type="button" className={ui.primaryButton} onClick={() => setSelected(null)}>{t("إغلاق")}</button>
          </>
        ) : null}
      >
        {selected ? (
          <>
            <div className="text-xs text-gray-500 mb-3">
              {formatDateTime(selected.createdAt)} · {selected.visitor?.city || "—"} · {selected.visitor?.device || "—"}
            </div>
            <FormDataCard record={selected as AdminFormRecord} />
          </>
        ) : null}
      </AdminModal>
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="حذف النموذج"
        message="هل أنت متأكد من حذف هذا النموذج؟"
        confirmLabel="حذف"
        loading={deleting}
        onConfirm={() => void deleteForm()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
