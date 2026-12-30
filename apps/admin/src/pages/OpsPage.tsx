import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useAdminI18n } from "../context/LanguageContext";
import { apiFetch } from "../lib/api";
import { Alert, Badge, EmptyState, LoadingBlock, PageHeader, Panel, ui } from "../components/AdminUI";
import { RefreshIcon } from "../components/AdminIcons";

type FeatureFlag = { key: string; enabled: boolean; description?: string | null; updatedAt?: string };
type FlagsResponse = { items?: FeatureFlag[] } | FeatureFlag[];

export function OpsPage() {
  const { can } = useAuth();
  const { t } = useAdminI18n();
  const [flags, setFlags] = useState<FeatureFlag[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [health, setHealth] = useState<"checking" | "ok" | "error">("checking");
  const [healthDetail, setHealthDetail] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    setHealth("checking");
    Promise.all([
      apiFetch<FlagsResponse>("/admin/feature-flags").then((result) => {
        setFlags(Array.isArray(result) ? result : result.items ?? []);
        setLoaded(true);
      }),
      apiFetch<{ status?: string; service?: string; version?: string; timestamp?: string }>("/health")
        .then((result) => {
          setHealth(result.status === "ok" ? "ok" : "error");
          setHealthDetail([result.service, result.version, result.timestamp].filter(Boolean).join(" · "));
        })
        .catch(() => setHealth("error"))
    ])
      .catch((err) => setError(err instanceof Error ? err.message : "تعذر تحميل إعدادات التشغيل"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="p-4 admin-page-padding ui-stack">
      <PageHeader
        title={t("العمليات")}
        description={t("حالة المنصة ومفاتيح التشغيل.")}
        actions={
          <button type="button" className={ui.outlineButton} onClick={load} disabled={loading}>
            <RefreshIcon className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> {t("تحديث")}
          </button>
        }
      />
      {error ? <Alert tone="error" onRetry={load}>{error}</Alert> : null}
      <div className="ui-section-grid">
        <Panel title={t("مفاتيح التشغيل")}>
          <div className="p-4">
            {loading && !loaded ? (
              <LoadingBlock>{t("جاري التحميل...")}</LoadingBlock>
            ) : flags.length === 0 ? (
              <EmptyState>{t("لا توجد مفاتيح بعد.")}</EmptyState>
            ) : (
              <ul className="divide-y divide-gray-100">
                {flags.map((flag) => (
                  <li key={flag.key} className="flex items-center justify-between gap-2 py-2 text-sm">
                    <span className="min-w-0">
                      <span className="font-mono text-xs text-gray-700 break-all">{flag.key}</span>
                      {flag.description ? <span className="block text-xs text-gray-500">{flag.description}</span> : null}
                    </span>
                    <Badge tone={flag.enabled ? "green" : "neutral"}>{flag.enabled ? t("مفعّل") : t("معطّل")}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Panel>

        <Panel title={t("إجراءات سريعة")}>
          <div className="p-4 grid gap-2 text-sm">
            {can("settings:read") ? <Link className="rounded-md border border-gray-200 px-3 py-2 font-medium text-blue-700 hover:bg-blue-50" to="/settings">{t("إعدادات المنصة")}</Link> : null}
            {can("audit:read") ? <Link className="rounded-md border border-gray-200 px-3 py-2 font-medium text-blue-700 hover:bg-blue-50" to="/audit">{t("سجل التدقيق")}</Link> : null}
            {can("leads:read") ? <Link className="rounded-md border border-gray-200 px-3 py-2 font-medium text-blue-700 hover:bg-blue-50" to="/leads">{t("إدارة الطلبات")}</Link> : null}
            {can("visitors:read") ? <Link className="rounded-md border border-gray-200 px-3 py-2 font-medium text-blue-700 hover:bg-blue-50" to="/visitors">{t("جميع الزوار")}</Link> : null}
          </div>
        </Panel>

        <Panel title={t("حالة الخدمات")}>
          <div className="p-4 space-y-2 text-sm text-gray-600">
            <div className="flex items-center justify-between gap-2">
              <span>{t("واجهة الإدارة")}</span>
              <Badge tone="green">{t("جاهز")}</Badge>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span>{t("واجهة API")}</span>
              <Badge tone={health === "ok" ? "green" : health === "error" ? "red" : "orange"}>
                {health === "ok" ? t("جاهز") : health === "error" ? t("غير متاح") : t("جاري التحقق")}
              </Badge>
            </div>
            {healthDetail ? <p className="text-[11px] text-gray-400 font-mono break-all" dir="ltr">{healthDetail}</p> : null}
          </div>
        </Panel>
      </div>
    </div>
  );
}
