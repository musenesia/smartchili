import { useEffect, useState } from "react";
import {
  BarChart3,
  BellRing,
  CheckCircle2,
  Database,
  Download,
  Droplets,
  Flag,
  Lock,
  Plus,
  QrCode,
  ShieldAlert,
  Sprout,
  Trash2,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { getVarietyLocalized } from "../data/chiliData";
import { downloadPlantingCsvReport } from "../services/csvExport";
import { formatCadenceLabel } from "../services/fertilizerNotifications";
import {
  computeHst,
  daysAgoIsoDate,
  formatDueLabel,
  formatLocalIsoDate,
  getMilestonesForVariety,
  sendBrowserReminderNotification,
} from "../services/plantingSchedule";
import type {
  AppLanguage,
  ChiliVarietyId,
  FertilizerApplication,
  FertilizerPrefillDraft,
  HarvestLogEntry,
  InferenceLogEntry,
  LocalWeatherReport,
  PlantingRecord,
  PlantingReminder,
  PlantScanRecord,
  RecurringFertilizerPrompt,
  RecurringNotificationSettings,
} from "../types";
import { MilestoneTimelineCard } from "./MilestoneTimelineCard";
import { PlantingAiInsightsCard } from "./PlantingAiInsightsCard";
import { PlantingComparisonCard } from "./PlantingComparisonCard";
import { PlantingDiseaseSection } from "./PlantingDiseaseSection";
import { PlantingFertilizationSection } from "./PlantingFertilizationSection";
import { PlantingGanttChart } from "./PlantingGanttChart";
import { PlantingHarvestSection } from "./PlantingHarvestSection";
import { PlantingStatsSummary } from "./PlantingStatsSummary";
import { QrFieldSignModal } from "./QrFieldSignModal";
import { ScannedBlockDetailCard } from "./ScannedBlockDetailCard";

interface PlantingRecordsViewProps {
  language: AppLanguage;
  records: PlantingRecord[];
  reminders: PlantingReminder[];
  fertilizerApplications: FertilizerApplication[];
  harvestLogs: HarvestLogEntry[];
  scanHistory?: PlantScanRecord[];
  weatherReport?: LocalWeatherReport | null;
  isOffline?: boolean;
  notifOptIn: boolean;
  onToggleNotifOptIn: (val: boolean) => void;
  recurringPrompts: RecurringFertilizerPrompt[];
  recurringSettings: RecurringNotificationSettings;
  fertilizerPrefillDraft?: FertilizerPrefillDraft | null;
  onUpdateRecurringSettings: (next: RecurringNotificationSettings) => void;
  onSendCheckNotification: () => Promise<string>;
  onQuickLogPrompt: (prompt: RecurringFertilizerPrompt) => void;
  onSnoozePrompt: (promptKey: string, hours?: number) => void;
  onUnsnoozePrompt: (promptKey: string) => void;
  onAddRecord: (record: PlantingRecord) => void;
  onUpdateRecord: (record: PlantingRecord) => void;
  onToggleMilestone: (recordId: string, milestoneId: string) => void;
  onDismissReminder: (recordId: string, milestoneId: string) => void;
  onDeleteRecord: (recordId: string) => void;
  onAddFertilizerApplication: (
    entry: FertilizerApplication,
    completedMilestoneId?: string
  ) => void;
  onDeleteFertilizerApplication: (id: string) => void;
  onAddHarvestLog: (entry: HarvestLogEntry) => void;
  onDeleteHarvestLog: (id: string) => void;
  onLoadDemoData?: () => {
    addedRecordsCount: number;
    addedFertilizersCount: number;
    addedHarvestLogsCount: number;
  };
  onLogInference?: (entry: InferenceLogEntry) => void;
  onSelectWeatherHub?: (hubId: string) => void;
  focusedBlockId?: string | null;
  scannedFallbackRecord?: PlantingRecord | null;
  onClearFocusedBlock?: () => void;
}

export function PlantingRecordsView({
  language,
  records,
  reminders,
  fertilizerApplications,
  harvestLogs,
  scanHistory = [],
  weatherReport = null,
  isOffline = false,
  notifOptIn,
  onToggleNotifOptIn,
  recurringPrompts,
  recurringSettings,
  fertilizerPrefillDraft = null,
  onUpdateRecurringSettings,
  onSendCheckNotification,
  onQuickLogPrompt,
  onSnoozePrompt,
  onUnsnoozePrompt,
  onAddRecord,
  onUpdateRecord,
  onToggleMilestone,
  onDismissReminder,
  onDeleteRecord,
  onAddFertilizerApplication,
  onDeleteFertilizerApplication,
  onAddHarvestLog,
  onDeleteHarvestLog,
  onLoadDemoData,
  onLogInference,
  onSelectWeatherHub,
  focusedBlockId = null,
  scannedFallbackRecord = null,
  onClearFocusedBlock,
}: PlantingRecordsViewProps) {
  const { can } = useAuth();
  const canWritePlantings = can("plantings:write");
  const canDeletePlantings = can("plantings:delete");
  const canWriteFertilizer = can("fertilizer:write");
  const canWriteHarvest = can("harvest:write");
  const canRunInsights = can("insights:run");
  const canManageNotifs = can("settings:notifications");
  const canExportCsvPerm = can("export:csv");
  const canPrintQr = can("qr:print");
  const isReadOnlyPlots = !canWritePlantings;

  const isEn = language === "en";
  const [blockName, setBlockName] = useState("");
  const [varietyId, setVarietyId] = useState<ChiliVarietyId>("cmk");
  const [plantedDate, setPlantedDate] = useState(() => formatLocalIsoDate(new Date()));
  const [areaNote, setAreaNote] = useState("");
  const [expectedHarvestInput, setExpectedHarvestInput] = useState("");
  const [notifFeedback, setNotifFeedback] = useState<string | null>(null);
  const [csvFeedback, setCsvFeedback] = useState<string | null>(null);
  const [demoFeedback, setDemoFeedback] = useState<string | null>(null);
  const [previewBlockId, setPreviewBlockId] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<
    "plots" | "harvest" | "fertilization" | "disease"
  >("plots");
  const [growthTimelineTab, setGrowthTimelineTab] = useState<
    "gantt" | "milestones"
  >("gantt");
  const [qrModalState, setQrModalState] = useState<{
    open: boolean;
    recordId: string | null;
    batchMode: boolean;
  }>({ open: false, recordId: null, batchMode: false });

  useEffect(() => {
    if (fertilizerPrefillDraft) {
      setActiveSection("fertilization");
    }
  }, [fertilizerPrefillDraft]);

  const activeDetailId = previewBlockId || focusedBlockId;
  const matchedLocalDetail = activeDetailId
    ? records.find((r) => r.id === activeDetailId) ?? null
    : null;
  const activeDetailRecord =
    matchedLocalDetail ??
    (activeDetailId && scannedFallbackRecord?.id === activeDetailId
      ? scannedFallbackRecord
      : null);
  const isDetailSavedLocally = Boolean(matchedLocalDetail);

  const browserNotifSupported =
    typeof window !== "undefined" && "Notification" in window;
  const browserPermission = browserNotifSupported
    ? Notification.permission
    : "unsupported";

  const activeAlerts = reminders.filter((r) => !r.isCompleted && !r.isDismissed);
  const harvestReminders = activeAlerts.filter(
    (r) => r.milestone.type === "harvest"
  );
  const fertilizationReminders = activeAlerts.filter(
    (r) => r.milestone.type === "fertilization"
  );
  const dueOrUpcomingAlerts = activeAlerts.filter(
    (r) => r.urgency === "due" || r.urgency === "upcoming"
  );

  const dayUnit = isEn ? "DAT" : "HST";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWritePlantings || !blockName.trim() || !plantedDate) return;
    const parsedExpected =
      expectedHarvestInput.trim() === "" ? undefined : Number(expectedHarvestInput);
    const validExpected =
      parsedExpected !== undefined && !Number.isNaN(parsedExpected) && parsedExpected > 0
        ? parsedExpected
        : undefined;

    const record: PlantingRecord = {
      id: `plant-${Date.now()}`,
      blockName: blockName.trim(),
      varietyId,
      plantedDate,
      areaNote: areaNote.trim() || (isEn ? "Main plot" : "Lahan utama"),
      expectedHarvestKg: validExpected,
      completedMilestones: [],
      dismissedReminders: [],
      createdAt: new Date().toLocaleDateString(isEn ? "en-US" : "id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
    };
    onAddRecord(record);
    setBlockName("");
    setAreaNote("");
    setExpectedHarvestInput("");
  };

  const addQuickPreset = (daysAgo: number, label: string, vId: ChiliVarietyId) => {
    if (!canWritePlantings) return;
    const record: PlantingRecord = {
      id: `plant-${Date.now()}-${daysAgo}`,
      blockName: label,
      varietyId: vId,
      plantedDate: daysAgoIsoDate(daysAgo),
      areaNote: isEn ? "1,200 plants" : "1.200 batang",
      expectedHarvestKg: daysAgo > 30 ? 540 : 480,
      actualHarvestKg: daysAgo > 30 ? 505 : undefined,
      completedMilestones: daysAgo > 30 ? ["fert-14", "fert-30"] : [],
      dismissedReminders: [],
      createdAt: new Date().toLocaleDateString(isEn ? "en-US" : "id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
    };
    onAddRecord(record);
  };

  const handleApplyEstimateToNewRecord = (
    estVarietyId: ChiliVarietyId,
    estAreaNote: string,
    estimatedKg: number
  ) => {
    setVarietyId(estVarietyId);
    setAreaNote(estAreaNote);
    setExpectedHarvestInput(String(estimatedKg));
    if (activeSection !== "plots") {
      setActiveSection("plots");
    }
  };

  const handleEnableBrowserNotif = async () => {
    if (!browserNotifSupported) {
      setNotifFeedback(
        isEn
          ? "This browser does not support system notifications; reminders still appear inside the app."
          : "Peramban ini tidak mendukung notifikasi sistem; pengingat tetap tampil di aplikasi."
      );
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      if (permission === "granted") {
        onToggleNotifOptIn(true);
        const top = dueOrUpcomingAlerts[0];
        sendBrowserReminderNotification(
          isEn ? "SmartChili Notifications Active" : "Notifikasi SmartChili Aktif",
          top
            ? `${top.blockName}: ${top.milestone.title} (${formatDueLabel(top.dueInDays, language)})`
            : isEn
              ? "You will receive reminders for chili fertilization cycles and harvest windows."
              : "Anda akan menerima pengingat siklus pemupukan dan periode panen cabai."
        );
        setNotifFeedback(
          isEn ? "Device notifications enabled." : "Notifikasi perangkat aktif."
        );
      } else {
        onToggleNotifOptIn(false);
        setNotifFeedback(
          isEn
            ? "Notification permission was not granted; reminders still appear inside the app."
            : "Izin notifikasi belum diberikan; pengingat tetap muncul di dalam aplikasi."
        );
      }
    } catch {
      setNotifFeedback(
        isEn
          ? "Unable to enable browser notifications in this window."
          : "Tidak dapat mengaktifkan notifikasi peramban di jendela ini."
      );
    }
  };

  const handleTestNotification = () => {
    const top = dueOrUpcomingAlerts[0] || activeAlerts[0];
    const sent = sendBrowserReminderNotification(
      top
        ? isEn
          ? `Reminder · ${top.blockName}`
          : `Pengingat ${top.blockName}`
        : isEn
          ? "SmartChili Schedule Reminder"
          : "Pengingat Jadwal SmartChili",
      top
        ? `${top.milestone.title} — ${formatDueLabel(top.dueInDays, language)}`
        : isEn
          ? "Sample fertilization and harvest reminder from your planting log."
          : "Contoh pengingat pemupukan dan panen dari catatan tanam Anda."
    );
    setNotifFeedback(
      sent
        ? isEn
          ? "Test reminder notification sent to browser."
          : "Notifikasi pengingat dikirim ke peramban."
        : isEn
          ? "Enable browser notification permission first to test system alerts."
          : "Aktifkan izin notifikasi peramban terlebih dahulu untuk uji notifikasi sistem."
    );
  };

  const canExportCsv =
    records.length > 0 ||
    fertilizerApplications.length > 0 ||
    harvestLogs.length > 0;

  const handleDownloadCsv = () => {
    if (!canExportCsv) return;
    const fileName = downloadPlantingCsvReport(
      records,
      fertilizerApplications,
      language,
      harvestLogs
    );
    setCsvFeedback(
      isEn
        ? `Exported ${fileName}`
        : `Berhasil mengunduh ${fileName}`
    );
    setTimeout(() => setCsvFeedback(null), 3500);
  };

  const handleLoadDemo = () => {
    if (!onLoadDemoData) return;
    const { addedRecordsCount, addedFertilizersCount, addedHarvestLogsCount } =
      onLoadDemoData();
    if (
      addedRecordsCount === 0 &&
      addedFertilizersCount === 0 &&
      addedHarvestLogsCount === 0
    ) {
      setDemoFeedback(
        isEn
          ? "All demo plots, fertilizer logs, and harvest logs are already loaded."
          : "Seluruh blok demo, catatan pupuk, dan catatan panen sudah tersedia."
      );
    } else {
      setDemoFeedback(
        isEn
          ? `Loaded ${addedRecordsCount} plots, ${addedFertilizersCount} fertilizer logs, and ${addedHarvestLogsCount} harvest logs.`
          : `Memuat ${addedRecordsCount} blok, ${addedFertilizersCount} log pupuk, dan ${addedHarvestLogsCount} log panen.`
      );
    }
    setTimeout(() => setDemoFeedback(null), 4000);
  };

  return (
    <section aria-labelledby="catatan-tanam-heading" className="space-y-8">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1
            id="catatan-tanam-heading"
            className="font-display text-2xl font-bold tracking-tight text-[#141A15] dark:text-[#EDF2EE] sm:text-3xl"
            style={{ textWrap: "balance" }}
          >
            {isEn
              ? "Planting Log & Schedule Reminders"
              : "Catatan Tanam & Pengingat Jadwal"}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#465148] dark:text-[#B8C4BA] sm:text-base">
            {isEn
              ? "Log transplanting dates per plot to get automatic fertilization cycle reminders (14, 30, 45, 65 DAT) and harvest window alerts offline."
              : "Catat tanggal tanam tiap blok kebun untuk mendapatkan pengingat otomatis siklus pemupukan (14, 30, 45, 65 HST) dan periode panen cabai tanpa memerlukan koneksi internet."}
          </p>
        </div>

        <div className="flex flex-col items-start gap-2 md:items-end">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <span className="font-mono text-xs tabular-nums text-[#576359] dark:text-[#98A69A]">
              {isEn
                ? `${records.length} plots · ${dueOrUpcomingAlerts.length} upcoming alerts`
                : `${records.length} blok tanam · ${dueOrUpcomingAlerts.length} pengingat dekat`}
            </span>
            {onLoadDemoData && canWritePlantings && (
              <button
                type="button"
                onClick={handleLoadDemo}
                title={
                  isEn
                    ? "Load sample chili planting blocks and fertilizer logs"
                    : "Muat contoh data blok tanam dan log pemupukan"
                }
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D7DDD4] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#141A15] transition-colors hover:border-[#15803D] hover:bg-[#F0FDF4] hover:text-[#15803D] whitespace-nowrap shrink-0 dark:border-[#2E3C30] dark:bg-[#131914] dark:text-[#EDF2EE] dark:hover:border-[#4ADE80] dark:hover:bg-[#1B291E] dark:hover:text-[#4ADE80]"
              >
                <Database className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isEn ? "Load Demo Data" : "Muat Data Demo"}</span>
              </button>
            )}
            {canPrintQr && (
              <button
                type="button"
                onClick={() =>
                  setQrModalState({
                    open: true,
                    recordId: records[0]?.id ?? null,
                    batchMode: true,
                  })
                }
                disabled={records.length === 0}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D7DDD4] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#141A15] transition-colors hover:border-[#15803D] hover:bg-[#F0FDF4] hover:text-[#15803D] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 dark:border-[#2E3C30] dark:bg-[#131914] dark:text-[#EDF2EE] dark:hover:border-[#4ADE80] dark:hover:bg-[#1B291E] dark:hover:text-[#4ADE80]"
              >
                <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isEn ? "Print QR Signs" : "Cetak QR Blok"}</span>
              </button>
            )}
            {canExportCsvPerm && (
              <button
                type="button"
                onClick={handleDownloadCsv}
                disabled={!canExportCsv}
                title={
                  !canExportCsv
                    ? isEn
                      ? "Add at least one planting record or fertilizer log to export"
                      : "Tambahkan minimal satu catatan tanam atau pupuk untuk mengekspor"
                    : isEn
                      ? "Download planting records and fertilizer logs as CSV"
                      : "Unduh seluruh catatan tanam dan riwayat pupuk dalam format CSV"
                }
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D7DDD4] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#141A15] transition-colors hover:border-[#15803D] hover:bg-[#F0FDF4] hover:text-[#15803D] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 dark:border-[#2E3C30] dark:bg-[#131914] dark:text-[#EDF2EE] dark:hover:border-[#4ADE80] dark:hover:bg-[#1B291E] dark:hover:text-[#4ADE80]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isEn ? "Download CSV Report" : "Unduh Laporan CSV"}</span>
              </button>
            )}
          </div>
          {(csvFeedback || demoFeedback) && (
            <p className="font-mono text-[11px] tabular-nums text-[#15803D] dark:text-[#4ADE80]">
              {demoFeedback || csvFeedback}
            </p>
          )}
        </div>
      </div>

      {isReadOnlyPlots && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#E2E6DF] bg-white px-4 py-3 text-xs text-[#465148] dark:border-[#263228] dark:bg-[#151C16] dark:text-[#B8C4BA]">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#576359] dark:text-[#98A69A]" aria-hidden="true" />
          <div>
            <span className="font-semibold text-[#141A15] dark:text-[#EDF2EE]">
              {isEn ? "Read-only field viewer mode:" : "Mode peninjau lapangan hanya-baca:"}
            </span>{" "}
            <span>
              {isEn
                ? "You can inspect planting timelines, download CSV reports, and print block QR signs. Creating, editing, or deleting field records is disabled for your role."
                : "Anda dapat meninjau linimasa tanam, mengunduh laporan CSV, dan mencetak papan QR blok. Penambahan, perubahan, atau penghapusan data dinonaktifkan untuk peran Anda."}
            </span>
          </div>
        </div>
      )}

      {activeDetailRecord && (
        <ScannedBlockDetailCard
          language={language}
          record={activeDetailRecord}
          isSavedLocally={isDetailSavedLocally}
          readOnly={isReadOnlyPlots}
          canPrintQr={canPrintQr}
          fertilizerApplications={fertilizerApplications}
          onClose={() => {
            setPreviewBlockId(null);
            onClearFocusedBlock?.();
          }}
          onSaveToDevice={(rec) => {
            if (!canWritePlantings) return;
            onAddRecord(rec);
            setPreviewBlockId(rec.id);
          }}
          onToggleMilestone={onToggleMilestone}
          onOpenQrSign={(recId) =>
            setQrModalState({ open: true, recordId: recId, batchMode: false })
          }
        />
      )}

      <PlantingStatsSummary language={language} records={records} />

      {/* Side-Tab Split Workspace matching SettingsView */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <aside className="min-w-0 lg:col-span-3 lg:sticky lg:top-24">
          <div
            role="tablist"
            aria-orientation="vertical"
            aria-label={
              isEn ? "Planting log sections" : "Bagian catatan tanam"
            }
            className="flex gap-1.5 overflow-x-auto rounded-xl border border-[#E2E6DF] bg-white p-1.5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden dark:border-[#263228] dark:bg-[#151C16] lg:flex-col"
          >
            {(
              [
                {
                  id: "plots",
                  icon: Flag,
                  label: isEn
                    ? "Plots, Timelines & AI"
                    : "Blok, Linimasa & AI",
                },
                {
                  id: "harvest",
                  icon: Sprout,
                  label: isEn ? "Harvest & Yield" : "Panen & Hasil",
                },
                {
                  id: "fertilization",
                  icon: Droplets,
                  label: (() => {
                    const activePromptCount = recurringPrompts.filter(
                      (p) => !p.isSnoozed
                    ).length;
                    const base = isEn ? "Fertilization" : "Pemupukan";
                    return activePromptCount > 0
                      ? `${base} (${activePromptCount})`
                      : base;
                  })(),
                },
                {
                  id: "disease",
                  icon: ShieldAlert,
                  label: isEn ? "Disease Prevention" : "Pencegahan Penyakit",
                },
              ] as const
            ).map((sec) => {
              const Icon = sec.icon;
              const isActive = activeSection === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveSection(sec.id)}
                  className={`inline-flex min-h-[42px] items-center gap-2.5 rounded-lg px-3.5 py-2 text-left text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] lg:w-full ${isActive
                      ? "bg-[#F0FDF4] text-[#15803D] dark:bg-[#0B1C16] dark:text-[#4ADE80]"
                      : "text-[#465148] hover:bg-[#F8F9F7] hover:text-[#141A15] dark:text-[#B8C4BA] dark:hover:bg-[#182019] dark:hover:text-[#EDF2EE]"
                    }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{sec.label}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-4 hidden rounded-xl border border-[#E2E6DF] bg-white p-4 dark:border-[#263228] dark:bg-[#151C16] lg:block">
            <p className="text-xs font-semibold text-[#141A15] dark:text-[#EDF2EE]">
              {isEn ? "Log Summary" : "Ringkasan Catatan"}
            </p>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#576359] dark:text-[#98A69A]">
                  {isEn ? "Active plots" : "Blok tanam"}
                </dt>
                <dd className="font-mono font-semibold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                  {records.length}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#576359] dark:text-[#98A69A]">
                  {isEn ? "Harvest logs" : "Log panen"}
                </dt>
                <dd className="font-mono font-semibold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                  {harvestLogs.length}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#576359] dark:text-[#98A69A]">
                  {isEn ? "Fertilizer logs" : "Log pupuk"}
                </dt>
                <dd className="font-mono font-semibold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                  {fertilizerApplications.length}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[#576359] dark:text-[#98A69A]">
                  {isEn ? "Fert prompts due" : "Pengingat pupuk"}
                </dt>
                <dd className="font-mono font-semibold tabular-nums text-[#B45309] dark:text-amber-300">
                  {recurringPrompts.filter((p) => !p.isSnoozed).length}
                </dd>
              </div>
            </dl>
          </div>
        </aside>

        <div className="min-w-0 space-y-6 lg:col-span-9">
          {/* Harvest Section */}
          {activeSection === "harvest" && (
            <PlantingHarvestSection
              language={language}
              records={records}
              harvestReminders={harvestReminders}
              harvestLogs={harvestLogs}
              canWriteHarvest={canWriteHarvest}
              canWritePlantings={canWritePlantings}
              canExportCsv={canExportCsvPerm}
              onAddHarvestLog={onAddHarvestLog}
              onDeleteHarvestLog={onDeleteHarvestLog}
              onUpdateRecord={onUpdateRecord}
              onToggleMilestone={onToggleMilestone}
              onDismissReminder={onDismissReminder}
              onApplyEstimateToNewRecord={handleApplyEstimateToNewRecord}
            />
          )}

          {/* Fertilization Section */}
          {activeSection === "fertilization" && (
            <PlantingFertilizationSection
              language={language}
              records={records}
              applications={fertilizerApplications}
              fertilizationReminders={fertilizationReminders}
              recurringPrompts={recurringPrompts}
              recurringSettings={recurringSettings}
              browserPermission={browserPermission}
              canWriteFertilizer={canWriteFertilizer}
              canWritePlantings={canWritePlantings}
              canManageNotifications={canManageNotifs}
              prefillDraft={fertilizerPrefillDraft}
              onUpdateRecurringSettings={onUpdateRecurringSettings}
              onEnableBrowserNotif={handleEnableBrowserNotif}
              onSendCheckNotification={onSendCheckNotification}
              onQuickLogPrompt={onQuickLogPrompt}
              onSnoozePrompt={onSnoozePrompt}
              onUnsnoozePrompt={onUnsnoozePrompt}
              onAddApplication={onAddFertilizerApplication}
              onDeleteApplication={onDeleteFertilizerApplication}
              onToggleMilestone={onToggleMilestone}
              onDismissReminder={onDismissReminder}
            />
          )}

          {/* Disease Prevention Section */}
          {activeSection === "disease" && (
            <PlantingDiseaseSection
              language={language}
              records={records}
              weatherReport={weatherReport}
              scanHistory={scanHistory}
              isOffline={isOffline}
              onSelectWeatherHub={onSelectWeatherHub}
            />
          )}

          {/* Plots, Growth Timelines & AI Planning Section */}
          {activeSection === "plots" && (
            <div id="section-plots" className="space-y-6">
              <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold tracking-tight text-[#141A15] dark:text-[#EDF2EE]">
                    {isEn
                      ? "Planting Plots, Growth Timelines & AI Insights"
                      : "Blok Tanam, Linimasa Pertumbuhan & Wawasan AI"}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#576359] dark:text-[#98A69A] sm:text-sm">
                    {isEn
                      ? "Add or manage field blocks, inspect growth stages and active milestones, and run next-cycle AI planting insights."
                      : "Tambah atau kelola blok kebun, pantau fase pertumbuhan dan tonggak jadwal aktif, serta jalankan wawasan AI siklus berikutnya."}
                  </p>
                </div>

                {records.length > 0 && (
                  <div
                    role="tablist"
                    aria-label={
                      isEn ? "Growth timeline views" : "Tampilan linimasa pertumbuhan"
                    }
                    className="inline-flex max-w-full self-start items-center gap-1 overflow-x-auto rounded-xl border border-[#E2E6DF] bg-[#F2F4F0] p-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden dark:border-[#263228] dark:bg-[#0F1410]"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={growthTimelineTab === "gantt"}
                      onClick={() => setGrowthTimelineTab("gantt")}
                      className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${growthTimelineTab === "gantt"
                          ? "bg-white text-[#15803D] shadow-xs dark:bg-[#182019] dark:text-[#4ADE80]"
                          : "text-[#576359] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
                        }`}
                    >
                      <BarChart3 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {isEn ? "Growth Stage Timeline" : "Linimasa Pertumbuhan"}
                      </span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={growthTimelineTab === "milestones"}
                      onClick={() => setGrowthTimelineTab("milestones")}
                      className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${growthTimelineTab === "milestones"
                          ? "bg-white text-[#15803D] shadow-xs dark:bg-[#182019] dark:text-[#4ADE80]"
                          : "text-[#576359] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
                        }`}
                    >
                      <Flag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {isEn ? "Active Block Milestones" : "Tonggak Blok Aktif"}
                      </span>
                    </button>
                  </div>
                )}
              </div>

              {records.length > 0 &&
                (growthTimelineTab === "gantt" ? (
                  <PlantingGanttChart language={language} records={records} />
                ) : (
                  <MilestoneTimelineCard
                    language={language}
                    records={records}
                    selectedRecordId={activeDetailId}
                    readOnly={isReadOnlyPlots}
                    onToggleMilestone={onToggleMilestone}
                  />
                ))}

              <PlantingAiInsightsCard
                language={language}
                records={records}
                fertilizerApplications={fertilizerApplications}
                scanHistory={scanHistory}
                isOffline={isOffline}
                canRunInsights={canRunInsights}
                canWritePlantings={canWritePlantings}
                onLogInference={(entry) => onLogInference?.(entry)}
                onScheduleNextCycle={onAddRecord}
              />

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
                {/* Left Column: Add Planting Record + Browser Notification Settings */}
                <div className="min-w-0 space-y-6 lg:col-span-5">
                  {canWritePlantings ? (
                    <div className="rounded-xl border border-[#E2E6DF] bg-white p-5 dark:border-[#263228] dark:bg-[#151C16] sm:p-6">
                      <h2 className="font-display text-base font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                        {isEn ? "Add New Planting Record" : "Tambah Catatan Tanam Baru"}
                      </h2>
                      <p className="mt-1 text-xs text-[#576359] dark:text-[#98A69A]">
                        {isEn
                          ? "Fertilization and harvest schedules are calculated automatically from the planting date on your phone."
                          : "Jadwal pemupukan dan panen dihitung otomatis dari tanggal tanam di ponsel Anda."}
                      </p>

                      <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
                        <div>
                          <label
                            htmlFor="plant-block"
                            className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
                          >
                            {isEn ? "Plot / Block Name" : "Nama Blok / Lahan"}
                          </label>
                          <input
                            id="plant-block"
                            type="text"
                            required
                            value={blockName}
                            onChange={(e) => setBlockName(e.target.value)}
                            placeholder={isEn ? "e.g., Block A – Upper Plot" : "Misal: Blok A – Kebun Atas"}
                            className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 text-sm text-[#141A15] placeholder:text-[#8A958B] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE] dark:placeholder:text-[#6C7A6E]"
                          />
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <label
                              htmlFor="plant-variety"
                              className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
                            >
                              {isEn ? "Chili Variety" : "Jenis Cabai"}
                            </label>
                            <select
                              id="plant-variety"
                              value={varietyId}
                              onChange={(e) => setVarietyId(e.target.value as ChiliVarietyId)}
                              className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 text-xs font-medium text-[#141A15] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
                            >
                              <option value="cmk">{getVarietyLocalized("cmk", language).name}</option>
                              <option value="crm">{getVarietyLocalized("crm", language).name}</option>
                              <option value="cmb">{getVarietyLocalized("cmb", language).name}</option>
                            </select>
                          </div>

                          <div>
                            <label
                              htmlFor="plant-date"
                              className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
                            >
                              {isEn ? "Transplanting Date" : "Tanggal Tanam"}
                            </label>
                            <input
                              id="plant-date"
                              type="date"
                              required
                              value={plantedDate}
                              onChange={(e) => setPlantedDate(e.target.value)}
                              className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 font-mono text-xs text-[#141A15] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <label
                              htmlFor="plant-area"
                              className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
                            >
                              {isEn
                                ? "Plant Count / Area (optional)"
                                : "Populasi / Luas (opsional)"}
                            </label>
                            <input
                              id="plant-area"
                              type="text"
                              value={areaNote}
                              onChange={(e) => setAreaNote(e.target.value)}
                              placeholder={
                                isEn ? "e.g., 1,500 plants / 2,000 sqm" : "Misal: 1.500 btg / 2.000 m²"
                              }
                              className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 text-sm text-[#141A15] placeholder:text-[#8A958B] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE] dark:placeholder:text-[#6C7A6E]"
                            />
                          </div>

                          <div>
                            <label
                              htmlFor="plant-expected-kg"
                              className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
                            >
                              {isEn ? "Target Harvest kg (opt.)" : "Target Panen kg (ops.)"}
                            </label>
                            <input
                              id="plant-expected-kg"
                              type="number"
                              min="0"
                              step="any"
                              value={expectedHarvestInput}
                              onChange={(e) => setExpectedHarvestInput(e.target.value)}
                              placeholder={isEn ? "e.g., 550" : "Misal: 550"}
                              className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 font-mono text-sm tabular-nums text-[#141A15] placeholder:text-[#8A958B] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE] dark:placeholder:text-[#6C7A6E]"
                            />
                          </div>
                        </div>

                        <button
                          type="submit"
                          className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#15803D] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#166534] dark:bg-[#149343] dark:hover:bg-[#137337]"
                        >
                          <Plus className="h-4 w-4" aria-hidden="true" />
                          <span>
                            {isEn
                              ? "Save Record & Activate Reminders"
                              : "Simpan Catatan & Aktifkan Pengingat"}
                          </span>
                        </button>
                      </form>

                      {/* Quick presets to test fertilization and harvest notifications */}
                      <div className="mt-5 border-t border-[#ECEFE9] pt-4 dark:border-[#222D24]">
                        <p className="text-xs font-medium text-[#465148] dark:text-[#B8C4BA]">
                          {isEn
                            ? "Quick-test alerts with sample planting records:"
                            : "Uji cepat notifikasi dengan contoh catatan tanam:"}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              addQuickPreset(
                                14,
                                isEn
                                  ? "East Plot (14 DAT Feed Test)"
                                  : "Blok Timur (Uji Pupuk 14 HST)",
                                "cmk"
                              )
                            }
                            className="min-h-[36px] rounded-lg border border-[#D7DDD4] bg-[#F8F9F7] px-3 py-1.5 text-left text-xs font-medium text-[#2D382F] hover:border-[#15803D] hover:bg-[#F0FDF4] dark:border-[#2E3C30] dark:bg-[#182019] dark:text-[#D5DFD6] dark:hover:border-[#4ADE80] dark:hover:bg-[#1B291E]"
                          >
                            {isEn
                              ? "+ Sample: Feed Due (14 DAT)"
                              : "+ Contoh: Siap Pupuk (14 HST)"}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              addQuickPreset(
                                75,
                                isEn
                                  ? "West Plot (75 DAT Harvest Test)"
                                  : "Blok Barat (Uji Panen 75 HST)",
                                "crm"
                              )
                            }
                            className="min-h-[36px] rounded-lg border border-[#D7DDD4] bg-[#F8F9F7] px-3 py-1.5 text-left text-xs font-medium text-[#2D382F] hover:border-[#15803D] hover:bg-[#F0FDF4] dark:border-[#2E3C30] dark:bg-[#182019] dark:text-[#D5DFD6] dark:hover:border-[#4ADE80] dark:hover:bg-[#1B291E]"
                          >
                            {isEn
                              ? "+ Sample: Harvest Near (75 DAT)"
                              : "+ Contoh: Masuk Panen (75 HST)"}
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-[#D7DDD4] bg-white p-5 text-xs text-[#465148] dark:border-[#2E3C30] dark:bg-[#151C16] dark:text-[#B8C4BA] sm:p-6">
                      <div className="flex items-start gap-2.5">
                        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#576359] dark:text-[#98A69A]" aria-hidden="true" />
                        <div>
                          <h2 className="font-display text-sm font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                            {isEn ? "Adding New Plots Disabled" : "Penambahan Blok Tanam Dibatasi"}
                          </h2>
                          <p className="mt-1 leading-relaxed">
                            {isEn
                              ? "Your role can browse plot milestones, export CSV data, and review yield progress, while creating or modifying planting records requires Farmer, Agronomist, or Admin access."
                              : "Peran Anda dapat meninjau tonggak blok, mengekspor CSV, dan melihat progres panen, sedangkan pembuatan atau pengubahan catatan memerlukan akses Petani, Agronomis, atau Admin."}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Browser / Device Notification Preferences */}
                  {canManageNotifs && (
                    <div className="rounded-xl border border-[#E2E6DF] bg-white p-5 dark:border-[#263228] dark:bg-[#151C16] sm:p-6">
                      <div className="flex items-center gap-2">
                        <BellRing className="h-4 w-4 text-[#15803D] dark:text-[#4ADE80]" aria-hidden="true" />
                        <h2 className="font-display text-base font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                          {isEn ? "Device Notifications" : "Notifikasi Perangkat"}
                        </h2>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#576359] dark:text-[#98A69A]">
                        {isEn
                          ? "Reminders always stay visible at the top of the app even offline. You can also enable browser notifications while the app is open."
                          : "Pengingat selalu tampil di bagian atas aplikasi meski tanpa sinyal. Anda juga dapat mengaktifkan notifikasi peramban agar muncul saat aplikasi dibuka."}
                      </p>

                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={handleEnableBrowserNotif}
                          className="min-h-[38px] rounded-lg border border-[#D7DDD4] bg-[#F8F9F7] px-3.5 py-1.5 text-xs font-semibold text-[#141A15] hover:bg-[#ECEFE9] dark:border-[#2E3C30] dark:bg-[#182019] dark:text-[#EDF2EE] dark:hover:bg-[#202B22]"
                        >
                          {browserPermission === "granted" && notifOptIn
                            ? isEn
                              ? "Notifications Enabled"
                              : "Izin Notifikasi Aktif"
                            : isEn
                              ? "Enable Browser Notifications"
                              : "Aktifkan Notifikasi Peramban"}
                        </button>

                        {browserPermission === "granted" && (
                          <button
                            type="button"
                            onClick={handleTestNotification}
                            className="min-h-[38px] rounded-lg border border-[#D7DDD4] bg-white px-3 py-1.5 text-xs font-medium text-[#465148] hover:text-[#141A15] dark:border-[#2E3C30] dark:bg-[#0E120E] dark:text-[#B8C4BA] dark:hover:text-[#EDF2EE]"
                          >
                            {isEn ? "Send Test Alert" : "Kirim Uji Notifikasi"}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setActiveSection("fertilization")}
                          className="min-h-[38px] rounded-lg border border-[#D7DDD4] bg-white px-3 py-1.5 text-xs font-medium text-[#15803D] hover:bg-[#F0FDF4] dark:border-[#2E3C30] dark:bg-[#0E120E] dark:text-[#4ADE80] dark:hover:bg-[#1B291E]"
                        >
                          {isEn
                            ? `Recurring Fertilizer Cadence (${formatCadenceLabel(recurringSettings.cadence, language)})`
                            : `Interval Pengingat Pupuk (${formatCadenceLabel(recurringSettings.cadence, language)})`}
                        </button>
                      </div>

                      {notifFeedback && (
                        <p className="mt-2.5 text-xs text-[#15803D] dark:text-[#4ADE80]">{notifFeedback}</p>
                      )}
                    </div>
                  )}
                </div>

                {/* Right Column: Saved Planting Blocks & Full Milestone Checklist */}
                <div className="min-w-0 space-y-6 lg:col-span-7">

                  {/* Saved Planting Blocks & Full Milestone Checklist */}
                  <div className="rounded-xl border border-[#E2E6DF] bg-white p-5 dark:border-[#263228] dark:bg-[#151C16] sm:p-6">
                    <h2 className="font-display text-base font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                      {isEn
                        ? `Planting Blocks & ${dayUnit} Milestones`
                        : `Daftar Blok Tanam & Siklus ${dayUnit}`}
                    </h2>

                    {records.length === 0 ? (
                      <div className="mt-4 flex flex-col items-start gap-3 rounded-lg border border-dashed border-[#D7DDD4] bg-[#F8F9F7] p-4 dark:border-[#2E3C30] dark:bg-[#1B241C]">
                        <p className="text-sm text-[#576359] dark:text-[#98A69A]">
                          {isEn
                            ? "No planting plots saved on this device yet."
                            : "Belum ada blok tanam tersimpan di perangkat ini."}
                        </p>
                        {onLoadDemoData && canWritePlantings && (
                          <button
                            type="button"
                            onClick={handleLoadDemo}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#15803D] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#166534] dark:bg-[#149343] dark:hover:bg-[#137337]"
                          >
                            <Database className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {isEn
                                ? "Load Demo Dataset (5 Plots & 8 Fertilizer Logs)"
                                : "Muat Dataset Demo (5 Blok & 8 Log Pupuk)"}
                            </span>
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="mt-4 space-y-5">
                        {records.map((rec) => {
                          const hst = computeHst(rec.plantedDate);
                          const variety = getVarietyLocalized(rec.varietyId, language);
                          const milestones = getMilestonesForVariety(rec.varietyId, language);
                          const harvestTarget = rec.varietyId === "crm" ? 80 : 75;
                          const progressPct = Math.max(
                            0,
                            Math.min(100, Math.round((hst / harvestTarget) * 100))
                          );

                          return (
                            <div
                              key={rec.id}
                              className="rounded-lg border border-[#E2E6DF] bg-[#F8F9F7] p-4 dark:border-[#263228] dark:bg-[#1B241C]"
                            >
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div>
                                  <h3 className="font-display text-sm font-bold text-[#141A15] dark:text-[#EDF2EE]">
                                    {rec.blockName}
                                  </h3>
                                  <p className="mt-0.5 text-xs text-[#576359] dark:text-[#98A69A]">
                                    {variety.name} · {rec.areaNote} ·{" "}
                                    {isEn ? `Planted ${rec.plantedDate}` : `Tanam ${rec.plantedDate}`}
                                    {rec.expectedHarvestKg ? (
                                      <>
                                        {" "}·{" "}
                                        <span className="font-mono tabular-nums">
                                          {rec.actualHarvestKg !== undefined
                                            ? `${rec.actualHarvestKg}/${rec.expectedHarvestKg} kg`
                                            : `${isEn ? "Target" : "Target"} ${rec.expectedHarvestKg} kg`}
                                        </span>
                                      </>
                                    ) : null}
                                  </p>
                                </div>

                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-xs font-semibold tabular-nums text-[#15803D] dark:text-[#4ADE80]">
                                    {hst >= 0
                                      ? isEn
                                        ? `Day ${hst} (${dayUnit})`
                                        : `HST ke-${hst}`
                                      : isEn
                                        ? `Starts in ${Math.abs(hst)} days`
                                        : `Mulai ${Math.abs(hst)} hari lagi`}
                                  </span>
                                  {canPrintQr && (
                                    <button
                                      type="button"
                                      aria-label={
                                        isEn ? `QR sign for ${rec.blockName}` : `Kode QR untuk ${rec.blockName}`
                                      }
                                      title={isEn ? "Generate & print block QR sign" : "Buat & cetak papan QR blok"}
                                      onClick={() =>
                                        setQrModalState({
                                          open: true,
                                          recordId: rec.id,
                                          batchMode: false,
                                        })
                                      }
                                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#576359] hover:bg-[#F0FDF4] hover:text-[#15803D] dark:text-[#98A69A] dark:hover:bg-[#0C1D16] dark:hover:text-[#4ADE80]"
                                    >
                                      <QrCode className="h-4 w-4" aria-hidden="true" />
                                    </button>
                                  )}
                                  {canDeletePlantings && (
                                    <button
                                      type="button"
                                      aria-label={
                                        isEn ? `Delete record ${rec.blockName}` : `Hapus catatan ${rec.blockName}`
                                      }
                                      onClick={() => onDeleteRecord(rec.id)}
                                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#576359] hover:bg-[#FEF2F2] hover:text-[#B91C1C] dark:text-[#98A69A] dark:hover:bg-[#3B0A0A]/50 dark:hover:text-red-300"
                                    >
                                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                                    </button>
                                  )}
                                </div>
                              </div>

                              {/* Simple progress toward harvest */}
                              <div className="mt-3">
                                <div className="flex items-center justify-between text-[11px] text-[#576359] dark:text-[#98A69A]">
                                  <span>
                                    {isEn
                                      ? `Progress toward first harvest (${harvestTarget} ${dayUnit})`
                                      : `Perkembangan menuju panen awal (${harvestTarget} ${dayUnit})`}
                                  </span>
                                  <span className="font-mono tabular-nums">{progressPct}%</span>
                                </div>
                                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#E2E6DF] dark:bg-[#263228]">
                                  <div
                                    className="h-full bg-[#15803D] transition-all dark:bg-[#4ADE80]"
                                    style={{ width: `${progressPct}%` }}
                                  />
                                </div>
                              </div>

                              {/* Milestone checklist */}
                              <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                                {milestones.map((ms) => {
                                  const done = rec.completedMilestones.includes(ms.id);
                                  return (
                                    <button
                                      key={ms.id}
                                      type="button"
                                      disabled={!canWritePlantings}
                                      onClick={() => canWritePlantings && onToggleMilestone(rec.id, ms.id)}
                                      className={`flex min-h-[36px] items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-left text-xs transition-colors disabled:cursor-default disabled:opacity-85 ${done
                                          ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#14532D] dark:border-emerald-800/60 dark:bg-[#0D1E17] dark:text-emerald-200"
                                          : "border-[#E2E6DF] bg-white text-[#2D382F] hover:border-[#9BA59C] dark:border-[#263228] dark:bg-[#0E120E] dark:text-[#D5DFD6] dark:hover:border-[#4ADE80]/50"
                                        }`}
                                    >
                                      <span className="flex items-center gap-2 truncate">
                                        <CheckCircle2
                                          className={`h-3.5 w-3.5 shrink-0 ${done
                                              ? "text-[#15803D] dark:text-[#4ADE80]"
                                              : "text-[#CBD5C8] dark:text-[#425244]"
                                            }`}
                                          aria-hidden="true"
                                        />
                                        <span className={done ? "line-through opacity-75" : ""}>
                                          {ms.title}
                                        </span>
                                      </span>
                                      <span className="font-mono text-[11px] tabular-nums text-[#576359] dark:text-[#98A69A] shrink-0">
                                        {ms.targetHst} {dayUnit}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                </div>
              </div>

              <PlantingComparisonCard
                language={language}
                records={records}
                fertilizerApplications={fertilizerApplications}
              />
            </div>
          )}
        </div>
      </div>

      <QrFieldSignModal
        isOpen={qrModalState.open}
        language={language}
        records={records}
        initialRecordId={qrModalState.recordId}
        initialBatchMode={qrModalState.batchMode}
        onClose={() =>
          setQrModalState({ open: false, recordId: null, batchMode: false })
        }
        onPreviewScan={(rec) => setPreviewBlockId(rec.id)}
      />
    </section>
  );
}
