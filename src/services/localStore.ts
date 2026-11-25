import { buildDemoPlantingDataset } from "../data/demoPlantings";
import { buildInitialRegionalPestReports } from "../data/pestAlerts";
import type {
  AppLanguage,
  BenchmarkRunRow,
  FertilizerApplication,
  HarvestLogEntry,
  InferenceLogEntry,
  MarketQaItem,
  PilotFeedbackEntry,
  PlantingRecord,
  PlantScanRecord,
  RecurringNotificationSettings,
  RegionalPestReport,
  ThemeMode,
} from "../types";

const KEYS = {
  SCANS: "smartchilli_scans_v1",
  QA: "smartchilli_qa_v1",
  LOGS: "smartchilli_logs_v1",
  BENCHMARK: "smartchilli_benchmark_v1",
  FEEDBACK: "smartchilli_pilot_feedback_v1",
  OFFLINE_SIM: "smartchilli_offline_sim_v1",
  PLANTINGS: "smartchilli_plantings_v1",
  FERTILIZERS: "smartchilli_fertilizers_v1",
  HARVEST_LOGS: "smartchilli_harvest_logs_v1",
  PEST_REPORTS: "smartchilli_pest_reports_v1",
  DEMO_PLANTING_SEEDED: "smartchilli_demo_planting_seeded_v1",
  DEMO_HARVEST_SEEDED: "smartchilli_demo_harvest_seeded_v1",
  DEMO_PEST_SEEDED: "smartchilli_demo_pest_seeded_v1",
  DEMO_PEST_30D_SEEDED: "smartchilli_demo_pest_30d_v2",
  NOTIF_OPT_IN: "smartchilli_notif_opt_in_v1",
  FERT_NOTIF_SETTINGS: "smartchilli_fert_notif_settings_v1",
  SELECTED_HUB: "smartchilli_selected_hub_v1",
  LANGUAGE: "smartchilli_lang_v1",
  THEME: "smartchilli_theme_v1",
} as const;

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota issues gracefully on constrained devices
  }
}

export function loadScanHistory(): PlantScanRecord[] {
  return safeRead<PlantScanRecord[]>(KEYS.SCANS, []);
}

export function saveScanRecord(record: PlantScanRecord): PlantScanRecord[] {
  const next = [record, ...loadScanHistory()].slice(0, 20);
  safeWrite(KEYS.SCANS, next);
  return next;
}

export function updateScanRecord(updated: PlantScanRecord): PlantScanRecord[] {
  const next = loadScanHistory().map((item) => (item.id === updated.id ? updated : item));
  safeWrite(KEYS.SCANS, next);
  return next;
}

export function loadMarketQaHistory(): MarketQaItem[] {
  return safeRead<MarketQaItem[]>(KEYS.QA, []);
}

export function saveMarketQaItem(item: MarketQaItem): MarketQaItem[] {
  const next = [item, ...loadMarketQaHistory()].slice(0, 15);
  safeWrite(KEYS.QA, next);
  return next;
}

export function loadInferenceLogs(): InferenceLogEntry[] {
  return safeRead<InferenceLogEntry[]>(KEYS.LOGS, []);
}

export function appendInferenceLog(entry: InferenceLogEntry): InferenceLogEntry[] {
  const next = [entry, ...loadInferenceLogs()].slice(0, 100);
  safeWrite(KEYS.LOGS, next);
  return next;
}

export function loadBenchmarkRows(): BenchmarkRunRow[] {
  return safeRead<BenchmarkRunRow[]>(KEYS.BENCHMARK, []);
}

export function saveBenchmarkRows(rows: BenchmarkRunRow[]): void {
  safeWrite(KEYS.BENCHMARK, rows);
}

export function loadPilotFeedback(): PilotFeedbackEntry[] {
  return safeRead<PilotFeedbackEntry[]>(KEYS.FEEDBACK, []);
}

