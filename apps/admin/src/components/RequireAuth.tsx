import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export function RequireAuth() {
  const { admin, loading } = useAuth();
  if (loading) {
    return <div className="grid min-h-screen place-items-center text-sm text-slate-500">جارٍ التحقق من الجلسة...</div>;
  }
  if (!admin) return <Navigate to="/login" replace />;
  return <Outlet />;
}
