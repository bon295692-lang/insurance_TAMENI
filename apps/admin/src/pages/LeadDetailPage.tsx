import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { apiFetch } from "../lib/api";
import { formatDateTime, leadStatusClass, leadStatusLabels } from "../lib/format";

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

  useEffect(() => {
    load();
  }, [load]);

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
        body: JSON.stringify({
          status: String(form.get("status") ?? ""),
          reason: String(form.get("reason") ?? "")
        })
      });
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر تحديث الطلب");
    } finally {
      setSaving(false);
    }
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
    } finally {
      setSavingOffer(false);
    }
  }

  if (!lead && !error) return <div className="card p-6 text-sm text-slate-500">جارٍ التحميل...</div>;
  if (!lead) return <div className="card border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>;

  const input = lead.inputJson;
  const vehicle = (input.vehicle ?? {}) as Record<string, unknown>;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link className="text-xs font-semibold text-brand-600 hover:text-brand-700" to="/leads">← الطلبات</Link>
          <h1 className="mt-2 text-lg font-bold text-slate-900">تفاصيل الطلب</h1>
          <p className="mt-1 font-mono text-xs text-slate-500">{lead.id}</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${leadStatusClass(lead.status)}`}>
          {leadStatusLabels[lead.status] ?? lead.status}
        </span>
      </div>

      {error ? <div className="card mb-4 border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div> : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <h2 className="font-semibold text-slate-900">بيانات الطلب</h2>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            <div><dt className="text-xs text-slate-500">المنتج</dt><dd className="mt-1 text-sm font-medium">{productLabels[lead.productType] ?? lead.productType}</dd></div>
            <div><dt className="text-xs text-slate-500">تاريخ الإنشاء</dt><dd className="mt-1 text-sm">{formatDateTime(lead.createdAt)}</dd></div>
            <div><dt className="text-xs text-slate-500">الاسم</dt><dd className="mt-1 text-sm">{String(input.fullName ?? "—")}</dd></div>
            <div><dt className="text-xs text-slate-500">الجوال</dt><dd className="mt-1 text-sm" dir="ltr">{String(input.phone ?? "—")}</dd></div>
            <div><dt className="text-xs text-slate-500">المدينة</dt><dd className="mt-1 text-sm">{String(input.city ?? "—")}</dd></div>
            <div><dt className="text-xs text-slate-500">البريد</dt><dd className="mt-1 text-sm" dir="ltr">{String(input.email ?? "—")}</dd></div>
            {lead.productType === "motor" ? (
              <>
                <div><dt className="text-xs text-slate-500">السيارة</dt><dd className="mt-1 text-sm">{String(vehicle.make ?? "—")} {String(vehicle.model ?? "")}</dd></div>
                <div><dt className="text-xs text-slate-500">السنة</dt><dd className="mt-1 text-sm">{String(vehicle.year ?? "—")}</dd></div>
              </>
            ) : null}
          </dl>

          <div className="mt-6 border-t border-slate-100 pt-5">
            <h3 className="text-sm font-semibold text-slate-900">العروض</h3>
            {lead.offers.length ? (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[520px] text-sm">
                  <thead className="bg-slate-50 text-right text-xs text-slate-500">
                    <tr>
                      <th className="px-3 py-2 font-medium">المزود</th>
                      <th className="px-3 py-2 font-medium">السعر</th>
                      <th className="px-3 py-2 font-medium">ينتهي</th>
                      <th className="px-3 py-2 font-medium">أُنشئ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lead.offers.map((offer) => (
                      <tr key={offer.id} className="border-b border-slate-100 last:border-0">
                        <td className="px-3 py-2">{offer.provider}</td>
                        <td className="px-3 py-2 font-semibold">{Number(offer.premium).toLocaleString("ar-SA")} {offer.currency}</td>
                        <td className="px-3 py-2 text-xs text-slate-500">{offer.expiresAt ? formatDateTime(offer.expiresAt) : "—"}</td>
                        <td className="px-3 py-2 text-xs text-slate-500">{formatDateTime(offer.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mt-2 text-sm text-slate-400">لا توجد عروض بعد.</p>
            )}

            <form className="mt-4 grid gap-3 sm:grid-cols-[1fr_140px_180px_1fr_auto]" onSubmit={onAddOffer}>
              <input className="field" name="provider" placeholder="اسم المزود" required minLength={2} />
              <input className="field" name="premium" type="number" min="1" step="0.01" placeholder="السعر" required />
              <input className="field" name="expiresAt" type="datetime-local" />
              <input className="field" name="notes" placeholder="ملاحظة" />
              <button className="btn-primary" disabled={savingOffer}>{savingOffer ? "جارٍ الإضافة..." : "إضافة عرض"}</button>
            </form>
          </div>

          <h3 className="mt-6 text-sm font-semibold text-slate-900">أحدث التحديثات</h3>
          <form className="mt-3 grid gap-3 sm:grid-cols-[180px_1fr_auto]" onSubmit={onSubmit}>
            <select className="field" name="status" defaultValue={lead.status}>
              {statuses.map((status) => <option key={status} value={status}>{leadStatusLabels[status] ?? status}</option>)}
            </select>
            <input className="field" name="reason" placeholder="سبب التغيير (إلزامي)" required minLength={3} />
            <button className="btn-primary" disabled={saving}>{saving ? "جارٍ الحفظ..." : "تحديث"}</button>
          </form>
        </div>

        <div className="card p-5">
          <h2 className="font-semibold text-slate-900">الزائر</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between gap-2"><dt className="text-slate-500">المدينة</dt><dd>{lead.visitor.city ?? "—"}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-slate-500">الدولة</dt><dd>{lead.visitor.country ?? "—"}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-slate-500">الجهاز</dt><dd>{lead.visitor.device ?? "—"}</dd></div>
            <div className="flex justify-between gap-2"><dt className="text-slate-500">آخر ظهور</dt><dd className="text-xs">{formatDateTime(lead.visitor.lastSeenAt)}</dd></div>
          </dl>
        </div>
      </div>
    </div>
  );
}
