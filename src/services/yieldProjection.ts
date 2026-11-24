import { getVarietyLocalized } from "../data/chiliData";
import type {
  AppLanguage,
  ChiliVarietyId,
  HarvestLogEntry,
  PlantingRecord,
} from "../types";
import {
  computeHst,
  formatLocalIsoDate,
  formatTargetDate,
  getGrowthStagesForVariety,
  getMilestonesForVariety,
  parseLocalIsoDate,
} from "./plantingSchedule";

export type MilestoneHorizon = "cycle_end" | "peak_harvest";

export type ProjectionStatus =
  | "projecting"
  | "completed_cycle"
  | "awaiting_harvest";

export interface PlotYieldProjection {
  recordId: string;
  blockName: string;
  varietyId: ChiliVarietyId;
  varietyName: string;
  varietyShortCode: string;
  plantedDate: string;
  currentHst: number;
  harvestStartHst: number;
  targetMilestoneHst: number;
  targetMilestoneLabel: string;
  targetMilestoneDateIso: string;
  targetMilestoneDateFormatted: string;
  remainingDays: number;
  daysUntilHarvestStart: number;
  status: ProjectionStatus;
  harvestedSoFarKg: number;
  activeHarvestDays: number;
  harvestRateKgPerDay: number;
  projectedRemainingKg: number;
  projectedFinalKg: number;
  expectedHarvestKg: number | null;
  varianceKg: number | null;
  variancePct: number | null;
  logCount: number;
}

export interface YieldProjectionSummary {
  totalHarvestedKg: number;
  combinedHarvestRateKgPerDay: number;
  projectedAdditionalKg: number;
  totalProjectedFinalKg: number;
  activeTargetKg: number;
  activeVarianceKg: number | null;
  activeVariancePct: number | null;
  avgRemainingDays: number;
  projectingCount: number;
  completedCount: number;
  awaitingCount: number;
}

export function getTargetMilestoneSpec(
  varietyId: ChiliVarietyId,
  horizon: MilestoneHorizon,
  language: AppLanguage
): {
  targetHst: number;
  harvestStartHst: number;
  label: string;
} {
  const stages = getGrowthStagesForVariety(varietyId, language);
  const harvestStage = stages.find((s) => s.id === "panen");
  const harvestStartHst =
    harvestStage?.startHst ?? (varietyId === "crm" ? 80 : 75);
  const cycleEndHst =
    harvestStage?.endHst ?? (varietyId === "crm" ? 115 : 105);

  const milestones = getMilestonesForVariety(varietyId, language);
  const peakMilestone = milestones.find((m) => m.id === "harvest-peak");
  const peakHst = peakMilestone?.targetHst ?? (varietyId === "crm" ? 95 : 88);

  const dayUnit = language === "en" ? "DAT" : "HST";

  if (horizon === "peak_harvest") {
    return {
      targetHst: peakHst,
      harvestStartHst,
      label:
        language === "en"
          ? `Peak Harvest (${peakHst} ${dayUnit})`
          : `Panen Puncak (${peakHst} ${dayUnit})`,
    };
  }

  return {
    targetHst: cycleEndHst,
    harvestStartHst,
    label:
      language === "en"
        ? `Cycle End (${cycleEndHst} ${dayUnit})`
        : `Akhir Siklus (${cycleEndHst} ${dayUnit})`,
  };
}