export function savePilotFeedback(entry: PilotFeedbackEntry): PilotFeedbackEntry[] {
  const next = [entry, ...loadPilotFeedback()].slice(0, 30);
  safeWrite(KEYS.FEEDBACK, next);
  return next;
}

export function loadSimulateOffline(): boolean {
  return safeRead<boolean>(KEYS.OFFLINE_SIM, false);
}

export function saveSimulateOffline(val: boolean): void {
  safeWrite(KEYS.OFFLINE_SIM, val);
}

export function ensureInitialDemoPlantingSeed(): void {
  const alreadySeeded = safeRead<boolean>(KEYS.DEMO_PLANTING_SEEDED, false);
  const harvestAlreadySeeded = safeRead<boolean>(KEYS.DEMO_HARVEST_SEEDED, false);
  const existingPlantings = safeRead<PlantingRecord[]>(KEYS.PLANTINGS, []);
  const existingHarvestLogs = safeRead<HarvestLogEntry[]>(KEYS.HARVEST_LOGS, []);
  const lang = loadLanguage();

  if (alreadySeeded || existingPlantings.length > 0) {
    if (existingPlantings.length > 0 && !alreadySeeded) {
      safeWrite(KEYS.DEMO_PLANTING_SEEDED, true);
    }
    if (!harvestAlreadySeeded && existingHarvestLogs.length === 0) {
      const existingIds = new Set(existingPlantings.map((r) => r.id));
      const demo = buildDemoPlantingDataset(lang);
      const matchingLogs = demo.harvestLogs.filter((h) => existingIds.has(h.recordId));
      if (matchingLogs.length > 0) {
        safeWrite(KEYS.HARVEST_LOGS, matchingLogs);
      }
      safeWrite(KEYS.DEMO_HARVEST_SEEDED, true);
    }
    return;
  }

  const demo = buildDemoPlantingDataset(lang);
  safeWrite(KEYS.PLANTINGS, demo.records);

  const existingFertilizers = safeRead<FertilizerApplication[]>(KEYS.FERTILIZERS, []);
  if (existingFertilizers.length === 0) {
    safeWrite(KEYS.FERTILIZERS, demo.fertilizerApplications);
  }
  if (existingHarvestLogs.length === 0) {
    safeWrite(KEYS.HARVEST_LOGS, demo.harvestLogs);
  }
  safeWrite(KEYS.DEMO_PLANTING_SEEDED, true);
  safeWrite(KEYS.DEMO_HARVEST_SEEDED, true);
}

export function mergeDemoPlantingDataset(language: AppLanguage): {
  records: PlantingRecord[];
  fertilizerApplications: FertilizerApplication[];
  harvestLogs: HarvestLogEntry[];
  addedRecordsCount: number;
  addedFertilizersCount: number;
  addedHarvestLogsCount: number;
} {
  const demo = buildDemoPlantingDataset(language);
  const currentRecords = loadPlantingRecords();
  const currentFertilizers = loadFertilizerApplications();
  const currentHarvestLogs = loadHarvestLogs();

  const existingRecordIds = new Set(currentRecords.map((r) => r.id));
  const missingRecords = demo.records.filter((r) => !existingRecordIds.has(r.id));
  const nextRecords = [...currentRecords, ...missingRecords].slice(0, 25);

  const existingFertIds = new Set(currentFertilizers.map((f) => f.id));
  const missingFertilizers = demo.fertilizerApplications.filter(
    (f) => !existingFertIds.has(f.id)
  );
  const nextFertilizers = [...currentFertilizers, ...missingFertilizers].slice(0, 200);

  const existingHarvestIds = new Set(currentHarvestLogs.map((h) => h.id));
  const missingHarvestLogs = demo.harvestLogs.filter(
    (h) => !existingHarvestIds.has(h.id)
  );
  const nextHarvestLogs = [...currentHarvestLogs, ...missingHarvestLogs].slice(0, 400);

  safeWrite(KEYS.PLANTINGS, nextRecords);
  safeWrite(KEYS.FERTILIZERS, nextFertilizers);
  safeWrite(KEYS.HARVEST_LOGS, nextHarvestLogs);
  safeWrite(KEYS.DEMO_PLANTING_SEEDED, true);
  safeWrite(KEYS.DEMO_HARVEST_SEEDED, true);

  return {
    records: nextRecords,
    fertilizerApplications: nextFertilizers,
    harvestLogs: nextHarvestLogs,
    addedRecordsCount: missingRecords.length,
    addedFertilizersCount: missingFertilizers.length,
    addedHarvestLogsCount: missingHarvestLogs.length,
  };
}

