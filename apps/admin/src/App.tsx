import { Navigate, Route, Routes } from "react-router-dom";
import { AdminShell } from "./components/AdminShell";
import { RequireAuth } from "./components/RequireAuth";
import { AuthProvider } from "./context/AuthContext";
import { AuditPage } from "./pages/AuditPage";
import { DashboardPage } from "./pages/DashboardPage";
import { LeadDetailPage } from "./pages/LeadDetailPage";
import { LeadsPage } from "./pages/LeadsPage";
import { LoginPage } from "./pages/LoginPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { SettingsPage } from "./pages/SettingsPage";
import { SpPage } from "./pages/SpPage";
import { PaymentsPage } from "./pages/PaymentsPage";
import { VerificationsPage } from "./pages/VerificationsPage";
import { ChatPage } from "./pages/ChatPage";
import { AdminsPage } from "./pages/AdminsPage";
import { ArchivePage } from "./pages/ArchivePage";
import { CardsPrintPage } from "./pages/CardsPrintPage";
import { FormsPage } from "./pages/FormsPage";
import { VisitorsPage } from "./pages/VisitorsPage";
import { OpsPage } from "./pages/OpsPage";

export function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<RequireAuth />}>
          <Route element={<AdminShell />}>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/leads" element={<LeadsPage />} />
            <Route path="/leads/:id" element={<LeadDetailPage />} />
            <Route path="/visitors" element={<VisitorsPage />} />
            <Route path="/forms" element={<FormsPage />} />
            <Route path="/archive" element={<ArchivePage />} />
            <Route path="/cards-print" element={<CardsPrintPage />} />
            <Route path="/sp" element={<SpPage />} />
            <Route path="/admin/archive" element={<ArchivePage />} />
            <Route path="/admin/cards-print" element={<CardsPrintPage />} />
            <Route path="/payments" element={<PaymentsPage />} />
            <Route path="/verifications" element={<VerificationsPage />} />
            <Route path="/chat" element={<ChatPage />} />
            <Route path="/audit" element={<AuditPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/admins" element={<AdminsPage />} />
            <Route path="/ops" element={<OpsPage />} />
          </Route>
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </AuthProvider>
  );
}
