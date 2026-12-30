import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { apiFetch } from "../lib/api";
import { AdminModal, Alert, ui } from "../components/AdminUI";
import { ShieldIcon } from "../components/AdminIcons";

type AdminAccount = { id: string; username: string; role: string; disabledAt: string | null; createdAt: string; sessionsCount: number };
type AdminSessionRow = { id: string; admin: { id: string; username: string; role: string }; createdAt: string; expiresAt: string };
function compactHijriDateTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const dateText = new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    numberingSystem: "arab"
  }).format(date);
  const timeText = new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    numberingSystem: "arab"
  }).format(date);
  return `${dateText} ${timeText}`;
}

const roleLabels: Record<string, string> = {
  SUPERADMIN: "مدير رئيسي",
  OPS_MANAGER: "مشرف",
  SUPPORT: "دعم فني",
  AUDITOR: "مدقق",
  VIEWER: "قارئ"
};

export function AdminsPage() {
  const { admin, csrfToken } = useAuth();
  const navigate = useNavigate();
  const [admins, setAdmins] = useState<AdminAccount[]>([]);
  const [sessions, setSessions] = useState<AdminSessionRow[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newConfirm, setNewConfirm] = useState("");
  const [newRole, setNewRole] = useState("OPS_MANAGER");
  const [currentPassword, setCurrentPassword] = useState("");
  const [changePassword, setChangePassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswordForm, setShowPasswordForm] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setError("");
    Promise.all([
      apiFetch<{ admins: AdminAccount[] }>("/admin/admins"),
      apiFetch<{ sessions: AdminSessionRow[] }>("/admin/admin-sessions")
    ])
      .then(([adminsResult, sessionsResult]) => {
        setAdmins(adminsResult.admins ?? []);
        setSessions(sessionsResult.sessions ?? []);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "تعذر تحميل المشرفين"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  async function addAdmin(event: FormEvent) {
    event.preventDefault();
    if (!csrfToken) return;
    setError("");
    setMessage("");
    if (newPassword !== newConfirm) {
      setError("كلمة المرور وتأكيدها غير متطابقين.");
      return;
    }
    try {
      await apiFetch("/admin/admins", {
        method: "POST",
        csrfToken,
        body: JSON.stringify({ username: newUsername.trim(), password: newPassword, role: newRole })
      });
      setMessage("تمت إضافة المشرف بنجاح");
      setNewUsername("");
      setNewPassword("");
      setNewConfirm("");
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

  const connectedSessions = sessions.filter((session) => {
    const created = new Date(session.createdAt).getTime();
    const expires = new Date(session.expiresAt).getTime();
    return created <= Date.now() && expires > Date.now();
  });

  return (
    <AdminModal
      open
      title="إدارة المشرفين"
      onClose={() => navigate("/dashboard")}
      size="max-w-2xl ui-admins-modal"
      headerAction={(
        <button
          type="button"
          className={`p-1 rounded transition-colors ${showPasswordForm ? "text-blue-600 bg-blue-50" : "text-gray-400 hover:text-gray-600"}`}
          title="تغيير كلمة المرور"
          aria-label="تغيير كلمة المرور"
          aria-expanded={showPasswordForm}
          onClick={() => setShowPasswordForm((open) => !open)}
        >
          <ShieldIcon className="w-5 h-5" />
        </button>
      )}
    >
      {error ? <Alert tone="error">{error}</Alert> : null}
      {message ? <Alert tone="success">{message}</Alert> : null}

      <div className="border border-gray-200 rounded-md p-4 mb-4">
        <div className="font-semibold mb-2">إضافة مشرف (Moderator)</div>
        <form onSubmit={addAdmin}>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            <input value={newUsername} onChange={(event) => setNewUsername(event.target.value)} placeholder="اسم المستخدم" className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ui-input" required minLength={3} />
            <input type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} placeholder="كلمة المرور" className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ui-input" required minLength={12} />
            <input type="password" value={newConfirm} onChange={(event) => setNewConfirm(event.target.value)} placeholder="تأكيد كلمة المرور" className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent ui-input" required minLength={12} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 mt-3">
            <select value={newRole} onChange={(event) => setNewRole(event.target.value)} className="px-3 py-2 border border-gray-300 rounded-md bg-white ui-input ui-admin-role-select" aria-label="دور المشرف">
              <option value="OPS_MANAGER">مشرف</option>
              <option value="SUPPORT">دعم فني</option>
              <option value="AUDITOR">مدقق</option>
              <option value="VIEWER">قارئ</option>
            </select>
            <div className="flex gap-2">
              <button className="px-4 py-2 text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors disabled:opacity-50" type="submit">إنشاء</button>
              <button type="button" className="px-4 py-2 text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 transition-colors disabled:opacity-50" onClick={load} disabled={loading}>
                {loading ? "جاري التحديث..." : "تحديث"}
              </button>
            </div>
          </div>
        </form>
        <div className="text-md text-gray-500 mt-2">ملاحظة: المشرف (Moderator) لا يمكنه إنشاء مشرفين آخرين.</div>
      </div>

      <div className="border border-gray-200 rounded-md overflow-hidden mb-4">
        <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
          <div className="font-semibold">قائمة المشرفين</div>
          <div className="text-md text-gray-600">أنت: {admin?.username ?? "—"} ({admin?.role === "SUPERADMIN" ? "superadmin" : roleLabels[admin?.role ?? ""] ?? admin?.role ?? "—"})</div>
        </div>
        {loading && admins.length === 0 ? (
          <div className="p-4 text-sm text-gray-600">جاري التحميل...</div>
        ) : admins.length === 0 ? (
          <div className="p-4 text-sm text-gray-600">لا يوجد مشرفون إضافيون</div>
        ) : (
          <div className="divide-y divide-gray-100">
            {admins.map((item) => (
              <div key={item.id} className="p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-semibold text-gray-900 truncate">{item.username}</div>
                  <div className="text-md text-gray-600">الدور: {roleLabels[item.role] ?? item.role}</div>
                </div>
                {item.role === "SUPERADMIN" || item.id === admin?.id ? (
                  <span className="text-xs text-gray-500 shrink-0">محمي</span>
                ) : (
                  <button type="button" className="px-3 py-2 rounded border text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50 shrink-0" onClick={() => void removeAdmin(item.id)}>حذف</button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="border border-gray-200 rounded-md overflow-hidden mb-4">
        <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
          <div className="font-semibold">الجلسات المتصلة الآن</div>
          <div className="text-xs text-gray-600">{connectedSessions.length} جلسة</div>
        </div>
        {connectedSessions.length === 0 ? (
          <div className="p-4 text-sm text-gray-600 text-center">لا يوجد مشرفون متصلون حالياً</div>
        ) : (
          <div className="p-4 text-sm text-gray-600 text-center">
            متصل الآن: {connectedSessions.map((session) => session.admin.username).join("، ")}
          </div>
        )}
      </div>

      <div className="border border-gray-200 rounded-md overflow-hidden">
        <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
          <div className="font-semibold">جلسات تسجيل الدخول النشطة</div>
          <div className="text-xs text-gray-600">{sessions.length} جلسة</div>
        </div>
        {sessions.length === 0 ? (
          <div className="p-4 text-sm text-gray-600">لا يوجد مشرفون متصلون حالياً</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="ui-admin-sessions-table w-full text-sm text-right">
              <colgroup>
                <col className="col-user" />
                <col className="col-role" />
                <col className="col-ip" />
                <col className="col-status" />
                <col className="col-last" />
              </colgroup>
              <thead className="bg-gray-50 text-gray-600">
                <tr>
                  <th className="px-3 py-2 font-medium">المستخدم</th>
                  <th className="px-3 py-2 font-medium">الدور</th>
                  <th className="px-3 py-2 font-medium">عنوان IP</th>
                  <th className="px-3 py-2 font-medium">الحالة</th>
                  <th className="px-3 py-2 font-medium">آخر ظهور</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {sessions.map((session) => (
                  <tr key={session.id} className="bg-white">
                    <td className="px-3 py-2 font-semibold text-gray-900">{session.admin.username}</td>
                    <td className="px-3 py-2 text-gray-700">{roleLabels[session.admin.role] ?? session.admin.role}</td>
                    <td className="px-3 py-2 font-mono text-gray-500" dir="ltr">—</td>
                    <td className="px-3 py-2">
                      <span className={new Date(session.expiresAt).getTime() > Date.now() ? "text-green-600" : "text-gray-500"}>
                        {new Date(session.expiresAt).getTime() > Date.now() ? "نشطة" : "منتهية"}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-gray-600">{compactHijriDateTime(session.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showPasswordForm ? (
        <div className="border border-gray-200 rounded-md mt-4">
          <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 font-semibold">تغيير كلمة المرور</div>
          <form onSubmit={submitPassword} className="p-4 grid grid-cols-1 md:grid-cols-2 gap-2">
            <input type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} placeholder="كلمة المرور الحالية" className={ui.input + " md:col-span-2"} required />
            <input type="password" value={changePassword} onChange={(event) => setChangePassword(event.target.value)} placeholder="كلمة المرور الجديدة" className={ui.input} required minLength={12} />
            <input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="تأكيد كلمة المرور الجديدة" className={ui.input} required minLength={12} />
            <div className="md:col-span-2 flex justify-end">
              <button className="px-4 py-2 text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors" type="submit">تحديث</button>
            </div>
          </form>
        </div>
      ) : null}
    </AdminModal>
  );
}
