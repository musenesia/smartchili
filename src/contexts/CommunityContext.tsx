import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useMemo,
  useCallback,
} from "react";
import { useAuth } from "./AuthContext";
import { useAppConfig } from "./AppConfigContext";
import {
  ensureInitialPestReportsSeed,
  loadPestReports,
  savePestReport,
  deletePestReport,
  toggleVerifyPestReport,
  restoreDefaultPestReports,
} from "../services/localStore";
import {
  createPestReportInFirestore,
  deletePestReportInFirestore,
  subscribeCommunityPestReports,
  verifyPestReportInFirestore,
} from "../services/pestAlertSync";
import { hasPermission } from "../services/rbac";
import type { RegionalPestReport } from "../types";

export interface CommunityContextValue {
  pestReports: RegionalPestReport[];
  addPestReport: (report: RegionalPestReport) => void;
  deletePestReport: (id: string) => void;
  toggleVerifyReport: (id: string, verified: boolean) => void;
  restoreDefaults: () => number;
  setPestReportsState: React.Dispatch<React.SetStateAction<RegionalPestReport[]>>;
}

const CommunityContext = createContext<CommunityContextValue | null>(null);

export function CommunityProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { language, effectiveOffline } = useAppConfig();

  const [localPestReports, setLocalPestReports] = useState<RegionalPestReport[]>(
    () => {
      ensureInitialPestReportsSeed();
      return loadPestReports();
    }
  );
  const [cloudPestReports, setCloudPestReports] = useState<RegionalPestReport[]>([]);

  useEffect(() => {
    if (!user || user.authSource !== "firebase") {
      setCloudPestReports([]);
      return;
    }
    const unsub = subscribeCommunityPestReports((remoteItems) => {
      setCloudPestReports(remoteItems);
    });
    return () => {
      unsub();
    };
  }, [user]);

  const mergedPestReports = useMemo(() => {
    if (cloudPestReports.length === 0) return localPestReports;
    const byId = new Map<string, RegionalPestReport>();
    for (const item of localPestReports) byId.set(item.id, item);
    for (const item of cloudPestReports) byId.set(item.id, item);
    return Array.from(byId.values());
  }, [localPestReports, cloudPestReports]);

  const addPestReport = useCallback(
    (report: RegionalPestReport) => {
      if (!hasPermission(user, "alerts:report")) return;
      setLocalPestReports(savePestReport(report));
      if (user && user.authSource === "firebase" && !effectiveOffline) {
        createPestReportInFirestore(report, user.uid).catch(() => {
          // Handled via offline-first or firestore error handler
        });
      }
    },
    [user, effectiveOffline]
  );

  const deleteReport = useCallback(
    (id: string) => {
      const existing = mergedPestReports.find((r) => r.id === id);
      const canDeleteOwn =
        hasPermission(user, "plantings:delete") &&
        (!existing?.ownerUid || existing.ownerUid === user?.uid);
      if (!hasPermission(user, "alerts:delete_any") && !canDeleteOwn) return;

      setLocalPestReports(deletePestReport(id));
      if (user && user.authSource === "firebase" && !effectiveOffline) {
        deletePestReportInFirestore(id).catch(() => {
          // Safely ignored if offline or local-only seed report
        });
      }
    },
    [user, effectiveOffline, mergedPestReports]
  );

  const toggleVerifyReport = useCallback(
    (id: string, verified: boolean) => {
      if (!hasPermission(user, "alerts:verify")) return;
      setLocalPestReports(toggleVerifyPestReport(id, verified));
      if (user && user.authSource === "firebase" && !effectiveOffline) {
        verifyPestReportInFirestore(id, verified).catch(() => {
          // Safely ignored
        });
      }
    },
    [user, effectiveOffline]
  );

  const restoreDefaults = useCallback(() => {
    if (!hasPermission(user, "settings:manage_workspace")) return 0;
    const next = restoreDefaultPestReports(language);
    setLocalPestReports(next);
    return next.length;
  }, [user, language]);

  const value = useMemo<CommunityContextValue>(
    () => ({
      pestReports: mergedPestReports,
      addPestReport,
      deletePestReport: deleteReport,
      toggleVerifyReport,
      restoreDefaults,
      setPestReportsState: setLocalPestReports,
    }),
    [
      mergedPestReports,
      addPestReport,
      deleteReport,
      toggleVerifyReport,
      restoreDefaults,
    ]
  );

  return (
    <CommunityContext.Provider value={value}>
      {children}
    </CommunityContext.Provider>
  );
}

export function useCommunity(): CommunityContextValue {
  const ctx = useContext(CommunityContext);
  if (!ctx) {
    throw new Error("useCommunity must be used within CommunityProvider");
  }
  return ctx;
}