export function loadPlantingRecords(): PlantingRecord[] {
  return safeRead<PlantingRecord[]>(KEYS.PLANTINGS, []);
}

export function savePlantingRecord(record: PlantingRecord): PlantingRecord[] {
  const next = [record, ...loadPlantingRecords()].slice(0, 25);
  safeWrite(KEYS.PLANTINGS, next);
  return next;
}

export function updatePlantingRecord(updated: PlantingRecord): PlantingRecord[] {
  const next = loadPlantingRecords().map((item) =>
    item.id === updated.id ? updated : item
  );
  safeWrite(KEYS.PLANTINGS, next);
  return next;
}

export function deletePlantingRecord(id: string): PlantingRecord[] {
  const next = loadPlantingRecords().filter((item) => item.id !== id);
  safeWrite(KEYS.PLANTINGS, next);
  return next;
}

export function loadFertilizerApplications(): FertilizerApplication[] {
  return safeRead<FertilizerApplication[]>(KEYS.FERTILIZERS, []);
}

export function saveFertilizerApplication(
  entry: FertilizerApplication
): FertilizerApplication[] {
  const next = [entry, ...loadFertilizerApplications()].slice(0, 200);
  safeWrite(KEYS.FERTILIZERS, next);
  return next;
}

export function deleteFertilizerApplication(id: string): FertilizerApplication[] {
  const next = loadFertilizerApplications().filter((item) => item.id !== id);
  safeWrite(KEYS.FERTILIZERS, next);
  return next;
}

export function deleteFertilizersByRecordId(recordId: string): FertilizerApplication[] {
  const next = loadFertilizerApplications().filter((item) => item.recordId !== recordId);
  safeWrite(KEYS.FERTILIZERS, next);
  return next;
}

export function loadHarvestLogs(): HarvestLogEntry[] {
  return safeRead<HarvestLogEntry[]>(KEYS.HARVEST_LOGS, []);
}

export function saveHarvestLog(entry: HarvestLogEntry): HarvestLogEntry[] {
  const next = [entry, ...loadHarvestLogs()].slice(0, 400);
  safeWrite(KEYS.HARVEST_LOGS, next);
  return next;
}

export function deleteHarvestLog(id: string): HarvestLogEntry[] {
  const next = loadHarvestLogs().filter((item) => item.id !== id);
  safeWrite(KEYS.HARVEST_LOGS, next);
  return next;
}

export function deleteHarvestLogsByRecordId(recordId: string): HarvestLogEntry[] {
  const next = loadHarvestLogs().filter((item) => item.recordId !== recordId);
  safeWrite(KEYS.HARVEST_LOGS, next);
  return next;
}

export function loadNotifOptIn(): boolean {
  return safeRead<boolean>(KEYS.NOTIF_OPT_IN, false);
}

export function saveNotifOptIn(val: boolean): void {
  safeWrite(KEYS.NOTIF_OPT_IN, val);
}

const DEFAULT_RECURRING_NOTIF_SETTINGS: RecurringNotificationSettings = {
  enabled: true,
  cadence: "24h",
  includeBiweeklyHarvestFeed: true,
  lastNotifiedByKey: {},
  snoozedUntilByKey: {},
};

