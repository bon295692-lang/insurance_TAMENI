import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useAdminI18n } from "../context/LanguageContext";
import { apiFetch } from "../lib/api";
import { formatDateTime, leadStatusLabels } from "../lib/format";
import { Alert, Badge, LoadingBlock, PageHeader, Panel, ui } from "../components/AdminUI";
import { RefreshIcon } from "../components/AdminIcons";

type LeadDetail = {
  id: string;
  productType: string;
  status: string;
  inputJson: Record<string, unknown>;
  createdAt: string;
  visitor: { id: string; city: string | null; country: string | null; status: string; device: string | null; lastSeenAt: string };
  offers: Array<{
    id: string;
    provider: string;
    premium: string | number;
    currency: string;
    expiresAt: string | null;
    createdAt: string;
    metadataJson?: { notes?: string } | null;
  }>;
  applications: unknown[];
};

const statuses = ["NEW", "REVIEWING", "QUOTED", "CONVERTED", "LOST"];
const productLabels: Record<string, string> = { motor: "تأمين سيارات", health: "تأمين صحي" };

export function LeadDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { csrfToken, can } = useAuth();
  const { t } = useAdminI18n();
  const canWrite = can("leads:write");
  const [lead, setLead] = useState<LeadDetail | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingOffer, setSavingOffer] = useState(false);

  const load = useCallback(() => {
    if (!id) return;
    setLoading(true);
    setError("");
    apiFetch<LeadDetail>(`/admin/leads/${id}`)
      .then((result) => setLead(result))
      .catch((err) => setError(err instanceof Error ? err.message : "تعذر تحميل الطلب"))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!id || !csrfToken || !canWrite) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const reason = String(form.get("reason") ?? "").trim();
    if (reason.length < 3) {
      setError(t("سبب التغيير (إلزامي)"));
      return;
    }
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await apiFetch(`/admin/leads/${id}`, {
        method: "PATCH",
        csrfToken,
        body: JSON.stringify({ status: String(form.get("status") ?? ""), reason })
      });
      formElement.reset();
      setMessage(t("تم تحديث الطلب"));
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر تحديث الطلب");
    } finally {
      setSaving(false);
    }
  }

  async function onAddOffer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!id || !csrfToken || !canWrite) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const provider = String(form.get("provider") ?? "").trim();
    const premium = Number(form.get("premium") ?? 0);
    if (provider.length < 2) {
      setError(t("اسم المزود"));
      return;
    }
    if (!Number.isFinite(premium) || premium <= 0) {
      setError(t("السعر"));
      return;
    }
    const expiresRaw = String(form.get("expiresAt") || "");
    setSavingOffer(true);
    setError("");
    setMessage("");
    try {
      await apiFetch(`/admin/leads/${id}/offers`, {
        method: "POST",
        csrfToken,
        body: JSON.stringify({
          provider,
          premium,
          currency: "SAR",
          expiresAt: expiresRaw ? new Date(expiresRaw).toISOString() : undefined,
          notes: String(form.get("notes") || "") || undefined
        })
      });
      formElement.reset();
      setMessage(t("تم إضافة العرض"));
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر إضافة العرض");
    } finally {
      setSavingOffer(false);
    }
  }

  if (!lead && loading) return <div className="p-4"><LoadingBlock /></div>;
  if (!lead) return <div className="p-4"><Alert tone="error" onRetry={load}>{error || t("تعذر تحميل البيانات")}</Alert></div>;

  const input = lead.inputJson;
  const vehicle = (input.vehicle ?? {}) as Record<string, unknown>;
  const rawLead = {
    ...lead,
    offers: lead.offers
  };

  return (
    <div className="p-4 admin-page-padding">
      <PageHeader
        title={t("تفاصيل الطلب")}
        description={lead.id}
        actions={
          <div className="flex items-center gap-2">
            <Link to="/leads" className="text-blue-600 hover:text-blue-700 text-sm">← {t("الطلبات")}</Link>
            <button type="button" className={ui.outlineButton} onClick={load} disabled={loading} aria-label={t("تحديث")}>
              <RefreshIcon className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <Badge tone="blue">{t(leadStatusLabels[lead.status] ?? lead.status)}</Badge>
          </div>
        }
      />
      {!canWrite ? (
        <div className="admin-readonly-banner" role="note">{t("الوضع للقراءة فقط")}: {t("دورك الحالي لا يملك صلاحية التعديل في هذا القسم.")}</div>
      ) : null}
      {error ? <Alert tone="error" onRetry={load}>{error}</Alert> : null}
      {message ? <Alert tone="success">{message}</Alert> : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          <Panel title={t("بيانات الطلب")}>
            <dl className="grid gap-3 sm:grid-cols-2 p-4 text-sm">
              <div><dt className="text-xs text-gray-500">{t("المنتج")}</dt><dd className="mt-1 font-medium">{t(productLabels[lead.productType] ?? lead.productType)}</dd></div>
              <div><dt className="text-xs text-gray-500">{t("تاريخ الإنشاء")}</dt><dd className="mt-1">{formatDateTime(lead.createdAt)}</dd></div>
              <div><dt className="text-xs text-gray-500">{t("الاسم")}</dt><dd className="mt-1">{String(input.fullName ?? "—")}</dd></div>
              <div><dt className="text-xs text-gray-500">{t("الجوال")}</dt><dd className="mt-1" dir="ltr">{String(input.phone ?? "—")}</dd></div>
              <div><dt className="text-xs text-gray-500">{t("المدينة")}</dt><dd className="mt-1">{String(input.city ?? "—")}</dd></div>
              <div><dt className="text-xs text-gray-500">{t("البريد")}</dt><dd className="mt-1 break-all" dir="ltr">{String(input.email ?? "—")}</dd></div>
              {lead.productType === "motor" ? (
                <>
                  <div><dt className="text-xs text-gray-500">السيارة</dt><dd className="mt-1">{String(vehicle.make ?? "—")} {String(vehicle.model ?? "")}</dd></div>
                  <div><dt className="text-xs text-gray-500">السنة</dt><dd className="mt-1">{String(vehicle.year ?? "—")}</dd></div>
                </>
              ) : null}
            </dl>
            <details className="ui-form-raw m-4">
              <summary>{t("عرض البيانات الخام (JSON)")}</summary>
              <pre className="ui-form-raw-json">{JSON.stringify(input, null, 2)}</pre>
            </details>
          </Panel>

          <Panel title={`${t("العروض")} (${lead.offers.length})`}>
            <div className="p-4">
              {lead.offers.length === 0 ? (
                <p className="text-sm text-gray-500">{t("لا توجد عروض بعد.")}</p>
              ) : (
                <ul className="ui-row-list border border-gray-200 rounded-md overflow-hidden">
                  {lead.offers.map((offer) => (
                    <li key={offer.id} className="ui-row !grid-cols-1 sm:!grid-cols-[1.1fr_1fr_1fr_1fr]">
                      <div className="ui-row-title">{offer.provider}</div>
                      <div className="ui-row-meta font-semibold">{Number(offer.premium).toLocaleString("ar-SA")} {offer.currency}</div>
                      <div className="ui-row-meta text-xs">{t("ينتهي")}: {offer.expiresAt ? formatDateTime(offer.expiresAt) : "—"}</div>
                      <div className="ui-row-meta text-xs">{t("أُنشئ")}: {formatDateTime(offer.createdAt)}</div>
                      {offer.metadataJson?.notes ? <div className="ui-row-meta text-xs sm:col-span-4">{t("ملاحظة")}: {offer.metadataJson.notes}</div> : null}
                    </li>
                  ))}
                </ul>
              )}
              {canWrite ? (
                <form className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5" onSubmit={onAddOffer}>
                  <label className="admin-filter-field" htmlFor="offer-provider">
                    <span>{t("اسم المزود")}</span>
                    <input id="offer-provider" className={ui.input} name="provider" required minLength={2} />
                  </label>
                  <label className="admin-filter-field" htmlFor="offer-premium">
                    <span>{t("السعر")}</span>
                    <input id="offer-premium" className={ui.input} name="premium" type="number" min="0.01" step="0.01" required />
                  </label>
                  <label className="admin-filter-field" htmlFor="offer-expires">
                    <span>{t("ينتهي")}</span>
                    <input id="offer-expires" className={ui.input} name="expiresAt" type="datetime-local" />
                  </label>
                  <label className="admin-filter-field" htmlFor="offer-notes">
                    <span>{t("ملاحظة")}</span>
                    <input id="offer-notes" className={ui.input} name="notes" />
                  </label>
                  <button className={ui.primaryButton + " self-end"} disabled={savingOffer}>{savingOffer ? t("جاري الحفظ...") : t("إضافة عرض")}</button>
                </form>
              ) : null}
            </div>
          </Panel>

          <Panel title={t("أحدث التحديثات")}>
            {canWrite ? (
              <form className="p-4 grid gap-2 sm:grid-cols-[180px_1fr_auto]" onSubmit={onSubmit}>
                <label className="admin-filter-field" htmlFor="lead-status">
                  <span>{t("الحالة")}</span>
                  <select id="lead-status" className={ui.input} name="status" defaultValue={lead.status}>
                    {statuses.map((status) => <option key={status} value={status}>{t(leadStatusLabels[status] ?? status)}</option>)}
                  </select>
                </label>
                <label className="admin-filter-field" htmlFor="lead-reason">
                  <span>{t("سبب التغيير (إلزامي)")}</span>
                  <input id="lead-reason" className={ui.input} name="reason" required minLength={3} />
                </label>
                <button className={ui.primaryButton + " self-end"} disabled={saving}>{saving ? t("جاري الحفظ...") : t("تحديث")}</button>
              </form>
            ) : (
              <div className="p-4 text-sm text-gray-600">{t("الحالة")}: {t(leadStatusLabels[lead.status] ?? lead.status)}</div>
            )}
          </Panel>
        </div>

        <Panel title={t("الزائر")} className="h-fit">
          <dl className="p-4 space-y-3 text-sm">
            <div className="flex justify-between gap-2"><dt className="text-gray-500">{t("المعرف")}</dt><dd className="font-mono text-xs break-all">{lead.visitor.id}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-gray-500">{t("المدينة")}</dt><dd>{lead.visitor.city ?? "—"}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-gray-500">{t("الدولة")}</dt><dd>{lead.visitor.country ?? "—"}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-gray-500">{t("الجهاز")}</dt><dd className="text-xs break-all">{lead.visitor.device ?? "—"}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-gray-500">{t("آخر ظهور")}</dt><dd className="text-xs">{formatDateTime(lead.visitor.lastSeenAt)}</dd></div>
            {can("chat:read") ? (
              <div>
                <Link className={ui.outlineButton} to={`/chat?visitor=${encodeURIComponent(lead.visitor.id)}`}>{t("فتح المحادثة")}</Link>
              </div>
            ) : null}
          </dl>
          <details className="ui-form-raw m-4">
            <summary>{t("عرض البيانات الخام (JSON)")}</summary>
            <pre className="ui-form-raw-json">{JSON.stringify(rawLead, null, 2)}</pre>
          </details>
        </Panel>
      </div>
    </div>
  );
}
