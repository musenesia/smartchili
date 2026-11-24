import { useState } from "react";
import { getVarietyLocalized } from "../data/chiliData";
import {
  computeHst,
  formatTargetDate,
  getGrowthStagesForVariety,
  getMilestonesForVariety,
  parseLocalIsoDate,
  type GrowthStage,
} from "../services/plantingSchedule";
import type { AppLanguage, PlantingRecord } from "../types";

interface PlantingGanttChartProps {
  language: AppLanguage;
  records: PlantingRecord[];
}

type TimelineScale = "calendar" | "hst";

interface InspectedStageState {
  blockName: string;
  varietyName: string;
  stage: GrowthStage;
  startDate: string;
  endDate: string;
  currentHst: number;
}

export function PlantingGanttChart({ language, records }: PlantingGanttChartProps) {
  const isEn = language === "en";
  const [scale, setScale] = useState<TimelineScale>("calendar");
  const [inspected, setInspected] = useState<InspectedStageState | null>(null);

  if (records.length === 0) {
    return null;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayMs = today.getTime();
  const dayMs = 1000 * 60 * 60 * 24;

  const recordSpans = records.map((rec) => {
    const stages = getGrowthStagesForVariety(rec.varietyId, language);
    const totalDays = stages[stages.length - 1].endHst;
    const startMs = parseLocalIsoDate(rec.plantedDate).getTime();
    const endMs = startMs + totalDays * dayMs;
    return { rec, stages, totalDays, startMs, endMs };
  });

  const minCalendarMs = Math.min(...recordSpans.map((s) => s.startMs), todayMs - 3 * dayMs);
  const maxCalendarMs = Math.max(...recordSpans.map((s) => s.endMs), todayMs + 14 * dayMs);
  const calendarSpanMs = Math.max(14 * dayMs, maxCalendarMs - minCalendarMs);

  const maxHst = Math.max(...recordSpans.map((s) => s.totalDays), 115);

  const axisTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => {
    if (scale === "hst") {
      const hstTick = Math.round(ratio * maxHst);
      return {
        ratio,
        label: `${hstTick} ${isEn ? "DAT" : "HST"}`,
      };
    }
    const tickDate = new Date(minCalendarMs + ratio * calendarSpanMs);
    return {
      ratio,
      label: tickDate.toLocaleDateString(isEn ? "en-US" : "id-ID", {
        day: "2-digit",
        month: "short",
      }),
    };
  });

  const todayCalendarRatio = (todayMs - minCalendarMs) / calendarSpanMs;
  const showCalendarTodayLine =
    scale === "calendar" && todayCalendarRatio >= 0 && todayCalendarRatio <= 1;

  const legendStages = getGrowthStagesForVariety("cmk", language);

  return (
    <div className="rounded-xl border border-[#E2E6DF] bg-white p-5 dark:border-[#263228] dark:bg-[#151C16] sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-base font-semibold text-[#141A15] dark:text-[#EDF2EE]">
            {isEn ? "Chili Growth Stage Timeline (Gantt Chart)" : "Linimasa Pertumbuhan Cabai (Gantt Chart)"}
          </h2>
          <p className="mt-0.5 text-xs text-[#576359] dark:text-[#98A69A]">
            {isEn
              ? "Duration of vegetative, flowering, fruit-fill, and harvest stages for each block. Click any stage bar to inspect dates."
              : "Durasi fase vegetatif, pembungaan, pembesaran buah, dan periode panen untuk setiap catatan blok tanam. Klik segmen fase untuk melihat rincian tanggal."}
          </p>
        </div>

        <div
          role="group"
          aria-label={isEn ? "Select timeline scale" : "Pilih skala linimasa"}
          className="inline-flex items-center gap-1 self-start rounded-lg border border-[#D7DDD4] bg-[#F2F4F0] p-0.5 dark:border-[#2E3C30] dark:bg-[#0F1410]"
        >
          <button
            type="button"
            onClick={() => setScale("calendar")}
            className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
              scale === "calendar"
                ? "bg-white text-[#141A15] shadow-xs dark:bg-[#202B22] dark:text-[#EDF2EE]"
                : "text-[#576359] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
            }`}
          >
            {isEn ? "Calendar Dates" : "Tanggal Kalender"}
          </button>
          <button
            type="button"
            onClick={() => setScale("hst")}
            className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
              scale === "hst"
                ? "bg-white text-[#141A15] shadow-xs dark:bg-[#202B22] dark:text-[#EDF2EE]"
                : "text-[#576359] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
            }`}
          >
            {isEn ? "Crop Age (DAT)" : "Umur (HST)"}
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-[#ECEFE9] pb-3 text-xs text-[#465148] dark:border-[#263228] dark:text-[#B8C4BA]">
        {legendStages.map((stage) => (
          <span key={stage.id} className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-4 rounded-xs"
              style={{ backgroundColor: stage.colorHex }}
              aria-hidden="true"
            />
            <span>{stage.label}</span>
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3.5 w-0.5 bg-[#141A15] dark:bg-[#EDF2EE]" aria-hidden="true" />
          <span>{isEn ? "Today Marker" : "Posisi Hari Ini"}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-2 w-2 rotate-45 border border-[#78350F] bg-[#FEF3C7]"
            aria-hidden="true"
          />
          <span>{isEn ? "Fertilizer Target" : "Jadwal Pupuk"}</span>
        </span>
      </div>

      {/* Gantt Grid */}
      <div className="mt-4 overflow-x-auto">
        <div className="min-w-[640px]">
          <div className="grid grid-cols-12 items-end gap-3 pb-2 text-[11px] font-mono tabular-nums text-[#576359] dark:text-[#98A69A]">
            <div className="col-span-4 font-sans text-xs font-medium text-[#465148] dark:text-[#B8C4BA]">
              {isEn ? "Block & Variety" : "Blok & Varietas"}
            </div>
            <div className="relative col-span-8 h-5">
              {axisTicks.map((tick) => (
                <span
                  key={tick.label}
                  className="absolute bottom-0 -translate-x-1/2 whitespace-nowrap first:translate-x-0 last:-translate-x-full"
                  style={{ left: `${tick.ratio * 100}%` }}
                >
                  {tick.label}
                </span>
              ))}
            </div>
          </div>

          <div className="relative divide-y divide-[#ECEFE9] border-t border-[#E2E6DF] dark:divide-[#222D24] dark:border-[#263228]">
            {recordSpans.map(({ rec, stages, startMs }) => {
              const currentHst = computeHst(rec.plantedDate, today);
              const variety = getVarietyLocalized(rec.varietyId, language);
              const fertMilestones = getMilestonesForVariety(rec.varietyId, language).filter(
                (m) => m.type === "fertilization"
              );

              const activeStage = stages.find(
                (s) => currentHst >= s.startHst && currentHst <= s.endHst
              );

              return (
                <div
                  key={rec.id}
                  className="grid grid-cols-12 items-center gap-3 py-3.5"
                >
                  <div className="col-span-4 min-w-0 pr-2">
                    <p className="truncate font-display text-xs font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                      {rec.blockName}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-[#576359] dark:text-[#98A69A]">
                      {variety.shortCode}
                      <span aria-hidden="true" className="mx-1">·</span>
                      <span className="font-mono tabular-nums">
                        {currentHst >= 0
                          ? `${isEn ? "DAT" : "HST"} ${currentHst}`
                          : `D-${Math.abs(currentHst)}`}
                      </span>
                      {activeStage && (
                        <>
                          <span aria-hidden="true" className="mx-1">·</span>
                          <span>{activeStage.shortLabel}</span>
                        </>
                      )}
                    </p>
                  </div>

                  <div className="relative col-span-8 h-9 rounded-md border border-[#ECEFE9] bg-[#F8F9F7] dark:border-[#263228] dark:bg-[#0F1410]">
                    {[0.25, 0.5, 0.75].map((r) => (
                      <span
                        key={r}
                        aria-hidden="true"
                        className="pointer-events-none absolute top-0 bottom-0 w-px bg-[#ECEFE9] dark:bg-[#222D24]"
                        style={{ left: `${r * 100}%` }}
                      />
                    ))}

                    {stages.map((stage) => {
                      const stageDurationDays = stage.endHst - stage.startHst + 1;
                      let leftPct = 0;
                      let widthPct = 0;

                      if (scale === "hst") {
                        leftPct = (stage.startHst / maxHst) * 100;
                        widthPct = (stageDurationDays / maxHst) * 100;
                      } else {
                        const segStartMs = startMs + stage.startHst * dayMs;
                        const segEndMs = startMs + (stage.endHst + 1) * dayMs;
                        leftPct = ((segStartMs - minCalendarMs) / calendarSpanMs) * 100;
                        widthPct = ((segEndMs - segStartMs) / calendarSpanMs) * 100;
                      }

                      const isSelected =
                        inspected?.blockName === rec.blockName &&
                        inspected?.stage.id === stage.id;
                      const startDate = formatTargetDate(rec.plantedDate, stage.startHst, language);
                      const endDate = formatTargetDate(rec.plantedDate, stage.endHst, language);

                      return (
                        <button
                          key={stage.id}
                          type="button"
                          onClick={() =>
                            setInspected({
                              blockName: rec.blockName,
                              varietyName: variety.name,
                              stage,
                              startDate,
                              endDate,
                              currentHst,
                            })
                          }
                          title={`${stage.label} (${stage.startHst}–${stage.endHst} ${
                            isEn ? "DAT" : "HST"
                          }: ${startDate} – ${endDate})`}
                          className={`absolute top-1.5 bottom-1.5 flex items-center justify-center overflow-hidden px-1 text-[10px] font-semibold transition-opacity hover:opacity-90 first:rounded-l-sm last:rounded-r-sm focus-visible:outline-2 focus-visible:outline-[#141A15] ${
                            isSelected ? "ring-2 ring-[#141A15] dark:ring-[#EDF2EE] z-10" : ""
                          }`}
                          style={{
                            left: `${Math.max(0, leftPct)}%`,
                            width: `${Math.max(2, widthPct)}%`,
                            backgroundColor: stage.colorHex,
                            color: stage.textHex,
                          }}
                        >
                          <span className="truncate">{stage.shortLabel}</span>
                        </button>
                      );
                    })}

                    {fertMilestones.map((ms) => {
                      const posPct =
                        scale === "hst"
                          ? (ms.targetHst / maxHst) * 100
                          : ((startMs + ms.targetHst * dayMs - minCalendarMs) /
                              calendarSpanMs) *
                            100;
                      if (posPct < 0 || posPct > 100) return null;
                      const done = rec.completedMilestones.includes(ms.id);

                      return (
                        <span
                          key={ms.id}
                          title={`${ms.title} (${ms.targetHst} ${
                            isEn ? "DAT" : "HST"
                          } · ${formatTargetDate(rec.plantedDate, ms.targetHst, language)})`}
                          className={`pointer-events-none absolute top-0.5 z-10 h-2 w-2 -translate-x-1/2 rotate-45 border ${
                            done
                              ? "border-[#14532D] bg-[#15803D]"
                              : "border-[#78350F] bg-[#FEF3C7]"
                          }`}
                          style={{ left: `${posPct}%` }}
                        />
                      );
                    })}

                    {scale === "hst" && currentHst >= 0 && currentHst <= maxHst && (
                      <span
                        title={`${isEn ? "Today: DAT" : "Posisi Hari Ini: HST ke-"}${currentHst}`}
                        className="pointer-events-none absolute top-0 bottom-0 z-20 w-0.5 bg-[#141A15] dark:bg-[#EDF2EE]"
                        style={{ left: `${(currentHst / maxHst) * 100}%` }}
                      />
                    )}

                    {showCalendarTodayLine && (
                      <span
                        title={isEn ? "Today" : "Hari Ini"}
                        className="pointer-events-none absolute top-0 bottom-0 z-20 w-0.5 bg-[#141A15] dark:bg-[#EDF2EE]"
                        style={{ left: `${todayCalendarRatio * 100}%` }}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {inspected ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E2E6DF] bg-[#F8F9F7] px-4 py-3 text-xs dark:border-[#263228] dark:bg-[#1B241C]">
          <div>
            <p className="font-semibold text-[#141A15] dark:text-[#EDF2EE]">
              {inspected.blockName} · {inspected.stage.label} (
              <span className="font-mono tabular-nums">
                {inspected.stage.startHst}–{inspected.stage.endHst} {isEn ? "DAT" : "HST"}
              </span>
              )
            </p>
            <p className="mt-0.5 text-[#465148] dark:text-[#B8C4BA]">
              {isEn ? "Dates:" : "Periode:"} {inspected.startDate} – {inspected.endDate} ·{" "}
              {isEn ? "Care focus:" : "Fokus:"} {inspected.stage.careFocus}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setInspected(null)}
            className="text-xs font-medium text-[#576359] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
          >
            {isEn ? "Close details" : "Tutup rincian"}
          </button>
        </div>
      ) : (
        <p className="mt-3 text-xs text-[#576359] dark:text-[#98A69A]">
          {isEn ? "Tip: Switch between " : "Tip: Beralih antara skala "}
          <strong className="font-medium text-[#141A15] dark:text-[#EDF2EE]">
            {isEn ? "Calendar Dates" : "Tanggal Kalender"}
          </strong>{" "}
          {isEn
            ? "to compare staggered block schedules and "
            : "untuk membandingkan jadwal antar blok tanam dan "}
          <strong className="font-medium text-[#141A15] dark:text-[#EDF2EE]">
            {isEn ? "Crop Age (DAT)" : "Umur (HST)"}
          </strong>{" "}
          {isEn ? "to inspect growth stages side by side." : "untuk memantau tahap pertumbuhan tiap tanaman."}
        </p>
      )}
    </div>
  );
}
