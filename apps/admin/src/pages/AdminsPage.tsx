import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useAuth } from "../context/AuthContext";
import { apiFetch } from "../lib/api";
import { formatDateTime } from "../lib/format";

type AdminAccount = { id: string; username: string; role: string; disabledAt: string | null; createdAt: string; sessionsCount: number };
type AdminSessionRow = { id: string; admin: { id: string; username: string; role: string }; createdAt: string; expiresAt: string };
const roleLabels: Record<string, string> = {
  SUPERADMIN: "مشرف عام",
  OPS_MANAGER: "مدير عمليات",
  SUPPORT: "دعم فني",
  AUDITOR: "مدقق",
  VIEWER: "قارئ"
};

export function AdminsPage() {
  const { admin, csrfToken } = useAuth();
  const [admins, setAdmins] = useState<AdminAccount[]>([]);
  const [sessions, setSessions] = useState<AdminSessionRow[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState("OPS_MANAGER");
  const [currentPassword, setCurrentPassword] = useState("");
  const [changePassword, setChangePassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    Promise.all([
      apiFetch<{ admins: AdminAccount[] }>("/admin/admins"),
      apiFetch<{ sessions: AdminSessionRow[] }>("/admin/admin-sessions")
    ])
      .then(([adminsResult, sessionsResult]) => {
        setAdmins(adminsResult.admins);
        setSessions(sessionsResult.sessions);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "تعذر تحميل المشرفين"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function addAdmin(event: FormEvent) {
    event.preventDefault();
    if (!csrfToken) return;
    setError("");
    setMessage("");
    try {
      await apiFetch("/admin/admins", {
        method: "POST",
        csrfToken,
        body: JSON.stringify({ username: newUsername.trim(), password: newPassword, role: newRole })
      });
      setMessage("تمت إضافة المشرف بنجاح");
      setNewUsername("");
      setNewPassword("");
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر إضافة المشرف");
    }
  }

  async function removeAdmin(id: string) {
    if (!csrfToken || !window.confirm("حذف المشرف؟")) return;
    setError("");
    setMessage("");
    try {
      await apiFetch(`/admin/admins/${id}/delete`, { method: "POST", csrfToken });
      setMessage("تم حذف المشرف");
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر حذف المشرف");
    }
  }

  async function submitPassword(event: FormEvent) {
    event.preventDefault();
    if (!csrfToken) return;
    setError("");
    setMessage("");
    if (changePassword !== confirmPassword) {
      setError("كلمة المرور الجديدة وتأكيدها غير متطابقين.");
      return;
    }
    try {
      await apiFetch("/admin/change-password", {
        method: "POST",
        csrfToken,
        body: JSON.stringify({ currentPassword, newPassword: changePassword })
      });
      setMessage("تم تغيير كلمة المرور بنجاح");
      setCurrentPassword("");
      setChangePassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر تغيير كلمة المرور");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">إدارة المشرفين</h1>
          <p className="mt-1 text-sm text-slate-500">المشرفون المتصلون والجلسات وصلاحيات الحسابات.</p>
        </div>
        <span className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">الحساب الحالي: {admin?.username ?? "—"} ({roleLabels[admin?.role ?? ""] ?? admin?.role ?? "—"})</span>
      </div>

      {error ? <div className="card border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div> : null}
      {message ? <div className="card border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">{message}</div> : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card overflow-hidden">
          <div className="border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-800">قائمة المشرفين</div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-right text-xs text-slate-500">
                <tr><th className="px-3 py-2 font-medium">المستخدم</th><th className="px-3 py-2 font-medium">الدور</th><th className="px-3 py-2 font-medium">الجلسات</th><th className="px-3 py-2 font-medium">تاريخ الإنشاء</th><th className="px-3 py-2 font-medium"></th></tr>
              </thead>
              <tbody>
                {admins.map((item) => (
                  <tr key={item.id} className="border-b border-slate-100 last:border-0">
                    <td className="px-3 py-2 font-semibold text-slate-800">{item.username} {item.id === admin?.id ? <span className="text-[10px] text-brand-600">(أنت)</span> : null}</td>
                    <td className="px-3 py-2 text-xs text-slate-600">{roleLabels[item.role] ?? item.role}</td>
                    <td className="px-3 py-2 text-xs text-slate-500">{item.sessionsCount}</td>
                    <td className="px-3 py-2 text-xs text-slate-500">{formatDateTime(item.createdAt)}</td>
                    <td className="px-3 py-2 text-left">
                      {item.role === "SUPERADMIN" || item.id === admin?.id ? (
                        <span className="text-[11px] text-slate-400">محمي</span>
                      ) : (
                        <button type="button" className="text-xs font-semibold text-red-600 hover:underline" onClick={() => void removeAdmin(item.id)}>حذف</button>
                      )}
                    </td>
                  </tr>
                ))}
                {!loading && admins.length === 0 ? <tr><td colSpan={5} className="px-3 py-6 text-center text-sm text-slate-400">لا يوجد مشرفون إضافيون</td></tr> : null}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card p-5">
          <h2 className="font-semibold text-slate-900">إضافة مشرف (Moderator)</h2>
          <form className="mt-3 space-y-3" onSubmit={addAdmin}>
            <input value={newUsername} onChange={(event) => setNewUsername(event.target.value)} placeholder="اسم المستخدم" className="field" required minLength={3} />
            <input type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} placeholder="كلمة المرور" className="field" required minLength={12} />
            <select value={newRole} onChange={(event) => setNewRole(event.target.value)} className="field">
              <option value="OPS_MANAGER">مدير عمليات (Moderator)</option>
              <option value="SUPPORT">دعم فني</option>
              <option value="AUDITOR">مدقق</option>
              <option value="VIEWER">قارئ</option>
            </select>
            <button className="btn-primary" type="submit">إضافة مشرف</button>
            <p className="text-[11px] text-slate-400">ملاحظة: المشرف (Moderator) لا يمكنه إنشاء مشرفين آخرين.</p>
          </form>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card overflow-hidden">
          <div className="border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-800">جلسات دخول المشرفين النشطة</div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-right text-xs text-slate-500">
                <tr><th className="px-3 py-2 font-medium">المستخدم</th><th className="px-3 py-2 font-medium">الدور</th><th className="px-3 py-2 font-medium">وقت الاتصال</th><th className="px-3 py-2 font-medium">تنتهي</th></tr>
              </thead>
              <tbody>
                {sessions.map((session) => (
                  <tr key={session.id} className="border-b border-slate-100 last:border-0">
                    <td className="px-3 py-2 font-semibold text-slate-800">{session.admin.username} {session.admin.id === admin?.id ? <span className="text-[10px] text-brand-600">(أنت)</span> : null}</td>
                    <td className="px-3 py-2 text-xs text-slate-600">{roleLabels[session.admin.role] ?? session.admin.role}</td>
                    <td className="px-3 py-2 text-xs text-slate-500">{formatDateTime(session.createdAt)}</td>
                    <td className="px-3 py-2 text-xs text-slate-500">{formatDateTime(session.expiresAt)}</td>
                  </tr>
                ))}
                {sessions.length === 0 ? <tr><td colSpan={4} className="px-3 py-6 text-center text-sm text-slate-400">لا يوجد مشرفون متصلون حالياً</td></tr> : null}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card p-5">
          <h2 className="font-semibold text-slate-900">تغيير كلمة المرور</h2>
          <form className="mt-3 space-y-3" onSubmit={submitPassword}>
            <input type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} placeholder="كلمة المرور الحالية" className="field" required />
            <input type="password" value={changePassword} onChange={(event) => setChangePassword(event.target.value)} placeholder="كلمة المرور الجديدة" className="field" required minLength={12} />
            <input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="تأكيد كلمة المرور الجديدة" className="field" required minLength={12} />
            <button className="btn-primary" type="submit">تحديث</button>
          </form>
        </section>
      </div>
    </div>
  );
}
