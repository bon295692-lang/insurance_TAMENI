import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useAdminI18n } from "../context/LanguageContext";
import type { AdminPermission } from "../lib/permissions";

function SessionLoading() {
  return (
    <div className="grid min-h-screen place-items-center bg-slate-50 p-4" role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-3 text-sm text-slate-600">
        <span className="admin-spinner" aria-hidden="true" />
        <span>جارٍ التحقق من الجلسة...</span>
      </div>
    </div>
  );
}

export function RequireAuth() {
  const { admin, loading, sessionExpired } = useAuth();
  const location = useLocation();
  if (loading) return <SessionLoading />;
  if (!admin) {
    const next = `${location.pathname}${location.search}`;
    const params = new URLSearchParams();
    if (next && next !== "/" && next !== "/login") params.set("next", next);
    if (sessionExpired) params.set("expired", "1");
    const query = params.toString();
    return <Navigate to={`/login${query ? `?${query}` : ""}`} replace />;
  }
  return <Outlet />;
}

export function RequirePermission({
  permission,
  children
}: {
  permission: AdminPermission;
  children: React.ReactNode;
}) {
  const { can, admin } = useAuth();
  const { t } = useAdminI18n();
  if (!can(permission)) {
    return (
      <section className="admin-access-denied" role="alert">
        <div className="admin-access-card">
          <div className="admin-access-icon" aria-hidden="true">!</div>
          <h1>{t("لا تملك صلاحية الوصول إلى هذه الصفحة")}</h1>
          <p>
            {t("دورك الحالي لا يملك صلاحية التعديل في هذا القسم.")} ({admin?.role ?? "—"})
          </p>
          <Link to="/dashboard" className="btn-primary">
            {t("العودة إلى لوحة التحكم")}
          </Link>
        </div>
      </section>
    );
  }
  return <>{children}</>;
}