export function loadRecurringNotifSettings(): RecurringNotificationSettings {
  const stored = safeRead<Partial<RecurringNotificationSettings> | null>(
    KEYS.FERT_NOTIF_SETTINGS,
    null
  );
  if (!stored) {
    return { ...DEFAULT_RECURRING_NOTIF_SETTINGS };
  }
  return {
    enabled:
      typeof stored.enabled === "boolean"
        ? stored.enabled
        : DEFAULT_RECURRING_NOTIF_SETTINGS.enabled,
    cadence:
      stored.cadence === "6h" || stored.cadence === "12h" || stored.cadence === "24h"
        ? stored.cadence
        : DEFAULT_RECURRING_NOTIF_SETTINGS.cadence,
    includeBiweeklyHarvestFeed:
      typeof stored.includeBiweeklyHarvestFeed === "boolean"
        ? stored.includeBiweeklyHarvestFeed
        : DEFAULT_RECURRING_NOTIF_SETTINGS.includeBiweeklyHarvestFeed,
    lastNotifiedByKey:
      stored.lastNotifiedByKey && typeof stored.lastNotifiedByKey === "object"
        ? stored.lastNotifiedByKey
        : {},
    snoozedUntilByKey:
      stored.snoozedUntilByKey && typeof stored.snoozedUntilByKey === "object"
        ? stored.snoozedUntilByKey
        : {},
  };
}

export function saveRecurringNotifSettings(
  settings: RecurringNotificationSettings
): void {
  safeWrite(KEYS.FERT_NOTIF_SETTINGS, settings);
}

export function loadLanguage(): AppLanguage {
  return safeRead<AppLanguage>(KEYS.LANGUAGE, "en");
}

export function saveLanguage(lang: AppLanguage): void {
  safeWrite(KEYS.LANGUAGE, lang);
}

export function loadThemeMode(): ThemeMode {
  return safeRead<ThemeMode>(KEYS.THEME, "dark");
}

export function saveThemeMode(theme: ThemeMode): void {
  safeWrite(KEYS.THEME, theme);
}

export function ensureInitialPestReportsSeed(): void {
  const seeded = safeRead<boolean>(KEYS.DEMO_PEST_SEEDED, false);
  const seeded30d = safeRead<boolean>(KEYS.DEMO_PEST_30D_SEEDED, false);
  const existing = safeRead<RegionalPestReport[]>(KEYS.PEST_REPORTS, []);
  const initial = buildInitialRegionalPestReports(loadLanguage());

  if (!seeded && existing.length === 0) {
    safeWrite(KEYS.PEST_REPORTS, initial);
    safeWrite(KEYS.DEMO_PEST_SEEDED, true);
    safeWrite(KEYS.DEMO_PEST_30D_SEEDED, true);
    return;
  }

  if (!seeded30d) {
    const existingIds = new Set(existing.map((r) => r.id));
    const missing = initial.filter((r) => !existingIds.has(r.id));
    if (missing.length > 0) {
      safeWrite(KEYS.PEST_REPORTS, [...existing, ...missing].slice(0, 150));
    }
    safeWrite(KEYS.DEMO_PEST_SEEDED, true);
    safeWrite(KEYS.DEMO_PEST_30D_SEEDED, true);
  }
}

export function loadPestReports(): RegionalPestReport[] {
  return safeRead<RegionalPestReport[]>(KEYS.PEST_REPORTS, []);
}

export function savePestReport(report: RegionalPestReport): RegionalPestReport[] {
  const next = [report, ...loadPestReports()].slice(0, 150);
  safeWrite(KEYS.PEST_REPORTS, next);
  return next;
}

export function deletePestReport(id: string): RegionalPestReport[] {
  const next = loadPestReports().filter((r) => r.id !== id);
  safeWrite(KEYS.PEST_REPORTS, next);
  return next;
}

export function toggleVerifyPestReport(
  id: string,
  verified: boolean
): RegionalPestReport[] {
  const next = loadPestReports().map((r) =>
    r.id === id ? { ...r, verifiedByAgronomist: verified } : r
  );
  safeWrite(KEYS.PEST_REPORTS, next);
  return next;
}

