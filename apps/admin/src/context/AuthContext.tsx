import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { AdminLoginInput, AdminProfile } from "@insurance/contracts";
import { useLocation } from "react-router-dom";
import { apiFetch } from "../lib/api";
import { isLoginPath } from "../lib/authRoute";
import {
  ADMIN_STORAGE_KEYS,
  migrateAdminLegacyStorage,
  readAdminToken,
  writeAdminToken
} from "../lib/adminStorage";
import { hasPermission, permissionsFor, type AdminPermission } from "../lib/permissions";

type AuthContextValue = {
  admin: AdminProfile | null;
  csrfToken: string | null;
  loading: boolean;
  sessionExpired: boolean;
  permissions: readonly AdminPermission[];
  can: (permission: AdminPermission) => boolean;
  login: (input: AdminLoginInput) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<boolean>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const initialPathRef = useRef(location.pathname);
  const [admin, setAdmin] = useState<AdminProfile | null>(null);
  const [csrfToken, setCsrfToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);
  const refreshInFlight = useRef<Promise<boolean> | null>(null);

  const refreshSession = useCallback(async (): Promise<boolean> => {
    if (
      typeof window !== "undefined" &&
      isLoginPath(window.location.pathname) &&
      !readAdminToken()
    ) {
      return false;
    }
    if (refreshInFlight.current) return refreshInFlight.current;
    const promise = apiFetch<{ admin: AdminProfile; csrfToken: string }>("/admin/me", {
      suppressAuthEvent: true
    })
      .then((data) => {
        setAdmin(data.admin);
        setCsrfToken(data.csrfToken);
        if (!readAdminToken()) writeAdminToken(data.csrfToken);
        setSessionExpired(false);
        return true;
      })
      .catch(() => {
        writeAdminToken(null);
        return false;
      })
      .finally(() => {
        refreshInFlight.current = null;
      });
    refreshInFlight.current = promise;
    return promise;
  }, []);

  useEffect(() => {
    migrateAdminLegacyStorage();
    let active = true;
    // A visitor who opens /login without a stored session must not trigger a
    // guaranteed 401 from /admin/me. Only check existing sessions (indicated by
    // the CSRF token mirror written at login) so logged-in users reopening
    // /login still redirect to the dashboard.
    if (isLoginPath(initialPathRef.current) && !readAdminToken()) {
      setLoading(false);
      return () => {
        active = false;
      };
    }
    apiFetch<{ admin: AdminProfile; csrfToken: string }>("/admin/me", { suppressAuthEvent: true })
      .then((data) => {
        if (!active) return;
        setAdmin(data.admin);
        setCsrfToken(data.csrfToken);
        if (!readAdminToken()) writeAdminToken(data.csrfToken);
      })
      .catch(() => {
        if (!active) return;
        setAdmin(null);
        setCsrfToken(null);
        writeAdminToken(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onUnauthorized = () => {
      setAdmin(null);
      setCsrfToken(null);
      writeAdminToken(null);
      setLoading(false);
      setSessionExpired(
        typeof window !== "undefined" ? !isLoginPath(window.location.pathname) : true
      );
    };
    const onCsrfInvalid = () => {
      void refreshSession().then((ok) => {
        if (!ok) onUnauthorized();
      });
    };
    window.addEventListener("admin:unauthorized", onUnauthorized);
    window.addEventListener("admin:csrf-invalid", onCsrfInvalid);
    return () => {
      window.removeEventListener("admin:unauthorized", onUnauthorized);
      window.removeEventListener("admin:csrf-invalid", onCsrfInvalid);
    };
  }, [refreshSession]);

  const login = useCallback(async (input: AdminLoginInput) => {
    const data = await apiFetch<{ admin: AdminProfile; csrfToken: string; token?: string }>("/admin/auth/login", {
      method: "POST",
      body: JSON.stringify(input),
      suppressAuthEvent: true
    });
    setAdmin(data.admin);
    setCsrfToken(data.csrfToken);
    if (data.token) writeAdminToken(data.token);
    else writeAdminToken(data.csrfToken);
    setSessionExpired(false);
  }, []);

  const logout = useCallback(async () => {
    try {
      if (csrfToken) {
        await apiFetch("/admin/auth/logout", { method: "POST", csrfToken, suppressAuthEvent: true });
      }
    } catch {
      /* Clearing local state is still safe when the server session already expired. */
    } finally {
      setAdmin(null);
      setCsrfToken(null);
      writeAdminToken(null);
      setSessionExpired(false);
    }
  }, [csrfToken]);

  useEffect(() => {
    const syncToken = () => {
      if (!admin) return;
      if (!readAdminToken()) {
        setAdmin(null);
        setCsrfToken(null);
      }
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === ADMIN_STORAGE_KEYS.adminToken) syncToken();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", syncToken);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", syncToken);
    };
  }, [admin]);

  const permissions = useMemo(() => permissionsFor(admin?.role), [admin?.role]);
  const can = useCallback(
    (permission: AdminPermission) => hasPermission(admin?.role, permission),
    [admin?.role]
  );

  const value = useMemo(
    () => ({
      admin,
      csrfToken,
      loading,
      sessionExpired,
      permissions,
      can,
      login,
      logout,
      refreshSession
    }),
    [admin, csrfToken, loading, sessionExpired, permissions, can, login, logout, refreshSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
