export type AppTab = "landing" | "doctor" | "market" | "records" | "alerts" | "pilot" | "settings";

export type AppLanguage = "id" | "en";

export type ThemeMode = "light" | "dark";

export type ChiliVarietyId = "cmk" | "crm" | "cmb";

export type InferenceEngine =
  | "on-device-gemini-nano"
  | "on-device-cached-triage"
  | "cloud-gemini-4-hydrogen";

export type SeverityLevel = "Ringan" | "Sedang" | "Berat" | "Sehat";

export type DiagnosisKey =
  | "anthracnose"
  | "cercospora"
  | "leaf_curl_virus"
  | "bacterial_wilt"
  | "healthy"
  | "uncertain";

export interface PlantDiagnosisResult {
  diagnosisKey: DiagnosisKey | string;
  diagnosisName: string;
  category: string;
  confidencePercent: number;
  differentialDiagnoses: string[];
  severityLevel: SeverityLevel;
  severityGuidance: string;
  sprayingGuidance: string;
  nextSteps: string[];
  summarySimpleBahasa: string;
}

export interface PlantScanRecord {
  id: string;
  timestamp: string;
  varietyLabel: string;
  organType: string;
  imagePreview: string;
  imageLabel: string;
  engine: InferenceEngine;
  offlineAtTime: boolean;
  routeReason: string;
  latencyMs: number;
  diagnosis: PlantDiagnosisResult;
  needsCloudVerification?: boolean;
}

export interface MonthlyPricePoint {
  monthKey: string;
  monthLabel: string;
  shortLabel: string;
  kind: "historical" | "forecast";
  actualAvgRp?: number;
  forecastLowRp: number;
  forecastMidRp: number;
  forecastHighRp: number;
  supplyPressure: "Rendah" | "Sedang" | "Tinggi";
  driverNote: string;
}

export interface AnnualPriceBand {
  year: string;
  label: string;
  kind: "historical" | "forecast";
  lowRp: number;
  avgOrMidRp: number;
  highRp: number;
  dominantPressure: "Rendah" | "Sedang" | "Tinggi";
  driverNote: string;
}

export interface ChiliVarietyProfile {
  id: ChiliVarietyId;
  name: string;
  shortCode: string;
  cycleDaysLabel: string;
  harvestWeeksOffset: number;
  keySentras: string;
  currentSpotPriceRp: number;
  twelveMonthAvgRp: number;
  volatilityNote: string;
  series: MonthlyPricePoint[];
  annualBands: AnnualPriceBand[];
}

export interface MarketQaResponse {
  answerSimpleBahasa: string;
  comparisonPoints: string[];
  oversupplyRiskNote: string;
  decisionSupportOptions: string[];
}

export interface MarketQaItem {
  id: string;
  timestamp: string;
  question: string;
  engine: InferenceEngine;
  offlineAtTime: boolean;
  routeReason: string;
  latencyMs: number;
  response: MarketQaResponse;
}

export interface InferenceLogEntry {
  id: string;
  timestamp: string;
  feature:
    | "Dokter Tanaman"
    | "Penasihat Harga"
    | "Uji Set Terpisah"
    | "Wawasan AI"
    | "Plant Doctor"
    | "Price Advisor"
    | "Held-Out Test"
    | "AI Insights";
  engine: InferenceEngine;
  servedOnDevice: boolean;
  offlineAtTime: boolean;
  latencyMs: number;
  summary: string;
}

export interface HeldOutSampleCase {
  id: string;
  title: string;
  organType: "Buah" | "Daun" | "Tanaman";
  varietyId: ChiliVarietyId;
  imagePath: string;
  groundTruthKey: DiagnosisKey;
  groundTruthLabel: string;
  observedSymptoms: string[];
  visualHint: string;
}

export interface BenchmarkRunRow {
  sampleId: string;
  title: string;
  expectedKey: DiagnosisKey;
  expectedLabel: string;
  predictedKey: string;
  predictedLabel: string;
  confidencePercent: number;
  matched: boolean;
  engine: InferenceEngine;
  latencyMs: number;
}

export interface PilotFeedbackEntry {
  id: string;
  createdAt: string;
  groupName: string;
  region: string;
  memberCount: number;
  diagnosisClarityRating: number;
  timingUsefulnessRating: number;
  languageEaseRating: number;
  sprayReductionReported: string;
  plantingChangeReported: string;
  notes: string;
}

export type MilestoneType = "fertilization" | "harvest";

export type ReminderUrgency = "due" | "upcoming" | "scheduled";

export interface PlantingRecord {
  id: string;
  blockName: string;
  varietyId: ChiliVarietyId;
  plantedDate: string; // YYYY-MM-DD
  areaNote: string;
  expectedHarvestKg?: number;
  actualHarvestKg?: number;
  completedMilestones: string[];
  dismissedReminders: string[];
  createdAt: string;
}

export interface PlantingMilestone {
  id: string;
  type: MilestoneType;
  targetHst: number;
  title: string;
  actionSummary: string;
}

export interface PlantingReminder {
  reminderKey: string;
  recordId: string;
  blockName: string;
  varietyId: ChiliVarietyId;
  varietyName: string;
  milestone: PlantingMilestone;
  currentHst: number;
  dueInDays: number;
  targetDateFormatted: string;
  urgency: ReminderUrgency;
  isCompleted: boolean;
  isDismissed: boolean;
}

export type FertilizerUnit = "kg" | "g" | "L" | "mL";