export function loadSelectedHubId(): string {
  return safeRead<string>(KEYS.SELECTED_HUB, "");
}

export function saveSelectedHubId(hubId: string): void {
  safeWrite(KEYS.SELECTED_HUB, hubId);
}

export function restoreDefaultPestReports(language: AppLanguage): RegionalPestReport[] {
  const defaults = buildInitialRegionalPestReports(language);
  const current = loadPestReports();
  const existingIds = new Set(current.map((r) => r.id));
  const missing = defaults.filter((r) => !existingIds.has(r.id));
  const next = [...current, ...missing].slice(0, 150);
  safeWrite(KEYS.PEST_REPORTS, next);
  safeWrite(KEYS.DEMO_PEST_SEEDED, true);
  safeWrite(KEYS.DEMO_PEST_30D_SEEDED, true);
  return next;
}

export function clearPlantingAndYieldData(): void {
  safeWrite(KEYS.PLANTINGS, []);
  safeWrite(KEYS.FERTILIZERS, []);
  safeWrite(KEYS.HARVEST_LOGS, []);
  safeWrite(KEYS.DEMO_PLANTING_SEEDED, true);
  safeWrite(KEYS.DEMO_HARVEST_SEEDED, true);
}

export function clearScanAndMarketHistory(): void {
  safeWrite(KEYS.SCANS, []);
  safeWrite(KEYS.QA, []);
  safeWrite(KEYS.LOGS, []);
}

export interface SmartChilliBackupPayload {
  schemaVersion: 1;
  exportedAtIso: string;
  app: "SmartChilli";
  settings: {
    language: AppLanguage;
    theme: ThemeMode;
    simulateOffline: boolean;
    notifOptIn: boolean;
    selectedHubId: string;
    recurringNotifSettings: RecurringNotificationSettings;
  };
  data: {
    plantingRecords: PlantingRecord[];
    fertilizerApplications: FertilizerApplication[];
    harvestLogs: HarvestLogEntry[];
    scanHistory: PlantScanRecord[];
    pestReports: RegionalPestReport[];
    marketQaHistory: MarketQaItem[];
    pilotFeedback: PilotFeedbackEntry[];
    benchmarkRows: BenchmarkRunRow[];
    inferenceLogs: InferenceLogEntry[];
  };
}

export function buildFullBackupPayload(): SmartChilliBackupPayload {
  return {
    schemaVersion: 1,
    exportedAtIso: new Date().toISOString(),
    app: "SmartChilli",
    settings: {
      language: loadLanguage(),
      theme: loadThemeMode(),
      simulateOffline: loadSimulateOffline(),
      notifOptIn: loadNotifOptIn(),
      selectedHubId: loadSelectedHubId(),
      recurringNotifSettings: loadRecurringNotifSettings(),
    },
    data: {
      plantingRecords: loadPlantingRecords(),
      fertilizerApplications: loadFertilizerApplications(),
      harvestLogs: loadHarvestLogs(),
      scanHistory: loadScanHistory(),
      pestReports: loadPestReports(),
      marketQaHistory: loadMarketQaHistory(),
      pilotFeedback: loadPilotFeedback(),
      benchmarkRows: loadBenchmarkRows(),
      inferenceLogs: loadInferenceLogs(),
    },
  };
}

function isValidIsoDate(val: unknown): val is string {
  return typeof val === "string" && /^\d{4}-\d{2}-\d{2}$/.test(val);
}

