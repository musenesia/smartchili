import { useEffect, useMemo, useState } from "react";
import { ArrowLeftRight, GitCompareArrows } from "lucide-react";
import { getVarietyLocalized } from "../data/chiliData";
import {
  computeHst,
  formatTargetDate,
  getGrowthStagesForVariety,
  getMilestonesForVariety,
  parseLocalIsoDate,
} from "../services/plantingSchedule";
import type {
  AppLanguage,
  ChiliVarietyId,
  FertilizerApplication,
  PlantingRecord,
} from "../types";

interface PlantingComparisonCardProps {
  language: AppLanguage;
  records: PlantingRecord[];
  fertilizerApplications: FertilizerApplication[];
}

const STANDARD_KG_PER_SQM: Record<ChiliVarietyId, number> = {
  cmk: 1.45,
  crm: 1.25,
  cmb: 1.8,
};

const KG_PER_PLANT_ESTIMATE: Record<ChiliVarietyId, number> = {
  cmk: 0.8,
  crm: 0.78,
  cmb: 1.0,
};

function estimateYieldFromAreaNote(
  areaNote: string,
  varietyId: ChiliVarietyId
): number | null {
  const raw = (areaNote || "").toLowerCase();

  const haMatch = raw.match(/(\d+(?:[.,]\d+)?)\s*(?:ha|hektar|hectares?)\b/);
  if (haMatch) {
    const val = Number(haMatch[1].replace(",", "."));
    if (!Number.isNaN(val) && val > 0) {
      return Math.round(val * 10000 * STANDARD_KG_PER_SQM[varietyId]);
    }
  }

  const sqmMatch = raw.match(/(\d+(?:[.,]\d{3})*(?:[.,]\d+)?)\s*(?:m²|m2|sqm)\b/);
  if (sqmMatch) {
    const val = Number(sqmMatch[1].replace(/\./g, "").replace(",", "."));
    if (!Number.isNaN(val) && val > 0) {
      return Math.round(val * STANDARD_KG_PER_SQM[varietyId]);
    }
  }

  const plantMatch = raw.match(/(\d+(?:[.,]\d{3})*)\s*(?:batang|pohon|tanaman|btg|plants?)\b/);
  if (plantMatch) {
    const count = Number(plantMatch[1].replace(/\./g, ""));
    if (!Number.isNaN(count) && count > 0) {
      return Math.round(count * KG_PER_PLANT_ESTIMATE[varietyId]);
    }
  }

  return null;
}

