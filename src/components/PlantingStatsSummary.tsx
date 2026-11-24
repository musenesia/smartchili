import { CalendarRange, Layers, Sprout, Timer } from "lucide-react";
import { getVarietyLocalized } from "../data/chiliData";
import {
  computeHst,
  getGrowthStagesForVariety,
  parseLocalIsoDate,
} from "../services/plantingSchedule";
import type { AppLanguage, PlantingRecord } from "../types";

interface PlantingStatsSummaryProps {
  language: AppLanguage;
  records: PlantingRecord[];
}

interface ParsedAreaMetrics {
  explicitSqm: number;
  estimatedSqmFromPlants: number;
  totalPlants: number;
  blocksWithAreaInfo: number;
}

function parseAreaFromNotes(records: PlantingRecord[]): ParsedAreaMetrics {
  let explicitSqm = 0;
  let estimatedSqmFromPlants = 0;
  let totalPlants = 0;
  let blocksWithAreaInfo = 0;

  for (const rec of records) {
    const raw = (rec.areaNote || "").toLowerCase();
    let matchedAny = false;

    const haMatch = raw.match(/(\d+(?:[.,]\d+)?)\s*(?:ha|hektar|hectares?)\b/);
    if (haMatch) {
      const val = Number(haMatch[1].replace(",", "."));
      if (!Number.isNaN(val) && val > 0) {
        explicitSqm += val * 10000;
        matchedAny = true;
      }
    }

    const sqmMatch = raw.match(/(\d+(?:[.,]\d{3})*(?:[.,]\d+)?)\s*(?:m²|m2|sqm|meter\s*persegi)\b/);
    if (sqmMatch) {
      const normalized = sqmMatch[1].replace(/\./g, "").replace(",", ".");
      const val = Number(normalized);
      if (!Number.isNaN(val) && val > 0) {
        explicitSqm += val;
        matchedAny = true;
      }
    }

    const plantMatch = raw.match(/(\d+(?:[.,]\d{3})*)\s*(?:batang|pohon|tanaman|btg|plants?)\b/);
    if (plantMatch) {
      const normalized = plantMatch[1].replace(/\./g, "");
      const count = Number(normalized);
      if (!Number.isNaN(count) && count > 0) {
        totalPlants += count;
        if (!haMatch && !sqmMatch) {
          estimatedSqmFromPlants += count * 0.5;
        }
        matchedAny = true;
      }
    }

    if (matchedAny) {
      blocksWithAreaInfo++;
    }
  }

  return {
    explicitSqm,
    estimatedSqmFromPlants,
    totalPlants,
    blocksWithAreaInfo,
  };
}

function formatAreaSqm(sqm: number, lang: AppLanguage): string {
  const locale = lang === "en" ? "en-US" : "id-ID";
  if (sqm <= 0) return "0 m²";
  if (sqm >= 10000) {
    return `${(sqm / 10000).toLocaleString(locale, {
      maximumFractionDigits: 2,
    })} ha`;
  }
  return `${Math.round(sqm).toLocaleString(locale)} m²`;
}