function isValidPlantingRecord(item: unknown): item is PlantingRecord {
  if (!item || typeof item !== "object") return false;
  const r = item as Record<string, unknown>;
  return (
    typeof r.id === "string" &&
    r.id.length > 0 &&
    r.id.length <= 128 &&
    typeof r.blockName === "string" &&
    r.blockName.trim().length > 0 &&
    r.blockName.length <= 120 &&
    (r.varietyId === "cmk" || r.varietyId === "crm" || r.varietyId === "cmb") &&
    isValidIsoDate(r.plantedDate) &&
    typeof r.areaNote === "string" &&
    r.areaNote.length <= 200 &&
    (r.expectedHarvestKg === undefined ||
      (typeof r.expectedHarvestKg === "number" && r.expectedHarvestKg >= 0 && r.expectedHarvestKg <= 1_000_000)) &&
    (r.actualHarvestKg === undefined ||
      (typeof r.actualHarvestKg === "number" && r.actualHarvestKg >= 0 && r.actualHarvestKg <= 1_000_000)) &&
    Array.isArray(r.completedMilestones) &&
    Array.isArray(r.dismissedReminders) &&
    typeof r.createdAt === "string"
  );
}

function isValidFertilizerApplication(item: unknown): item is FertilizerApplication {
  if (!item || typeof item !== "object") return false;
  const f = item as Record<string, unknown>;
  return (
    typeof f.id === "string" &&
    f.id.length > 0 &&
    f.id.length <= 128 &&
    typeof f.recordId === "string" &&
    typeof f.fertilizerType === "string" &&
    f.fertilizerType.trim().length > 0 &&
    f.fertilizerType.length <= 120 &&
    typeof f.quantity === "number" &&
    f.quantity >= 0 &&
    f.quantity <= 100_000 &&
    (f.unit === "kg" || f.unit === "g" || f.unit === "L" || f.unit === "mL") &&
    isValidIsoDate(f.appliedDate) &&
    (f.notes === undefined || (typeof f.notes === "string" && f.notes.length <= 500)) &&
    typeof f.createdAt === "string"
  );
}

function isValidHarvestLogEntry(item: unknown): item is HarvestLogEntry {
  if (!item || typeof item !== "object") return false;
  const h = item as Record<string, unknown>;
  return (
    typeof h.id === "string" &&
    h.id.length > 0 &&
    h.id.length <= 128 &&
    typeof h.recordId === "string" &&
    isValidIsoDate(h.harvestDate) &&
    typeof h.amountKg === "number" &&
    h.amountKg >= 0 &&
    h.amountKg <= 100_000 &&
    (h.cadence === "daily" || h.cadence === "weekly") &&
    (h.notes === undefined || (typeof h.notes === "string" && h.notes.length <= 500)) &&
    typeof h.createdAt === "string"
  );
}

function isValidPlantScanRecord(item: unknown): item is PlantScanRecord {
  if (!item || typeof item !== "object") return false;
  const s = item as Record<string, unknown>;
  return (
    typeof s.id === "string" &&
    s.id.length > 0 &&
    typeof s.timestamp === "string" &&
    typeof s.varietyLabel === "string" &&
    typeof s.organType === "string" &&
    typeof s.imagePreview === "string" &&
    typeof s.diagnosis === "object" &&
    s.diagnosis !== null &&
    typeof (s.diagnosis as Record<string, unknown>).diagnosisName === "string"
  );
}

function isValidRegionalPestReport(item: unknown): item is RegionalPestReport {
  if (!item || typeof item !== "object") return false;
  const p = item as Record<string, unknown>;
  return (
    typeof p.id === "string" &&
    p.id.length > 0 &&
    typeof p.reporterLabel === "string" &&
    p.reporterLabel.length <= 120 &&
    typeof p.regionLabel === "string" &&
    typeof p.lat === "number" &&
    p.lat >= -90 &&
    p.lat <= 90 &&
    typeof p.lng === "number" &&
    p.lng >= -180 &&
    p.lng <= 180 &&
    (p.severity === "low" || p.severity === "moderate" || p.severity === "severe") &&
    typeof p.affectedHectares === "number" &&
    p.affectedHectares >= 0 &&
    isValidIsoDate(p.reportedDate)
  );
}

