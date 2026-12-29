import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { apiFetch } from "../lib/api";
import { formatDateTime, leadStatusLabels } from "../lib/format";
import { Alert, Badge, LoadingBlock, PageHeader, ui } from "../components/AdminUI";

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
  const { csrfToken } = useAuth();
  const [lead, setLead] = useState<LeadDetail | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [savingOffer, setSavingOffer] = useState(false);

  const load = useCallback(() => {
    if (!id) return;
    apiFetch<LeadDetail>(`/admin/leads/${id}`)
      .then(setLead)
      .catch((err) => setError(err instanceof Error ? err.message : "تعذر تحميل الطلب"));
  }, [id]);

  useEffect(() => { load(); }, [load]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!id || !csrfToken) return;
    const form = new FormData(event.currentTarget);
    setSaving(true);
    setError("");
    try {
      await apiFetch(`/admin/leads/${id}`, {
        method: "PATCH",
        csrfToken,
        body: JSON.stringify({ status: String(form.get("status") ?? ""), reason: String(form.get("reason") ?? "") })
      });
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر تحديث الطلب");
    } finally { setSaving(false); }
  }

  async function onAddOffer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!id || !csrfToken) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setSavingOffer(true);
    setError("");
    try {
      await apiFetch(`/admin/leads/${id}/offers`, {
        method: "POST",
        csrfToken,
        body: JSON.stringify({
          provider: String(form.get("provider") ?? ""),
          premium: Number(form.get("premium") ?? 0),
          currency: "SAR",
          expiresAt: String(form.get("expiresAt") || "") ? new Date(String(form.get("expiresAt"))).toISOString() : undefined,
          notes: String(form.get("notes") || "") || undefined
        })
      });
      formElement.reset();
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر إضافة العرض");
    } finally { setSavingOffer(false); }
  }

  if (!lead && !error) return <div className="p-4"><LoadingBlock /></div>;
  if (!lead) return <div className="p-4"><Alert tone="error">{error}</Alert></div>;

  const input = lead.inputJson;
  const vehicle = (input.vehicle ?? {}) as Record<string, unknown>;

  return (
    <div className="p-4">
      <PageHeader
        title="تفاصيل الطلب"
        description={lead.id}
        actions={
          <div className="flex items-center gap-2">
            <Link to="/leads" className="text-blue-600 hover:text-blue-700 text-sm">← الطلبات</Link>
            <Badge tone="blue">{leadStatusLabels[lead.status] ?? lead.status}</Badge>
          </div>
        }
      />
      {error ? <Alert tone="error">{error}</Alert> : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          <section className="border border-gray-200 rounded-md bg-white">
            <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 font-semibold text-sm">بيانات الطلب</div>
            <dl className="grid gap-3 sm:grid-cols-2 p-4 text-sm">
              <div><dt className="text-xs text-gray-500">المنتج</dt><dd className="mt-1 font-medium">{productLabels[lead.productType] ?? lead.productType}</dd></div>
              <div><dt className="text-xs text-gray-500">تاريخ الإنشاء</dt><dd className="mt-1">{formatDateTime(lead.createdAt)}</dd></div>
              <div><dt className="text-xs text-gray-500">الاسم</dt><dd className="mt-1">{String(input.fullName ?? "—")}</dd></div>
              <div><dt className="text-xs text-gray-500">الجوال</dt><dd className="mt-1" dir="ltr" style={{ textAlign: "right" }}>{String(input.phone ?? "—")}</dd></div>
              <div><dt className="text-xs text-gray-500">المدينة</dt><dd className="mt-1">{String(input.city ?? "—")}</dd></div>
              <div><dt className="text-xs text-gray-500">البريد</dt><dd className="mt-1 break-all" dir="ltr" style={{ textAlign: "right" }}>{String(input.email ?? "—")}</dd></div>
              {lead.productType === "motor" ? (
                <>
                  <div><dt className="text-xs text-gray-500">السيارة</dt><dd className="mt-1">{String(vehicle.make ?? "—")} {String(vehicle.model ?? "")}</dd></div>
                  <div><dt className="text-xs text-gray-500">السنة</dt><dd className="mt-1">{String(vehicle.year ?? "—")}</dd></div>
                </>
              ) : null}
            </dl>
          </section>

          <section className="border border-gray-200 rounded-md bg-white">
            <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 font-semibold text-sm">العروض ({lead.offers.length})</div>
            <div className="p-4">
              {lead.offers.length === 0 ? (
                <p className="text-sm text-gray-500">لا توجد عروض بعد.</p>
              ) : (
                <ul className="ui-row-list border border-gray-200 rounded-md overflow-hidden">
                  {lead.offers.map((offer) => (
                    <li key={offer.id} className="ui-row !grid-cols-1 sm:!grid-cols-[1.1fr_1fr_1fr_1fr]">
                      <div className="ui-row-title">{offer.provider}</div>
                      <div className="ui-row-meta font-semibold">{Number(offer.premium).toLocaleString("ar-SA")} {offer.currency}</div>
                      <div className="ui-row-meta text-xs">ينتهي: {offer.expiresAt ? formatDateTime(offer.expiresAt) : "—"}</div>
                      <div className="ui-row-meta text-xs">أُنشئ: {formatDateTime(offer.createdAt)}</div>
                    </li>
                  ))}
                </ul>
              )}
              <form className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5" onSubmit={onAddOffer}>
                <input className={ui.input} name="provider" placeholder="اسم المزود" required minLength={2} />
                <input className={ui.input} name="premium" type="number" min="1" step="0.01" placeholder="السعر" required />
                <input className={ui.input} name="expiresAt" type="datetime-local" />
                <input className={ui.input} name="notes" placeholder="ملاحظة" />
                <button className={ui.primaryButton} disabled={savingOffer}>{savingOffer ? "جارٍ الإضافة..." : "إضافة عرض"}</button>
              </form>
            </div>
          </section>

          <section className="border border-gray-200 rounded-md bg-white">
            <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 font-semibold text-sm">أحدث التحديثات</div>
            <form className="p-4 grid gap-2 sm:grid-cols-[180px_1fr_auto]" onSubmit={onSubmit}>
              <select className={ui.input} name="status" defaultValue={lead.status}>
                {statuses.map((status) => <option key={status} value={status}>{leadStatusLabels[status] ?? status}</option>)}
              </select>
              <input className={ui.input} name="reason" placeholder="سبب التغيير (إلزامي)" required minLength={3} />
              <button className={ui.primaryButton} disabled={saving}>{saving ? "جارٍ الحفظ..." : "تحديث"}</button>
            </form>
          </section>
        </div>

        <section className="border border-gray-200 rounded-md bg-white h-fit">
          <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 font-semibold text-sm">الزائر</div>
          <dl className="p-4 space-y-3 text-sm">
            <div className="flex justify-between gap-2"><dt className="text-gray-500">المعرف</dt><dd className="font-mono text-xs truncate">{lead.visitor.id}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-gray-500">المدينة</dt><dd>{lead.visitor.city ?? "—"}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-gray-500">الدولة</dt><dd>{lead.visitor.country ?? "—"}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-gray-500">الجهاز</dt><dd className="text-xs">{lead.visitor.device ?? "—"}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-gray-500">آخر ظهور</dt><dd className="text-xs">{formatDateTime(lead.visitor.lastSeenAt)}</dd></div>
          </dl>
        </section>
      </div>
    </div>
  );
}
