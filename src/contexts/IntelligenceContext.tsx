import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useMemo,
} from "react";
import { useAuth } from "./AuthContext";
import {
  loadScanHistory,
  saveScanRecord,
  updateScanRecord,
  loadMarketQaHistory,
  saveMarketQaItem,
  loadInferenceLogs,
  appendInferenceLog,
  loadBenchmarkRows,
  saveBenchmarkRows,
  loadPilotFeedback,
  savePilotFeedback,
  clearScanAndMarketHistory,
} from "../services/localStore";
import { hasPermission } from "../services/rbac";
import type {
  BenchmarkRunRow,
  InferenceLogEntry,
  MarketQaItem,
  PilotFeedbackEntry,
  PlantScanRecord,
} from "../types";

export interface IntelligenceContextValue {
  scanHistory: PlantScanRecord[];
  qaHistory: MarketQaItem[];
  inferenceLogs: InferenceLogEntry[];
  benchmarkRows: BenchmarkRunRow[];
  pilotFeedback: PilotFeedbackEntry[];
  saveScan: (record: PlantScanRecord) => void;
  updateScan: (record: PlantScanRecord) => void;
  saveQa: (item: MarketQaItem) => void;
  logInference: (entry: InferenceLogEntry) => void;
  saveBenchmark: (rows: BenchmarkRunRow[]) => void;
  saveFeedback: (entry: PilotFeedbackEntry) => void;
  clearScanAndQaData: () => void;
  setScanHistoryState: React.Dispatch<React.SetStateAction<PlantScanRecord[]>>;
  setQaHistoryState: React.Dispatch<React.SetStateAction<MarketQaItem[]>>;
  setInferenceLogsState: React.Dispatch<React.SetStateAction<InferenceLogEntry[]>>;
  setBenchmarkRowsState: React.Dispatch<React.SetStateAction<BenchmarkRunRow[]>>;
  setPilotFeedbackState: React.Dispatch<React.SetStateAction<PilotFeedbackEntry[]>>;
}

const IntelligenceContext = createContext<IntelligenceContextValue | null>(null);

export function IntelligenceProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();

  const [scanHistory, setScanHistory] = useState<PlantScanRecord[]>(() =>
    loadScanHistory()
  );
  const [qaHistory, setQaHistory] = useState<MarketQaItem[]>(() =>
    loadMarketQaHistory()
  );
  const [inferenceLogs, setInferenceLogs] = useState<InferenceLogEntry[]>(() =>
    loadInferenceLogs()
  );
  const [benchmarkRows, setBenchmarkRows] = useState<BenchmarkRunRow[]>(() =>
    loadBenchmarkRows()
  );
  const [pilotFeedback, setPilotFeedback] = useState<PilotFeedbackEntry[]>(() =>
    loadPilotFeedback()
  );

  const saveScan = useCallback(
    (record: PlantScanRecord) => {
      if (!hasPermission(user, "doctor:diagnose")) return;
      setScanHistory(saveScanRecord(record));
    },
    [user]
  );

  const updateScan = useCallback(
    (record: PlantScanRecord) => {
      if (!hasPermission(user, "doctor:diagnose")) return;
      setScanHistory(updateScanRecord(record));
    },
    [user]
  );

  const saveQa = useCallback(
    (item: MarketQaItem) => {
      if (!hasPermission(user, "market:ask_cloud")) return;
      setQaHistory(saveMarketQaItem(item));
    },
    [user]
  );

  const logInference = useCallback(
    (entry: InferenceLogEntry) => {
      if (
        !hasPermission(user, "doctor:diagnose") &&
        !hasPermission(user, "market:ask_cloud") &&
        !hasPermission(user, "insights:run") &&
        !hasPermission(user, "pilot:run_benchmark")
      ) {
        return;
      }
      setInferenceLogs(appendInferenceLog(entry));
    },
    [user]
  );

  const saveBenchmark = useCallback(
    (rows: BenchmarkRunRow[]) => {
      if (!hasPermission(user, "pilot:run_benchmark")) return;
      setBenchmarkRows(rows);
      saveBenchmarkRows(rows);
    },
    [user]
  );

  const saveFeedback = useCallback(
    (entry: PilotFeedbackEntry) => {
      if (!hasPermission(user, "pilot:submit_feedback")) return;
      setPilotFeedback(savePilotFeedback(entry));
    },
    [user]
  );

  const clearScanAndQaData = useCallback(() => {
    if (!hasPermission(user, "settings:manage_workspace")) return;
    clearScanAndMarketHistory();
    setScanHistory([]);
    setQaHistory([]);
    setInferenceLogs([]);
  }, [user]);

  const value = useMemo<IntelligenceContextValue>(
    () => ({
      scanHistory,
      qaHistory,
      inferenceLogs,
      benchmarkRows,
      pilotFeedback,
      saveScan,
      updateScan,
      saveQa,
      logInference,
      saveBenchmark,
      saveFeedback,
      clearScanAndQaData,
      setScanHistoryState: setScanHistory,
      setQaHistoryState: setQaHistory,
      setInferenceLogsState: setInferenceLogs,
      setBenchmarkRowsState: setBenchmarkRows,
      setPilotFeedbackState: setPilotFeedback,
    }),
    [
      scanHistory,
      qaHistory,
      inferenceLogs,
      benchmarkRows,
      pilotFeedback,
      saveScan,
      updateScan,
      saveQa,
      logInference,
      saveBenchmark,
      saveFeedback,
      clearScanAndQaData,
    ]
  );

  return (
    <IntelligenceContext.Provider value={value}>
      {children}
    </IntelligenceContext.Provider>
  );
}

export function useIntelligence(): IntelligenceContextValue {
  const ctx = useContext(IntelligenceContext);
  if (!ctx) {
    throw new Error("useIntelligence must be used within IntelligenceProvider");
  }
  return ctx;
}

