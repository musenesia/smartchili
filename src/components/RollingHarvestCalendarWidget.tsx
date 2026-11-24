import { useMemo, useState } from "react";
import { CalendarDays, Sprout } from "lucide-react";
import { getVarietyLocalized } from "../data/chiliData";
import {
  computeHst,
  formatLocalIsoDate,
  formatTargetDate,
  getGrowthStagesForVariety,
  parseLocalIsoDate,
} from "../services/plantingSchedule";
import type { AppLanguage, PlantingRecord } from "../types";

interface RollingHarvestCalendarWidgetProps {
  language: AppLanguage;
  records: PlantingRecord[];
}

type HarvestDayPhase = "early" | "peak" | "late";

interface HarvestDayBlockDetail {
  record: PlantingRecord;
  varietyName: string;
  varietyShortCode: string;
  ageOnDateHst: number;
  phase: HarvestDayPhase;
  harvestStartHst: number;
  harvestEndHst: number;
  windowStartDate: string;
  windowEndDate: string;
}

interface RollingDayCell {
  offset: number;
  dateIso: string;
  dayMonthLabel: string;
  weekdayLabel: string;
  blocks: HarvestDayBlockDetail[];
  hasPeak: boolean;
}

function classifyHarvestPhase(
  hst: number,
  startHst: number,
  endHst: number
): HarvestDayPhase {
  const span = Math.max(1, endHst - startHst);
  const progress = (hst - startHst) / span;
  if (progress < 0.3) return "early";
  if (progress <= 0.72) return "peak";
  return "late";
}

