import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useAuth } from "../context/AuthContext";
import { apiFetch } from "../lib/api";
import { formatDateTime } from "../lib/format";

type FeatureFlag = { key: string; enabled: boolean; updatedAt: string; rulesJson: unknown };

export function SettingsPage() {
  const { csrfToken } = useAuth();
  const [flags, setFlags] = useState<FeatureFlag[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    apiFetch<{ items: FeatureFlag[] }>("/admin/feature-flags")
      .then((data) => setFlags(data.items))
      .catch((err) => setError(err instanceof Error ? err.message : "تعذر تحميل الإعدادات"));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!csrfToken) return;
    const form = new FormData(event.currentTarget);
    const key = String(form.get("key") ?? "").trim();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await apiFetch(`/admin/feature-flags/${encodeURIComponent(key)}`, {
        method: "PATCH",
        csrfToken,
        body: JSON.stringify({
          enabled: form.get("enabled") === "on",
          reason: String(form.get("reason") ?? "")
        })
      });
      setMessage(`تم تحديث المفتاح ${key}`);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر تحديث الإعداد");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <h1 className="text-lg font-bold text-slate-900">الإعدادات</h1>
      <p className="mt-1 text-sm text-slate-500">مفاتيح الميزات وإعدادات التشغيل.</p>

      {error ? <div className="card mt-4 border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div> : null}
      {message ? <div className="card mt-4 border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">{message}</div> : null}

      <div className="card mt-4 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="bg-slate-50 text-right text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">المفتاح</th>
                <th className="px-4 py-3 font-medium">الحالة</th>
                <th className="px-4 py-3 font-medium">آخر تحديث</th>
              </tr>
            </thead>
            <tbody>
              {flags.map((flag) => (
                <tr key={flag.key} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-mono text-xs">{flag.key}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${flag.enabled ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                      {flag.enabled ? "مفعّل" : "معطّل"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(flag.updatedAt)}</td>
                </tr>
              ))}
              {flags.length === 0 ? (
                <tr><td colSpan={3} className="px-4 py-8 text-center text-sm text-slate-400">لا توجد مفاتيح بعد. أضف أول مفتاح من النموذج أدناه.</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>

      <form className="card mt-4 grid gap-3 p-5 sm:grid-cols-[1fr_auto_1fr_auto]" onSubmit={onSubmit}>
        <label>
          <span className="mb-1.5 block text-sm font-medium text-slate-700">مفتاح الميزة</span>
          <input className="field" name="key" placeholder="chat_enabled" required />
        </label>
        <label className="flex items-end gap-2 pb-2">
          <input type="checkbox" name="enabled" className="h-4 w-4" />
          <span className="text-sm text-slate-700">مفعّل</span>
        </label>
        <label>
          <span className="mb-1.5 block text-sm font-medium text-slate-700">سبب التغيير</span>
          <input className="field" name="reason" required minLength={3} />
        </label>
        <div className="flex items-end">
          <button className="btn-primary" disabled={saving}>{saving ? "جارٍ الحفظ..." : "حفظ"}</button>
        </div>
      </form>
    </div>
  );
}
