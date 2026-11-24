import { useMemo, useState } from "react";
import {
  BarChart3,
  CalendarDays,
  Check,
  Download,
  Sprout,
  TrendingUp,
} from "lucide-react";
import { downloadHarvestYieldCsv } from "../services/csvExport";
import {
  computeHst,
  formatDueLabel,
  getGrowthStagesForVariety,
} from "../services/plantingSchedule";
import type {
  AppLanguage,
  ChiliVarietyId,
  HarvestLogEntry,
  PlantingRecord,
  PlantingReminder,
} from "../types";
import { HarvestPerformanceChart } from "./HarvestPerformanceChart";
import { RollingHarvestCalendarWidget } from "./RollingHarvestCalendarWidget";
import { YieldEstimatorCard } from "./YieldEstimatorCard";
import { YieldProjectionCard } from "./YieldProjectionCard";
import { YieldTrackerCard } from "./YieldTrackerCard";

interface PlantingHarvestSectionProps {
  language: AppLanguage;
  records: PlantingRecord[];
  harvestReminders: PlantingReminder[];
  harvestLogs: HarvestLogEntry[];
  canWriteHarvest?: boolean;
  canWritePlantings?: boolean;
  canExportCsv?: boolean;
  onAddHarvestLog: (entry: HarvestLogEntry) => void;
  onDeleteHarvestLog: (id: string) => void;
  onUpdateRecord: (record: PlantingRecord) => void;
  onToggleMilestone: (recordId: string, milestoneId: string) => void;
  onDismissReminder: (recordId: string, milestoneId: string) => void;
  onApplyEstimateToNewRecord: (
    varietyId: ChiliVarietyId,
    areaNote: string,
    estimatedKg: number
  ) => void;
}

type HarvestSubTab = "yield_tracker" | "calendar" | "performance";