function buildBlockComparisonProfile(
  rec: PlantingRecord,
  fertilizerApplications: FertilizerApplication[],
  language: AppLanguage
) {
  const isEn = language === "en";
  const variety = getVarietyLocalized(rec.varietyId, language);
  const stages = getGrowthStagesForVariety(rec.varietyId, language);
  const milestones = getMilestonesForVariety(rec.varietyId, language);
  const currentHst = computeHst(rec.plantedDate);

  const cycleTotalDays = stages[stages.length - 1]?.endHst ?? 105;
  const harvestStage = stages.find((s) => s.id === "panen");
  const firstHarvestHst = harvestStage?.startHst ?? (rec.varietyId === "crm" ? 80 : 75);
  const harvestWindowDays = harvestStage
    ? harvestStage.endHst - harvestStage.startHst + 1
    : 31;
  const expectedFirstHarvestDate = formatTargetDate(
    rec.plantedDate,
    firstHarvestHst,
    language
  );
  const activeStage =
    stages.find((s) => currentHst >= s.startHst && currentHst <= s.endHst) ?? null;

  const progressPct = Math.max(
    0,
    Math.min(100, Math.round((Math.max(0, currentHst) / cycleTotalDays) * 100))
  );

  // Yield figures
  const explicitTargetKg =
    rec.expectedHarvestKg !== undefined && rec.expectedHarvestKg > 0
      ? rec.expectedHarvestKg
      : null;
  const derivedAreaEstimateKg =
    explicitTargetKg === null
      ? estimateYieldFromAreaNote(rec.areaNote, rec.varietyId)
      : null;
  const effectiveYieldEstimateKg = explicitTargetKg ?? derivedAreaEstimateKg;
  const yieldSourceLabel =
    explicitTargetKg !== null
      ? isEn
        ? "User target"
        : "Target petani"
      : derivedAreaEstimateKg !== null
      ? isEn
        ? "Est. from area/plants"
        : "Estimasi luas/populasi"
      : isEn
      ? "Not set"
      : "Belum diisi";

  const actualHarvestKg =
    rec.actualHarvestKg !== undefined && rec.actualHarvestKg >= 0
      ? rec.actualHarvestKg
      : null;
  const successRatePct =
    effectiveYieldEstimateKg && actualHarvestKg !== null
      ? Math.round((actualHarvestKg / effectiveYieldEstimateKg) * 100)
      : null;

  // Fertilizer metrics
  const blockApps = fertilizerApplications
    .filter((app) => app.recordId === rec.id)
    .sort((a, b) => a.appliedDate.localeCompare(b.appliedDate));

  let solidKg = 0;
  let liquidL = 0;
  for (const app of blockApps) {
    if (app.unit === "kg") solidKg += app.quantity;
    else if (app.unit === "g") solidKg += app.quantity / 1000;
    else if (app.unit === "L") liquidL += app.quantity;
    else if (app.unit === "mL") liquidL += app.quantity / 1000;
  }

  let avgIntervalDays: number | null = null;
  if (blockApps.length >= 2) {
    const firstMs = parseLocalIsoDate(blockApps[0].appliedDate).getTime();
    const lastMs = parseLocalIsoDate(
      blockApps[blockApps.length - 1].appliedDate
    ).getTime();
    const spanDays = Math.max(0, Math.round((lastMs - firstMs) / (1000 * 60 * 60 * 24)));
    avgIntervalDays = Math.round((spanDays / (blockApps.length - 1)) * 10) / 10;
  }

  const fertMilestones = milestones.filter((m) => m.type === "fertilization");
  const completedFertMilestones = fertMilestones.filter((m) =>
    rec.completedMilestones.includes(m.id)
  ).length;

  const lastApp = blockApps.length > 0 ? blockApps[blockApps.length - 1] : null;

  return {
    record: rec,
    variety,
    currentHst,
    activeStage,
    cycleTotalDays,
    firstHarvestHst,
    harvestWindowDays,
    expectedFirstHarvestDate,
    progressPct,
    effectiveYieldEstimateKg,
    yieldSourceLabel,
    actualHarvestKg,
    successRatePct,
    fertCount: blockApps.length,
    avgIntervalDays,
    solidKg,
    liquidL,
    completedFertMilestones,
    totalFertMilestones: fertMilestones.length,
    lastApp,
  };
}

