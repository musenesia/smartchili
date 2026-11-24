import { useEffect, useRef, useState } from "react";
import {
  BellRing,
  Check,
  Database,
  Download,
  FileSpreadsheet,
  HardDrive,
  MapPin,
  Moon,
  RefreshCw,
  Settings,
  Shield,
  SlidersHorizontal,
  Sun,
  Trash2,
  Upload,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import {
  downloadFertilizerLogsCsv,
  downloadHarvestYieldCsv,
  downloadJsonBackup,
  downloadPestReportsCsv,
  downloadPilotAndMarketCsv,
  downloadPlantingCsvReport,
  downloadScanHistoryCsv,
} from "../services/csvExport";
import { formatCadenceLabel } from "../services/fertilizerNotifications";
import {
  buildFullBackupPayload,
  getLocalStorageBytesUsed,
  restoreFullBackupPayload,
} from "../services/localStore";
import { getRoleLabel } from "../services/rbac";
import { REGIONAL_CHILI_HUBS } from "../services/weatherService";
import type {
  AppLanguage,
  AppTab,
  BenchmarkRunRow,
  FertilizerApplication,
  FertilizerReminderCadence,
  HarvestLogEntry,
  InferenceLogEntry,
  LocalWeatherReport,
  MarketQaItem,
  PilotFeedbackEntry,
  PlantingRecord,
  PlantScanRecord,
  RecurringFertilizerPrompt,
  RecurringNotificationSettings,
  RegionalPestReport,
  ThemeMode,
} from "../types";
import { AuthGateCard } from "./AuthGateCard";
import { RoleManagementPanel } from "./RoleManagementPanel";

type SettingsSectionId =
  | "general"
  | "notifications"
  | "export"
  | "data"
  | "account";

interface SettingsViewProps {
  language: AppLanguage;
  theme: ThemeMode;
  browserOnline: boolean;
  simulateOffline: boolean;
  nanoStatusLabel: string;
  selectedHubId: string;
  locationSource: "gps" | "hub" | "none";
  weatherReport: LocalWeatherReport | null;
  weatherLoading: boolean;
  notifOptIn: boolean;
  recurringSettings: RecurringNotificationSettings;
  recurringPrompts: RecurringFertilizerPrompt[];
  plantingRecords: PlantingRecord[];
  fertilizerApps: FertilizerApplication[];
  harvestLogs: HarvestLogEntry[];
  scanHistory: PlantScanRecord[];
  pestReports: RegionalPestReport[];
  qaHistory: MarketQaItem[];
  pilotFeedback: PilotFeedbackEntry[];
  benchmarkRows: BenchmarkRunRow[];
  inferenceLogs: InferenceLogEntry[];
  onChangeLanguage: (lang: AppLanguage) => void;
  onChangeTheme: (theme: ThemeMode) => void;
  onToggleSimulateOffline: (val: boolean) => void;
  onSelectWeatherHub: (hubId: string) => void;
  onRequestGpsWeather: () => Promise<void>;
  onRefreshWeather: () => void;
  onToggleNotifOptIn: (val: boolean) => void;
  onUpdateRecurringSettings: (next: RecurringNotificationSettings) => void;
  onSendCheckNotification: () => Promise<string>;
  onLoadDemoData: () => {
    addedRecordsCount: number;
    addedFertilizersCount: number;
    addedHarvestLogsCount: number;
  };
  onRestoreDefaultPestReports: () => number;
  onClearPlantingData: () => void;
  onClearScanAndQaData: () => void;
  onSyncAllFromLocalStore: () => void;
  onNavigateTab: (tab: AppTab) => void;
}

const CADENCE_OPTIONS: FertilizerReminderCadence[] = ["6h", "12h", "24h"];

export function SettingsView({
  language,
  theme,
  browserOnline,
  simulateOffline,
  nanoStatusLabel,
  selectedHubId,
  locationSource,
  weatherReport,
  weatherLoading,
  notifOptIn,
  recurringSettings,
  recurringPrompts,
  plantingRecords,
  fertilizerApps,
  harvestLogs,
  scanHistory,
  pestReports,
  qaHistory,
  pilotFeedback,
  benchmarkRows,
  inferenceLogs,
  onChangeLanguage,
  onChangeTheme,
  onToggleSimulateOffline,
  onSelectWeatherHub,
  onRequestGpsWeather,
  onRefreshWeather,
  onToggleNotifOptIn,
  onUpdateRecurringSettings,
  onSendCheckNotification,
  onLoadDemoData,
  onRestoreDefaultPestReports,
  onClearPlantingData,
  onClearScanAndQaData,
  onSyncAllFromLocalStore,
  onNavigateTab,
}: SettingsViewProps) {
  const isEn = language === "en";
  const { user, can } = useAuth();
  const effectiveOffline = !browserOnline || simulateOffline;
  const canManageNotifications = can("settings:notifications");
  const canManageWorkspace = can("settings:manage_workspace");
  const canExport = can("export:csv");

  const [activeCategory, setActiveCategory] =
    useState<SettingsSectionId>("general");
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);
  const [notifFeedback, setNotifFeedback] = useState<string | null>(null);
  const [dataFeedback, setDataFeedback] = useState<string | null>(null);
  const [restoreMode, setRestoreMode] = useState<"merge" | "replace">("merge");
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [confirmClearPlanting, setConfirmClearPlanting] = useState(false);
  const [confirmClearScans, setConfirmClearScans] = useState(false);

  const importFileRef = useRef<HTMLInputElement | null>(null);

  const browserNotifSupported =
    typeof window !== "undefined" && "Notification" in window;
  const browserPermission: NotificationPermission | "unsupported" =
    browserNotifSupported ? Notification.permission : "unsupported";

  const activePromptCount = recurringPrompts.filter((p) => !p.isSnoozed).length;
  const snoozedPromptCount = recurringPrompts.filter((p) => p.isSnoozed).length;
  const storageKb = Math.max(
    1,
    Math.round((getLocalStorageBytesUsed() / 1024) * 10) / 10
  );

  const showExportToast = (msg: string) => {
    setExportFeedback(msg);
    setTimeout(() => setExportFeedback(null), 4500);
  };

  const showDataToast = (msg: string) => {
    setDataFeedback(msg);
    setTimeout(() => setDataFeedback(null), 4500);
  };

  const handleEnableBrowserNotif = async () => {
    if (!browserNotifSupported) {
      setNotifFeedback(
        isEn
          ? "Browser notifications are unavailable here; in-app prompts stay active."
          : "Notifikasi peramban tidak didukung di sini; pengingat dalam aplikasi tetap aktif."
      );
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      if (perm === "granted") {
        onToggleNotifOptIn(true);
        setNotifFeedback(
          isEn
            ? "Browser notifications enabled."
            : "Izin notifikasi peramban diaktifkan."
        );
      } else {
        onToggleNotifOptIn(false);
        setNotifFeedback(
          isEn
            ? "Notification permission was not granted; in-app recurring reminders remain active."
            : "Izin notifikasi belum diberikan; pengingat berulang dalam aplikasi tetap berjalan."
        );
      }
    } catch {
      setNotifFeedback(
        isEn
          ? "Unable to request browser permission in this window."
          : "Tidak dapat meminta izin notifikasi di jendela ini."
      );
    }
  };

  const handleCheckNotifNow = async () => {
    const msg = await onSendCheckNotification();
    setNotifFeedback(msg);
    setTimeout(() => setNotifFeedback(null), 5000);
  };

  const handleClearSnoozes = () => {
    onUpdateRecurringSettings({
      ...recurringSettings,
      snoozedUntilByKey: {},
    });
    setNotifFeedback(
      isEn
        ? "All snoozed fertilizer prompts resumed."
        : "Semua pengingat pemupukan yang ditunda telah diaktifkan kembali."
    );
    setTimeout(() => setNotifFeedback(null), 4000);
  };

  const handleImportBackupFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    if (!canManageWorkspace) return;
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setRestoreError(null);

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = restoreFullBackupPayload(parsed, restoreMode);
      if (!res.ok) {
        setRestoreError(
          res.error ||
            (isEn ? "Invalid backup file." : "Berkas cadangan tidak valid.")
        );
        return;
      }
      onSyncAllFromLocalStore();
      showExportToast(
        isEn
          ? `Restored backup (${res.restoredCounts.plantings} plots, ${res.restoredCounts.fertilizers} fertilizer logs, ${res.restoredCounts.harvests} harvest logs).`
          : `Cadangan dipulihkan (${res.restoredCounts.plantings} blok, ${res.restoredCounts.fertilizers} log pupuk, ${res.restoredCounts.harvests} log panen).`
      );
    } catch {
      setRestoreError(
        isEn
          ? "Could not parse JSON file. Select a valid SmartChilli backup."
          : "Gagal membaca berkas JSON. Pilih berkas cadangan SmartChilli yang valid."
      );
    }
  };

  const allCategories: Array<{
    id: SettingsSectionId;
    label: string;
    icon: typeof Settings;
    allowed: boolean;
  }> = [
    {
      id: "general",
      label: isEn ? "General & Region" : "Umum & Wilayah",
      icon: SlidersHorizontal,
      allowed: true,
    },
    {
      id: "notifications",
      label: isEn ? "Notifications" : "Notifikasi Pupuk",
      icon: BellRing,
      allowed: canManageNotifications,
    },
    {
      id: "export",
      label: isEn ? "Export Data & Backup" : "Ekspor Data & Cadangan",
      icon: Download,
      allowed: canExport || canManageWorkspace,
    },
    {
      id: "data",
      label: isEn ? "Storage & Demo Data" : "Penyimpanan & Demo",
      icon: Database,
      allowed: canManageWorkspace,
    },
    {
      id: "account",
      label: isEn ? "Account & Access" : "Akun & Hak Akses",
      icon: Shield,
      allowed: true,
    },
  ];

  const categories = allCategories.filter((c) => c.allowed);

  useEffect(() => {
    if (!categories.some((c) => c.id === activeCategory)) {
      setActiveCategory("general");
    }
  }, [activeCategory, categories]);

  const csvDatasets = [
    {
      id: "full-planting",
      title: isEn
        ? "Complete Planting, Fertilizer & Harvest Report (CSV)"
        : "Laporan Lengkap Blok Tanam, Pupuk & Panen (CSV)",
      description: isEn
        ? "Multi-section workbook containing all field blocks, nutrient applications, and harvest records."
        : "Laporan menyeluruh berisi seluruh blok tanam, catatan aplikasi pupuk, dan riwayat panen.",
      countLabel: isEn
        ? `${plantingRecords.length} plots · ${fertilizerApps.length} fertilizer · ${harvestLogs.length} harvest`
        : `${plantingRecords.length} blok · ${fertilizerApps.length} pupuk · ${harvestLogs.length} panen`,
      disabled:
        plantingRecords.length === 0 &&
        fertilizerApps.length === 0 &&
        harvestLogs.length === 0,
      onExport: () => {
        const name = downloadPlantingCsvReport(
          plantingRecords,
          fertilizerApps,
          language,
          harvestLogs
        );
        showExportToast(
          isEn ? `Downloaded ${name}` : `Berhasil mengunduh ${name}`
        );
      },
    },
    {
      id: "harvest-yield",
      title: isEn
        ? "Harvest & Yield Totals Report (CSV)"
        : "Laporan Panen & Total Hasil Kebun (CSV)",
      description: isEn
        ? "Total yield summary, target attainment per plot, and chronological daily/weekly picking logs."
        : "Ringkasan total hasil panen, capaian target per blok, dan log petikan harian/mingguan.",
      countLabel: isEn
        ? `${plantingRecords.length} plots · ${harvestLogs.length} harvest logs`
        : `${plantingRecords.length} blok · ${harvestLogs.length} log panen`,
      disabled: plantingRecords.length === 0 && harvestLogs.length === 0,
      onExport: () => {
        const name = downloadHarvestYieldCsv(
          plantingRecords,
          harvestLogs,
          language
        );
        showExportToast(
          isEn ? `Downloaded ${name}` : `Berhasil mengunduh ${name}`
        );
      },
    },
    {
      id: "fertilizer-only",
      title: isEn
        ? "Fertilizer Applications Ledger (CSV)"
        : "Buku Catatan Aplikasi Pupuk (CSV)",
      description: isEn
        ? "Detailed NPK, potassium, calcium, and organic feed logs with plant age (DAT/HST) at application."
        : "Rincian pemakaian NPK, kalium, kalsium, dan pupuk organik beserta umur tanaman saat aplikasi.",
      countLabel: isEn
        ? `${fertilizerApps.length} entries`
        : `${fertilizerApps.length} catatan`,
      disabled: fertilizerApps.length === 0,
      onExport: () => {
        const name = downloadFertilizerLogsCsv(
          plantingRecords,
          fertilizerApps,
          language
        );
        showExportToast(
          isEn ? `Downloaded ${name}` : `Berhasil mengunduh ${name}`
        );
      },
    },
    {
      id: "plant-scans",
      title: isEn
        ? "Plant Doctor Diagnosis History (CSV)"
        : "Riwayat Diagnosis Dokter Tanaman (CSV)",
      description: isEn
        ? "Recorded leaf and pod scans with confidence scores, AI engine routing, and latency metrics."
        : "Hasil pindai daun dan buah cabai beserta skor keyakinan, rute AI perangkat/awan, dan latensi.",
      countLabel: isEn
        ? `${scanHistory.length} scans`
        : `${scanHistory.length} pindaian`,
      disabled: scanHistory.length === 0,
      onExport: () => {
        const name = downloadScanHistoryCsv(scanHistory, language);
        showExportToast(
          isEn ? `Downloaded ${name}` : `Berhasil mengunduh ${name}`
        );
      },
    },
    {
      id: "pest-reports",
      title: isEn
        ? "Regional Pest Outbreak Reports (CSV)"
        : "Laporan Peringatan Hama Wilayah (CSV)",
      description: isEn
        ? "Regional chili disease observations, coordinates, affected hectares, and agronomist verification."
        : "Laporan wabah penyakit cabai regional, koordinat lokasi, luas terdampak, dan status verifikasi.",
      countLabel: isEn
        ? `${pestReports.length} reports`
        : `${pestReports.length} laporan`,
      disabled: pestReports.length === 0,
      onExport: () => {
        const name = downloadPestReportsCsv(pestReports, language);
        showExportToast(
          isEn ? `Downloaded ${name}` : `Berhasil mengunduh ${name}`
        );
      },
    },
    {
      id: "pilot-market",
      title: isEn
        ? "Pilot Study, Benchmarks & Market Q&A (CSV)"
        : "Data Uji Pilot, Tolok Ukur & Tanya Pasar (CSV)",
      description: isEn
        ? "Farmer group feedback scores, diagnostic benchmark accuracy rows, and price advisor Q&A logs."
        : "Skor umpan balik kelompok tani, hasil uji set terpisah, dan riwayat tanya jawab harga pasar.",
      countLabel: isEn
        ? `${pilotFeedback.length} feedback · ${benchmarkRows.length} benchmarks · ${qaHistory.length} Q&A`
        : `${pilotFeedback.length} umpan balik · ${benchmarkRows.length} uji · ${qaHistory.length} tanya`,
      disabled:
        pilotFeedback.length === 0 &&
        benchmarkRows.length === 0 &&
        qaHistory.length === 0,
      onExport: () => {
        const name = downloadPilotAndMarketCsv(
          qaHistory,
          pilotFeedback,
          benchmarkRows,
          language
        );
        showExportToast(
          isEn ? `Downloaded ${name}` : `Berhasil mengunduh ${name}`
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 border-b border-[#E2E6DF] pb-5 dark:border-[#263228] sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-[#576359] dark:text-[#98A69A]">
            {isEn
              ? "SmartChilli · Workspace Configuration"
              : "SmartChilli · Konfigurasi Ruang Kerja"}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#141A15] dark:text-[#EDF2EE]">
            {isEn
              ? "Settings & Data Export"
              : "Pengaturan & Ekspor Data"}
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[#465148] dark:text-[#B8C4BA]">
            {isEn
              ? "Configure language, display theme, offline mode, regional weather hub, recurring fertilizer notifications, and export or restore your farm data."
              : "Atur bahasa, tema tampilan, simulasi luring, wilayah cuaca cabai, notifikasi pupuk berulang, serta ekspor dan cadangkan seluruh data kebun Anda."}
          </p>
        </div>

        {canExport && (
          <button
            type="button"
            onClick={() => {
              const fileName = downloadJsonBackup(buildFullBackupPayload());
              showExportToast(
                isEn
                  ? `Downloaded full backup ${fileName}`
                  : `Cadangan lengkap ${fileName} diunduh`
              );
            }}
            className="inline-flex min-h-[42px] items-center gap-2 self-start rounded-lg bg-[#15803D] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#166534] whitespace-nowrap shrink-0 dark:bg-[#149343] dark:hover:bg-[#137337] sm:self-auto"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>
              {isEn ? "Export Full Backup (JSON)" : "Ekspor Cadangan Penuh (JSON)"}
            </span>
          </button>
        )}
      </div>

      {/* Main Split Workspace: Sidebar Navigation + Active Settings Section */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left Navigation Sidebar */}
        <aside className="min-w-0 lg:col-span-3 lg:sticky lg:top-24">
          <nav
            aria-label={isEn ? "Settings categories" : "Kategori pengaturan"}
            className="flex gap-1.5 overflow-x-auto rounded-xl border border-[#E2E6DF] bg-white p-1.5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden dark:border-[#263228] dark:bg-[#151C16] lg:flex-col"
          >
            {categories.map((cat) => {
              const Icon = cat.icon;
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={`inline-flex min-h-[42px] items-center gap-2.5 rounded-lg px-3.5 py-2 text-left text-xs font-semibold transition-colors whitespace-nowrap shrink-0 lg:w-full ${
                    isActive
                      ? "bg-[#F0FDF4] text-[#15803D] dark:bg-[#0B1C16] dark:text-[#4ADE80]"
                      : "text-[#465148] hover:bg-[#F8F9F7] hover:text-[#141A15] dark:text-[#B8C4BA] dark:hover:bg-[#182019] dark:hover:text-[#EDF2EE]"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Compact Device Overview Summary */}
          <div className="mt-4 hidden rounded-xl border border-[#E2E6DF] bg-white p-4 dark:border-[#263228] dark:bg-[#151C16] lg:block">
            <p className="text-xs font-semibold text-[#141A15] dark:text-[#EDF2EE]">
              {isEn ? "Device Summary" : "Ringkasan Perangkat"}
            </p>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#576359] dark:text-[#98A69A]">
                  {isEn ? "Storage used" : "Penyimpanan"}
                </dt>
                <dd className="font-mono font-semibold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                  {storageKb} KB
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#576359] dark:text-[#98A69A]">
                  {isEn ? "Planting plots" : "Blok tanam"}
                </dt>
                <dd className="font-mono font-semibold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                  {plantingRecords.length}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#576359] dark:text-[#98A69A]">
                  {isEn ? "Pending fert alerts" : "Pengingat pupuk"}
                </dt>
                <dd className="font-mono font-semibold tabular-nums text-[#B45309] dark:text-amber-300">
                  {activePromptCount}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#576359] dark:text-[#98A69A]">
                  {isEn ? "Account" : "Akun"}
                </dt>
                <dd className="truncate font-mono text-[11px] text-[#141A15] dark:text-[#EDF2EE]">
                  {user ? getRoleLabel(user.role, language) : isEn ? "Local" : "Lokal"}
                </dd>
              </div>
            </dl>
          </div>
        </aside>

        {/* Right Main Content Pane */}
        <div className="min-w-0 space-y-6 lg:col-span-9">
          {/* SECTION 1: General & Region */}
          {activeCategory === "general" && (
            <section
              aria-labelledby="settings-general-heading"
              className="rounded-xl border border-[#E2E6DF] bg-white p-5 dark:border-[#263228] dark:bg-[#151C16] sm:p-6"
            >
              <h2
                id="settings-general-heading"
                className="font-display text-lg font-bold text-[#141A15] dark:text-[#EDF2EE]"
              >
                {isEn
                  ? "General, Connectivity & Regional Weather"
                  : "Preferensi Umum, Sinyal & Wilayah Kebun"}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#576359] dark:text-[#98A69A]">
                {isEn
                  ? "Changes apply immediately across all SmartChilli screens and stay saved on this device."
                  : "Perubahan langsung diterapkan ke seluruh halaman SmartChilli dan tersimpan di perangkat ini."}
              </p>

              <div className="mt-5 divide-y divide-[#ECEFE9] dark:divide-[#222D24]">
                {/* Language */}
                <div className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-sm font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                      {isEn ? "Interface Language" : "Bahasa Antarmuka"}
                    </p>
                    <p className="mt-0.5 text-xs text-[#576359] dark:text-[#98A69A]">
                      {isEn
                        ? "Applies to labels, AI prompts, growth terminology (HST/DAT), and CSV headers."
                        : "Berlaku untuk seluruh label, asisten AI, istilah umur tanam (HST/DAT), dan ekspor CSV."}
                    </p>
                  </div>
                  <div
                    role="group"
                    aria-label={isEn ? "Interface language" : "Bahasa antarmuka"}
                    className="inline-flex max-w-full self-start items-center gap-1 overflow-x-auto rounded-lg border border-[#E2E6DF] bg-[#F2F4F0] p-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden dark:border-[#263228] dark:bg-[#0F1410] sm:self-auto"
                  >
                    <button
                      type="button"
                      onClick={() => onChangeLanguage("id")}
                      className={`min-h-[34px] rounded-md px-3.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                        language === "id"
                          ? "bg-white text-[#15803D] shadow-xs dark:bg-[#182019] dark:text-[#4ADE80]"
                          : "text-[#576359] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
                      }`}
                    >
                      Bahasa Indonesia
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeLanguage("en")}
                      className={`min-h-[34px] rounded-md px-3.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                        language === "en"
                          ? "bg-white text-[#15803D] shadow-xs dark:bg-[#182019] dark:text-[#4ADE80]"
                          : "text-[#576359] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
                      }`}
                    >
                      English
                    </button>
                  </div>
                </div>

                {/* Theme */}
                <div className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-sm font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                      {isEn ? "Appearance Theme" : "Tema Tampilan"}
                    </p>
                    <p className="mt-0.5 text-xs text-[#576359] dark:text-[#98A69A]">
                      {isEn
                        ? "High-contrast Light mode for bright daylight fields or Dark mode for evening review."
                        : "Mode Terang kontras tinggi untuk lahan terik atau Mode Gelap untuk tinjauan malam hari."}
                    </p>
                  </div>
                  <div
                    role="group"
                    aria-label={isEn ? "Appearance theme" : "Tema tampilan"}
                    className="inline-flex self-start items-center gap-1 rounded-lg border border-[#E2E6DF] bg-[#F2F4F0] p-1 dark:border-[#263228] dark:bg-[#0F1410] sm:self-auto"
                  >
                    <button
                      type="button"
                      onClick={() => onChangeTheme("light")}
                      className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                        theme === "light"
                          ? "bg-white text-[#141A15] shadow-xs"
                          : "text-[#576359] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
                      }`}
                    >
                      <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isEn ? "Light" : "Terang"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeTheme("dark")}
                      className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                        theme === "dark"
                          ? "bg-[#182019] text-[#4ADE80] shadow-xs"
                          : "text-[#576359] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
                      }`}
                    >
                      <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isEn ? "Dark" : "Gelap"}</span>
                    </button>
                  </div>
                </div>

                {/* Connectivity & AI Mode */}
                <div className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="flex items-center gap-2 text-sm font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                      {effectiveOffline ? (
                        <WifiOff
                          className="h-4 w-4 text-[#B45309] dark:text-amber-300"
                          aria-hidden="true"
                        />
                      ) : (
                        <Wifi
                          className="h-4 w-4 text-[#15803D] dark:text-[#4ADE80]"
                          aria-hidden="true"
                        />
                      )}
                      <span>
                        {isEn
                          ? "Field Connectivity & Offline Simulation"
                          : "Mode Sinyal & Simulasi Luring"}
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs text-[#576359] dark:text-[#98A69A]">
                      {nanoStatusLabel}
                    </p>
                  </div>
                  <div className="inline-flex max-w-full self-start items-center gap-1 overflow-x-auto rounded-lg border border-[#E2E6DF] bg-[#F2F4F0] p-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden dark:border-[#263228] dark:bg-[#0F1410] sm:self-auto">
                    <button
                      type="button"
                      disabled={!browserOnline}
                      onClick={() => onToggleSimulateOffline(false)}
                      className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                        !simulateOffline && browserOnline
                          ? "bg-white text-[#15803D] shadow-xs dark:bg-[#182019] dark:text-[#4ADE80]"
                          : "text-[#576359] disabled:opacity-50 dark:text-[#98A69A]"
                      }`}
                    >
                      {isEn ? "Hybrid Online" : "Hibrida Daring"}
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleSimulateOffline(true)}
                      className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                        simulateOffline || !browserOnline
                          ? "bg-[#B45309] text-white shadow-xs dark:bg-[#A24B08]"
                          : "text-[#576359] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
                      }`}
                    >
                      {isEn ? "Simulate Offline" : "Simulasi Luring"}
                    </button>
                  </div>
                </div>

                {/* Regional Weather & Chili Sentra Location */}
                <div className="flex flex-col justify-between gap-4 py-4 lg:flex-row lg:items-center">
                  <div>
                    <p className="flex items-center gap-2 text-sm font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                      <MapPin
                        className="h-4 w-4 text-[#15803D] dark:text-[#4ADE80]"
                        aria-hidden="true"
                      />
                      <span>
                        {isEn
                          ? "Default Chili Weather & Disease Region"
                          : "Wilayah Sentra Cuaca & Penyakit Bawaan"}
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs text-[#576359] dark:text-[#98A69A]">
                      {weatherReport
                        ? isEn
                          ? `Active location: ${weatherReport.locationLabel} (${locationSource === "gps" ? "Device GPS" : "Selected Hub"})`
                          : `Lokasi aktif: ${weatherReport.locationLabel} (${locationSource === "gps" ? "GPS Perangkat" : "Sentra Pilihan"})`
                        : isEn
                        ? "Choose a chili growing hub or allow device GPS for local rain and disease risk alerts."
                        : "Pilih sentra tanam cabai atau gunakan GPS perangkat untuk peringatan hujan & risiko patek."}
                    </p>
                  </div>

                  <div className="flex w-full flex-wrap items-center gap-2 lg:w-auto">
                    <select
                      aria-label={
                        isEn ? "Default chili region hub" : "Sentra wilayah cabai bawaan"
                      }
                      value={selectedHubId}
                      disabled={effectiveOffline}
                      onChange={(e) => {
                        if (e.target.value) onSelectWeatherHub(e.target.value);
                      }}
                      className="min-h-[38px] min-w-0 max-w-full flex-1 rounded-lg border border-[#D7DDD4] bg-[#F8F9F7] px-3 text-xs font-medium text-[#141A15] focus:border-[#15803D] focus:outline-none disabled:opacity-50 dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE] sm:flex-initial"
                    >
                      <option value="">
                        {isEn ? "Select chili region..." : "Pilih wilayah sentra..."}
                      </option>
                      {REGIONAL_CHILI_HUBS.map((hub) => (
                        <option key={hub.id} value={hub.id}>
                          {isEn ? hub.labelEn : hub.labelId}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      disabled={effectiveOffline || weatherLoading}
                      onClick={() => void onRequestGpsWeather()}
                      className="min-h-[38px] rounded-lg border border-[#D7DDD4] bg-white px-3 py-1.5 text-xs font-semibold text-[#141A15] hover:bg-[#F8F9F7] disabled:opacity-50 dark:border-[#2E3C30] dark:bg-[#0E120E] dark:text-[#EDF2EE]"
                    >
                      {isEn ? "Use My GPS" : "Gunakan GPS"}
                    </button>

                    {weatherReport && (
                      <button
                        type="button"
                        disabled={effectiveOffline || weatherLoading}
                        onClick={onRefreshWeather}
                        aria-label={isEn ? "Refresh weather" : "Perbarui cuaca"}
                        className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-lg border border-[#D7DDD4] bg-white text-[#465148] hover:text-[#141A15] disabled:opacity-50 dark:border-[#2E3C30] dark:bg-[#0E120E] dark:text-[#B8C4BA]"
                      >
                        <RefreshCw
                          className={`h-4 w-4 ${weatherLoading ? "animate-spin" : ""}`}
                          aria-hidden="true"
                        />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* SECTION 2: Notifications & Recurring Prompts */}
          {activeCategory === "notifications" && (
            <section
              aria-labelledby="settings-notif-heading"
              className="rounded-xl border border-[#E2E6DF] bg-white p-5 dark:border-[#263228] dark:bg-[#151C16] sm:p-6"
            >
              <h2
                id="settings-notif-heading"
                className="font-display text-lg font-bold text-[#141A15] dark:text-[#EDF2EE]"
              >
                {isEn
                  ? "Notifications & Recurring Fertilizer Prompts"
                  : "Notifikasi Perangkat & Pengingat Pupuk Berulang"}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#576359] dark:text-[#98A69A]">
                {isEn
                  ? "Control OS browser push alerts, recurring reminder cadence, and harvest-phase nutrition prompts."
                  : "Atur izin notifikasi sistem, interval pengulangan pengingat pupuk, dan pengingat pemeliharaan fase panen."}
              </p>

              <div className="mt-5 divide-y divide-[#ECEFE9] dark:divide-[#222D24]">
                {/* Recurring Prompt Toggle */}
                <div className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-sm font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                      {isEn
                        ? "Recurring Fertilizer Log Prompts"
                        : "Pengingat Berulang Catat Aplikasi Pupuk"}
                    </p>
                    <p className="mt-0.5 font-mono text-xs tabular-nums text-[#576359] dark:text-[#98A69A]">
                      {isEn
                        ? `${activePromptCount} pending · ${snoozedPromptCount} snoozed · ${formatCadenceLabel(recurringSettings.cadence, language)}`
                        : `${activePromptCount} belum dicatat · ${snoozedPromptCount} ditunda · ${formatCadenceLabel(recurringSettings.cadence, language)}`}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateRecurringSettings({
                        ...recurringSettings,
                        enabled: !recurringSettings.enabled,
                      })
                    }
                    className={`min-h-[38px] rounded-lg border px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      recurringSettings.enabled
                        ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D] dark:border-emerald-800/60 dark:bg-[#0D1E17] dark:text-[#4ADE80]"
                        : "border-[#D7DDD4] bg-[#F8F9F7] text-[#465148] dark:border-[#2E3C30] dark:bg-[#182019] dark:text-[#B8C4BA]"
                    }`}
                  >
                    {recurringSettings.enabled
                      ? isEn
                        ? "Enabled"
                        : "Aktif"
                      : isEn
                      ? "Paused"
                      : "Dijeda"}
                  </button>
                </div>

                {/* Repeat Cadence */}
                <div className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-sm font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                      {isEn ? "Repeat Interval" : "Interval Pengulangan"}
                    </p>
                    <p className="mt-0.5 text-xs text-[#576359] dark:text-[#98A69A]">
                      {isEn
                        ? "How often SmartChilli re-notifies for due unlogged fertilization milestones."
                        : "Seberapa sering pengingat dikirim ulang selama jadwal pemupukan belum dicatat."}
                    </p>
                  </div>
                  <div className="inline-flex self-start items-center gap-1 rounded-lg border border-[#E2E6DF] bg-[#F2F4F0] p-1 dark:border-[#263228] dark:bg-[#0F1410] sm:self-auto">
                    {CADENCE_OPTIONS.map((cadence) => {
                      const active = recurringSettings.cadence === cadence;
                      return (
                        <button
                          key={cadence}
                          type="button"
                          onClick={() =>
                            onUpdateRecurringSettings({
                              ...recurringSettings,
                              cadence,
                            })
                          }
                          className={`min-h-[34px] rounded-md px-3.5 py-1 font-mono text-xs font-semibold tabular-nums transition-colors ${
                            active
                              ? "bg-white text-[#15803D] shadow-xs dark:bg-[#182019] dark:text-[#4ADE80]"
                              : "text-[#576359] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
                          }`}
                        >
                          {cadence === "24h"
                            ? isEn
                              ? "Daily (24h)"
                              : "Harian (24j)"
                            : cadence}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Biweekly Harvest Feed */}
                <div className="py-4">
                  <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm text-[#141A15] dark:text-[#EDF2EE]">
                    <input
                      type="checkbox"
                      checked={recurringSettings.includeBiweeklyHarvestFeed}
                      onChange={(e) =>
                        onUpdateRecurringSettings({
                          ...recurringSettings,
                          includeBiweeklyHarvestFeed: e.target.checked,
                        })
                      }
                      className="h-4 w-4 rounded border-[#D7DDD4] accent-[#15803D]"
                    />
                    <span className="font-medium">
                      {isEn
                        ? "Include biweekly harvest-phase potassium/calcium maintenance reminders (79+ DAT)"
                        : "Sertakan pengingat pupuk pemeliharaan kalium/kalsium 2 mingguan saat fase panen (79+ HST)"}
                    </span>
                  </label>
                </div>

                {/* OS Notification Permission */}
                <div className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-sm font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                      {isEn ? "Device / Browser Notifications" : "Notifikasi Sistem Perangkat"}
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-[#576359] dark:text-[#98A69A]">
                      {isEn ? "Browser permission:" : "Status izin:"} {browserPermission} ·{" "}
                      {notifOptIn
                        ? isEn
                          ? "Harvest alerts opted in"
                          : "Pengingat panen aktif"
                        : isEn
                        ? "Harvest alerts opted out"
                        : "Pengingat panen nonaktif"}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleEnableBrowserNotif()}
                      className="min-h-[38px] rounded-lg border border-[#D7DDD4] bg-[#F8F9F7] px-3.5 py-1.5 text-xs font-semibold text-[#141A15] hover:bg-[#ECEFE9] dark:border-[#2E3C30] dark:bg-[#182019] dark:text-[#EDF2EE]"
                    >
                      {browserPermission === "granted" && notifOptIn
                        ? isEn
                          ? "OS Alerts Active"
                          : "Izin Sistem Aktif"
                        : isEn
                        ? "Enable OS Alerts"
                        : "Aktifkan Izin Browser"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCheckNotifNow()}
                      className="min-h-[38px] rounded-lg border border-[#D7DDD4] bg-white px-3.5 py-1.5 text-xs font-medium text-[#465148] hover:text-[#141A15] dark:border-[#2E3C30] dark:bg-[#0E120E] dark:text-[#B8C4BA]"
                    >
                      {isEn ? "Test Prompt Now" : "Uji Kirim Pengingat"}
                    </button>
                  </div>
                </div>

                {/* Quick Actions */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={snoozedPromptCount === 0}
                      onClick={handleClearSnoozes}
                      className="min-h-[36px] rounded-lg border border-[#D7DDD4] bg-white px-3 py-1.5 text-xs font-medium text-[#465148] hover:text-[#141A15] disabled:opacity-45 dark:border-[#2E3C30] dark:bg-[#0E120E] dark:text-[#B8C4BA]"
                    >
                      {isEn ? "Clear All Snoozes" : "Hapus Semua Tunda"}
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigateTab("records")}
                      className="min-h-[36px] rounded-lg bg-[#15803D] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#166534] dark:bg-[#149343] dark:hover:bg-[#137337]"
                    >
                      {isEn ? "Open Planting Log" : "Buka Catatan Tanam"}
                    </button>
                  </div>

                  {notifFeedback && (
                    <span className="text-xs font-medium text-[#15803D] dark:text-[#4ADE80]">
                      {notifFeedback}
                    </span>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* SECTION 3: Export Data & Backups */}
          {activeCategory === "export" && (
            <div className="space-y-6">
              {exportFeedback && (
                <div
                  role="status"
                  className="flex items-center gap-2 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3 text-xs font-medium text-[#15803D] dark:border-emerald-800/60 dark:bg-emerald-950/35 dark:text-[#4ADE80]"
                >
                  <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{exportFeedback}</span>
                </div>
              )}

              {/* Full JSON Backup & Restore Card */}
              <section
                aria-labelledby="backup-json-heading"
                className="rounded-xl border border-[#E2E6DF] bg-white p-5 dark:border-[#263228] dark:bg-[#151C16] sm:p-6"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h2
                      id="backup-json-heading"
                      className="font-display text-lg font-bold text-[#141A15] dark:text-[#EDF2EE]"
                    >
                      {isEn
                        ? "Full Workspace Backup & Restore (JSON)"
                        : "Cadangan & Pemulihan Ruang Kerja Lengkap (JSON)"}
                    </h2>
                    <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#576359] dark:text-[#98A69A]">
                      {isEn
                        ? "Export every dataset (plots, fertilizer logs, harvest logs, plant scans, pest reports, Q&A, pilot study) plus all settings into one portable JSON archive."
                        : "Ekspor seluruh data kebun (blok tanam, pupuk, panen, pindai tanaman, laporan hama, tanya jawab, uji pilot) beserta semua pengaturan dalam satu berkas JSON."}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const fileName = downloadJsonBackup(buildFullBackupPayload());
                      showExportToast(
                        isEn
                          ? `Downloaded ${fileName}`
                          : `Berhasil mengunduh ${fileName}`
                      );
                    }}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#15803D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#166534] whitespace-nowrap shrink-0 dark:bg-[#149343] dark:hover:bg-[#137337]"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {isEn ? "Download JSON Backup" : "Unduh Cadangan JSON"}
                    </span>
                  </button>
                </div>

                {/* Restore JSON Row (Admin only) */}
                {canManageWorkspace ? (
                  <div className="mt-5 flex flex-col justify-between gap-3 border-t border-[#ECEFE9] pt-4 dark:border-[#222D24] sm:flex-row sm:items-center">
                    <div>
                      <p className="text-xs font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                        {isEn
                          ? "Restore from JSON Backup File"
                          : "Pulihkan dari Berkas Cadangan JSON"}
                      </p>
                      <p className="mt-0.5 text-xs text-[#576359] dark:text-[#98A69A]">
                        {isEn
                          ? "Choose Merge to keep existing records or Replace to overwrite local storage."
                          : "Pilih Gabung untuk mempertahankan data lama atau Timpa untuk mengganti data lokal."}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="inline-flex items-center gap-1 rounded-lg border border-[#E2E6DF] bg-[#F2F4F0] p-0.5 dark:border-[#263228] dark:bg-[#0F1410]">
                        <button
                          type="button"
                          onClick={() => setRestoreMode("merge")}
                          className={`min-h-[30px] rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                            restoreMode === "merge"
                              ? "bg-white text-[#15803D] shadow-xs dark:bg-[#182019] dark:text-[#4ADE80]"
                              : "text-[#576359] dark:text-[#98A69A]"
                          }`}
                        >
                          {isEn ? "Merge" : "Gabung"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setRestoreMode("replace")}
                          className={`min-h-[30px] rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                            restoreMode === "replace"
                              ? "bg-white text-[#B45309] shadow-xs dark:bg-[#182019] dark:text-amber-300"
                              : "text-[#576359] dark:text-[#98A69A]"
                          }`}
                        >
                          {isEn ? "Replace" : "Timpa"}
                        </button>
                      </div>

                      <input
                        ref={importFileRef}
                        type="file"
                        accept=".json,application/json"
                        onChange={(e) => void handleImportBackupFile(e)}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => importFileRef.current?.click()}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D7DDD4] bg-[#F8F9F7] px-3.5 py-1.5 text-xs font-semibold text-[#141A15] hover:bg-[#ECEFE9] dark:border-[#2E3C30] dark:bg-[#182019] dark:text-[#EDF2EE]"
                      >
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {isEn ? "Import JSON File" : "Impor Berkas JSON"}
                        </span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-4 border-t border-[#ECEFE9] pt-3 text-xs text-[#576359] dark:border-[#222D24] dark:text-[#98A69A]">
                    {isEn
                      ? "Workspace restore/overwrite from JSON backup is restricted to Admin accounts."
                      : "Pemulihan/timpa ruang kerja dari cadangan JSON hanya diizinkan untuk akun Admin."}
                  </p>
                )}

                {restoreError && (
                  <p className="mt-2.5 text-xs font-medium text-[#B91C1C] dark:text-red-400">
                    {restoreError}
                  </p>
                )}
              </section>

              {/* Individual CSV Spreadsheet Exports */}
              <section
                aria-labelledby="csv-exports-heading"
                className="rounded-xl border border-[#E2E6DF] bg-white p-5 dark:border-[#263228] dark:bg-[#151C16] sm:p-6"
              >
                <div className="flex items-center gap-2">
                  <FileSpreadsheet
                    className="h-4.5 w-4.5 text-[#15803D] dark:text-[#4ADE80]"
                    aria-hidden="true"
                  />
                  <h2
                    id="csv-exports-heading"
                    className="font-display text-lg font-bold text-[#141A15] dark:text-[#EDF2EE]"
                  >
                    {isEn
                      ? "Spreadsheet CSV Exports by Dataset"
                      : "Ekspor Spreadsheet CSV per Dataset"}
                  </h2>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#576359] dark:text-[#98A69A]">
                  {isEn
                    ? "UTF-8 BOM formatted spreadsheets ready for Microsoft Excel and Google Sheets with formula-injection protection."
                    : "Berkas CSV berformat UTF-8 BOM siap dibuka di Microsoft Excel maupun Google Sheets."}
                </p>

                <div className="mt-4 divide-y divide-[#ECEFE9] dark:divide-[#222D24]">
                  {csvDatasets.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-xs text-[#576359] dark:text-[#98A69A]">
                          {item.description}
                        </p>
                        <p className="mt-1 font-mono text-[11px] tabular-nums text-[#465148] dark:text-[#B8C4BA]">
                          {item.countLabel}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={item.disabled}
                        onClick={item.onExport}
                        className="inline-flex min-h-[38px] items-center gap-1.5 self-start rounded-lg border border-[#D7DDD4] bg-[#F8F9F7] px-3.5 py-1.5 text-xs font-semibold text-[#15803D] hover:border-[#15803D] hover:bg-[#F0FDF4] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0 dark:border-[#2E3C30] dark:bg-[#0E120E] dark:text-[#4ADE80] dark:hover:bg-[#1B291E] sm:self-auto"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isEn ? "Export CSV" : "Ekspor CSV"}</span>
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* SECTION 4: Local Storage & Demo Data */}
          {activeCategory === "data" && (
            <section
              aria-labelledby="settings-storage-heading"
              className="rounded-xl border border-[#E2E6DF] bg-white p-5 dark:border-[#263228] dark:bg-[#151C16] sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2
                    id="settings-storage-heading"
                    className="flex items-center gap-2 font-display text-lg font-bold text-[#141A15] dark:text-[#EDF2EE]"
                  >
                    <HardDrive
                      className="h-4.5 w-4.5 text-[#15803D] dark:text-[#4ADE80]"
                      aria-hidden="true"
                    />
                    <span>
                      {isEn
                        ? "Device Storage, Demo Seed & Data Reset"
                        : "Penyimpanan Perangkat, Data Demo & Reset"}
                    </span>
                  </h2>
                  <p className="mt-1 text-xs text-[#576359] dark:text-[#98A69A]">
                    {isEn
                      ? `Total browser local storage occupied: ${storageKb} KB`
                      : `Total ruang penyimpanan lokal terpakai: ${storageKb} KB`}
                  </p>
                </div>

                {dataFeedback && (
                  <span className="text-xs font-medium text-[#15803D] dark:text-[#4ADE80]">
                    {dataFeedback}
                  </span>
                )}
              </div>

              {/* Storage Table */}
              <div className="mt-4 overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E6DF] text-[11px] font-medium text-[#576359] dark:border-[#263228] dark:text-[#98A69A]">
                      <th className="py-2 pr-3">{isEn ? "Dataset" : "Dataset"}</th>
                      <th className="py-2 text-right">
                        {isEn ? "Records Stored" : "Jumlah Catatan"}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECEFE9] dark:divide-[#222D24]">
                    {[
                      {
                        label: isEn ? "Planting Plots" : "Blok Tanam",
                        count: plantingRecords.length,
                      },
                      {
                        label: isEn ? "Fertilizer Applications" : "Aplikasi Pupuk",
                        count: fertilizerApps.length,
                      },
                      {
                        label: isEn ? "Harvest Yield Logs" : "Log Hasil Panen",
                        count: harvestLogs.length,
                      },
                      {
                        label: isEn ? "Plant Doctor Scans" : "Hasil Pindai Penyakit",
                        count: scanHistory.length,
                      },
                      {
                        label: isEn ? "Regional Pest Reports" : "Laporan Hama Wilayah",
                        count: pestReports.length,
                      },
                      {
                        label: isEn ? "Market Price Q&A" : "Tanya Jawab Pasar",
                        count: qaHistory.length,
                      },
                      {
                        label: isEn ? "Pilot Feedback & Inference Logs" : "Umpan Balik & Log Inferensi",
                        count: pilotFeedback.length + inferenceLogs.length,
                      },
                    ].map((row) => (
                      <tr key={row.label}>
                        <td className="py-2.5 pr-3 font-medium text-[#141A15] dark:text-[#EDF2EE]">
                          {row.label}
                        </td>
                        <td className="py-2.5 text-right font-mono font-semibold tabular-nums text-[#465148] dark:text-[#B8C4BA]">
                          {row.count}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Demo Restore & Clear Actions */}
              <div className="mt-6 space-y-4 border-t border-[#E2E6DF] pt-5 dark:border-[#263228]">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-sm font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                      {isEn
                        ? "Restore Sample Field Datasets"
                        : "Muat Ulang Data Contoh Lapangan"}
                    </p>
                    <p className="mt-0.5 text-xs text-[#576359] dark:text-[#98A69A]">
                      {isEn
                        ? "Safely merges any missing demo planting blocks, fertilizer/harvest logs, or 30-day regional pest reports."
                        : "Mengisi kembali blok tanam demo, log pupuk/panen, atau laporan hama 30 hari yang belum ada."}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const res = onLoadDemoData();
                        showDataToast(
                          isEn
                            ? `Added ${res.addedRecordsCount} plots, ${res.addedFertilizersCount} fertilizer logs, ${res.addedHarvestLogsCount} harvest logs.`
                            : `Ditambahkan ${res.addedRecordsCount} blok, ${res.addedFertilizersCount} log pupuk, ${res.addedHarvestLogsCount} log panen.`
                        );
                      }}
                      className="min-h-[38px] rounded-lg border border-[#D7DDD4] bg-[#F8F9F7] px-3.5 py-1.5 text-xs font-semibold text-[#15803D] hover:bg-[#F0FDF4] dark:border-[#2E3C30] dark:bg-[#182019] dark:text-[#4ADE80]"
                    >
                      {isEn ? "Load Planting Demo" : "Muat Demo Tanam"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const count = onRestoreDefaultPestReports();
                        showDataToast(
                          isEn
                            ? `Pest reports synced (${count} total).`
                            : `Laporan hama dipulihkan (${count} total).`
                        );
                      }}
                      className="min-h-[38px] rounded-lg border border-[#D7DDD4] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#141A15] hover:bg-[#F8F9F7] dark:border-[#2E3C30] dark:bg-[#0E120E] dark:text-[#EDF2EE]"
                    >
                      {isEn ? "Restore Pest Demo" : "Pulihkan Demo Hama"}
                    </button>
                  </div>
                </div>

                {/* Clear Scan & Market History */}
                <div className="flex flex-col justify-between gap-3 border-t border-[#ECEFE9] pt-4 dark:border-[#222D24] sm:flex-row sm:items-center">
                  <div>
                    <p className="text-sm font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                      {isEn
                        ? "Clear Plant Scans, Market Q&A & Logs"
                        : "Bersihkan Riwayat Pindai, Tanya Pasar & Log AI"}
                    </p>
                    <p className="mt-0.5 text-xs text-[#576359] dark:text-[#98A69A]">
                      {isEn
                        ? "Removes diagnostic scan history, Q&A answers, and latency telemetry while keeping planting logs intact."
                        : "Menghapus riwayat pindai penyakit dan tanya pasar tanpa mengubah catatan tanam."}
                    </p>
                  </div>

                  {!confirmClearScans ? (
                    <button
                      type="button"
                      onClick={() => setConfirmClearScans(true)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 self-start rounded-lg border border-[#D7DDD4] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#B91C1C] hover:border-red-300 hover:bg-[#FEF2F2] dark:border-[#2E3C30] dark:bg-[#0E120E] dark:text-red-400 sm:self-auto"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isEn ? "Clear Scans & Q&A" : "Hapus Pindai & Q&A"}</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onClearScanAndQaData();
                          setConfirmClearScans(false);
                          showDataToast(
                            isEn
                              ? "Cleared scan history, Q&A, and inference logs."
                              : "Riwayat pindai, Q&A, dan log inferensi dihapus."
                          );
                        }}
                        className="min-h-[36px] rounded-lg bg-[#B91C1C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#991B1B] dark:bg-[#A71919] dark:hover:bg-[#8A1818]"
                      >
                        {isEn ? "Confirm Clear" : "Konfirmasi Hapus"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearScans(false)}
                        className="min-h-[36px] rounded-lg border border-[#D7DDD4] px-3 py-1.5 text-xs font-medium text-[#465148] dark:border-[#2E3C30] dark:text-[#B8C4BA]"
                      >
                        {isEn ? "Cancel" : "Batal"}
                      </button>
                    </div>
                  )}
                </div>

                {/* Clear Planting, Fertilizer & Harvest Data */}
                <div className="flex flex-col justify-between gap-3 border-t border-[#ECEFE9] pt-4 dark:border-[#222D24] sm:flex-row sm:items-center">
                  <div>
                    <p className="text-sm font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                      {isEn
                        ? "Clear Planting Plots, Fertilizer & Harvest Logs"
                        : "Hapus Semua Blok Tanam, Pupuk & Hasil Panen"}
                    </p>
                    <p className="mt-0.5 text-xs text-[#576359] dark:text-[#98A69A]">
                      {isEn
                        ? "Export a JSON backup or CSV first before wiping your plot records."
                        : "Disarankan mengekspor cadangan JSON atau CSV terlebih dahulu sebelum menghapus."}
                    </p>
                  </div>

                  {!confirmClearPlanting ? (
                    <button
                      type="button"
                      onClick={() => setConfirmClearPlanting(true)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 self-start rounded-lg border border-[#D7DDD4] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#B91C1C] hover:border-red-300 hover:bg-[#FEF2F2] dark:border-[#2E3C30] dark:bg-[#0E120E] dark:text-red-400 sm:self-auto"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isEn ? "Clear Planting Data" : "Hapus Data Tanam"}</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onClearPlantingData();
                          setConfirmClearPlanting(false);
                          showDataToast(
                            isEn
                              ? "All planting, fertilizer, and harvest logs cleared."
                              : "Seluruh data blok tanam, pupuk, dan panen telah dihapus."
                          );
                        }}
                        className="min-h-[36px] rounded-lg bg-[#B91C1C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#991B1B] dark:bg-[#A71919] dark:hover:bg-[#8A1818]"
                      >
                        {isEn ? "Confirm Wipe" : "Ya, Hapus Semua"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearPlanting(false)}
                        className="min-h-[36px] rounded-lg border border-[#D7DDD4] px-3 py-1.5 text-xs font-medium text-[#465148] dark:border-[#2E3C30] dark:text-[#B8C4BA]"
                      >
                        {isEn ? "Cancel" : "Batal"}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* SECTION 5: Account & Team Role Access */}
          {activeCategory === "account" && (
            <div className="space-y-6">
              <AuthGateCard language={language} />
              <RoleManagementPanel language={language} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
