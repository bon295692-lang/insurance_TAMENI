import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useAuth } from "../context/AuthContext";
import { useAdminI18n } from "../context/LanguageContext";
import { apiFetch } from "../lib/api";
import { formatDateTime } from "../lib/format";
import { ROLE_LABELS } from "../lib/permissions";
import { Alert, ConfirmDialog, EmptyState, LoadingBlock, PageHeader, Panel, ui } from "../components/AdminUI";
import { RefreshIcon, ShieldIcon, TrashIcon } from "../components/AdminIcons";

type AdminAccount = { id: string; username: string; role: string; disabledAt: string | null; createdAt: string; sessionsCount: number };
type AdminSessionRow = { id: string; admin: { id: string; username: string; role: string }; createdAt: string; expiresAt: string };

const creatableRoles = ["OPS_MANAGER", "SUPPORT", "AUDITOR", "VIEWER"] as const;

export function AdminsPage() {
  const { admin, csrfToken } = useAuth();
  const { t } = useAdminI18n();
  const [admins, setAdmins] = useState<AdminAccount[]>([]);
  const [sessions, setSessions] = useState<AdminSessionRow[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newConfirm, setNewConfirm] = useState("");
  const [newRole, setNewRole] = useState<string>("OPS_MANAGER");
  const [currentPassword, setCurrentPassword] = useState("");
  const [changePassword, setChangePassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [submittingAdmin, setSubmittingAdmin] = useState(false);
  const [submittingPassword, setSubmittingPassword] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminAccount | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [sessionToRevoke, setSessionToRevoke] = useState<AdminSessionRow | null>(null);
  const [revoking, setRevoking] = useState(false);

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
        setLoaded(true);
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
    const username = newUsername.trim();
    if (username.length < 3) {
      setError(t("اسم المستخدم يجب أن يكون 3 أحرف على الأقل."));
      return;
    }
    if (newPassword.length < 12) {
      setError(t("كلمة المرور يجب أن تكون 12 حرفاً على الأقل."));
      return;
    }
    if (newPassword !== newConfirm) {
      setError(t("كلمة المرور وتأكيدها غير متطابقين."));
      return;
    }
    setSubmittingAdmin(true);
    try {
      await apiFetch("/admin/admins", {
        method: "POST",
        csrfToken,
        body: JSON.stringify({ username, password: newPassword, role: newRole })
      });
      setMessage(t("تمت إضافة المشرف بنجاح"));
      setNewUsername("");
      setNewPassword("");
      setNewConfirm("");
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر إضافة المشرف");
    } finally {
      setSubmittingAdmin(false);
    }
  }

  async function removeAdmin() {
    if (!csrfToken || !deleteTarget) return;
    setDeleting(true);
    setError("");
    setMessage("");
    try {
      await apiFetch(`/admin/admins/${deleteTarget.id}/delete`, { method: "POST", csrfToken });
      setMessage(t("تم حذف المشرف"));
      setDeleteTarget(null);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر حذف المشرف");
    } finally {
      setDeleting(false);
    }
  }

  async function revokeSession() {
    if (!csrfToken || !sessionToRevoke) return;
    setRevoking(true);
    setError("");
    setMessage("");
    try {
      await apiFetch(`/admin/admin-sessions/${sessionToRevoke.id}`, { method: "DELETE", csrfToken });
      setMessage(t("تم إنهاء الجلسة"));
      setSessionToRevoke(null);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("تعذر إنهاء الجلسة"));
    } finally {
      setRevoking(false);
    }
  }

  async function submitPassword(event: FormEvent) {
    event.preventDefault();
    if (!csrfToken) return;
    setError("");
    setMessage("");
    if (changePassword.length < 12) {
      setError(t("كلمة المرور يجب أن تكون 12 حرفاً على الأقل."));
      return;
    }
    if (changePassword !== confirmPassword) {
      setError(t("كلمة المرور الجديدة وتأكيدها غير متطابقين."));
      return;
    }
    setSubmittingPassword(true);
    try {
      await apiFetch("/admin/change-password", {
        method: "POST",
        csrfToken,
        body: JSON.stringify({ currentPassword, newPassword: changePassword })
      });
      setMessage(t("تم تغيير كلمة المرور بنجاح"));
      setCurrentPassword("");
      setChangePassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر تغيير كلمة المرور");
    } finally {
      setSubmittingPassword(false);
    }
  }

  const connectedSessions = sessions.filter((session) => {
    const created = new Date(session.createdAt).getTime();
    const expires = new Date(session.expiresAt).getTime();
    return created <= Date.now() && expires > Date.now();
  });

  return (
    <div className="p-4 admin-page-padding ui-stack">
      <PageHeader
        title={t("إدارة المشرفين")}
        description={`${t("أنت")}: ${admin?.username ?? "—"} (${t(ROLE_LABELS[admin?.role ?? "VIEWER"] ?? admin?.role ?? "—")})`}
        actions={
          <button type="button" className={ui.outlineButton} onClick={load} disabled={loading}>
            <RefreshIcon className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> {loading ? t("جاري التحميل...") : t("تحديث")}
          </button>
        }
      />
      {error ? <Alert tone="error" onRetry={load}>{error}</Alert> : null}
      {message ? <Alert tone="success">{message}</Alert> : null}

      <div className="ui-section-grid">
        <Panel title={t("إضافة مشرف")}>
          <form className="p-4" onSubmit={addAdmin}>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <label className="admin-filter-field" htmlFor="new-admin-username">
                <span>{t("اسم المستخدم")}</span>
                <input
                  id="new-admin-username"
                  value={newUsername}
                  onChange={(event) => setNewUsername(event.target.value)}
                  required
                  minLength={3}
                  maxLength={64}
                  autoComplete="off"
                  className={ui.input}
                />
              </label>
              <label className="admin-filter-field" htmlFor="new-admin-password">
                <span>{t("كلمة المرور")}</span>
                <input
                  id="new-admin-password"
                  type="password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  required
                  minLength={12}
                  autoComplete="new-password"
                  className={ui.input}
                />
              </label>
              <label className="admin-filter-field" htmlFor="new-admin-confirm">
                <span>{t("تأكيد كلمة المرور")}</span>
                <input
                  id="new-admin-confirm"
                  type="password"
                  value={newConfirm}
                  onChange={(event) => setNewConfirm(event.target.value)}
                  required
                  minLength={12}
                  autoComplete="new-password"
                  className={ui.input}
                />
              </label>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 mt-3">
              <label className="admin-filter-field max-w-[220px]" htmlFor="new-admin-role">
                <span>{t("الدور")}</span>
                <select id="new-admin-role" value={newRole} onChange={(event) => setNewRole(event.target.value)} className={ui.input}>
                  {creatableRoles.map((role) => (
                    <option key={role} value={role}>{t(ROLE_LABELS[role])} ({role})</option>
                  ))}
                </select>
              </label>
              <button className={ui.primaryButton} type="submit" disabled={submittingAdmin}>
                {submittingAdmin ? t("جاري الحفظ...") : t("إنشاء")}
              </button>
            </div>
            <p className="text-xs text-gray-500 mt-2">{t("ملاحظة: المشرف (Moderator) لا يمكنه إنشاء مشرفين آخرين.")}</p>
          </form>
        </Panel>

        <Panel
          title={t("قائمة المشرفين")}
          actions={<button type="button" className={ui.outlineButton} onClick={() => setShowPasswordForm((open) => !open)} aria-expanded={showPasswordForm}>{t("تغيير كلمة المرور")}</button>}
        >
          {loading && !loaded ? (
            <LoadingBlock>{t("جاري التحميل...")}</LoadingBlock>
          ) : admins.length === 0 ? (
            <EmptyState>{t("لا يوجد مشرفون إضافيون")}</EmptyState>
          ) : (
            <div className="divide-y divide-gray-100">
              {admins.map((item) => (
                <div key={item.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold text-gray-900">{item.username}</div>
                    <div className="text-sm text-gray-600">{t("الدور")}: {t(ROLE_LABELS[item.role as keyof typeof ROLE_LABELS] ?? item.role)} ({item.role})</div>
                    <div className="text-xs text-gray-500">{t("تاريخ الإنشاء")}: {formatDateTime(item.createdAt)}</div>
                  </div>
                  {item.role === "SUPERADMIN" || item.id === admin?.id ? (
                    <span className="text-xs text-gray-500 shrink-0">{t("محمي")}</span>
                  ) : (
                    <button type="button" className={ui.dangerButton} onClick={() => setDeleteTarget(item)}>
                      <TrashIcon className="w-4 h-4" /> {t("حذف")}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
          {showPasswordForm ? (
            <form onSubmit={submitPassword} className="border-t border-gray-200 p-4 grid grid-cols-1 md:grid-cols-2 gap-3 bg-gray-50">
              <div className="md:col-span-2 font-semibold text-sm flex items-center gap-2"><ShieldIcon className="w-4 h-4" /> {t("تغيير كلمة المرور")}</div>
              <label className="admin-filter-field md:col-span-2" htmlFor="current-password">
                <span>{t("كلمة المرور الحالية")}</span>
                <input id="current-password" type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} autoComplete="current-password" required className={ui.input} />
              </label>
              <label className="admin-filter-field" htmlFor="new-password-change">
                <span>{t("كلمة المرور الجديدة")}</span>
                <input id="new-password-change" type="password" value={changePassword} onChange={(event) => setChangePassword(event.target.value)} autoComplete="new-password" required minLength={12} className={ui.input} />
              </label>
              <label className="admin-filter-field" htmlFor="confirm-password-change">
                <span>{t("تأكيد كلمة المرور الجديدة")}</span>
                <input id="confirm-password-change" type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" required minLength={12} className={ui.input} />
              </label>
              <div className="md:col-span-2 flex justify-end">
                <button className={ui.primaryButton} type="submit" disabled={submittingPassword}>{submittingPassword ? t("جاري الحفظ...") : t("تحديث")}</button>
              </div>
            </form>
          ) : null}
        </Panel>
      </div>

      <Panel title={t("الجلسات المتصلة الآن")} meta={<span className="text-xs text-gray-600">{connectedSessions.length} {t("جلسة")}</span>}>
        {connectedSessions.length === 0 ? (
          <EmptyState>{t("لا يوجد مشرفون متصلون حالياً")}</EmptyState>
        ) : (
          <div className="p-4 text-sm text-gray-600">
            {t("متصل الآن")}: {connectedSessions.map((session) => session.admin.username).join("، ")}
          </div>
        )}
      </Panel>

      <Panel title={t("جلسات تسجيل الدخول النشطة")} meta={<span className="text-xs text-gray-600">{sessions.length} {t("جلسة")}</span>}>
        {sessions.length === 0 ? (
          <EmptyState>{t("لا يوجد مشرفون متصلون حالياً")}</EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="ui-admin-sessions-table w-full text-sm text-start">
              <thead className="bg-gray-50 text-gray-600">
                <tr>
                  <th className="px-3 py-2 font-medium text-start">{t("المستخدم")}</th>
                  <th className="px-3 py-2 font-medium text-start">{t("الدور")}</th>
                  <th className="px-3 py-2 font-medium text-start">{t("معرّف الجلسة")}</th>
                  <th className="px-3 py-2 font-medium text-start">{t("الحالة")}</th>
                  <th className="px-3 py-2 font-medium text-start">{t("بدأت الجلسة")}</th>
                  <th className="px-3 py-2 font-medium text-start">{t("تنتهي الجلسة")}</th>
                  <th className="px-3 py-2 font-medium text-start">{t("إجراء")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {sessions.map((session) => {
                  const active = new Date(session.expiresAt).getTime() > Date.now() && new Date(session.createdAt).getTime() <= Date.now();
                  return (
                    <tr key={session.id} className="bg-white">
                      <td className="px-3 py-2 font-semibold text-gray-900">{session.admin.username}</td>
                      <td className="px-3 py-2 text-gray-700">{t(ROLE_LABELS[session.admin.role as keyof typeof ROLE_LABELS] ?? session.admin.role)}</td>
                      <td className="px-3 py-2 font-mono text-gray-500 break-all" dir="ltr">{session.id}</td>
                      <td className="px-3 py-2">
                        <span className={active ? "text-green-600 font-semibold" : "text-gray-500"}>{active ? t("نشطة") : t("منتهية")}</span>
                      </td>
                      <td className="px-3 py-2 text-gray-600">{formatDateTime(session.createdAt)}</td>
                      <td className="px-3 py-2 text-gray-600">{formatDateTime(session.expiresAt)}</td>
                      <td className="px-3 py-2">
                        <button
                          type="button"
                          className={ui.dangerButton}
                          onClick={() => setSessionToRevoke(session)}
                          aria-label={`${t("إنهاء الجلسة")} ${session.admin.username}`}
                        >
                          <TrashIcon className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="حذف المشرف"
        message={deleteTarget ? `هل أنت متأكد من حذف المشرف ${deleteTarget.username}؟` : ""}
        confirmLabel="حذف"
        loading={deleting}
        onConfirm={() => void removeAdmin()}
        onCancel={() => setDeleteTarget(null)}
      />
      <ConfirmDialog
        open={Boolean(sessionToRevoke)}
        title="إنهاء الجلسة"
        message={sessionToRevoke ? `هل أنت متأكد من إنهاء جلسة ${sessionToRevoke.admin.username}؟` : ""}
        confirmLabel="إنهاء الجلسة"
        loading={revoking}
        onConfirm={() => void revokeSession()}
        onCancel={() => setSessionToRevoke(null)}
      />
    </div>
  );
}
