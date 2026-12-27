import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { AdminLoginInput, AdminProfile } from "@insurance/contracts";
import { apiFetch } from "../lib/api";

type AuthContextValue = {
  admin: AdminProfile | null;
  csrfToken: string | null;
  loading: boolean;
  login: (input: AdminLoginInput) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<AdminProfile | null>(null);
  const [csrfToken, setCsrfToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiFetch<{ admin: AdminProfile; csrfToken: string }>("/admin/me")
      .then((data) => {
        if (!active) return;
        setAdmin(data.admin);
        setCsrfToken(data.csrfToken);
      })
      .catch(() => {
        if (!active) return;
        setAdmin(null);
        setCsrfToken(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (input: AdminLoginInput) => {
    const data = await apiFetch<{ admin: AdminProfile; csrfToken: string }>("/admin/auth/login", {
      method: "POST",
      body: JSON.stringify(input)
    });
    setAdmin(data.admin);
    setCsrfToken(data.csrfToken);
  }, []);

  const logout = useCallback(async () => {
    try {
      if (csrfToken) {
        await apiFetch("/admin/auth/logout", { method: "POST", csrfToken });
      }
    } finally {
      setAdmin(null);
      setCsrfToken(null);
    }
  }, [csrfToken]);

  const value = useMemo(
    () => ({ admin, csrfToken, loading, login, logout }),
    [admin, csrfToken, loading, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