export function PlantingComparisonCard({
  language,
  records,
  fertilizerApplications,
}: PlantingComparisonCardProps) {
  const isEn = language === "en";
  const locale = isEn ? "en-US" : "id-ID";
  const dayUnit = isEn ? "DAT" : "HST";

  const [recordAId, setRecordAId] = useState<string>(() => records[0]?.id ?? "");
  const [recordBId, setRecordBId] = useState<string>(() => records[1]?.id ?? "");

  // Keep selections valid and distinct whenever records change
  useEffect(() => {
    if (records.length === 0) {
      setRecordAId("");
      setRecordBId("");
      return;
    }
    const hasA = records.some((r) => r.id === recordAId);
    const nextA = hasA ? recordAId : records[0].id;
    if (nextA !== recordAId) setRecordAId(nextA);

    if (records.length === 1) {
      setRecordBId("");
      return;
    }

    const hasB = records.some((r) => r.id === recordBId);
    if (!hasB || recordBId === nextA) {
      const alt = records.find((r) => r.id !== nextA);
      setRecordBId(alt ? alt.id : "");
    }
  }, [records, recordAId, recordBId]);

  const handleChangeA = (nextId: string) => {
    if (nextId === recordBId) {
      setRecordBId(recordAId);
    }
    setRecordAId(nextId);
  };

  const handleChangeB = (nextId: string) => {
    if (nextId === recordAId) {
      setRecordAId(recordBId);
    }
    setRecordBId(nextId);
  };

  const handleSwap = () => {
    setRecordAId(recordBId);
    setRecordBId(recordAId);
  };

  const profileA = useMemo(() => {
    const rec = records.find((r) => r.id === recordAId);
    return rec
      ? buildBlockComparisonProfile(rec, fertilizerApplications, language)
      : null;
  }, [records, recordAId, fertilizerApplications, language]);

  const profileB = useMemo(() => {
    const rec = records.find((r) => r.id === recordBId);
    return rec
      ? buildBlockComparisonProfile(rec, fertilizerApplications, language)
      : null;
  }, [records, recordBId, fertilizerApplications, language]);

  const formatSignedKg = (valA: number | null, valB: number | null) => {
    if (valA === null || valB === null) return "—";
    const diff = valA - valB;
    if (diff === 0) return isEn ? "Equal (0 kg)" : "Sama (0 kg)";
    const sign = diff > 0 ? "+" : "";
    return `${sign}${diff.toLocaleString(locale)} kg`;
  };

  const formatSignedDays = (valA: number, valB: number) => {
    const diff = valA - valB;
    if (diff === 0) return isEn ? "Same duration" : "Durasi sama";
    const sign = diff > 0 ? "+" : "";
    return `${sign}${diff} ${isEn ? "days" : "hari"}`;
  };

  const formatSignedCount = (valA: number, valB: number) => {
    const diff = valA - valB;
    if (diff === 0) return isEn ? "Equal" : "Sama";
    const sign = diff > 0 ? "+" : "";
    return `${sign}${diff}x`;
  };

  return (
    <section
      aria-labelledby="block-comparison-heading"
      className="rounded-xl border border-[#E2E6DF] bg-white p-4 dark:border-[#263228] dark:bg-[#151C16] sm:p-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2
            id="block-comparison-heading"
            className="flex items-center gap-2 font-display text-lg font-semibold text-[#141A15] dark:text-[#EDF2EE]"
          >
            <GitCompareArrows
              className="h-4.5 w-4.5 text-[#15803D] dark:text-[#4ADE80]"
              aria-hidden="true"
            />
            <span>
              {isEn
                ? "Side-by-Side Planting Block Comparison"
                : "Perbandingan Blok Tanam Berdampingan"}
            </span>
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#576359] dark:text-[#98A69A] sm:text-sm">
            {isEn
              ? "Select any two planting records to compare expected yield estimates, crop growth durations, and fertilizer application frequency."
              : "Pilih dua catatan tanam untuk membandingkan estimasi hasil panen, durasi pertumbuhan tanaman, dan frekuensi pemupukan secara langsung."}
          </p>
        </div>

        <span className="font-mono text-xs tabular-nums text-[#576359] dark:text-[#98A69A]">
          {records.length >= 2
            ? isEn
              ? `${records.length} blocks available`
              : `${records.length} blok tersedia`
            : isEn
            ? `${records.length} / 2 blocks minimum`
            : `Minimal 2 blok (${records.length} ada)`}
        </span>
      </div>

      {records.length < 2 ? (
        <div className="mt-5 flex flex-col items-center justify-center rounded-lg border border-dashed border-[#D7DDD4] bg-[#F8F9F7] px-4 py-8 text-center dark:border-[#2E3C30] dark:bg-[#1B241C]">
          <GitCompareArrows
            className="h-6 w-6 text-[#9BA59C] dark:text-[#6C7A6E]"
            aria-hidden="true"
          />
          <p className="mt-2 text-sm font-medium text-[#141A15] dark:text-[#EDF2EE]">
            {records.length === 0
              ? isEn
                ? "Add at least two planting records to compare blocks"
                : "Tambahkan minimal dua catatan tanam untuk membandingkan blok"
              : isEn
              ? "One planting block saved — add one more to compare side-by-side"
              : "Baru ada satu blok tanam — tambahkan satu blok lagi untuk membandingkan"}
          </p>
          <p className="mt-1 max-w-md text-xs text-[#576359] dark:text-[#98A69A]">
            {isEn
              ? "Use the New Planting Record form or quick-test sample presets above to create a second crop block."
              : "Gunakan formulir Catatan Tanam Baru atau tombol contoh uji cepat di atas untuk menambahkan blok tanam kedua."}
          </p>
        </div>
      ) : (
        <>
          {/* Block A & Block B Picker Strip */}
          <div className="mt-5 grid grid-cols-1 items-end gap-3 border-y border-[#ECEFE9] py-4 dark:border-[#222D24] sm:grid-cols-11">
            <div className="min-w-0 sm:col-span-5">
              <label
                htmlFor="compare-select-a"
                className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
              >
                {isEn ? "Planting Block A" : "Blok Tanam A"}
              </label>
              <select
                id="compare-select-a"
                value={recordAId}
                onChange={(e) => handleChangeA(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-[#F8F9F7] px-3 text-xs font-semibold text-[#141A15] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
              >
                {records.map((rec) => {
                  const v = getVarietyLocalized(rec.varietyId, language);
                  return (
                    <option key={rec.id} value={rec.id}>
                      {rec.blockName} ({v.shortCode} · {rec.plantedDate})
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="flex justify-center sm:col-span-1">
              <button
                type="button"
                onClick={handleSwap}
                aria-label={isEn ? "Swap Block A and Block B" : "Tukar Blok A dan Blok B"}
                title={isEn ? "Swap A and B" : "Tukar A dan B"}
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#D7DDD4] bg-white text-[#465148] transition-colors hover:border-[#15803D] hover:text-[#15803D] dark:border-[#2E3C30] dark:bg-[#0E120E] dark:text-[#B8C4BA] dark:hover:border-[#4ADE80] dark:hover:text-[#4ADE80]"
              >
                <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="min-w-0 sm:col-span-5">
              <label
                htmlFor="compare-select-b"
                className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
              >
                {isEn ? "Planting Block B" : "Blok Tanam B"}
              </label>
              <select
                id="compare-select-b"
                value={recordBId}
                onChange={(e) => handleChangeB(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-[#F8F9F7] px-3 text-xs font-semibold text-[#141A15] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
              >
                {records.map((rec) => {
                  const v = getVarietyLocalized(rec.varietyId, language);
                  return (
                    <option key={rec.id} value={rec.id}>
                      {rec.blockName} ({v.shortCode} · {rec.plantedDate})
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          {profileA && profileB && (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[620px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E2E6DF] dark:border-[#263228]">
                    <th className="w-1/4 py-3 pr-4 font-medium text-[#576359] dark:text-[#98A69A]">
                      {isEn ? "Comparison Metric" : "Indikator Perbandingan"}
                    </th>
                    <th className="w-[28%] py-3 pr-4">
                      <div className="font-display text-sm font-bold text-[#15803D] dark:text-[#4ADE80]">
                        {profileA.record.blockName}
                      </div>
                      <div className="mt-0.5 text-[11px] font-normal text-[#576359] dark:text-[#98A69A]">
                        {profileA.variety.name} · {profileA.record.areaNote}
                      </div>
                    </th>
                    <th className="w-[28%] py-3 pr-4">
                      <div className="font-display text-sm font-bold text-[#B45309] dark:text-amber-300">
                        {profileB.record.blockName}
                      </div>
                      <div className="mt-0.5 text-[11px] font-normal text-[#576359] dark:text-[#98A69A]">
                        {profileB.variety.name} · {profileB.record.areaNote}
                      </div>
                    </th>
                    <th className="w-[19%] py-3 text-right font-medium text-[#576359] dark:text-[#98A69A]">
                      {isEn ? "Difference (A − B)" : "Selisih (A − B)"}
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#ECEFE9] dark:divide-[#222D24]">
                  {/* Yield Estimates */}
                  <tr className="hover:bg-[#F8F9F7] dark:hover:bg-[#1B241C]">
                    <td className="py-3 pr-4 font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                      {isEn ? "Yield Estimate" : "Estimasi Hasil Panen"}
                    </td>
                    <td className="py-3 pr-4">
                      <div className="font-mono text-sm font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                        {profileA.effectiveYieldEstimateKg !== null
                          ? `${profileA.effectiveYieldEstimateKg.toLocaleString(locale)} kg`
                          : "—"}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#576359] dark:text-[#98A69A]">
                        {profileA.yieldSourceLabel}
                      </div>
                    </td>
                    <td className="py-3 pr-4">
                      <div className="font-mono text-sm font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                        {profileB.effectiveYieldEstimateKg !== null
                          ? `${profileB.effectiveYieldEstimateKg.toLocaleString(locale)} kg`
                          : "—"}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#576359] dark:text-[#98A69A]">
                        {profileB.yieldSourceLabel}
                      </div>
                    </td>
                    <td className="py-3 text-right font-mono font-semibold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                      {formatSignedKg(
                        profileA.effectiveYieldEstimateKg,
                        profileB.effectiveYieldEstimateKg
                      )}
                    </td>
                  </tr>

                  {/* Actual Harvest & Success Rate */}
                  <tr className="hover:bg-[#F8F9F7] dark:hover:bg-[#1B241C]">
                    <td className="py-3 pr-4 font-medium text-[#465148] dark:text-[#B8C4BA]">
                      {isEn ? "Actual Harvest & Rate" : "Panen Aktual & Capaian"}
                    </td>
                    <td className="py-3 pr-4 font-mono tabular-nums">
                      {profileA.actualHarvestKg !== null ? (
                        <div>
                          <span className="font-semibold text-[#15803D] dark:text-[#4ADE80]">
                            {profileA.actualHarvestKg.toLocaleString(locale)} kg
                          </span>
                          {profileA.successRatePct !== null && (
                            <span className="ml-1.5 text-[11px] text-[#576359] dark:text-[#98A69A]">
                              · {profileA.successRatePct}%
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-[#576359] dark:text-[#98A69A]">
                          {isEn ? "Pending harvest" : "Belum panen"}
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-4 font-mono tabular-nums">
                      {profileB.actualHarvestKg !== null ? (
                        <div>
                          <span className="font-semibold text-[#B45309] dark:text-amber-300">
                            {profileB.actualHarvestKg.toLocaleString(locale)} kg
                          </span>
                          {profileB.successRatePct !== null && (
                            <span className="ml-1.5 text-[11px] text-[#576359] dark:text-[#98A69A]">
                              · {profileB.successRatePct}%
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-[#576359] dark:text-[#98A69A]">
                          {isEn ? "Pending harvest" : "Belum panen"}
                        </span>
                      )}
                    </td>
                    <td className="py-3 text-right font-mono tabular-nums text-[#465148] dark:text-[#B8C4BA]">
                      {formatSignedKg(profileA.actualHarvestKg, profileB.actualHarvestKg)}
                    </td>
                  </tr>

                  {/* Growth Duration & Full Cycle */}
                  <tr className="hover:bg-[#F8F9F7] dark:hover:bg-[#1B241C]">
                    <td className="py-3 pr-4 font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                      {isEn ? "Growth Cycle Duration" : "Durasi Siklus Tumbuh"}
                    </td>
                    <td className="py-3 pr-4">
                      <div className="font-mono text-sm font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                        {profileA.cycleTotalDays} {isEn ? "days" : "hari"}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[#576359] dark:text-[#98A69A]">
                        {isEn ? "First pick" : "Panen awal"} {profileA.firstHarvestHst}{" "}
                        {dayUnit} · {profileA.harvestWindowDays}d {isEn ? "window" : "masa petik"}
                      </div>
                    </td>
                    <td className="py-3 pr-4">
                      <div className="font-mono text-sm font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                        {profileB.cycleTotalDays} {isEn ? "days" : "hari"}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[#576359] dark:text-[#98A69A]">
                        {isEn ? "First pick" : "Panen awal"} {profileB.firstHarvestHst}{" "}
                        {dayUnit} · {profileB.harvestWindowDays}d {isEn ? "window" : "masa petik"}
                      </div>
                    </td>
                    <td className="py-3 text-right font-mono font-semibold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                      {formatSignedDays(profileA.cycleTotalDays, profileB.cycleTotalDays)}
                    </td>
                  </tr>

                  {/* Current Crop Age & Stage Progress */}
                  <tr className="hover:bg-[#F8F9F7] dark:hover:bg-[#1B241C]">
                    <td className="py-3 pr-4 font-medium text-[#465148] dark:text-[#B8C4BA]">
                      {isEn ? "Current Age & Stage" : "Umur & Fase Saat Ini"}
                    </td>
                    <td className="py-3 pr-4">
                      <div className="font-mono font-semibold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                        {profileA.currentHst >= 0
                          ? `${dayUnit} ${profileA.currentHst} (${profileA.progressPct}%)`
                          : `D-${Math.abs(profileA.currentHst)}`}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#576359] dark:text-[#98A69A]">
                        {profileA.activeStage
                          ? profileA.activeStage.label
                          : isEn
                          ? `Target ${profileA.expectedFirstHarvestDate}`
                          : `Target panen ${profileA.expectedFirstHarvestDate}`}
                      </div>
                    </td>
                    <td className="py-3 pr-4">
                      <div className="font-mono font-semibold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                        {profileB.currentHst >= 0
                          ? `${dayUnit} ${profileB.currentHst} (${profileB.progressPct}%)`
                          : `D-${Math.abs(profileB.currentHst)}`}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#576359] dark:text-[#98A69A]">
                        {profileB.activeStage
                          ? profileB.activeStage.label
                          : isEn
                          ? `Target ${profileB.expectedFirstHarvestDate}`
                          : `Target panen ${profileB.expectedFirstHarvestDate}`}
                      </div>
                    </td>
                    <td className="py-3 text-right font-mono tabular-nums text-[#465148] dark:text-[#B8C4BA]">
                      {formatSignedDays(profileA.currentHst, profileB.currentHst)}
                    </td>
                  </tr>

                  {/* Fertilizer Frequency */}
                  <tr className="hover:bg-[#F8F9F7] dark:hover:bg-[#1B241C]">
                    <td className="py-3 pr-4 font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                      {isEn ? "Fertilizer Frequency" : "Frekuensi Pemupukan"}
                    </td>
                    <td className="py-3 pr-4">
                      <div className="font-mono text-sm font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                        {profileA.fertCount}{" "}
                        {isEn ? "logged apps" : "kali aplikasi"}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#576359] dark:text-[#98A69A]">
                        {profileA.avgIntervalDays !== null
                          ? isEn
                            ? `Avg every ${profileA.avgIntervalDays}d · `
                            : `Rata-rata tiap ${profileA.avgIntervalDays}h · `
                          : ""}
                        <span className="font-mono tabular-nums">
                          {profileA.completedFertMilestones}/{profileA.totalFertMilestones}{" "}
                          {isEn ? "scheduled" : "jadwal"}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 pr-4">
                      <div className="font-mono text-sm font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                        {profileB.fertCount}{" "}
                        {isEn ? "logged apps" : "kali aplikasi"}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#576359] dark:text-[#98A69A]">
                        {profileB.avgIntervalDays !== null
                          ? isEn
                            ? `Avg every ${profileB.avgIntervalDays}d · `
                            : `Rata-rata tiap ${profileB.avgIntervalDays}h · `
                          : ""}
                        <span className="font-mono tabular-nums">
                          {profileB.completedFertMilestones}/{profileB.totalFertMilestones}{" "}
                          {isEn ? "scheduled" : "jadwal"}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 text-right font-mono font-semibold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                      {formatSignedCount(profileA.fertCount, profileB.fertCount)}
                    </td>
                  </tr>

                  {/* Total Fertilizer Volume Applied */}
                  <tr className="hover:bg-[#F8F9F7] dark:hover:bg-[#1B241C]">
                    <td className="py-3 pr-4 font-medium text-[#465148] dark:text-[#B8C4BA]">
                      {isEn ? "Logged Nutrient Totals" : "Total Dosis Pupuk Tercatat"}
                    </td>
                    <td className="py-3 pr-4 font-mono tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                      <div>
                        {profileA.solidKg.toLocaleString(locale, {
                          maximumFractionDigits: 2,
                        })}{" "}
                        kg ·{" "}
                        {profileA.liquidL.toLocaleString(locale, {
                          maximumFractionDigits: 2,
                        })}{" "}
                        L
                      </div>
                      {profileA.lastApp && (
                        <div className="mt-0.5 font-sans text-[11px] text-[#576359] dark:text-[#98A69A]">
                          {isEn ? "Latest:" : "Terakhir:"} {profileA.lastApp.fertilizerType}
                        </div>
                      )}
                    </td>
                    <td className="py-3 pr-4 font-mono tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                      <div>
                        {profileB.solidKg.toLocaleString(locale, {
                          maximumFractionDigits: 2,
                        })}{" "}
                        kg ·{" "}
                        {profileB.liquidL.toLocaleString(locale, {
                          maximumFractionDigits: 2,
                        })}{" "}
                        L
                      </div>
                      {profileB.lastApp && (
                        <div className="mt-0.5 font-sans text-[11px] text-[#576359] dark:text-[#98A69A]">
                          {isEn ? "Latest:" : "Terakhir:"} {profileB.lastApp.fertilizerType}
                        </div>
                      )}
                    </td>
                    <td className="py-3 text-right font-mono tabular-nums text-[#576359] dark:text-[#98A69A]">
                      {profileA.solidKg === 0 && profileB.solidKg === 0
                        ? "—"
                        : `${profileA.solidKg - profileB.solidKg >= 0 ? "+" : ""}${(
                            profileA.solidKg - profileB.solidKg
                          ).toLocaleString(locale, { maximumFractionDigits: 1 })} kg`}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}