export function RollingHarvestCalendarWidget({
  language,
  records,
}: RollingHarvestCalendarWidgetProps) {
  const isEn = language === "en";
  const locale = isEn ? "en-US" : "id-ID";
  const dayUnit = isEn ? "DAT" : "HST";

  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  // Build 30 rolling days from today (offset 0..29)
  const rollingDays: RollingDayCell[] = useMemo(() => {
    return Array.from({ length: 30 }, (_, offset) => {
      const cellDate = new Date(today);
      cellDate.setDate(today.getDate() + offset);
      const dateIso = formatLocalIsoDate(cellDate);

      const blocks: HarvestDayBlockDetail[] = [];
      for (const rec of records) {
        const stages = getGrowthStagesForVariety(rec.varietyId, language);
        const harvestStage = stages.find((s) => s.id === "panen");
        if (!harvestStage) continue;

        const ageOnDateHst = computeHst(rec.plantedDate, cellDate);
        if (
          ageOnDateHst >= harvestStage.startHst &&
          ageOnDateHst <= harvestStage.endHst
        ) {
          const variety = getVarietyLocalized(rec.varietyId, language);
          blocks.push({
            record: rec,
            varietyName: variety.name,
            varietyShortCode: variety.shortCode,
            ageOnDateHst,
            phase: classifyHarvestPhase(
              ageOnDateHst,
              harvestStage.startHst,
              harvestStage.endHst
            ),
            harvestStartHst: harvestStage.startHst,
            harvestEndHst: harvestStage.endHst,
            windowStartDate: formatTargetDate(
              rec.plantedDate,
              harvestStage.startHst,
              language
            ),
            windowEndDate: formatTargetDate(
              rec.plantedDate,
              harvestStage.endHst,
              language
            ),
          });
        }
      }

      return {
        offset,
        dateIso,
        dayMonthLabel: cellDate.toLocaleDateString(locale, {
          day: "2-digit",
          month: "short",
        }),
        weekdayLabel: cellDate.toLocaleDateString(locale, { weekday: "short" }),
        blocks,
        hasPeak: blocks.some((b) => b.phase === "peak"),
      };
    });
  }, [records, language, locale, today]);

  // Default selected day to the first day with an active harvest window, or Today (0)
  const firstActiveDayOffset = useMemo(() => {
    const found = rollingDays.find((d) => d.blocks.length > 0);
    return found ? found.offset : 0;
  }, [rollingDays]);

  const [selectedOffset, setSelectedOffset] = useState<number | null>(null);
  const activeOffset =
    selectedOffset !== null && selectedOffset >= 0 && selectedOffset < 30
      ? selectedOffset
      : firstActiveDayOffset;

  const selectedDay = rollingDays[activeOffset] ?? rollingDays[0];

  const stats = useMemo(() => {
    const activeDaysCount = rollingDays.filter((d) => d.blocks.length > 0).length;
    const harvestingBlockIds = new Set<string>();
    for (const d of rollingDays) {
      for (const b of d.blocks) {
        harvestingBlockIds.add(b.record.id);
      }
    }
    return {
      activeDaysCount,
      harvestingBlockCount: harvestingBlockIds.size,
    };
  }, [rollingDays]);

  // Upcoming harvest queue for blocks not yet harvesting in the next 30 days
  const nextHarvestList = useMemo(() => {
    return records
      .map((rec) => {
        const stages = getGrowthStagesForVariety(rec.varietyId, language);
        const harvestStage = stages.find((s) => s.id === "panen");
        const startHst = harvestStage?.startHst ?? (rec.varietyId === "crm" ? 80 : 75);
        const currentHst = computeHst(rec.plantedDate, today);
        const daysUntilStart = startHst - currentHst;
        return {
          rec,
          variety: getVarietyLocalized(rec.varietyId, language),
          daysUntilStart,
          startDateLabel: formatTargetDate(rec.plantedDate, startHst, language),
        };
      })
      .filter((item) => item.daysUntilStart >= 30)
      .sort((a, b) => a.daysUntilStart - b.daysUntilStart);
  }, [records, language, today]);

  const phaseText = (phase: HarvestDayPhase) => {
    if (phase === "early") return isEn ? "Early Harvest" : "Panen Awal";
    if (phase === "peak") return isEn ? "Peak Picking Wave" : "Panen Puncak";
    return isEn ? "Late Picking Wave" : "Panen Akhir";
  };

  const phaseBadgeTextColor = (phase: HarvestDayPhase) => {
    if (phase === "peak") return "text-[#B91C1C] dark:text-red-300";
    if (phase === "early") return "text-[#15803D] dark:text-[#4ADE80]";
    return "text-[#B45309] dark:text-amber-300";
  };

  const phaseBarBg = (phase: HarvestDayPhase) => {
    if (phase === "peak") return "bg-[#DC2626] dark:bg-[#F87171]";
    if (phase === "early") return "bg-[#15803D] dark:bg-[#4ADE80]";
    return "bg-[#D97706] dark:bg-[#FBBF24]";
  };

  return (
    <section
      aria-labelledby="rolling-harvest-heading"
      className="rounded-xl border border-[#E2E6DF] bg-white p-4 dark:border-[#263228] dark:bg-[#151C16] sm:p-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2
            id="rolling-harvest-heading"
            className="flex items-center gap-2 font-display text-lg font-semibold text-[#141A15] dark:text-[#EDF2EE]"
          >
            <CalendarDays
              className="h-4.5 w-4.5 text-[#15803D] dark:text-[#4ADE80]"
              aria-hidden="true"
            />
            <span>
              {isEn
                ? "30-Day Rolling Harvest Calendar"
                : "Kalender Jendela Panen 30 Hari"}
            </span>
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#576359] dark:text-[#98A69A] sm:text-sm">
            {isEn
              ? "Rolling 30-day calendar of upcoming chili picking windows across all active planting blocks. Tap any day to inspect block harvest details."
              : "Tampilan kalender 30 hari ke depan untuk memantau jadwal panen aktif dari semua blok tanam. Ketuk tanggal mana saja untuk melihat rincian panen."}
          </p>
        </div>

        <div className="font-mono text-xs tabular-nums text-[#576359] dark:text-[#98A69A]">
          {isEn
            ? `${stats.activeDaysCount} harvest days · ${stats.harvestingBlockCount} blocks in window`
            : `${stats.activeDaysCount} hari panen · ${stats.harvestingBlockCount} blok masuk panen`}
        </div>
      </div>

      {/* Legend */}
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-[#ECEFE9] py-3 text-xs text-[#465148] dark:border-[#222D24] dark:text-[#B8C4BA]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-4 rounded-xs bg-[#15803D] dark:bg-[#4ADE80]" aria-hidden="true" />
          <span>{isEn ? "Early Harvest" : "Panen Awal"}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-4 rounded-xs bg-[#DC2626] dark:bg-[#F87171]" aria-hidden="true" />
          <span>{isEn ? "Peak Picking Wave" : "Gelombang Panen Puncak"}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-4 rounded-xs bg-[#D97706] dark:bg-[#FBBF24]" aria-hidden="true" />
          <span>{isEn ? "Late Picking Wave" : "Panen Akhir Siklus"}</span>
        </span>
      </div>

      {records.length === 0 ? (
        <div className="mt-5 flex flex-col items-center justify-center rounded-lg border border-dashed border-[#D7DDD4] bg-[#F8F9F7] px-4 py-8 text-center dark:border-[#2E3C30] dark:bg-[#1B241C]">
          <Sprout
            className="h-6 w-6 text-[#9BA59C] dark:text-[#6C7A6E]"
            aria-hidden="true"
          />
          <p className="mt-2 text-sm font-medium text-[#141A15] dark:text-[#EDF2EE]">
            {isEn
              ? "No active planting blocks to display"
              : "Belum ada catatan blok tanam aktif"}
          </p>
          <p className="mt-1 max-w-md text-xs text-[#576359] dark:text-[#98A69A]">
            {isEn
              ? "Add a planting record below to map its 30-day harvest picking dates automatically."
              : "Tambahkan catatan tanam di bawah untuk menampilkan jendela panen 30 hari secara otomatis."}
          </p>
        </div>
      ) : (
        <div className="mt-5 space-y-5">
          {/* 30-Day Rolling Calendar Grid (3 rows x 10 cols on desktop, 5/6 on tablet, 3 on mobile) */}
          <div
            role="grid"
            aria-label={
              isEn
                ? "30-day rolling harvest calendar"
                : "Kalender jendela panen 30 hari"
            }
            className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-10"
          >
            {rollingDays.map((day) => {
              const isSelected = day.offset === activeOffset;
              const count = day.blocks.length;

              return (
                <button
                  key={day.dateIso}
                  type="button"
                  onClick={() => setSelectedOffset(day.offset)}
                  aria-pressed={isSelected}
                  className={`flex min-h-[74px] flex-col justify-between rounded-lg border p-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#15803D] ${
                    isSelected
                      ? "border-[#15803D] bg-[#F0FDF4] ring-1 ring-[#15803D] dark:border-[#4ADE80] dark:bg-[#0D1E17] dark:ring-[#4ADE80]"
                      : count > 0
                      ? "border-[#E2E6DF] bg-[#F8F9F7] hover:border-[#9BA59C] dark:border-[#263228] dark:bg-[#182019] dark:hover:border-[#4ADE80]/50"
                      : "border-[#ECEFE9] bg-white hover:border-[#D7DDD4] dark:border-[#222D24] dark:bg-[#101611]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-1">
                    <div>
                      <span className="block text-[10px] text-[#576359] dark:text-[#98A69A]">
                        {day.offset === 0
                          ? isEn
                            ? "Today"
                            : "Hari Ini"
                          : day.weekdayLabel}
                      </span>
                      <span className="font-mono text-[11px] font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                        {day.dayMonthLabel}
                      </span>
                    </div>

                    {count > 0 && (
                      <span
                        className={`font-mono text-[10px] font-bold tabular-nums ${
                          day.hasPeak
                            ? "text-[#B91C1C] dark:text-red-300"
                            : "text-[#15803D] dark:text-[#4ADE80]"
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </div>

                  <div className="mt-2 space-y-1">
                    {count === 0 ? (
                      <span className="block text-[10px] text-[#9BA59C] dark:text-[#576359]">
                        —
                      </span>
                    ) : (
                      <>
                        <div className="flex flex-col gap-0.5">
                          {day.blocks.slice(0, 3).map((b) => (
                            <span
                              key={b.record.id}
                              className={`h-1.5 w-full rounded-xs ${phaseBarBg(b.phase)}`}
                              aria-hidden="true"
                            />
                          ))}
                        </div>
                        <span className="block truncate text-[10px] font-medium text-[#465148] dark:text-[#B8C4BA]">
                          {count === 1
                            ? day.blocks[0].varietyShortCode
                            : isEn
                            ? `${count} blocks`
                            : `${count} blok`}
                        </span>
                      </>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Tapped Day Detail Drawer */}
          {selectedDay && (
            <div className="border-t border-[#ECEFE9] pt-4 dark:border-[#222D24]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-sm font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                  {parseLocalIsoDate(selectedDay.dateIso).toLocaleDateString(locale, {
                    weekday: "long",
                    day: "2-digit",
                    month: "long",
                    year: "numeric",
                  })}
                  {selectedDay.offset === 0
                    ? isEn
                      ? " · Today"
                      : " · Hari Ini"
                    : ` · +${selectedDay.offset}${isEn ? "d" : "h"}`}
                </h3>

                <span className="font-mono text-xs tabular-nums text-[#576359] dark:text-[#98A69A]">
                  {selectedDay.blocks.length > 0
                    ? isEn
                      ? `${selectedDay.blocks.length} active harvest window(s)`
                      : `${selectedDay.blocks.length} blok masuk panen`
                    : isEn
                    ? "No blocks harvesting on this date"
                    : "Belum ada blok panen di tanggal ini"}
                </span>
              </div>

              {selectedDay.blocks.length === 0 ? (
                <p className="mt-2 text-xs text-[#576359] dark:text-[#98A69A]">
                  {stats.activeDaysCount > 0
                    ? isEn
                      ? "Tap any highlighted date above with colored bars to view block harvest windows and picking details."
                      : "Ketuk tanggal bertanda batang warna di atas untuk melihat rincian blok yang siap dipetik."
                    : isEn
                    ? "None of your current planting blocks reach harvest within the next 30 days."
                    : "Belum ada blok tanam aktif yang memasuki jendela panen dalam 30 hari ke depan."}
                </p>
              ) : (
                <div className="mt-3 divide-y divide-[#ECEFE9] dark:divide-[#222D24]">
                  {selectedDay.blocks.map((item) => (
                    <div
                      key={item.record.id}
                      className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                            {item.record.blockName}
                          </span>
                          <span aria-hidden="true" className="text-[#9BA59C]">
                            ·
                          </span>
                          <span className="text-[#465148] dark:text-[#B8C4BA]">
                            {item.varietyName}
                          </span>
                          <span aria-hidden="true" className="text-[#9BA59C]">
                            ·
                          </span>
                          <span className={`font-semibold ${phaseBadgeTextColor(item.phase)}`}>
                            {phaseText(item.phase)}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-[#576359] dark:text-[#98A69A]">
                          {isEn ? "Full harvest span:" : "Rentang panen penuh:"}{" "}
                          <span className="font-mono tabular-nums">
                            {item.windowStartDate} – {item.windowEndDate}
                          </span>{" "}
                          ({item.harvestStartHst}–{item.harvestEndHst} {dayUnit})
                          {item.record.areaNote ? ` · ${item.record.areaNote}` : ""}
                        </p>
                      </div>

                      <div className="text-left font-mono text-xs tabular-nums sm:text-right">
                        <div className="font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                          {dayUnit} {item.ageOnDateHst}
                        </div>
                        <div className="text-[11px] text-[#576359] dark:text-[#98A69A]">
                          {item.record.expectedHarvestKg
                            ? `${isEn ? "Target" : "Target"} ${item.record.expectedHarvestKg.toLocaleString(locale)} kg`
                            : isEn
                            ? "Pick every 3–4 days"
                            : "Petik tiap 3–4 hari"}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Future blocks beyond 30-day horizon */}
          {nextHarvestList.length > 0 && (
            <div className="border-t border-[#ECEFE9] pt-3 text-xs text-[#576359] dark:border-[#222D24] dark:text-[#98A69A]">
              <span className="font-medium text-[#141A15] dark:text-[#EDF2EE]">
                {isEn
                  ? "Later harvests (beyond 30 days):"
                  : "Panen berikutnya (lebih dari 30 hari):"}
              </span>{" "}
              {nextHarvestList
                .map(
                  (item) =>
                    `${item.rec.blockName} (${item.variety.shortCode}) · ${
                      isEn ? `in ${item.daysUntilStart}d` : `${item.daysUntilStart} hari lagi`
                    } (${item.startDateLabel})`
                )
                .join(" · ")}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
