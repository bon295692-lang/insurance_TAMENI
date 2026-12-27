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
  offers: unknown[];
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
