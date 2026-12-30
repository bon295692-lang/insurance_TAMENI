import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { AdminLoginInput, AdminProfile } from "@insurance/contracts";
import { apiFetch } from "../lib/api";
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
  const [admin, setAdmin] = useState<AdminProfile | null>(null);
  const [csrfToken, setCsrfToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);
  const refreshInFlight = useRef<Promise<boolean> | null>(null);

  const refreshSession = useCallback(async (): Promise<boolean> => {
    if (refreshInFlight.current) return refreshInFlight.current;
    const promise = apiFetch<{ admin: AdminProfile; csrfToken: string }>("/admin/me", {
      suppressAuthEvent: true
    })
      .then((data) => {
        setAdmin(data.admin);
        setCsrfToken(data.csrfToken);
        writeAdminToken(data.csrfToken);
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
    apiFetch<{ admin: AdminProfile; csrfToken: string }>("/admin/me", { suppressAuthEvent: true })
      .then((data) => {
        if (!active) return;
        setAdmin(data.admin);
        setCsrfToken(data.csrfToken);
        writeAdminToken(data.csrfToken);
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
      setSessionExpired(true);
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
    const data = await apiFetch<{ admin: AdminProfile; csrfToken: string }>("/admin/auth/login", {
      method: "POST",
      body: JSON.stringify(input),
      suppressAuthEvent: true
    });
    setAdmin(data.admin);
    setCsrfToken(data.csrfToken);
    writeAdminToken(data.csrfToken);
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