function isValidMarketQaItem(item: unknown): item is MarketQaItem {
  if (!item || typeof item !== "object") return false;
  const q = item as Record<string, unknown>;
  return (
    typeof q.id === "string" &&
    q.id.length > 0 &&
    typeof q.question === "string" &&
    q.question.length <= 500 &&
    typeof q.response === "object" &&
    q.response !== null
  );
}

function isValidPilotFeedbackEntry(item: unknown): item is PilotFeedbackEntry {
  if (!item || typeof item !== "object") return false;
  const fb = item as Record<string, unknown>;
  return (
    typeof fb.id === "string" &&
    fb.id.length > 0 &&
    typeof fb.groupName === "string" &&
    typeof fb.region === "string" &&
    typeof fb.memberCount === "number"
  );
}

function isValidInferenceLogEntry(item: unknown): item is InferenceLogEntry {
  if (!item || typeof item !== "object") return false;
  const l = item as Record<string, unknown>;
  return (
    typeof l.id === "string" &&
    l.id.length > 0 &&
    typeof l.timestamp === "string" &&
    typeof l.feature === "string" &&
    typeof l.engine === "string"
  );
}

function isValidBenchmarkRow(item: unknown): item is BenchmarkRunRow {
  if (!item || typeof item !== "object") return false;
  const b = item as Record<string, unknown>;
  return (
    typeof b.sampleId === "string" &&
    typeof b.predictedKey === "string" &&
    typeof b.matched === "boolean"
  );
}

function mergeById<T extends { id: string }>(
  existing: T[],
  incoming: unknown,
  limit: number,
  validator?: (item: unknown) => item is T
): T[] {
  if (!Array.isArray(incoming)) return existing;
  const seen = new Set(existing.map((item) => item.id));
  const validIncoming = incoming.filter(
    (item): item is T =>
      Boolean(item && typeof item === "object" && typeof (item as { id?: unknown }).id === "string") &&
      !seen.has((item as T).id) &&
      (validator ? validator(item) : true)
  );
  return [...existing, ...validIncoming].slice(0, limit);
}

function replaceValidArray<T extends { id: string }>(
  incoming: unknown,
  limit: number,
  validator?: (item: unknown) => item is T
): T[] {
  if (!Array.isArray(incoming)) return [];
  return incoming
    .filter(
      (item): item is T =>
        Boolean(item && typeof item === "object" && typeof (item as { id?: unknown }).id === "string") &&
        (validator ? validator(item) : true)
    )
    .slice(0, limit);
}

