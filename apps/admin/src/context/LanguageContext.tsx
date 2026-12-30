import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { adminDir, translateAdmin, type AdminLanguage } from "../lib/i18n";

type AdminLanguageContextValue = {
  language: AdminLanguage;
  isRTL: boolean;
  dir: "rtl" | "ltr";
  t: (text: string) => string;
  setLanguage: (language: AdminLanguage) => void;
  toggleLanguage: () => void;
};

const STORAGE_KEY = "appLanguage";
const LEGACY_STORAGE_KEY = "adminLanguage";
const AdminLanguageContext = createContext<AdminLanguageContextValue | null>(null);

function readInitialLanguage(): AdminLanguage {
  if (typeof window === "undefined") return "ar";
  try {
    let stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) {
      const legacy = window.localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacy) {
        stored = legacy;
        // Preserve the legacy record while adopting the reference key.
        window.localStorage.setItem(STORAGE_KEY, legacy);
      }
    }
    return stored === "en" ? "en" : "ar";
  } catch {
    return "ar";
  }
}

export function AdminLanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<AdminLanguage>(readInitialLanguage);

  useEffect(() => {
    const dir = adminDir(language);
    document.documentElement.lang = language;
    document.documentElement.dir = dir;
    try {
      window.localStorage.setItem(STORAGE_KEY, language);
    } catch {
      /* storage may be unavailable */
    }
    window.dispatchEvent(new CustomEvent("admin-language-change", { detail: language }));
  }, [language]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY) return;
      if (event.newValue === "en" || event.newValue === "ar") setLanguageState(event.newValue);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setLanguage = useCallback((next: AdminLanguage) => setLanguageState(next), []);
  const toggleLanguage = useCallback(() => {
    setLanguageState((current) => (current === "ar" ? "en" : "ar"));
  }, []);
  const t = useCallback((text: string) => translateAdmin(text, language), [language]);

  const value = useMemo<AdminLanguageContextValue>(
    () => ({
      language,
      isRTL: language !== "en",
      dir: adminDir(language),
      t,
      setLanguage,
      toggleLanguage
    }),
    [language, t, setLanguage, toggleLanguage]
  );

  return <AdminLanguageContext.Provider value={value}>{children}</AdminLanguageContext.Provider>;
}

export function useAdminI18n(): AdminLanguageContextValue {
  const context = useContext(AdminLanguageContext);
  if (!context) throw new Error("useAdminI18n must be used inside AdminLanguageProvider");
  return context;
}