export interface FertilizerApplication {
  id: string;
  recordId: string;
  fertilizerType: string;
  quantity: number;
  unit: FertilizerUnit;
  appliedDate: string; // YYYY-MM-DD
  notes?: string;
  createdAt: string;
}

export type HarvestCadence = "daily" | "weekly";

export interface HarvestLogEntry {
  id: string;
  recordId: string;
  harvestDate: string; // YYYY-MM-DD
  amountKg: number;
  cadence: HarvestCadence;
  notes?: string;
  createdAt: string;
}

export type WeatherRiskType = "heavy_rain" | "extreme_heat" | "both" | "none";

export interface WeatherForecastDay {
  dateIso: string;
  label: string;
  conditionText: string;
  iconBaseUri?: string;
  maxTempC: number | null;
  minTempC: number | null;
  maxHeatIndexC: number | null;
  precipProbPct: number;
  precipMm: number;
  humidityPct: number | null;
  thunderstormProbPct: number;
}

export interface PublicWeatherAlertItem {
  alertId: string;
  title: string;
  eventType: string;
  severity?: string;
  areaName?: string;
  description?: string;
  dataSource?: {
    publisher?: string;
    name?: string;
    authorityUri?: string;
  };
}

export interface LocalWeatherReport {
  lat: number;
  lng: number;
  locationLabel: string;
  fetchedAtIso: string;
  currentTempC: number | null;
  feelsLikeC: number | null;
  humidityPct: number | null;
  precipProbPct: number;
  precipMm: number;
  conditionText: string;
  iconBaseUri?: string;
  dailyForecast: WeatherForecastDay[];
  publicAlerts: PublicWeatherAlertItem[];
  riskType: WeatherRiskType;
  alertHeadline: string;
  diseaseImpactSummary: string;
  actionChecklist: string[];
}

export interface PlantingAiInsightResult {
  recommendedNextPlantDate: string;
  recommendedNextPlantLabel: string;
  expectedHarvestWindowLabel: string;
  expectedHarvestPriceRange: string;
  sanitationBreakDays: number;
  varietySuggestion: string;
  headlineSummary: string;
  marketTrendAnalysis: string;
  diseaseHistoryAnalysis: string;
  actionChecklist: string[];
  decisionSupportNote: string;
}

export type UserRole = "admin" | "agronomist" | "farmer" | "viewer";

export type PermissionKey =
  | "screen:market"
  | "screen:records"
  | "screen:alerts"
  | "screen:pilot"
  | "screen:doctor"
  | "screen:settings"
  | "plantings:write"
  | "plantings:delete"
  | "fertilizer:write"
  | "harvest:write"
  | "doctor:diagnose"
  | "market:ask_cloud"
  | "insights:run"
  | "pilot:run_benchmark"
  | "pilot:submit_feedback"
  | "alerts:report"
  | "alerts:verify"
  | "alerts:delete_any"
  | "settings:notifications"
  | "settings:manage_workspace"
  | "export:csv"
  | "qr:print"
  | "rbac:manage_roles";

export interface AppUserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  authSource: "firebase" | "demo";
  regionNote?: string;
}

export type PestDiseaseCategory =
  | "anthracnose"
  | "leaf_curl_virus"
  | "cercospora"
  | "bacterial_wilt"
  | "thrips_mites"
  | "armyworm";

export type OutbreakSeverity = "low" | "moderate" | "severe";

export type OutbreakAlertTier = "low" | "elevated" | "critical";

export interface RegionalPestReport {
  id: string;
  ownerUid?: string;
  reporterLabel: string;
  regionId: string;
  regionLabel: string;
  lat: number;
  lng: number;
  diseaseKey: PestDiseaseCategory;
  varietyId: ChiliVarietyId;
  severity: OutbreakSeverity;
  affectedHectares: number;
  reportedDate: string; // YYYY-MM-DD
  verifiedByAgronomist?: boolean;
  notes: string;
  isUserSubmitted?: boolean;
}

export interface RegionalOutbreakCluster {
  regionId: string;
  regionLabel: string;
  lat: number;
  lng: number;
  radiusMeters: number;
  tier: OutbreakAlertTier;
  reportCount: number;
  severeCount: number;
  totalAffectedHa: number;
  dominantDisease: PestDiseaseCategory;
}

export type FertilizerReminderCadence = "6h" | "12h" | "24h";

export interface RecurringNotificationSettings {
  enabled: boolean;
  cadence: FertilizerReminderCadence;
  includeBiweeklyHarvestFeed: boolean;
  lastNotifiedByKey: Record<string, string>;
  snoozedUntilByKey: Record<string, string>;
}

export interface FertilizerPrefillDraft {
  recordId: string;
  milestoneId?: string;
  fertilizerType: string;
  quantity?: number;
  unit: FertilizerUnit;
  appliedDate?: string;
  note: string;
  nonce: number;
}

export interface RecurringFertilizerPrompt {
  promptKey: string;
  recordId: string;
  blockName: string;
  varietyId: ChiliVarietyId;
  milestoneId: string;
  milestoneTitle: string;
  targetHst: number;
  currentHst: number;
  dueInDays: number;
  targetDateIso: string;
  targetDateFormatted: string;
  suggestedFertilizer: string;
  suggestedUnit: FertilizerUnit;
  suggestedQuantity: number;
  actionSummary: string;
  isSnoozed: boolean;
  snoozedUntilIso?: string;
  lastNotifiedIso?: string;
  isReadyToNotifyNow: boolean;
  isRecurringMaintenance?: boolean;
}