export function PlantingStatsSummary({ language, records }: PlantingStatsSummaryProps) {
  const isEn = language === "en";
  const locale = isEn ? "en-US" : "id-ID";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dayMs = 1000 * 60 * 60 * 24;

  const areaMetrics = parseAreaFromNotes(records);
  const combinedAreaSqm = areaMetrics.explicitSqm + areaMetrics.estimatedSqmFromPlants;

  const varietySummary = (["cmk", "crm", "cmb"] as const)
    .map((id) => {
      const count = records.filter((r) => r.varietyId === id).length;
      return count > 0 ? `${count} ${getVarietyLocalized(id, language).shortCode}` : null;
    })
    .filter(Boolean)
    .join(" · ");

  let activeHarvestBlocks = 0;
  let upcomingHarvestBlocks = 0;
  let cumulativeHarvestDays = 0;
  const harvestIntervals: Array<{ startMs: number; endMs: number }> = [];

  for (const rec of records) {
    const hst = computeHst(rec.plantedDate, today);
    const stages = getGrowthStagesForVariety(rec.varietyId, language);
    const harvestStage = stages.find((s) => s.id === "panen");
    if (!harvestStage) continue;

    const stageDays = harvestStage.endHst - harvestStage.startHst + 1;
    cumulativeHarvestDays += stageDays;

    if (hst >= harvestStage.startHst && hst <= harvestStage.endHst) {
      activeHarvestBlocks++;
    } else if (hst < harvestStage.startHst) {
      upcomingHarvestBlocks++;
    }

    const plantedMs = parseLocalIsoDate(rec.plantedDate).getTime();
    harvestIntervals.push({
      startMs: plantedMs + harvestStage.startHst * dayMs,
      endMs: plantedMs + harvestStage.endHst * dayMs,
    });
  }

  let unionHarvestDays = 0;
  let earliestHarvestLabel = "—";
  let latestHarvestLabel = "—";

  if (harvestIntervals.length > 0) {
    const sorted = [...harvestIntervals].sort((a, b) => a.startMs - b.startMs);
    const merged: Array<{ startMs: number; endMs: number }> = [sorted[0]];

    for (let i = 1; i < sorted.length; i++) {
      const prev = merged[merged.length - 1];
      const curr = sorted[i];
      if (curr.startMs <= prev.endMs + dayMs) {
        prev.endMs = Math.max(prev.endMs, curr.endMs);
      } else {
        merged.push({ ...curr });
      }
    }

    unionHarvestDays = merged.reduce(
      (sum, interval) => sum + Math.round((interval.endMs - interval.startMs) / dayMs) + 1,
      0
    );

    const fmtOpts: Intl.DateTimeFormatOptions = {
      day: "2-digit",
      month: "short",
      year: "numeric",
    };
    earliestHarvestLabel = new Date(sorted[0].startMs).toLocaleDateString(locale, fmtOpts);
    latestHarvestLabel = new Date(
      Math.max(...sorted.map((s) => s.endMs))
    ).toLocaleDateString(locale, fmtOpts);
  }

  return (
    <section aria-label={isEn ? "Land & active harvest statistics summary" : "Ringkasan statistik lahan dan masa panen"}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E2E6DF] bg-white p-4 dark:border-[#263228] dark:bg-[#151C16]">
          <div className="flex items-center justify-between gap-2 text-xs text-[#576359] dark:text-[#98A69A]">
            <span>{isEn ? "Total Planted Area" : "Total Lahan Ditanam"}</span>
            <Layers className="h-3.5 w-3.5 text-[#15803D] dark:text-[#4ADE80]" aria-hidden="true" />
          </div>
          <p className="mt-1.5 font-mono text-xl font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
            {records.length === 0
              ? isEn ? "0 blocks" : "0 blok"
              : combinedAreaSqm > 0
              ? formatAreaSqm(combinedAreaSqm, language)
              : `${records.length} ${isEn ? "blocks" : "blok"}`}
          </p>
          <p className="mt-1 text-xs text-[#576359] dark:text-[#98A69A]">
            {records.length === 0
              ? isEn ? "No planting blocks logged yet." : "Belum ada catatan blok tanam."
              : combinedAreaSqm > 0
              ? `${records.length} ${isEn ? "blocks" : "blok"} (${varietySummary})${
                  areaMetrics.estimatedSqmFromPlants > 0 && areaMetrics.explicitSqm === 0
                    ? isEn ? " · est. from plants" : " · estimasi populasi"
                    : ""
                }`
              : `${records.length} ${isEn ? "blocks" : "blok"} (${varietySummary})`}
          </p>
        </div>

        <div className="rounded-xl border border-[#E2E6DF] bg-white p-4 dark:border-[#263228] dark:bg-[#151C16]">
          <div className="flex items-center justify-between gap-2 text-xs text-[#576359] dark:text-[#98A69A]">
            <span>{isEn ? "Logged Plant Population" : "Populasi Tanaman Tercatat"}</span>
            <Sprout className="h-3.5 w-3.5 text-[#15803D] dark:text-[#4ADE80]" aria-hidden="true" />
          </div>
          <p className="mt-1.5 font-mono text-xl font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
            {areaMetrics.totalPlants > 0
              ? `${areaMetrics.totalPlants.toLocaleString(locale)} ${isEn ? "plants" : "btg"}`
              : `${records.length} ${isEn ? "blocks" : "blok"}`}
          </p>
          <p className="mt-1 text-xs text-[#576359] dark:text-[#98A69A]">
            {areaMetrics.totalPlants > 0
              ? isEn
                ? `Across ${areaMetrics.blocksWithAreaInfo} of ${records.length} logged blocks`
                : `Dari ${areaMetrics.blocksWithAreaInfo} dari ${records.length} blok tercatat`
              : records.length > 0
              ? isEn
                ? "Add plant count or m² in block notes"
                : "Tambahkan angka batang atau m² pada catatan blok"
              : isEn
              ? "Ready to track plant count per block"
              : "Siap mencatat populasi tiap blok"}
          </p>
        </div>

        <div className="rounded-xl border border-[#E2E6DF] bg-white p-4 dark:border-[#263228] dark:bg-[#151C16]">
          <div className="flex items-center justify-between gap-2 text-xs text-[#576359] dark:text-[#98A69A]">
            <span>{isEn ? "Est. Active Harvest Span" : "Estimasi Masa Panen Aktif"}</span>
            <Timer className="h-3.5 w-3.5 text-[#B45309] dark:text-amber-400" aria-hidden="true" />
          </div>
          <p className="mt-1.5 font-mono text-xl font-bold tabular-nums text-[#B45309] dark:text-amber-300">
            {unionHarvestDays > 0
              ? `${unionHarvestDays} ${isEn ? "days" : "hari"}`
              : isEn ? "0 days" : "0 hari"}
          </p>
          <p className="mt-1 font-mono text-xs tabular-nums text-[#576359] dark:text-[#98A69A]">
            {records.length > 0
              ? isEn
                ? `Cumulative ${cumulativeHarvestDays} block-days`
                : `Akumulasi ${cumulativeHarvestDays} hari-blok panen`
              : isEn
              ? "Awaiting first planting record"
              : "Menunggu catatan tanam pertama"}
          </p>
        </div>

        <div className="rounded-xl border border-[#E2E6DF] bg-white p-4 dark:border-[#263228] dark:bg-[#151C16]">
          <div className="flex items-center justify-between gap-2 text-xs text-[#576359] dark:text-[#98A69A]">
            <span>{isEn ? "Harvesting / Upcoming Blocks" : "Blok Siap / Sedang Panen"}</span>
            <CalendarRange className="h-3.5 w-3.5 text-[#15803D] dark:text-[#4ADE80]" aria-hidden="true" />
          </div>
          <p className="mt-1.5 font-mono text-xl font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
            {activeHarvestBlocks} {isEn ? "active" : "aktif"}
            <span className="ml-1.5 text-xs font-normal text-[#576359] dark:text-[#98A69A]">
              / {upcomingHarvestBlocks} {isEn ? "approaching" : "menuju panen"}
            </span>
          </p>
          <p className="mt-1 truncate text-xs text-[#576359] dark:text-[#98A69A]">
            {records.length > 0
              ? `${isEn ? "Window:" : "Rentang:"} ${earliestHarvestLabel} – ${latestHarvestLabel}`
              : isEn
              ? "Calendar harvest span appears automatically"
              : "Rentang kalender panen tampil otomatis"}
          </p>
        </div>
      </div>
    </section>
  );
}
