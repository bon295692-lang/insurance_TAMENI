import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { apiFetch } from "../lib/api";
import { formatDateTime } from "../lib/format";
import { AdminModal, Alert, ui } from "../components/AdminUI";

type AdminAccount = { id: string; username: string; role: string; disabledAt: string | null; createdAt: string; sessionsCount: number };
type AdminSessionRow = { id: string; admin: { id: string; username: string; role: string }; createdAt: string; expiresAt: string };
const roleLabels: Record<string, string> = {
  SUPERADMIN: "مدير رئيسي",
  OPS_MANAGER: "مدير عمليات",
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
    <AdminModal open title="إدارة المشرفين" onClose={() => navigate("/dashboard")} size="max-w-2xl">
      {error ? <Alert tone="error">{error}</Alert> : null}
      {message ? <Alert tone="success">{message}</Alert> : null}
      <div className="text-xs text-gray-500 mb-4">الحساب الحالي: {admin?.username ?? "—"} ({roleLabels[admin?.role ?? ""] ?? admin?.role ?? "—"})</div>
        <div className="border border-gray-200 rounded-md p-4 mb-4">
          <div className="font-semibold mb-2">إضافة مشرف (Moderator)</div>
          <form onSubmit={addAdmin}>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              <input value={newUsername} onChange={(event) => setNewUsername(event.target.value)} placeholder="اسم المستخدم" className={ui.input} required minLength={3} />
              <input type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} placeholder="كلمة المرور" className={ui.input} required minLength={12} />
              <select value={newRole} onChange={(event) => setNewRole(event.target.value)} className={ui.input}>
                <option value="OPS_MANAGER">مدير عمليات (Moderator)</option>
                <option value="SUPPORT">دعم فني</option>
                <option value="AUDITOR">مدقق</option>
                <option value="VIEWER">قارئ</option>
              </select>
            </div>
            <div className="flex gap-2 justify-end mt-3">
              <button className="px-4 py-2 text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors disabled:opacity-50 text-sm" type="submit">إنشاء</button>
              <button type="button" className="px-4 py-2 text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 transition-colors disabled:opacity-50 text-sm" onClick={load} disabled={loading}>
                {loading ? "جاري التحديث..." : "تحديث"}
              </button>
            </div>
          </form>
          <div className="text-xs text-gray-500 mt-2">ملاحظة: المشرف (Moderator) لا يمكنه إنشاء مشرفين آخرين.</div>
        </div>

        <div className="border border-gray-200 rounded-md overflow-hidden mb-4">
          <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 flex items-center justify-between gap-2 flex-wrap">
            <div className="font-semibold text-sm">قائمة المشرفين</div>
            <div className="text-xs text-gray-600">أنت: {admin?.username ?? "—"} ({roleLabels[admin?.role ?? ""] ?? admin?.role ?? "—"})</div>
          </div>
          {loading && admins.length === 0 ? (
            <div className="p-4 text-sm text-gray-600">جاري التحميل...</div>
          ) : admins.length === 0 ? (
            <div className="p-4 text-sm text-gray-600">لا يوجد مشرفون إضافيون</div>
          ) : (
            <div className="divide-y divide-gray-100">
              {admins.map((item) => (
                <div key={item.id} className="p-4 flex items-center justify-between gap-3 flex-wrap">
                  <div className="min-w-0">
                    <div className="font-semibold text-gray-900 truncate">
                      {item.username} {item.id === admin?.id ? <span className="text-xs text-blue-600">(أنت)</span> : null}
                    </div>
                    <div className="text-xs text-gray-600">الدور: {roleLabels[item.role] ?? item.role} · الجلسات: {item.sessionsCount} · {formatDateTime(item.createdAt)}</div>
                  </div>
                  {item.role === "SUPERADMIN" || item.id === admin?.id ? (
                    <span className="text-xs text-gray-500">محمي</span>
                  ) : (
                    <button type="button" className="px-3 py-2 rounded border border-red-200 text-red-600 hover:bg-red-50 transition-colors text-sm" onClick={() => void removeAdmin(item.id)}>حذف</button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border border-gray-200 rounded-md overflow-hidden mb-4">
          <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
            <div className="font-semibold text-sm">جلسات دخول المشرفين النشطة</div>
            <div className="text-xs text-gray-600">{sessions.length} جلسة</div>
          </div>
          {sessions.length === 0 ? (
            <div className="p-4 text-sm text-gray-600">لا يوجد مشرفون متصلون حالياً</div>
          ) : (
            <div className="divide-y divide-gray-100">
              {sessions.map((session) => (
                <div key={session.id} className="p-3 grid grid-cols-1 sm:grid-cols-[1.2fr_1fr_1fr_1fr] gap-1 sm:gap-3 text-xs">
                  <div className="font-semibold text-gray-900">{session.admin.username} {session.admin.id === admin?.id ? <span className="text-blue-600">(أنت)</span> : null}</div>
                  <div className="text-gray-600">{roleLabels[session.admin.role] ?? session.admin.role}</div>
                  <div className="text-gray-500">اتصال: {formatDateTime(session.createdAt)}</div>
                  <div className="text-gray-500">تنتهي: {formatDateTime(session.expiresAt)}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border border-gray-200 rounded-md p-4">
          <div className="font-semibold mb-2 text-sm">تغيير كلمة المرور</div>
          <form onSubmit={submitPassword} className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <input type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} placeholder="كلمة المرور الحالية" className={ui.input + " md:col-span-2"} required />
            <input type="password" value={changePassword} onChange={(event) => setChangePassword(event.target.value)} placeholder="كلمة المرور الجديدة" className={ui.input} required minLength={12} />
            <input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="تأكيد كلمة المرور الجديدة" className={ui.input} required minLength={12} />
            <div className="md:col-span-2 flex justify-end">
              <button className="px-4 py-2 text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors text-sm" type="submit">تحديث</button>
            </div>
          </form>
        </div>
    </AdminModal>
  );
}