export function restoreFullBackupPayload(
  raw: unknown,
  mode: "merge" | "replace"
): {
  ok: boolean;
  error?: string;
  restoredCounts: {
    plantings: number;
    fertilizers: number;
    harvests: number;
    scans: number;
    pestReports: number;
  };
} {
  if (!raw || typeof raw !== "object") {
    return {
      ok: false,
      error: "Invalid JSON backup structure.",
      restoredCounts: { plantings: 0, fertilizers: 0, harvests: 0, scans: 0, pestReports: 0 },
    };
  }
  const obj = raw as Partial<SmartChilliBackupPayload>;
  if (obj.app !== "SmartChilli" || !obj.data || typeof obj.data !== "object") {
    return {
      ok: false,
      error: "File is not a valid SmartChilli backup JSON.",
      restoredCounts: { plantings: 0, fertilizers: 0, harvests: 0, scans: 0, pestReports: 0 },
    };
  }

  const d = obj.data;

  const nextPlantings =
    mode === "replace"
      ? replaceValidArray<PlantingRecord>(d.plantingRecords, 25, isValidPlantingRecord)
      : mergeById<PlantingRecord>(loadPlantingRecords(), d.plantingRecords, 25, isValidPlantingRecord);

  const nextFerts =
    mode === "replace"
      ? replaceValidArray<FertilizerApplication>(d.fertilizerApplications, 200, isValidFertilizerApplication)
      : mergeById<FertilizerApplication>(loadFertilizerApplications(), d.fertilizerApplications, 200, isValidFertilizerApplication);

  const nextHarvests =
    mode === "replace"
      ? replaceValidArray<HarvestLogEntry>(d.harvestLogs, 400, isValidHarvestLogEntry)
      : mergeById<HarvestLogEntry>(loadHarvestLogs(), d.harvestLogs, 400, isValidHarvestLogEntry);

  const nextScans =
    mode === "replace"
      ? replaceValidArray<PlantScanRecord>(d.scanHistory, 20, isValidPlantScanRecord)
      : mergeById<PlantScanRecord>(loadScanHistory(), d.scanHistory, 20, isValidPlantScanRecord);

  const nextPests =
    mode === "replace"
      ? replaceValidArray<RegionalPestReport>(d.pestReports, 150, isValidRegionalPestReport)
      : mergeById<RegionalPestReport>(loadPestReports(), d.pestReports, 150, isValidRegionalPestReport);

  const nextQa =
    mode === "replace"
      ? replaceValidArray<MarketQaItem>(d.marketQaHistory, 15, isValidMarketQaItem)
      : mergeById<MarketQaItem>(loadMarketQaHistory(), d.marketQaHistory, 15, isValidMarketQaItem);

  const nextFeedback =
    mode === "replace"
      ? replaceValidArray<PilotFeedbackEntry>(d.pilotFeedback, 30, isValidPilotFeedbackEntry)
      : mergeById<PilotFeedbackEntry>(loadPilotFeedback(), d.pilotFeedback, 30, isValidPilotFeedbackEntry);

  const nextLogs =
    mode === "replace"
      ? replaceValidArray<InferenceLogEntry>(d.inferenceLogs, 100, isValidInferenceLogEntry)
      : mergeById<InferenceLogEntry>(loadInferenceLogs(), d.inferenceLogs, 100, isValidInferenceLogEntry);

  safeWrite(KEYS.PLANTINGS, nextPlantings);
  safeWrite(KEYS.FERTILIZERS, nextFerts);
  safeWrite(KEYS.HARVEST_LOGS, nextHarvests);
  safeWrite(KEYS.SCANS, nextScans);
  safeWrite(KEYS.PEST_REPORTS, nextPests);
  safeWrite(KEYS.QA, nextQa);
  safeWrite(KEYS.FEEDBACK, nextFeedback);
  safeWrite(KEYS.LOGS, nextLogs);

  if (Array.isArray(d.benchmarkRows) && mode === "replace") {
    const validRows = d.benchmarkRows.filter(isValidBenchmarkRow);
    safeWrite(KEYS.BENCHMARK, validRows);
  }

  if (obj.settings && typeof obj.settings === "object") {
    const s = obj.settings;
    if (s.language === "id" || s.language === "en") saveLanguage(s.language);
    if (s.theme === "light" || s.theme === "dark") saveThemeMode(s.theme);
    if (typeof s.simulateOffline === "boolean") saveSimulateOffline(s.simulateOffline);
    if (typeof s.notifOptIn === "boolean") saveNotifOptIn(s.notifOptIn);
    if (typeof s.selectedHubId === "string") saveSelectedHubId(s.selectedHubId);
    if (s.recurringNotifSettings && typeof s.recurringNotifSettings === "object") {
      saveRecurringNotifSettings({
        ...loadRecurringNotifSettings(),
        ...s.recurringNotifSettings,
      });
    }
  }

  return {
    ok: true,
    restoredCounts: {
      plantings: nextPlantings.length,
      fertilizers: nextFerts.length,
      harvests: nextHarvests.length,
      scans: nextScans.length,
      pestReports: nextPests.length,
    },
  };
}

export function getLocalStorageBytesUsed(): number {
  try {
    let total = 0;
    for (const key of Object.values(KEYS)) {
      const val = localStorage.getItem(key);
      if (val) total += (key.length + val.length) * 2;
    }
    return total;
  } catch {
    return 0;
  }
}

