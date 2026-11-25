import React, { createContext, useContext, useEffect, useState, useMemo, useCallback } from "react";
import {
  loadLanguage,
  loadThemeMode,
  loadSimulateOffline,
  saveLanguage,
  saveThemeMode,
  saveSimulateOffline,
} from "../services/localStore";
import { detectDeviceCapability } from "../services/hybridAi";
import type { AppLanguage, ThemeMode } from "../types";

export interface AppConfigContextValue {
  language: AppLanguage;
  theme: ThemeMode;
  browserOnline: boolean;
  simulateOffline: boolean;
  effectiveOffline: boolean;
  nanoStatusLabel: string;
  gmpQuotaExceeded: boolean;
  setLanguage: (lang: AppLanguage) => void;
  setTheme: (theme: ThemeMode) => void;
  setSimulateOffline: (val: boolean) => void;
}

const AppConfigContext = createContext<AppConfigContextValue | null>(null);

export function AppConfigProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<AppLanguage>(() => loadLanguage());
  const [theme, setThemeState] = useState<ThemeMode>(() => loadThemeMode());
  const [browserOnline, setBrowserOnline] = useState<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [simulateOffline, setSimulateOfflineState] = useState<boolean>(() =>
    loadSimulateOffline()
  );
  const [nanoStatusLabel, setNanoStatusLabel] = useState<string>(() =>
    loadLanguage() === "en"
      ? "Checking on-device AI capability..."
      : "Memeriksa kemampuan AI perangkat..."
  );
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.style.colorScheme = theme;
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = language;
    let active = true;
    detectDeviceCapability(language).then((info) => {
      if (active) setNanoStatusLabel(info.nanoStatusLabel);
    });
    return () => {
      active = false;
    };
  }, [language]);

  useEffect(() => {
    const handleOnline = () => setBrowserOnline(true);
    const handleOffline = () => setBrowserOnline(false);
    const handleQuotaExceeded = () => setGmpQuotaExceeded(true);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("gmp-quota-exceeded", handleQuotaExceeded);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("gmp-quota-exceeded", handleQuotaExceeded);
    };
  }, []);

  const setLanguage = useCallback((lang: AppLanguage) => {
    setLanguageState(lang);
    saveLanguage(lang);
  }, []);

  const setTheme = useCallback((nextTheme: ThemeMode) => {
    setThemeState(nextTheme);
    saveThemeMode(nextTheme);
  }, []);

  const setSimulateOffline = useCallback((val: boolean) => {
    setSimulateOfflineState(val);
    saveSimulateOffline(val);
  }, []);

  const effectiveOffline = !browserOnline || simulateOffline;

  const value = useMemo<AppConfigContextValue>(
    () => ({
      language,
      theme,
      browserOnline,
      simulateOffline,
      effectiveOffline,
      nanoStatusLabel,
      gmpQuotaExceeded,
      setLanguage,
      setTheme,
      setSimulateOffline,
    }),
    [
      language,
      theme,
      browserOnline,
      simulateOffline,
      effectiveOffline,
      nanoStatusLabel,
      gmpQuotaExceeded,
      setLanguage,
      setTheme,
      setSimulateOffline,
    ]
  );

  return (
    <AppConfigContext.Provider value={value}>
      {children}
    </AppConfigContext.Provider>
  );
}

export function useAppConfig(): AppConfigContextValue {
  const ctx = useContext(AppConfigContext);
  if (!ctx) {
    throw new Error("useAppConfig must be used within AppConfigProvider");
  }
  return ctx;
}