export function computeYieldProjections(
  records: PlantingRecord[],
  harvestLogs: HarvestLogEntry[],
  horizon: MilestoneHorizon,
  language: AppLanguage,
  referenceDate: Date = new Date()
): PlotYieldProjection[] {
  const todayMidnight = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );

  const projections: PlotYieldProjection[] = records.map((rec) => {
    const variety = getVarietyLocalized(rec.varietyId, language);
    const currentHst = computeHst(rec.plantedDate, todayMidnight);
    const spec = getTargetMilestoneSpec(rec.varietyId, horizon, language);

    const plantedMidnight = parseLocalIsoDate(rec.plantedDate);
    const targetDateObj = new Date(plantedMidnight);
    targetDateObj.setDate(targetDateObj.getDate() + spec.targetHst);

    const targetMilestoneDateIso = formatLocalIsoDate(targetDateObj);
    const targetMilestoneDateFormatted = formatTargetDate(
      rec.plantedDate,
      spec.targetHst,
      language
    );

    const remainingDays = Math.max(0, spec.targetHst - currentHst);
    const daysUntilHarvestStart = Math.max(0, spec.harvestStartHst - currentHst);

    const plotLogs = harvestLogs
      .filter((entry) => entry.recordId === rec.id && entry.amountKg > 0)
      .sort((a, b) => a.harvestDate.localeCompare(b.harvestDate));

    const logsSumKg = plotLogs.reduce((sum, entry) => sum + entry.amountKg, 0);
    const fallbackActualKg =
      rec.actualHarvestKg && rec.actualHarvestKg > 0 ? rec.actualHarvestKg : 0;
    const harvestedSoFarKg =
      plotLogs.length > 0 ? logsSumKg : fallbackActualKg;

    let activeHarvestDays = 0;
    let harvestRateKgPerDay = 0;

    if (harvestedSoFarKg > 0) {
      if (plotLogs.length > 0) {
        const earliestDate = parseLocalIsoDate(plotLogs[0].harvestDate);
        const latestDate = parseLocalIsoDate(
          plotLogs[plotLogs.length - 1].harvestDate
        );
        const spanEnd =
          todayMidnight.getTime() >= latestDate.getTime()
            ? todayMidnight
            : latestDate;

        const rawSpanDays = Math.max(
          0,
          Math.round(
            (spanEnd.getTime() - earliestDate.getTime()) /
              (1000 * 60 * 60 * 24)
          )
        );

        const allWeekly = plotLogs.every((l) => l.cadence === "weekly");
        if (plotLogs.length === 1) {
          activeHarvestDays =
            allWeekly && rawSpanDays < 7 ? 7 : Math.max(1, rawSpanDays);
        } else if (rawSpanDays === 0 && allWeekly) {
          activeHarvestDays = 7;
        } else {
          activeHarvestDays = Math.max(1, rawSpanDays);
        }
      } else {
        activeHarvestDays =
          currentHst >= spec.harvestStartHst
            ? Math.max(1, currentHst - spec.harvestStartHst + 1)
            : 1;
      }

      harvestRateKgPerDay = harvestedSoFarKg / activeHarvestDays;
    }

    let status: ProjectionStatus = "awaiting_harvest";
    if (currentHst >= spec.targetHst) {
      status = "completed_cycle";
    } else if (harvestedSoFarKg > 0) {
      status = "projecting";
    }

    const projectedRemainingKg =
      status === "projecting" ? harvestRateKgPerDay * remainingDays : 0;
    const projectedFinalKg = harvestedSoFarKg + projectedRemainingKg;

    const expectedHarvestKg =
      rec.expectedHarvestKg && rec.expectedHarvestKg > 0
        ? rec.expectedHarvestKg
        : null;

    let varianceKg: number | null = null;
    let variancePct: number | null = null;
    if (
      expectedHarvestKg !== null &&
      (status === "projecting" || (status === "completed_cycle" && harvestedSoFarKg > 0))
    ) {
      varianceKg = projectedFinalKg - expectedHarvestKg;
      variancePct = (varianceKg / expectedHarvestKg) * 100;
    }

    return {
      recordId: rec.id,
      blockName: rec.blockName,
      varietyId: rec.varietyId,
      varietyName: variety.name,
      varietyShortCode: variety.shortCode,
      plantedDate: rec.plantedDate,
      currentHst,
      harvestStartHst: spec.harvestStartHst,
      targetMilestoneHst: spec.targetHst,
      targetMilestoneLabel: spec.label,
      targetMilestoneDateIso,
      targetMilestoneDateFormatted,
      remainingDays,
      daysUntilHarvestStart,
      status,
      harvestedSoFarKg,
      activeHarvestDays,
      harvestRateKgPerDay,
      projectedRemainingKg,
      projectedFinalKg,
      expectedHarvestKg,
      varianceKg,
      variancePct,
      logCount: plotLogs.length,
    };
  });

  const statusOrder: Record<ProjectionStatus, number> = {
    projecting: 0,
    completed_cycle: 1,
    awaiting_harvest: 2,
  };

  return projections.sort((a, b) => {
    const orderDiff = statusOrder[a.status] - statusOrder[b.status];
    if (orderDiff !== 0) return orderDiff;
    return b.projectedFinalKg - a.projectedFinalKg;
  });
}

export function summarizeYieldProjections(
  projections: PlotYieldProjection[]
): YieldProjectionSummary {
  let totalHarvestedKg = 0;
  let combinedHarvestRateKgPerDay = 0;
  let projectedAdditionalKg = 0;
  let totalProjectedFinalKg = 0;
  let activeTargetKg = 0;
  let remainingSum = 0;
  let remainingDenominator = 0;
  let projectingCount = 0;
  let completedCount = 0;
  let awaitingCount = 0;

  for (const p of projections) {
    totalHarvestedKg += p.harvestedSoFarKg;
    projectedAdditionalKg += p.projectedRemainingKg;
    totalProjectedFinalKg += p.projectedFinalKg;

    if (p.status === "projecting") {
      projectingCount += 1;
      combinedHarvestRateKgPerDay += p.harvestRateKgPerDay;
      remainingSum += p.remainingDays;
      remainingDenominator += 1;
      if (p.expectedHarvestKg !== null) {
        activeTargetKg += p.expectedHarvestKg;
      }
    } else if (p.status === "completed_cycle") {
      completedCount += 1;
      if (p.harvestedSoFarKg > 0 && p.expectedHarvestKg !== null) {
        activeTargetKg += p.expectedHarvestKg;
      }
    } else {
      awaitingCount += 1;
    }
  }

  const avgRemainingDays =
    remainingDenominator > 0 ? Math.round(remainingSum / remainingDenominator) : 0;

  const activeVarianceKg =
    activeTargetKg > 0 && totalProjectedFinalKg > 0
      ? totalProjectedFinalKg - activeTargetKg
      : null;
  const activeVariancePct =
    activeVarianceKg !== null && activeTargetKg > 0
      ? (activeVarianceKg / activeTargetKg) * 100
      : null;

  return {
    totalHarvestedKg,
    combinedHarvestRateKgPerDay,
    projectedAdditionalKg,
    totalProjectedFinalKg,
    activeTargetKg,
    activeVarianceKg,
    activeVariancePct,
    avgRemainingDays,
    projectingCount,
    completedCount,
    awaitingCount,
  };
}
