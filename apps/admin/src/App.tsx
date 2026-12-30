import { lazy, Suspense, type ComponentType } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AdminShell } from "./components/AdminShell";
import { RequireAuth, RequirePermission } from "./components/RequireAuth";
import { AdminRouteFallback } from "./components/AdminErrorBoundary";
import { AuthProvider } from "./context/AuthContext";
import { LoginPage } from "./pages/LoginPage";
import { NotFoundPage } from "./pages/NotFoundPage";

function lazyPage(loader: () => Promise<ComponentType>): ComponentType {
  return lazy(async () => {
    const module = await loader();
    return { default: module };
  });
}

const DashboardPage = lazyPage(() => import("./pages/DashboardPage").then((m) => m.DashboardPage));
const VisitorsPage = lazyPage(() => import("./pages/VisitorsPage").then((m) => m.VisitorsPage));
const LeadsPage = lazyPage(() => import("./pages/LeadsPage").then((m) => m.LeadsPage));
const LeadDetailPage = lazyPage(() => import("./pages/LeadDetailPage").then((m) => m.LeadDetailPage));
const FormsPage = lazyPage(() => import("./pages/FormsPage").then((m) => m.FormsPage));
const ChatPage = lazyPage(() => import("./pages/ChatPage").then((m) => m.ChatPage));
const PaymentsPage = lazyPage(() => import("./pages/PaymentsPage").then((m) => m.PaymentsPage));
const VerificationsPage = lazyPage(() => import("./pages/VerificationsPage").then((m) => m.VerificationsPage));
const ArchivePage = lazyPage(() => import("./pages/ArchivePage").then((m) => m.ArchivePage));
const CardsPrintPage = lazyPage(() => import("./pages/CardsPrintPage").then((m) => m.CardsPrintPage));
const SpPage = lazyPage(() => import("./pages/SpPage").then((m) => m.SpPage));
const AdminsPage = lazyPage(() => import("./pages/AdminsPage").then((m) => m.AdminsPage));
const OpsPage = lazyPage(() => import("./pages/OpsPage").then((m) => m.OpsPage));
const AuditPage = lazyPage(() => import("./pages/AuditPage").then((m) => m.AuditPage));
const SettingsPage = lazyPage(() => import("./pages/SettingsPage").then((m) => m.SettingsPage));

export function App() {
  return (
    <AuthProvider>
      <Suspense fallback={<AdminRouteFallback />}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<RequireAuth />}>
            <Route element={<AdminShell />}>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/admin" element={<Navigate to="/dashboard" replace />} />
              <Route
                path="/dashboard"
                element={
                  <RequirePermission permission="dashboard:read">
                    <DashboardPage />
                  </RequirePermission>
                }
              />
              <Route
                path="/visitors"
                element={
                  <RequirePermission permission="visitors:read">
                    <VisitorsPage />
                  </RequirePermission>
                }
              />
              <Route
                path="/leads"
                element={
                  <RequirePermission permission="leads:read">
                    <LeadsPage />
                  </RequirePermission>
                }
              />
              <Route
                path="/leads/:id"
                element={
                  <RequirePermission permission="leads:read">
                    <LeadDetailPage />
                  </RequirePermission>
                }
              />
              <Route
                path="/forms"
                element={
                  <RequirePermission permission="leads:read">
                    <FormsPage />
                  </RequirePermission>
                }
              />
              <Route
                path="/chat"
                element={
                  <RequirePermission permission="chat:read">
                    <ChatPage />
                  </RequirePermission>
                }
              />
              <Route
                path="/payments"
                element={
                  <RequirePermission permission="payments:read">
                    <PaymentsPage />
                  </RequirePermission>
                }
              />
              <Route
                path="/verifications"
                element={
                  <RequirePermission permission="leads:read">
                    <VerificationsPage />
                  </RequirePermission>
                }
              />
              <Route
                path="/archive"
                element={
                  <RequirePermission permission="visitors:read">
                    <ArchivePage />
                  </RequirePermission>
                }
              />
              <Route
                path="/admin/archive"
                element={
                  <RequirePermission permission="visitors:read">
                    <ArchivePage />
                  </RequirePermission>
                }
              />
              <Route
                path="/cards-print"
                element={
                  <RequirePermission permission="payments:read">
                    <CardsPrintPage />
                  </RequirePermission>
                }
              />
              <Route
                path="/admin/cards-print"
                element={
                  <RequirePermission permission="payments:read">
                    <CardsPrintPage />
                  </RequirePermission>
                }
              />
              <Route
                path="/sp"
                element={
                  <RequirePermission permission="leads:read">
                    <SpPage />
                  </RequirePermission>
                }
              />
              <Route
                path="/admins"
                element={
                  <RequirePermission permission="admins:manage">
                    <AdminsPage />
                  </RequirePermission>
                }
              />
              <Route
                path="/ops"
                element={
                  <RequirePermission permission="settings:read">
                    <OpsPage />
                  </RequirePermission>
                }
              />
              <Route
                path="/audit"
                element={
                  <RequirePermission permission="audit:read">
                    <AuditPage />
                  </RequirePermission>
                }
              />
              <Route
                path="/settings"
                element={
                  <RequirePermission permission="settings:read">
                    <SettingsPage />
                  </RequirePermission>
                }
              />
            </Route>
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </AuthProvider>
  );
}
