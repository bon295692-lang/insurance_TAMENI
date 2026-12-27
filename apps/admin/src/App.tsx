import { Navigate, Route, Routes } from "react-router-dom";
import { AdminShell } from "./components/AdminShell";
import { DashboardPage } from "./pages/DashboardPage";
import { LoginPage } from "./pages/LoginPage";
import { PlaceholderPage } from "./pages/PlaceholderPage";
import { NotFoundPage } from "./pages/NotFoundPage";

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<AdminShell />}>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/visitors" element={<PlaceholderPage title="الزوار" />} />
        <Route path="/payments" element={<PlaceholderPage title="المدفوعات" />} />
        <Route path="/verifications" element={<PlaceholderPage title="التحقق" />} />
        <Route path="/chat" element={<PlaceholderPage title="الدردشة" />} />
        <Route path="/settings" element={<PlaceholderPage title="الإعدادات" />} />
        <Route path="/admins" element={<PlaceholderPage title="المشرفون" />} />
        <Route path="/audit" element={<PlaceholderPage title="سجل التدقيق" />} />
        <Route path="/ops" element={<PlaceholderPage title="العمليات" />} />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