export function PlantingHarvestSection({
  language,
  records,
  harvestReminders,
  harvestLogs,
  canWriteHarvest = true,
  canWritePlantings = true,
  canExportCsv = true,
  onAddHarvestLog,
  onDeleteHarvestLog,
  onUpdateRecord,
  onToggleMilestone,
  onDismissReminder,
  onApplyEstimateToNewRecord,
}: PlantingHarvestSectionProps) {
  const isEn = language === "en";
  const dayUnit = isEn ? "DAT" : "HST";
  const [subTab, setSubTab] = useState<HarvestSubTab>("yield_tracker");
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const canExport = canExportCsv && (records.length > 0 || harvestLogs.length > 0);

  const handleExportCsv = () => {
    if (!canExport) return;
    const fileName = downloadHarvestYieldCsv(records, harvestLogs, language);
    setExportNotice(
      isEn ? `Exported ${fileName}` : `Berhasil mengunduh ${fileName}`
    );
    setTimeout(() => setExportNotice(null), 4000);
  };

  const stats = useMemo(() => {
    let activeHarvestCount = 0;
    let within30DaysCount = 0;
    let totalExpectedKg = 0;
    let totalActualKg = 0;

    for (const rec of records) {
      const currentHst = computeHst(rec.plantedDate);
      const stages = getGrowthStagesForVariety(rec.varietyId, language);
      const harvestStage = stages.find((s) => s.id === "panen");
      if (harvestStage) {
        if (
          currentHst >= harvestStage.startHst &&
          currentHst <= harvestStage.endHst
        ) {
          activeHarvestCount += 1;
        }
        const overlaps30Days =
          currentHst + 29 >= harvestStage.startHst &&
          currentHst <= harvestStage.endHst;
        if (overlaps30Days) {
          within30DaysCount += 1;
        }
      }
      if (rec.expectedHarvestKg && rec.expectedHarvestKg > 0) {
        totalExpectedKg += rec.expectedHarvestKg;
      }
      if (rec.actualHarvestKg && rec.actualHarvestKg > 0) {
        totalActualKg += rec.actualHarvestKg;
      }
    }

    return {
      activeHarvestCount,
      within30DaysCount,
      totalExpectedKg: Math.round(totalExpectedKg),
      totalActualKg: Math.round(totalActualKg),
    };
  }, [records, language]);

  return (
    <section
      id="section-harvest"
      aria-labelledby="harvest-section-heading"
      className="space-y-5"
    >
      <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Sprout
              className="h-5 w-5 text-[#15803D] dark:text-[#4ADE80]"
              aria-hidden="true"
            />
            <h2
              id="harvest-section-heading"
              className="font-display text-lg font-bold tracking-tight text-[#141A15] dark:text-[#EDF2EE]"
            >
              {isEn ? "Harvest & Yield" : "Panen & Hasil Kebun"}
            </h2>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-[#576359] dark:text-[#98A69A] sm:text-sm">
            {isEn
              ? "Upcoming 30-day harvest windows, picking reminders, expected vs. actual yields, and plot harvest estimates."
              : "Jendela panen 30 hari ke depan, pengingat waktu petik, perbandingan target vs realisasi panen, serta estimasi hasil blok."}
          </p>
        </div>

        <div className="flex flex-col items-start gap-2 xl:items-end">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs tabular-nums text-[#465148] dark:text-[#B8C4BA]">
              <span>
                {isEn
                  ? `${stats.activeHarvestCount} harvesting now`
                  : `${stats.activeHarvestCount} blok sedang panen`}
              </span>
              <span aria-hidden="true" className="text-[#9BA59C]">
                ·
              </span>
              <span>
                {isEn
                  ? `${harvestLogs.length} picking logs`
                  : `${harvestLogs.length} catatan petik`}
              </span>
              <span aria-hidden="true" className="text-[#9BA59C]">
                ·
              </span>
              <span>
                {isEn
                  ? `${stats.within30DaysCount} in 30d window`
                  : `${stats.within30DaysCount} blok masuk jendela 30h`}
              </span>
              <span aria-hidden="true" className="text-[#9BA59C]">
                ·
              </span>
              <span className="font-semibold text-[#15803D] dark:text-[#4ADE80]">
                {stats.totalActualKg.toLocaleString(isEn ? "en-US" : "id-ID")} /{" "}
                {stats.totalExpectedKg.toLocaleString(isEn ? "en-US" : "id-ID")} kg
              </span>
            </div>

            {canExportCsv && (
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={!canExport}
                title={
                  !canExport
                    ? isEn
                      ? "Add at least one planting plot or harvest log to export"
                      : "Tambahkan minimal satu blok tanam atau catatan panen untuk ekspor"
                    : isEn
                    ? "Export planting plot history, harvest logs, and total yield to CSV"
                    : "Ekspor riwayat blok tanam, catatan petik, dan total hasil ke CSV"
                }
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D7DDD4] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#141A15] transition-colors hover:border-[#15803D] hover:bg-[#F0FDF4] hover:text-[#15803D] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 dark:border-[#2E3C30] dark:bg-[#131914] dark:text-[#EDF2EE] dark:hover:border-[#4ADE80] dark:hover:bg-[#1B291E] dark:hover:text-[#4ADE80]"
              >
                <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{isEn ? "Export to CSV" : "Ekspor ke CSV"}</span>
              </button>
            )}
          </div>

          {exportNotice && (
            <p className="font-mono text-[11px] tabular-nums text-[#15803D] dark:text-[#4ADE80]">
              {exportNotice}
            </p>
          )}
        </div>
      </div>

      {/* Harvest Window Reminders */}
      {harvestReminders.length > 0 && (
        <div className="rounded-xl border border-[#E2E6DF] bg-white p-5 dark:border-[#263228] dark:bg-[#151C16]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-[#141A15] dark:text-[#EDF2EE]">
              {isEn
                ? "Harvest Window Reminders"
                : "Pengingat Jadwal Panen"}
            </h3>
            <span className="font-mono text-xs tabular-nums text-[#576359] dark:text-[#98A69A]">
              {isEn
                ? `${harvestReminders.length} active milestones`
                : `${harvestReminders.length} jadwal panen aktif`}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            {harvestReminders.slice(0, 4).map((rem) => {
              const isDue = rem.urgency === "due";
              const isUpcoming = rem.urgency === "upcoming";
              return (
                <div
                  key={rem.reminderKey}
                  className={`rounded-lg border p-3.5 ${
                    isDue
                      ? "border-[#FDE68A] bg-[#FFFBEB] dark:border-amber-800/60 dark:bg-amber-950/30"
                      : isUpcoming
                      ? "border-[#BBF7D0] bg-[#F0FDF4] dark:border-emerald-800/60 dark:bg-emerald-950/30"
                      : "border-[#E2E6DF] bg-[#F8F9F7] dark:border-[#263228] dark:bg-[#1B241C]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-xs">
                      <div className="flex flex-wrap items-center gap-1.5 text-[#576359] dark:text-[#98A69A]">
                        <span className="font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                          {rem.blockName}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {rem.milestone.targetHst} {dayUnit} ({rem.targetDateFormatted})
                        </span>
                      </div>
                      <p className="mt-1 font-display text-sm font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                        {rem.milestone.title}
                      </p>
                    </div>
                    <span
                      className={`font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                        isDue
                          ? "text-[#B45309] dark:text-amber-300"
                          : isUpcoming
                          ? "text-[#15803D] dark:text-[#4ADE80]"
                          : "text-[#576359] dark:text-[#98A69A]"
                      }`}
                    >
                      {formatDueLabel(rem.dueInDays, language)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#465148] dark:text-[#B8C4BA]">
                    {rem.milestone.actionSummary}
                  </p>
                  {canWritePlantings && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleMilestone(rem.recordId, rem.milestone.id)}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-[#D7DDD4] bg-white px-3 py-1 text-xs font-semibold text-[#15803D] hover:bg-[#F0FDF4] dark:border-[#2E3C30] dark:bg-[#0E120E] dark:text-[#4ADE80] dark:hover:bg-[#1B291E]"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isEn ? "Mark Completed" : "Tandai Selesai"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDismissReminder(rem.recordId, rem.milestone.id)}
                        className="min-h-[34px] rounded-md px-2.5 py-1 text-xs font-medium text-[#576359] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
                      >
                        {isEn ? "Dismiss" : "Sembunyikan"}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Harvest Sub-Tabs */}
      <div className="space-y-4">
        <div
          role="tablist"
          aria-label={isEn ? "Harvest tools" : "Alat panen & hasil"}
          className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-[#E2E6DF] bg-[#F2F4F0] p-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden dark:border-[#263228] dark:bg-[#0F1410]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "yield_tracker"}
            onClick={() => setSubTab("yield_tracker")}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              subTab === "yield_tracker"
                ? "bg-white text-[#15803D] shadow-xs dark:bg-[#182019] dark:text-[#4ADE80]"
                : "text-[#576359] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
            }`}
          >
            <TrendingUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{isEn ? "Yield Tracker" : "Pelacak Hasil Panen"}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "calendar"}
            onClick={() => setSubTab("calendar")}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              subTab === "calendar"
                ? "bg-white text-[#15803D] shadow-xs dark:bg-[#182019] dark:text-[#4ADE80]"
                : "text-[#576359] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
            }`}
          >
            <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {isEn ? "30-Day Harvest Calendar" : "Kalender Panen 30 Hari"}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "performance"}
            onClick={() => setSubTab("performance")}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              subTab === "performance"
                ? "bg-white text-[#15803D] shadow-xs dark:bg-[#182019] dark:text-[#4ADE80]"
                : "text-[#576359] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {isEn
                ? "Harvest Performance & Yield Estimator"
                : "Performa Panen & Estimasi Hasil"}
            </span>
          </button>
        </div>

        {subTab === "yield_tracker" ? (
          <YieldTrackerCard
            language={language}
            records={records}
            harvestLogs={harvestLogs}
            readOnly={!canWriteHarvest}
            onAddHarvestLog={onAddHarvestLog}
            onDeleteHarvestLog={onDeleteHarvestLog}
          />
        ) : subTab === "calendar" ? (
          records.length > 0 ? (
            <RollingHarvestCalendarWidget language={language} records={records} />
          ) : (
            <div className="rounded-xl border border-dashed border-[#D7DDD4] bg-white p-6 text-center text-xs text-[#576359] dark:border-[#2E3C30] dark:bg-[#151C16] dark:text-[#98A69A]">
              {isEn
                ? "Add or load demo planting blocks to view the 30-day rolling harvest calendar."
                : "Tambahkan atau muat blok tanam demo untuk melihat kalender panen 30 hari."}
            </div>
          )
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start [&>*]:min-w-0">
            <HarvestPerformanceChart
              language={language}
              records={records}
              readOnly={!canWritePlantings}
              onUpdateRecord={onUpdateRecord}
            />
            <YieldEstimatorCard
              language={language}
              records={records}
              readOnly={!canWritePlantings}
              onApplyToNewRecord={onApplyEstimateToNewRecord}
              onUpdateBlockTarget={onUpdateRecord}
            />
          </div>
        )}
      </div>

      {/* Final Yield Projection Section */}
      <YieldProjectionCard
        language={language}
        records={records}
        harvestLogs={harvestLogs}
      />
    </section>
  );
}
