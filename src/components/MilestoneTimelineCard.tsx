import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Sprout,
} from "lucide-react";
import { getVarietyLocalized } from "../data/chiliData";
import {
  computeHst,
  formatDueLabel,
  formatTargetDate,
  getMilestonesForVariety,
} from "../services/plantingSchedule";
import type {
  AppLanguage,
  PlantingMilestone,
  PlantingRecord,
} from "../types";

interface MilestoneTimelineCardProps {
  language: AppLanguage;
  records: PlantingRecord[];
  selectedRecordId?: string | null;
  readOnly?: boolean;
  onToggleMilestone: (recordId: string, milestoneId: string) => void;
}

type MilestoneVisualState =
  | "passed_done"
  | "passed_due"
  | "upcoming_near"
  | "upcoming_future";

interface EnrichedMilestone {
  milestone: PlantingMilestone;
  targetDateFormatted: string;
  dueInDays: number;
  isCompleted: boolean;
  isPassedByDate: boolean;
  state: MilestoneVisualState;
}

export function MilestoneTimelineCard({
  language,
  records,
  selectedRecordId: externalSelectedId,
  readOnly = false,
  onToggleMilestone,
}: MilestoneTimelineCardProps) {
  const isEn = language === "en";
  const dayUnit = isEn ? "DAT" : "HST";

  const [selectedRecordId, setSelectedRecordId] = useState<string>(
    () => externalSelectedId || records[0]?.id || ""
  );
  const [inspectedMilestoneId, setInspectedMilestoneId] = useState<string | null>(
    null
  );

  useEffect(() => {
    if (externalSelectedId && records.some((r) => r.id === externalSelectedId)) {
      setSelectedRecordId(externalSelectedId);
    }
  }, [externalSelectedId, records]);

  useEffect(() => {
    if (records.length === 0) {
      if (selectedRecordId !== "") setSelectedRecordId("");
      return;
    }
    if (!records.some((r) => r.id === selectedRecordId)) {
      setSelectedRecordId(records[0].id);
    }
  }, [records, selectedRecordId]);

  const activeRecord = useMemo(
    () => records.find((r) => r.id === selectedRecordId) ?? records[0] ?? null,
    [records, selectedRecordId]
  );

  const timelineData = useMemo(() => {
    if (!activeRecord) return null;

    const currentHst = computeHst(activeRecord.plantedDate);
    const cycleEndHst = activeRecord.varietyId === "crm" ? 115 : 105;
    const variety = getVarietyLocalized(activeRecord.varietyId, language);
    const rawMilestones = getMilestonesForVariety(
      activeRecord.varietyId,
      language
    );

    const milestones: EnrichedMilestone[] = rawMilestones.map((ms) => {
      const dueInDays = ms.targetHst - currentHst;
      const isCompleted = activeRecord.completedMilestones.includes(ms.id);
      const isPassedByDate = dueInDays <= 0;

      let state: MilestoneVisualState;
      if (isCompleted) {
        state = "passed_done";
      } else if (isPassedByDate) {
        state = "passed_due";
      } else if (dueInDays <= 7) {
        state = "upcoming_near";
      } else {
        state = "upcoming_future";
      }

      return {
        milestone: ms,
        targetDateFormatted: formatTargetDate(
          activeRecord.plantedDate,
          ms.targetHst,
          language
        ),
        dueInDays,
        isCompleted,
        isPassedByDate,
        state,
      };
    });

    const passedCount = milestones.filter(
      (m) => m.isPassedByDate || m.isCompleted
    ).length;
    const completedCount = milestones.filter((m) => m.isCompleted).length;
    const upcomingList = milestones.filter(
      (m) => !m.isPassedByDate && !m.isCompleted
    );
    const nextUpcoming = upcomingList[0] ?? null;
    const overdueCount = milestones.filter(
      (m) => m.state === "passed_due"
    ).length;

    const progressPct = Math.max(
      0,
      Math.min(100, Math.round((Math.max(0, currentHst) / cycleEndHst) * 100))
    );

    return {
      currentHst,
      cycleEndHst,
      variety,
      milestones,
      passedCount,
      completedCount,
      upcomingCount: upcomingList.length,
      overdueCount,
      nextUpcoming,
      progressPct,
    };
  }, [activeRecord, language]);

  // Default inspected milestone to the first overdue, next upcoming, or last milestone
  useEffect(() => {
    if (!timelineData) {
      setInspectedMilestoneId(null);
      return;
    }
    const stillValid = timelineData.milestones.some(
      (m) => m.milestone.id === inspectedMilestoneId
    );
    if (stillValid) return;

    const preferred =
      timelineData.milestones.find((m) => m.state === "passed_due") ??
      timelineData.milestones.find((m) => m.state === "upcoming_near") ??
      timelineData.milestones.find((m) => m.state === "upcoming_future") ??
      timelineData.milestones[timelineData.milestones.length - 1];
    setInspectedMilestoneId(preferred?.milestone.id ?? null);
  }, [timelineData, inspectedMilestoneId]);

  if (records.length === 0 || !activeRecord || !timelineData) {
    return null;
  }

  const inspectedItem =
    timelineData.milestones.find(
      (m) => m.milestone.id === inspectedMilestoneId
    ) ?? timelineData.milestones[0];

  const getStateLabel = (item: EnrichedMilestone): string => {
    if (item.state === "passed_done") {
      return isEn ? "Passed · Completed" : "Terlewati · Selesai";
    }
    if (item.state === "passed_due") {
      return isEn ? "Passed · Action Due" : "Terlewati · Perlu Tindakan";
    }
    if (item.state === "upcoming_near") {
      return isEn ? "Upcoming Soon" : "Segera Tiba";
    }
    return isEn ? "Upcoming" : "Mendatang";
  };

  return (
    <section
      aria-labelledby="milestone-timeline-heading"
      className="rounded-xl border border-[#E2E6DF] bg-white p-5 dark:border-[#263228] dark:bg-[#151C16] sm:p-6"
    >
      {/* Header & Record Selector */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h2
            id="milestone-timeline-heading"
            className="font-display text-base font-semibold text-[#141A15] dark:text-[#EDF2EE]"
          >
            {isEn
              ? "Active Block Milestone Timeline"
              : "Linimasa Tonggak Jadwal Blok Aktif"}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#576359] dark:text-[#98A69A]">
            {isEn
              ? "Tracks passed fertilization or harvest checkpoints against upcoming milestones for the selected planting record."
              : "Menandai tonggak pemupukan dan panen yang telah lewat serta jadwal mendatang pada blok tanam yang dipilih."}
          </p>
        </div>

        <div className="flex flex-col gap-1.5 sm:min-w-[290px]">
          <label
            htmlFor="timeline-record-select"
            className="text-[11px] font-medium text-[#576359] dark:text-[#98A69A]"
          >
            {isEn ? "Active Planting Record" : "Pilih Catatan Tanam Aktif"}
          </label>
          <select
            id="timeline-record-select"
            value={activeRecord.id}
            onChange={(e) => {
              setSelectedRecordId(e.target.value);
              setInspectedMilestoneId(null);
            }}
            className="min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-[#F8F9F7] px-3 text-xs font-semibold text-[#141A15] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
          >
            {records.map((rec) => {
              const hst = computeHst(rec.plantedDate);
              return (
                <option key={rec.id} value={rec.id}>
                  {rec.blockName} ({hst >= 0 ? `${hst} ${dayUnit}` : `H${hst}`})
                </option>
              );
            })}
          </select>
        </div>
      </div>

      {/* Record Summary Strip (Unboxed clean metadata) */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#ECEFE9] pt-4 text-xs dark:border-[#222D24]">
        <div className="flex flex-wrap items-center gap-2 text-[#465148] dark:text-[#B8C4BA]">
          <span className="font-semibold text-[#141A15] dark:text-[#EDF2EE]">
            {timelineData.variety.name}
          </span>
          <span aria-hidden="true" className="text-[#9BA59C]">
            ·
          </span>
          <span>{activeRecord.areaNote}</span>
          <span aria-hidden="true" className="text-[#9BA59C]">
            ·
          </span>
          <span className="font-mono tabular-nums">
            {isEn
              ? `Planted ${activeRecord.plantedDate}`
              : `Tanam ${activeRecord.plantedDate}`}
          </span>
          <span aria-hidden="true" className="text-[#9BA59C]">
            ·
          </span>
          <span className="font-mono font-semibold tabular-nums text-[#15803D] dark:text-[#4ADE80]">
            {timelineData.currentHst >= 0
              ? `${isEn ? "Day" : "HST"} ${timelineData.currentHst} / ${timelineData.cycleEndHst}`
              : isEn
              ? `Starts in ${Math.abs(timelineData.currentHst)}d`
              : `Mulai ${Math.abs(timelineData.currentHst)} hari lagi`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] tabular-nums">
          <span className="text-[#15803D] dark:text-[#4ADE80]">
            {isEn
              ? `${timelineData.completedCount}/${timelineData.milestones.length} completed`
              : `${timelineData.completedCount}/${timelineData.milestones.length} selesai`}
          </span>
          {timelineData.overdueCount > 0 && (
            <>
              <span aria-hidden="true" className="text-[#9BA59C]">
                ·
              </span>
              <span className="font-semibold text-[#B45309] dark:text-amber-300">
                {isEn
                  ? `${timelineData.overdueCount} due`
                  : `${timelineData.overdueCount} perlu tindakan`}
              </span>
            </>
          )}
          <span aria-hidden="true" className="text-[#9BA59C]">
            ·
          </span>
          <span className="text-[#576359] dark:text-[#98A69A]">
            {isEn
              ? `${timelineData.upcomingCount} upcoming`
              : `${timelineData.upcomingCount} mendatang`}
          </span>
        </div>
      </div>

      {/* Visual Legend */}
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-[#465148] dark:text-[#B8C4BA]">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#15803D] text-white dark:bg-[#16A34A]">
            <Check className="h-2.5 w-2.5" aria-hidden="true" />
          </span>
          <span>{isEn ? "Passed (Completed)" : "Lewat (Selesai)"}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#D97706] text-white">
            <AlertCircle className="h-2.5 w-2.5" aria-hidden="true" />
          </span>
          <span>{isEn ? "Passed (Action Due)" : "Lewat (Perlu Tindakan)"}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border-2 border-[#15803D] bg-[#F0FDF4] dark:border-[#4ADE80] dark:bg-[#142619]" />
          <span>{isEn ? "Upcoming Soon (≤7d)" : "Segera Tiba (≤7h)"}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border-2 border-[#CBD5C8] bg-white dark:border-[#425244] dark:bg-[#0F1410]" />
          <span>{isEn ? "Upcoming Scheduled" : "Terjadwal Mendatang"}</span>
        </span>
      </div>

      {/* Desktop Horizontal Visual Timeline */}
      <div className="mt-6 hidden md:block">
        {/* Proportional Cycle Day Progress Bar with Today Marker */}
        <div className="mb-6">
          <div className="mb-1.5 flex items-center justify-between font-mono text-[11px] tabular-nums text-[#576359] dark:text-[#98A69A]">
            <span>0 {dayUnit}</span>
            <span className="font-semibold text-[#15803D] dark:text-[#4ADE80]">
              {timelineData.currentHst >= 0
                ? isEn
                  ? `Today · ${timelineData.currentHst} ${dayUnit} (${timelineData.progressPct}% of cycle)`
                  : `Hari Ini · ${timelineData.currentHst} ${dayUnit} (${timelineData.progressPct}% siklus)`
                : isEn
                ? `Starts in ${Math.abs(timelineData.currentHst)}d`
                : `Mulai ${Math.abs(timelineData.currentHst)} hari lagi`}
            </span>
            <span>
              {timelineData.cycleEndHst} {dayUnit}
            </span>
          </div>
          <div className="relative h-2 w-full rounded-full bg-[#ECEFE9] dark:bg-[#222D24]">
            <div
              className="h-full rounded-full bg-[#15803D] transition-all dark:bg-[#4ADE80]"
              style={{ width: `${timelineData.progressPct}%` }}
            />
            <div
              aria-hidden="true"
              className="absolute top-1/2 h-3.5 w-1 -translate-x-1/2 -translate-y-1/2 rounded-xs bg-[#141A15] dark:bg-[#EDF2EE]"
              style={{
                left: `${Math.max(1, Math.min(99, timelineData.progressPct))}%`,
              }}
            />
          </div>
        </div>

        {/* Connected Horizontal Milestone Stepper */}
        <div className="grid grid-cols-6 gap-2">
          {timelineData.milestones.map((item, idx) => {
            const isSelected =
              inspectedItem?.milestone.id === item.milestone.id;
            const prevPassed =
              idx > 0 &&
              (timelineData.milestones[idx - 1].isPassedByDate ||
                timelineData.milestones[idx - 1].isCompleted);
            const currPassed = item.isPassedByDate || item.isCompleted;

            const nodeClasses =
              item.state === "passed_done"
                ? "border-[#15803D] bg-[#15803D] text-white dark:border-[#4ADE80] dark:bg-[#16A34A]"
                : item.state === "passed_due"
                ? "border-[#D97706] bg-[#D97706] text-white"
                : item.state === "upcoming_near"
                ? "border-[#15803D] bg-[#F0FDF4] text-[#15803D] dark:border-[#4ADE80] dark:bg-[#142619] dark:text-[#4ADE80]"
                : "border-[#CBD5C8] bg-white text-[#576359] dark:border-[#425244] dark:bg-[#0F1410] dark:text-[#98A69A]";

            return (
              <button
                key={item.milestone.id}
                type="button"
                onClick={() => setInspectedMilestoneId(item.milestone.id)}
                aria-pressed={isSelected}
                aria-label={`${item.milestone.title} (${item.milestone.targetHst} ${dayUnit}, ${getStateLabel(item)})`}
                className={`group relative flex flex-col items-center rounded-lg px-2 py-2.5 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] ${
                  isSelected
                    ? "bg-[#F2F4F0] dark:bg-[#182019]"
                    : "hover:bg-[#F8F9F7] dark:hover:bg-[#182019]/60"
                }`}
              >
                {/* Left & Right Connector Segments */}
                <div className="relative flex w-full items-center justify-center">
                  {idx > 0 && (
                    <span
                      aria-hidden="true"
                      className={`absolute right-1/2 left-0 h-0.5 ${
                        prevPassed && currPassed
                          ? "bg-[#15803D] dark:bg-[#4ADE80]"
                          : prevPassed
                          ? "bg-[#15803D]/45 dark:bg-[#4ADE80]/40"
                          : "bg-[#E2E6DF] dark:bg-[#263228]"
                      }`}
                    />
                  )}
                  {idx < timelineData.milestones.length - 1 && (
                    <span
                      aria-hidden="true"
                      className={`absolute right-0 left-1/2 h-0.5 ${
                        currPassed
                          ? "bg-[#15803D]/45 dark:bg-[#4ADE80]/40"
                          : "bg-[#E2E6DF] dark:bg-[#263228]"
                      }`}
                    />
                  )}

                  <span
                    className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 transition-transform group-hover:scale-105 ${nodeClasses} ${
                      isSelected
                        ? "ring-4 ring-[#15803D]/20 dark:ring-[#4ADE80]/20"
                        : ""
                    }`}
                  >
                    {item.state === "passed_done" ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : item.state === "passed_due" ? (
                      <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : item.milestone.type === "harvest" ? (
                      <Sprout className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </span>
                </div>

                <span className="mt-2 font-mono text-xs font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                  {item.milestone.targetHst} {dayUnit}
                </span>

                <span className="mt-0.5 text-[11px] font-medium leading-tight text-[#141A15] dark:text-[#EDF2EE]">
                  {item.milestone.type === "harvest"
                    ? item.milestone.id === "harvest-peak"
                      ? isEn
                        ? "Peak Harvest"
                        : "Panen Puncak"
                      : isEn
                      ? "Early Harvest"
                      : "Panen Awal"
                    : isEn
                    ? `Side-Dress ${item.milestone.targetHst}d`
                    : `Pupuk ${item.milestone.targetHst} HST`}
                </span>

                <span className="mt-0.5 font-mono text-[10px] tabular-nums text-[#576359] dark:text-[#98A69A]">
                  {item.targetDateFormatted}
                </span>

                <span
                  className={`mt-1 font-mono text-[10px] font-semibold tabular-nums ${
                    item.state === "passed_done"
                      ? "text-[#15803D] dark:text-[#4ADE80]"
                      : item.state === "passed_due"
                      ? "text-[#B45309] dark:text-amber-300"
                      : item.state === "upcoming_near"
                      ? "text-[#15803D] dark:text-[#4ADE80]"
                      : "text-[#576359] dark:text-[#98A69A]"
                  }`}
                >
                  {item.isCompleted
                    ? isEn
                      ? "Passed · Done"
                      : "Lewat · Selesai"
                    : formatDueLabel(item.dueInDays, language)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Mobile Vertical Stepper Timeline */}
      <div className="mt-5 space-y-0 md:hidden">
        {timelineData.milestones.map((item, idx) => {
          const isLast = idx === timelineData.milestones.length - 1;
          const isSelected = inspectedItem?.milestone.id === item.milestone.id;
          const nodeClasses =
            item.state === "passed_done"
              ? "border-[#15803D] bg-[#15803D] text-white dark:border-[#4ADE80] dark:bg-[#149343]"
              : item.state === "passed_due"
              ? "border-[#D97706] bg-[#D97706] text-white dark:border-[#C36B05] dark:bg-[#C36B05]"
              : item.state === "upcoming_near"
              ? "border-[#15803D] bg-[#F0FDF4] text-[#15803D] dark:border-[#4ADE80] dark:bg-[#122217] dark:text-[#4ADE80]"
              : "border-[#CBD5C8] bg-white text-[#576359] dark:border-[#425244] dark:bg-[#0E120E] dark:text-[#98A69A]";

          return (
            <div key={item.milestone.id} className="relative flex gap-3 pb-4">
              {!isLast && (
                <div
                  aria-hidden="true"
                  className={`absolute top-7 bottom-0 left-[13px] w-0.5 ${
                    item.isPassedByDate || item.isCompleted
                      ? "bg-[#15803D]/50 dark:bg-[#4ADE80]/40"
                      : "bg-[#E2E6DF] dark:bg-[#263228]"
                  }`}
                />
              )}
              <button
                type="button"
                onClick={() => setInspectedMilestoneId(item.milestone.id)}
                className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 ${nodeClasses}`}
                aria-label={item.milestone.title}
              >
                {item.state === "passed_done" ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : item.state === "passed_due" ? (
                  <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                ) : item.milestone.type === "harvest" ? (
                  <Sprout className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setInspectedMilestoneId(item.milestone.id)}
                className={`flex-1 rounded-lg p-2 text-left transition-colors ${
                  isSelected
                    ? "bg-[#F2F4F0] dark:bg-[#182019]"
                    : "hover:bg-[#F8F9F7] dark:hover:bg-[#182019]/60"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                    {item.milestone.targetHst} {dayUnit} · {item.targetDateFormatted}
                  </span>
                  <span
                    className={`font-mono text-[11px] font-semibold tabular-nums ${
                      item.state === "passed_done"
                        ? "text-[#15803D] dark:text-[#4ADE80]"
                        : item.state === "passed_due"
                        ? "text-[#B45309] dark:text-amber-300"
                        : "text-[#576359] dark:text-[#98A69A]"
                    }`}
                  >
                    {getStateLabel(item)}
                  </span>
                </div>
                <p className="mt-0.5 text-xs font-medium text-[#141A15] dark:text-[#EDF2EE]">
                  {item.milestone.title}
                </p>
              </button>
            </div>
          );
        })}
      </div>

      {/* Selected Milestone Detail & Action Inspector */}
      {inspectedItem && (
        <div className="mt-4 flex flex-col gap-3 border-t border-[#ECEFE9] pt-4 dark:border-[#222D24] sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                className={`font-mono font-semibold tabular-nums ${
                  inspectedItem.state === "passed_done"
                    ? "text-[#15803D] dark:text-[#4ADE80]"
                    : inspectedItem.state === "passed_due"
                    ? "text-[#B45309] dark:text-amber-300"
                    : inspectedItem.state === "upcoming_near"
                    ? "text-[#15803D] dark:text-[#4ADE80]"
                    : "text-[#576359] dark:text-[#98A69A]"
                }`}
              >
                {getStateLabel(inspectedItem)}
              </span>
              <span aria-hidden="true" className="text-[#9BA59C]">
                ·
              </span>
              <span className="font-mono tabular-nums text-[#465148] dark:text-[#B8C4BA]">
                {inspectedItem.milestone.targetHst} {dayUnit} (
                {inspectedItem.targetDateFormatted})
              </span>
              <span aria-hidden="true" className="text-[#9BA59C]">
                ·
              </span>
              <span className="font-mono tabular-nums text-[#576359] dark:text-[#98A69A]">
                {formatDueLabel(inspectedItem.dueInDays, language)}
              </span>
            </div>
            <h3 className="font-display text-sm font-semibold text-[#141A15] dark:text-[#EDF2EE]">
              {inspectedItem.milestone.title}
            </h3>
            <p className="max-w-2xl text-xs leading-relaxed text-[#465148] dark:text-[#B8C4BA]">
              {inspectedItem.milestone.actionSummary}
            </p>
          </div>

          {!readOnly && (
            <button
              type="button"
              onClick={() =>
                onToggleMilestone(activeRecord.id, inspectedItem.milestone.id)
              }
              className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg border px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                inspectedItem.isCompleted
                  ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#14532D] hover:bg-[#DCFCE7] dark:border-emerald-800/60 dark:bg-[#0D1E17] dark:text-emerald-200"
                  : "border-[#15803D] bg-[#15803D] text-white hover:bg-[#166534] dark:border-[#16A34A] dark:bg-[#149343] dark:hover:bg-[#137337]"
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {inspectedItem.isCompleted
                  ? isEn
                    ? "Completed (Undo)"
                    : "Selesai (Batalkan)"
                  : isEn
                  ? "Mark Milestone Completed"
                  : "Tandai Tonggak Selesai"}
              </span>
            </button>
          )}
        </div>
      )}
    </section>
  );
}
