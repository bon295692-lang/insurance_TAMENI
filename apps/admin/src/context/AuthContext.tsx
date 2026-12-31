import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { AdminLoginInput, AdminProfile } from "@insurance/contracts";
import { useLocation } from "react-router-dom";
import { io, type Socket } from "socket.io-client";
import { API_URL, apiFetch, apiFetchReference } from "../lib/api";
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
  socket: Socket | null;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const initialPathRef = useRef(location.pathname);
  const [admin, setAdmin] = useState<AdminProfile | null>(null);
  const [csrfToken, setCsrfToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [socket, setSocket] = useState<Socket | null>(null);
  const refreshInFlight = useRef<Promise<boolean> | null>(null);

  const verifyReferenceSession = useCallback(async (): Promise<boolean> => {
    const token = readAdminToken();
    if (!token) return false;
    try {
      const data = await apiFetchReference<{
        valid?: boolean;
        username?: string;
        role?: string;
        csrfToken?: string;
        admin?: AdminProfile;
      }>("/verify-session", { suppressAuthEvent: true });
      if (!data?.valid) return false;
      const role = data.role === "moderator" ? "OPS_MANAGER" : "SUPERADMIN";
      setAdmin(
        data.admin ??
          ({
            id: data.username ?? "admin",
            username: data.username ?? "admin",
            role
          } as AdminProfile)
      );
      if (data.csrfToken) setCsrfToken(data.csrfToken);
      setSessionExpired(false);
      return true;
    } catch {
      return false;
    }
  }, []);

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
    verifyReferenceSession()
      .then((valid) => {
        if (!active || valid) return valid;
        return apiFetch<{ admin: AdminProfile; csrfToken: string }>("/admin/me", { suppressAuthEvent: true }).then(
          (data) => {
            if (!active) return true;
            setAdmin(data.admin);
            setCsrfToken(data.csrfToken);
            if (!readAdminToken()) writeAdminToken(data.csrfToken);
            return true;
          }
        );
      })
      .catch(() => {
        if (!active) return false;
        setAdmin(null);
        setCsrfToken(null);
        writeAdminToken(null);
        return false;
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [verifyReferenceSession]);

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
    const data = await apiFetchReference<{
      admin?: AdminProfile;
      csrfToken: string;
      token?: string;
      username?: string;
      role?: string;
    }>("/login", {
      method: "POST",
      body: JSON.stringify({ username: input.username, password: input.password }),
      suppressAuthEvent: true
    });
    if (!data?.token) throw new Error("بيانات الدخول غير صحيحة");
    const role = data.role === "moderator" ? "OPS_MANAGER" : "SUPERADMIN";
    setAdmin(
      data.admin ??
        ({
          id: data.username ?? input.username,
          username: data.username ?? input.username,
          role
        } as AdminProfile)
    );
    if (data.csrfToken) setCsrfToken(data.csrfToken);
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

  useEffect(() => {
    if (!admin || typeof window === "undefined") {
      setSocket(null);
      return;
    }
    const token = readAdminToken();
    if (!token) {
      setSocket(null);
      return;
    }
    const baseUrl = (API_URL || window.location.origin).replace(/\/+$/, "");
    const next = io(baseUrl, {
      path: "/socket.io",
      transports: ["polling", "websocket"],
      tryAllTransports: true,
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1_000,
      reconnectionDelayMax: 5_000,
      timeout: 20_000,
      withCredentials: true,
      auth: (callback) => callback({ adminToken: readAdminToken() ?? token })
    });
    const dispatch = (event: string, payload: unknown) => {
      window.dispatchEvent(new CustomEvent("admin:socket:event", { detail: { event, payload } }));
    };
    next.on("connect", () => {
      dispatch("connect", { id: next.id, recovered: next.recovered });
      const userId = admin.id || `admin-${Date.now()}`;
      next.emit("user:join", {
        userId,
        userName: admin.username || "Admin",
        userType: "admin",
        userInfo: {}
      });
      next.emit("admin:getSiteSettings");
      next.emit("admin:getUpdates");
      next.emit("admin:getConnectedUsers");
      next.emit("admin:getPreferences", { adminId: admin.id });
      next.emit("admin:getUsersWithSubmissions", { limit: 1_000, offset: 0 });
    });
    next.on("connect_error", (error: Error) => {
      dispatch("connect_error", { message: error.message });
    });
    next.on("disconnect", (reason: string) => {
      dispatch("disconnect", { reason });
    });
    next.on("admin:auth:error", (payload: { error?: string; reason?: string }) => {
      dispatch("admin:auth:error", payload);
      if (
        payload?.reason === "password_changed" ||
        payload?.reason === "invalid_token" ||
        payload?.reason === "token_expired" ||
        payload?.error === "unauthorized"
      ) {
        writeAdminToken(null);
        setAdmin(null);
        setCsrfToken(null);
        setSessionExpired(true);
        window.dispatchEvent(new Event("admin:unauthorized"));
      }
    });
    next.onAny((event: string, ...args: unknown[]) => {
      const payload = args.length > 1 ? args : args[0];
      if (event === "csrf:token" && payload && typeof payload === "object") {
        const nextToken = (payload as { token?: unknown }).token;
        if (typeof nextToken === "string" && nextToken) setCsrfToken(nextToken);
      }
      dispatch(event, payload);
    });
    setSocket(next);
    return () => {
      next.removeAllListeners();
      next.disconnect();
      setSocket(null);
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
      refreshSession,
      socket
    }),
    [admin, csrfToken, loading, sessionExpired, permissions, can, login, logout, refreshSession, socket]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
