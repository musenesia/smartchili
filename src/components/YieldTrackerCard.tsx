import { useEffect, useId, useMemo, useState } from "react";
import {
  Calendar,
  Lock,
  Plus,
  Scale,
  Search,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { getVarietyLocalized } from "../data/chiliData";
import {
  computeHst,
  formatLocalIsoDate,
  parseLocalIsoDate,
} from "../services/plantingSchedule";
import type {
  AppLanguage,
  HarvestCadence,
  HarvestLogEntry,
  PlantingRecord,
} from "../types";

interface YieldTrackerCardProps {
  language: AppLanguage;
  records: PlantingRecord[];
  harvestLogs: HarvestLogEntry[];
  readOnly?: boolean;
  onAddHarvestLog: (entry: HarvestLogEntry) => void;
  onDeleteHarvestLog: (id: string) => void;
}

interface CumulativeChartPoint {
  date: string;
  shortDate: string;
  batchKg: number;
  cumulativeKg: number;
  entriesCount: number;
  dailyKg: number;
  weeklyKg: number;
  blockNames: string[];
}

function formatShortDate(isoDate: string, language: AppLanguage): string {
  const d = parseLocalIsoDate(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString(language === "en" ? "en-US" : "id-ID", {
    day: "2-digit",
    month: "short",
  });
}

function formatFullDate(isoDate: string, language: AppLanguage): string {
  const d = parseLocalIsoDate(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString(language === "en" ? "en-US" : "id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatAgeAtDate(
  plantedDate: string,
  harvestDate: string,
  language: AppLanguage
): string {
  const hst = computeHst(plantedDate, parseLocalIsoDate(harvestDate));
  if (language === "en") {
    return hst >= 0 ? `DAT ${hst}` : `${Math.abs(hst)}d pre-plant`;
  }
  return hst >= 0 ? `HST ${hst}` : `${Math.abs(hst)}h pra-tanam`;
}

function formatKg(value: number, language: AppLanguage): string {
  const rounded = Math.round(value * 10) / 10;
  return rounded.toLocaleString(language === "en" ? "en-US" : "id-ID", {
    maximumFractionDigits: 1,
  });
}

export function YieldTrackerCard({
  language,
  records,
  harvestLogs,
  readOnly = false,
  onAddHarvestLog,
  onDeleteHarvestLog,
}: YieldTrackerCardProps) {
  const isEn = language === "en";
  const areaGradId = useId();

  const [selectedBlockId, setSelectedBlockId] = useState<string>(
    () => records[0]?.id ?? ""
  );
  const [filterBlockId, setFilterBlockId] = useState<string>("all");
  const [cadenceFilter, setCadenceFilter] = useState<"all" | HarvestCadence>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [cadence, setCadence] = useState<HarvestCadence>("weekly");
  const [amountInput, setAmountInput] = useState<string>("");
  const [harvestDate, setHarvestDate] = useState<string>(() =>
    formatLocalIsoDate(new Date())
  );
  const [notes, setNotes] = useState<string>("");
  const [formError, setFormError] = useState<string | null>(null);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  useEffect(() => {
    if (records.length === 0) {
      if (selectedBlockId !== "") setSelectedBlockId("");
      if (filterBlockId !== "all") setFilterBlockId("all");
      return;
    }
    if (!records.some((r) => r.id === selectedBlockId)) {
      setSelectedBlockId(records[0].id);
    }
    if (filterBlockId !== "all" && !records.some((r) => r.id === filterBlockId)) {
      setFilterBlockId("all");
    }
  }, [records, selectedBlockId, filterBlockId]);

  const recordById = useMemo(() => {
    const map = new Map<string, PlantingRecord>();
    for (const r of records) {
      map.set(r.id, r);
    }
    return map;
  }, [records]);

  const scopedLogs = useMemo(() => {
    return harvestLogs
      .filter((entry) => {
        if (!recordById.has(entry.recordId)) return false;
        if (filterBlockId !== "all" && entry.recordId !== filterBlockId) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.harvestDate.localeCompare(b.harvestDate));
  }, [harvestLogs, filterBlockId, recordById]);

  // Compute running cumulative total per log ID in chronological order
  const cumulativeByLogId = useMemo(() => {
    const map = new Map<string, number>();
    let running = 0;
    for (const entry of scopedLogs) {
      running += entry.amountKg;
      map.set(entry.id, running);
    }
    return map;
  }, [scopedLogs]);

  // Aggregate points by date for the cumulative yield over time chart
  const chartSeries = useMemo<CumulativeChartPoint[]>(() => {
    if (scopedLogs.length === 0) return [];
    const byDate = new Map<
      string,
      {
        batchKg: number;
        entriesCount: number;
        dailyKg: number;
        weeklyKg: number;
        blockNames: Set<string>;
      }
    >();

    for (const entry of scopedLogs) {
      const block = recordById.get(entry.recordId);
      const bucket = byDate.get(entry.harvestDate) ?? {
        batchKg: 0,
        entriesCount: 0,
        dailyKg: 0,
        weeklyKg: 0,
        blockNames: new Set<string>(),
      };
      bucket.batchKg += entry.amountKg;
      bucket.entriesCount += 1;
      if (entry.cadence === "daily") {
        bucket.dailyKg += entry.amountKg;
      } else {
        bucket.weeklyKg += entry.amountKg;
      }
      if (block) {
        bucket.blockNames.add(block.blockName);
      }
      byDate.set(entry.harvestDate, bucket);
    }

    const sortedDates = Array.from(byDate.keys()).sort((a, b) =>
      a.localeCompare(b)
    );
    let cumulative = 0;
    return sortedDates.map((date) => {
      const bucket = byDate.get(date)!;
      cumulative += bucket.batchKg;
      return {
        date,
        shortDate: formatShortDate(date, language),
        batchKg: Math.round(bucket.batchKg * 10) / 10,
        cumulativeKg: Math.round(cumulative * 10) / 10,
        entriesCount: bucket.entriesCount,
        dailyKg: Math.round(bucket.dailyKg * 10) / 10,
        weeklyKg: Math.round(bucket.weeklyKg * 10) / 10,
        blockNames: Array.from(bucket.blockNames),
      };
    });
  }, [scopedLogs, recordById, language]);

  const selectedScopeRecord =
    filterBlockId !== "all" ? recordById.get(filterBlockId) ?? null : null;

  const summary = useMemo(() => {
    let totalKg = 0;
    let dailyCount = 0;
    let weeklyCount = 0;
    for (const entry of scopedLogs) {
      totalKg += entry.amountKg;
      if (entry.cadence === "daily") dailyCount += 1;
      else weeklyCount += 1;
    }
    const avgPerEntry =
      scopedLogs.length > 0 ? totalKg / scopedLogs.length : 0;
    const latest = scopedLogs[scopedLogs.length - 1] ?? null;

    let targetKg: number | null = null;
    if (selectedScopeRecord?.expectedHarvestKg) {
      targetKg = selectedScopeRecord.expectedHarvestKg;
    } else if (filterBlockId === "all") {
      // Aggregate expected target across plots that have logged yields or are harvesting
      const activeBlockIds = new Set(scopedLogs.map((l) => l.recordId));
      const sumTargets = records.reduce((acc, rec) => {
        if (
          rec.expectedHarvestKg &&
          rec.expectedHarvestKg > 0 &&
          (activeBlockIds.size === 0 || activeBlockIds.has(rec.id))
        ) {
          return acc + rec.expectedHarvestKg;
        }
        return acc;
      }, 0);
      if (sumTargets > 0) targetKg = sumTargets;
    }

    const targetPct =
      targetKg && targetKg > 0 ? Math.round((totalKg / targetKg) * 100) : null;

    return {
      totalKg: Math.round(totalKg * 10) / 10,
      count: scopedLogs.length,
      dailyCount,
      weeklyCount,
      avgPerEntry: Math.round(avgPerEntry * 10) / 10,
      latest,
      targetKg,
      targetPct,
    };
  }, [scopedLogs, selectedScopeRecord, filterBlockId, records]);

  // Filtered log history (newest first)
  const visibleLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...scopedLogs]
      .reverse()
      .filter((entry) => {
        if (cadenceFilter !== "all" && entry.cadence !== cadenceFilter) {
          return false;
        }
        if (!q) return true;
        const block = recordById.get(entry.recordId);
        return (
          (block?.blockName ?? "").toLowerCase().includes(q) ||
          (entry.notes ?? "").toLowerCase().includes(q) ||
          entry.harvestDate.includes(q)
        );
      });
  }, [scopedLogs, cadenceFilter, searchQuery, recordById]);

  const handleFilterChange = (nextFilter: string) => {
    setFilterBlockId(nextFilter);
    setHoveredIdx(null);
    if (nextFilter !== "all" && recordById.has(nextFilter)) {
      setSelectedBlockId(nextFilter);
    }
  };

  const handleFillSample = () => {
    if (records.length === 0) return;
    const targetBlock =
      (filterBlockId !== "all" && recordById.get(filterBlockId)) ||
      recordById.get(selectedBlockId) ||
      records[0];
    setSelectedBlockId(targetBlock.id);
    setCadence("daily");
    setAmountInput("48.5");
    setHarvestDate(formatLocalIsoDate(new Date()));
    setNotes(
      isEn
        ? "Morning selective pick · Grade A firm red fruit"
        : "Petik selektif pagi · buah merah padat kelas A"
    );
    setFormError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBlockId || !recordById.has(selectedBlockId)) {
      setFormError(
        isEn
          ? "Please select a planting block first."
          : "Pilih blok tanam terlebih dahulu."
      );
      return;
    }
    const parsedAmount = Number(amountInput);
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      setFormError(
        isEn
          ? "Enter a harvest weight greater than 0 kg."
          : "Masukkan bobot panen yang valid lebih dari 0 kg."
      );
      return;
    }
    if (!harvestDate) {
      setFormError(
        isEn ? "Select a harvest date." : "Pilih tanggal petik / panen."
      );
      return;
    }

    const entry: HarvestLogEntry = {
      id: `harvest-log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      recordId: selectedBlockId,
      harvestDate,
      amountKg: Math.round(parsedAmount * 10) / 10,
      cadence,
      notes: notes.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    onAddHarvestLog(entry);
    setAmountInput("");
    setNotes("");
    setFormError(null);
    setHoveredIdx(null);
  };

  const activeFormBlock = selectedBlockId
    ? recordById.get(selectedBlockId)
    : undefined;
  const previewAgeLabel =
    activeFormBlock && harvestDate
      ? formatAgeAtDate(activeFormBlock.plantedDate, harvestDate, language)
      : null;

  // Chart geometry
  const svgWidth = 760;
  const svgHeight = 276;
  const padLeft = 58;
  const padRight = 24;
  const padTop = 26;
  const padBottom = 42;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;

  const singlePlotTargetKg = selectedScopeRecord?.expectedHarvestKg ?? null;
  const maxCumulative =
    chartSeries.length > 0
      ? Math.max(...chartSeries.map((p) => p.cumulativeKg))
      : 100;
  const maxBatch =
    chartSeries.length > 0
      ? Math.max(...chartSeries.map((p) => p.batchKg))
      : 50;

  const rawMaxY = Math.max(
    maxCumulative,
    singlePlotTargetKg ?? 0,
    10
  );
  const stepRound = rawMaxY >= 1000 ? 200 : rawMaxY >= 200 ? 50 : 10;
  const maxY = Math.ceil((rawMaxY * 1.1) / stepRound) * stepRound;
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(t * maxY));

  const xAt = (idx: number) => {
    if (chartSeries.length <= 1) {
      return padLeft + plotW * 0.5;
    }
    return padLeft + (idx / (chartSeries.length - 1)) * plotW;
  };

  const yAt = (val: number) =>
    padTop + ((maxY - Math.max(0, val)) / Math.max(1, maxY)) * plotH;

  const linePath = useMemo(() => {
    if (chartSeries.length === 0) return "";
    if (chartSeries.length === 1) {
      const yVal = yAt(chartSeries[0].cumulativeKg).toFixed(1);
      const yZero = yAt(0).toFixed(1);
      return `M ${padLeft.toFixed(1)} ${yZero} L ${xAt(0).toFixed(1)} ${yVal}`;
    }
    return chartSeries
      .map(
        (pt, idx) =>
          `${idx === 0 ? "M" : "L"} ${xAt(idx).toFixed(1)} ${yAt(
            pt.cumulativeKg
          ).toFixed(1)}`
      )
      .join(" ");
  }, [chartSeries, maxY]);

  const areaPath = useMemo(() => {
    if (chartSeries.length === 0) return "";
    const baseY = (padTop + plotH).toFixed(1);
    if (chartSeries.length === 1) {
      const xEnd = xAt(0).toFixed(1);
      const yVal = yAt(chartSeries[0].cumulativeKg).toFixed(1);
      return `M ${padLeft.toFixed(1)} ${baseY} L ${xEnd} ${yVal} L ${xEnd} ${baseY} Z`;
    }
    const pts = chartSeries
      .map((pt, idx) => `${xAt(idx).toFixed(1)} ${yAt(pt.cumulativeKg).toFixed(1)}`)
      .join(" L ");
    return `M ${xAt(0).toFixed(1)} ${baseY} L ${pts} L ${xAt(
      chartSeries.length - 1
    ).toFixed(1)} ${baseY} Z`;
  }, [chartSeries, maxY]);

  const activePointIdx =
    hoveredIdx !== null && hoveredIdx < chartSeries.length
      ? hoveredIdx
      : chartSeries.length > 0
      ? chartSeries.length - 1
      : null;
  const activePoint =
    activePointIdx !== null ? chartSeries[activePointIdx] : null;

  // Thin X-axis labels cleanly when there are many harvest dates
  const xLabelStride =
    chartSeries.length <= 7
      ? 1
      : chartSeries.length <= 14
      ? 2
      : Math.ceil(chartSeries.length / 7);

  return (
    <div className="space-y-6">
      {/* Main Card: Scope Filter, KPI Summary & Cumulative Yield Chart */}
      <div className="rounded-xl border border-[#E2E6DF] bg-white p-5 dark:border-[#263228] dark:bg-[#151C16] sm:p-6">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <TrendingUp
                className="h-5 w-5 text-[#15803D] dark:text-[#4ADE80]"
                aria-hidden="true"
              />
              <h3 className="font-display text-base font-bold text-[#141A15] dark:text-[#EDF2EE] sm:text-lg">
                {isEn
                  ? "Yield Tracker & Cumulative Harvest Curve"
                  : "Pelacak Hasil Panen & Kurva Kumulatif"}
              </h3>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#576359] dark:text-[#98A69A]">
              {isEn
                ? "Record daily or weekly harvest weights (kg) per plot and track cumulative tonnage progress over time."
                : "Catat bobot petik harian atau mingguan (kg) per blok dan pantau akumulasi hasil panen dari waktu ke waktu."}
            </p>
          </div>

          <div className="flex w-full flex-wrap items-center gap-2 md:w-auto">
            <label
              htmlFor="yield-scope-filter"
              className="text-xs font-medium text-[#576359] dark:text-[#98A69A]"
            >
              {isEn ? "Chart & Log Scope" : "Cakupan Grafik & Log"}
            </label>
            <select
              id="yield-scope-filter"
              value={filterBlockId}
              onChange={(e) => handleFilterChange(e.target.value)}
              className="min-h-[38px] min-w-0 max-w-full flex-1 rounded-lg border border-[#D7DDD4] bg-white px-3 text-xs font-semibold text-[#141A15] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE] sm:flex-initial"
            >
              <option value="all">
                {isEn
                  ? `All Plots (${records.length})`
                  : `Semua Blok (${records.length})`}
              </option>
              {records.map((rec) => (
                <option key={rec.id} value={rec.id}>
                  {rec.blockName} ({getVarietyLocalized(rec.varietyId, language).shortCode})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-[#E2E6DF] bg-[#F8F9F7] p-3.5 dark:border-[#263228] dark:bg-[#1B241C]">
            <p className="text-[11px] font-medium text-[#576359] dark:text-[#98A69A]">
              {isEn ? "Cumulative Logged" : "Total Panen Tercatat"}
            </p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#15803D] dark:text-[#4ADE80]">
              {formatKg(summary.totalKg, language)} kg
            </p>
          </div>

          <div className="rounded-lg border border-[#E2E6DF] bg-[#F8F9F7] p-3.5 dark:border-[#263228] dark:bg-[#1B241C]">
            <p className="text-[11px] font-medium text-[#576359] dark:text-[#98A69A]">
              {isEn ? "Harvest Entries" : "Jumlah Catatan Petik"}
            </p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
              {summary.count}
            </p>
            <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#576359] dark:text-[#98A69A]">
              {summary.weeklyCount} {isEn ? "weekly" : "mingguan"} ·{" "}
              {summary.dailyCount} {isEn ? "daily" : "harian"}
            </p>
          </div>

          <div className="rounded-lg border border-[#E2E6DF] bg-[#F8F9F7] p-3.5 dark:border-[#263228] dark:bg-[#1B241C]">
            <p className="text-[11px] font-medium text-[#576359] dark:text-[#98A69A]">
              {isEn ? "Avg per Picking Log" : "Rata-rata per Petikan"}
            </p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
              {formatKg(summary.avgPerEntry, language)} kg
            </p>
            {summary.latest && (
              <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#576359] dark:text-[#98A69A]">
                {isEn ? "Last:" : "Terakhir:"}{" "}
                {formatShortDate(summary.latest.harvestDate, language)}
              </p>
            )}
          </div>

          <div className="rounded-lg border border-[#E2E6DF] bg-[#F8F9F7] p-3.5 dark:border-[#263228] dark:bg-[#1B241C]">
            <p className="text-[11px] font-medium text-[#576359] dark:text-[#98A69A]">
              {isEn ? "Target Attainment" : "Capaian Target"}
            </p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
              {summary.targetPct !== null ? `${summary.targetPct}%` : "—"}
            </p>
            <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#576359] dark:text-[#98A69A]">
              {summary.targetKg
                ? `${isEn ? "Target" : "Target"} ${formatKg(
                    summary.targetKg,
                    language
                  )} kg`
                : isEn
                ? "Set target on plot"
                : "Atur target di blok"}
            </p>
          </div>
        </div>

        {/* Cumulative Yield SVG Chart */}
        <div className="mt-5 rounded-xl border border-[#ECEFE9] bg-[#FAFBF9] p-4 dark:border-[#222D24] dark:bg-[#101611]">
          {chartSeries.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <Scale
                className="h-8 w-8 text-[#9BA59C] dark:text-[#4D5E50]"
                aria-hidden="true"
              />
              <p className="mt-2 text-sm font-medium text-[#141A15] dark:text-[#EDF2EE]">
                {isEn
                  ? "No harvest weights logged for this selection yet"
                  : "Belum ada catatan bobot panen untuk cakupan ini"}
              </p>
              <p className="mt-1 max-w-md text-xs text-[#576359] dark:text-[#98A69A]">
                {isEn
                  ? "Use the Log Harvest form below to record daily or weekly pickings and plot the cumulative yield curve."
                  : "Gunakan formulir Catat Hasil Panen di bawah untuk menambahkan petikan harian atau mingguan dan menampilkan kurva akumulasi."}
              </p>
            </div>
          ) : (
            <div>
              {/* Chart Legend & Active Point Inspector */}
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-4 text-[#576359] dark:text-[#98A69A]">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-4 rounded-xs bg-[#15803D] dark:bg-[#4ADE80]"
                      aria-hidden="true"
                    />
                    <span>
                      {isEn ? "Cumulative Yield (kg)" : "Hasil Kumulatif (kg)"}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-xs bg-[#15803D]/25 dark:bg-[#4ADE80]/25"
                      aria-hidden="true"
                    />
                    <span>
                      {isEn ? "Picking Volume / Date" : "Volume Petik / Tanggal"}
                    </span>
                  </span>
                  {singlePlotTargetKg && singlePlotTargetKg > 0 && (
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="w-4 border-t-2 border-dashed border-[#D97706] dark:border-amber-400"
                        aria-hidden="true"
                      />
                      <span>
                        {isEn
                          ? `Target (${formatKg(singlePlotTargetKg, language)} kg)`
                          : `Target (${formatKg(singlePlotTargetKg, language)} kg)`}
                      </span>
                    </span>
                  )}
                </div>

                {activePoint && (
                  <div className="font-mono text-xs tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                    <span>{formatFullDate(activePoint.date, language)}</span>
                    <span className="mx-1.5 text-[#9BA59C]">·</span>
                    <span className="text-[#576359] dark:text-[#98A69A]">
                      +{formatKg(activePoint.batchKg, language)} kg
                    </span>
                    <span className="mx-1.5 text-[#9BA59C]">·</span>
                    <span className="font-bold text-[#15803D] dark:text-[#4ADE80]">
                      Σ {formatKg(activePoint.cumulativeKg, language)} kg
                    </span>
                  </div>
                )}
              </div>

              <div className="overflow-x-auto">
                <svg
                  viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                  className="h-auto w-full min-w-[560px]"
                  role="img"
                  aria-label={
                    isEn
                      ? "Cumulative chili harvest yield over time chart"
                      : "Grafik akumulasi hasil panen cabai dari waktu ke waktu"
                  }
                >
                  <defs>
                    <linearGradient id={areaGradId} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#15803D" stopOpacity="0.22" />
                      <stop offset="100%" stopColor="#15803D" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>

                  {/* Y-axis horizontal gridlines & labels */}
                  {yTicks.map((tick) => {
                    const y = yAt(tick);
                    return (
                      <g key={tick}>
                        <line
                          x1={padLeft}
                          y1={y}
                          x2={svgWidth - padRight}
                          y2={y}
                          stroke="currentColor"
                          className="text-[#E2E6DF] dark:text-[#263228]"
                          strokeDasharray={tick === 0 ? undefined : "3 4"}
                          strokeWidth={1}
                        />
                        <text
                          x={padLeft - 8}
                          y={y + 4}
                          textAnchor="end"
                          className="fill-[#576359] font-mono text-[10px] tabular-nums dark:fill-[#98A69A]"
                        >
                          {tick.toLocaleString(isEn ? "en-US" : "id-ID")}
                        </text>
                      </g>
                    );
                  })}

                  {/* Y-axis unit */}
                  <text
                    x={padLeft - 8}
                    y={padTop - 10}
                    textAnchor="end"
                    className="fill-[#8A958B] font-mono text-[10px] dark:fill-[#6C7A6E]"
                  >
                    kg
                  </text>

                  {/* Optional target yield reference line (single plot) */}
                  {singlePlotTargetKg && singlePlotTargetKg > 0 && (
                    <g>
                      <line
                        x1={padLeft}
                        y1={yAt(singlePlotTargetKg)}
                        x2={svgWidth - padRight}
                        y2={yAt(singlePlotTargetKg)}
                        stroke="#D97706"
                        strokeWidth={1.5}
                        strokeDasharray="6 4"
                      />
                      <text
                        x={svgWidth - padRight}
                        y={Math.max(12, yAt(singlePlotTargetKg) - 6)}
                        textAnchor="end"
                        className="fill-[#B45309] font-mono text-[10px] font-semibold tabular-nums dark:fill-amber-300"
                      >
                        {isEn
                          ? `Target ${formatKg(singlePlotTargetKg, language)} kg`
                          : `Target ${formatKg(singlePlotTargetKg, language)} kg`}
                      </text>
                    </g>
                  )}

                  {/* Per-picking volume subtle background bars */}
                  {chartSeries.map((pt, idx) => {
                    const cx = xAt(idx);
                    const barW = Math.min(
                      24,
                      Math.max(8, plotW / Math.max(8, chartSeries.length * 2.4))
                    );
                    const scaledBarH =
                      maxBatch > 0
                        ? Math.max(
                            4,
                            (pt.batchKg / Math.max(1, maxY)) * plotH
                          )
                        : 4;
                    const barY = padTop + plotH - scaledBarH;
                    return (
                      <rect
                        key={`bar-${pt.date}`}
                        x={cx - barW / 2}
                        y={barY}
                        width={barW}
                        height={scaledBarH}
                        rx={3}
                        className="fill-[#15803D]/18 dark:fill-[#4ADE80]/20"
                      />
                    );
                  })}

                  {/* Cumulative Area & Line */}
                  <path d={areaPath} fill={`url(#${areaGradId})`} />
                  <path
                    d={linePath}
                    fill="none"
                    className="stroke-[#15803D] dark:stroke-[#4ADE80]"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {/* Interactive Data Points + X-axis ticks */}
                  {chartSeries.map((pt, idx) => {
                    const cx = xAt(idx);
                    const cy = yAt(pt.cumulativeKg);
                    const isActive = activePointIdx === idx;
                    const showLabel =
                      idx === 0 ||
                      idx === chartSeries.length - 1 ||
                      idx % xLabelStride === 0;

                    return (
                      <g key={pt.date}>
                        {isActive && (
                          <line
                            x1={cx}
                            y1={padTop}
                            x2={cx}
                            y2={padTop + plotH}
                            stroke="currentColor"
                            className="text-[#15803D]/35 dark:text-[#4ADE80]/35"
                            strokeDasharray="3 3"
                            strokeWidth={1}
                          />
                        )}

                        {showLabel && (
                          <text
                            x={cx}
                            y={svgHeight - 14}
                            textAnchor="middle"
                            className={`font-mono text-[10px] tabular-nums ${
                              isActive
                                ? "fill-[#141A15] font-semibold dark:fill-[#EDF2EE]"
                                : "fill-[#576359] dark:fill-[#98A69A]"
                            }`}
                          >
                            {pt.shortDate}
                          </text>
                        )}

                        {/* Hit target */}
                        <circle
                          cx={cx}
                          cy={cy}
                          r={14}
                          fill="transparent"
                          className="cursor-pointer"
                          tabIndex={0}
                          role="button"
                          aria-label={`${formatFullDate(
                            pt.date,
                            language
                          )}: +${formatKg(pt.batchKg, language)} kg, ${
                            isEn ? "cumulative" : "kumulatif"
                          } ${formatKg(pt.cumulativeKg, language)} kg`}
                          onMouseEnter={() => setHoveredIdx(idx)}
                          onMouseLeave={() => setHoveredIdx(null)}
                          onFocus={() => setHoveredIdx(idx)}
                          onClick={() => setHoveredIdx(idx)}
                        />
                        <circle
                          cx={cx}
                          cy={cy}
                          r={isActive ? 6 : 4.2}
                          className={
                            isActive
                              ? "fill-[#15803D] stroke-white dark:fill-[#4ADE80] dark:stroke-[#101611]"
                              : "fill-white stroke-[#15803D] dark:fill-[#101611] dark:stroke-[#4ADE80]"
                          }
                          strokeWidth={2}
                          pointerEvents="none"
                        />
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom 2-Column Workspace: Log Form + Harvest History */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: Log Daily / Weekly Harvest Form */}
        <div className="min-w-0 rounded-xl border border-[#E2E6DF] bg-white p-4 dark:border-[#263228] dark:bg-[#151C16] sm:p-6 lg:col-span-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h4 className="font-display text-base font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                {isEn ? "Log Harvest Yield" : "Catat Hasil Panen"}
              </h4>
              <p className="mt-1 text-xs text-[#576359] dark:text-[#98A69A]">
                {isEn
                  ? "Log daily picking batches or weekly harvest totals in kilograms."
                  : "Catat bobot petik harian atau total panen mingguan (kg)."}
              </p>
            </div>
            {records.length > 0 && !readOnly && (
              <button
                type="button"
                onClick={handleFillSample}
                className="min-h-[32px] rounded-md border border-[#D7DDD4] bg-[#F8F9F7] px-2.5 py-1 text-[11px] font-semibold text-[#2D382F] transition-colors hover:border-[#15803D] hover:bg-[#F0FDF4] hover:text-[#15803D] whitespace-nowrap shrink-0 dark:border-[#2E3C30] dark:bg-[#182019] dark:text-[#D5DFD6] dark:hover:border-[#4ADE80] dark:hover:text-[#4ADE80]"
              >
                {isEn ? "Fill Sample" : "Isi Contoh"}
              </button>
            )}
          </div>

          {readOnly ? (
            <div className="mt-4 rounded-lg border border-dashed border-[#D7DDD4] bg-[#F8F9F7] p-4 text-xs text-[#465148] dark:border-[#2E3C30] dark:bg-[#1B241C] dark:text-[#B8C4BA]">
              <div className="flex items-start gap-2.5">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#576359] dark:text-[#98A69A]" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                    {isEn ? "Read-only harvest tracker" : "Pelacak panen hanya-baca"}
                  </p>
                  <p className="mt-1 leading-relaxed">
                    {isEn
                      ? "Your role can review cumulative yield curves and picking history, while logging or deleting harvests is limited to Farmers, Agronomists, and Admins."
                      : "Peran Anda dapat meninjau kurva hasil dan riwayat petik, sedangkan pencatatan atau penghapusan panen dibatasi untuk Petani, Agronomis, dan Admin."}
                  </p>
                </div>
              </div>
            </div>
          ) : records.length === 0 ? (
            <p className="mt-4 rounded-lg border border-dashed border-[#D7DDD4] bg-[#F8F9F7] p-4 text-xs text-[#576359] dark:border-[#2E3C30] dark:bg-[#1B241C] dark:text-[#98A69A]">
              {isEn
                ? "Add at least one planting block in the Planting Plots tab before logging harvest yields."
                : "Tambahkan minimal satu blok tanam di tab Blok Tanam sebelum mencatat hasil panen."}
            </p>
          ) : (
            <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
              <div>
                <label
                  htmlFor="yield-block-select"
                  className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
                >
                  {isEn ? "Planting Block" : "Blok Tanam"}
                </label>
                <select
                  id="yield-block-select"
                  value={selectedBlockId}
                  onChange={(e) => {
                    setSelectedBlockId(e.target.value);
                    setFormError(null);
                  }}
                  className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 text-xs font-medium text-[#141A15] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
                >
                  {records.map((rec) => (
                    <option key={rec.id} value={rec.id}>
                      {rec.blockName} · {getVarietyLocalized(rec.varietyId, language).shortCode}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]">
                  {isEn ? "Harvest Frequency" : "Frekuensi Pencatatan"}
                </span>
                <div
                  role="radiogroup"
                  aria-label={isEn ? "Harvest frequency" : "Frekuensi panen"}
                  className="mt-1 grid grid-cols-2 gap-1.5 rounded-lg border border-[#E2E6DF] bg-[#F2F4F0] p-1 dark:border-[#263228] dark:bg-[#0F1410]"
                >
                  {(["daily", "weekly"] as const).map((mode) => {
                    const active = cadence === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setCadence(mode)}
                        className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? "bg-white text-[#15803D] shadow-xs dark:bg-[#182019] dark:text-[#4ADE80]"
                            : "text-[#576359] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
                        }`}
                      >
                        {mode === "daily"
                          ? isEn
                            ? "Daily Log"
                            : "Harian"
                          : isEn
                          ? "Weekly Log"
                          : "Mingguan"}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="yield-amount-kg"
                    className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
                  >
                    {isEn ? "Harvest Weight (kg)" : "Berat Panen (kg)"}
                  </label>
                  <input
                    id="yield-amount-kg"
                    type="number"
                    min="0.1"
                    step="any"
                    required
                    value={amountInput}
                    onChange={(e) => {
                      setAmountInput(e.target.value);
                      setFormError(null);
                    }}
                    placeholder={cadence === "daily" ? "45" : "180"}
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 font-mono text-sm tabular-nums text-[#141A15] placeholder:text-[#8A958B] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE] dark:placeholder:text-[#6C7A6E]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="yield-date"
                      className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
                    >
                      {isEn ? "Harvest Date" : "Tanggal Petik"}
                    </label>
                    {previewAgeLabel && (
                      <span className="font-mono text-[11px] font-semibold tabular-nums text-[#15803D] dark:text-[#4ADE80]">
                        {previewAgeLabel}
                      </span>
                    )}
                  </div>
                  <input
                    id="yield-date"
                    type="date"
                    required
                    value={harvestDate}
                    onChange={(e) => {
                      setHarvestDate(e.target.value);
                      setFormError(null);
                    }}
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 font-mono text-xs text-[#141A15] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="yield-notes"
                  className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
                >
                  {isEn
                    ? "Picking Wave / Quality Note (optional)"
                    : "Catatan Petikan / Mutu (opsional)"}
                </label>
                <input
                  id="yield-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={
                    isEn
                      ? "e.g., Wave #4 picking, Grade A red chili"
                      : "Misal: Petikan ke-4, cabai merah Grade A"
                  }
                  className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 text-sm text-[#141A15] placeholder:text-[#8A958B] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE] dark:placeholder:text-[#6C7A6E]"
                />
              </div>

              {formError && (
                <p
                  role="alert"
                  className="text-xs font-medium text-[#B91C1C] dark:text-red-300"
                >
                  {formError}
                </p>
              )}

              <button
                type="submit"
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#15803D] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#166534] whitespace-nowrap shrink-0 dark:bg-[#149343] dark:hover:bg-[#137337]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>
                  {isEn ? "Record Harvest Yield" : "Simpan Catatan Panen"}
                </span>
              </button>
            </form>
          )}
        </div>

        {/* Right: Chronological Harvest Picking History */}
        <div className="min-w-0 rounded-xl border border-[#E2E6DF] bg-white p-4 dark:border-[#263228] dark:bg-[#151C16] sm:p-6 lg:col-span-7">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h4 className="font-display text-base font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                {isEn ? "Picking Log History" : "Riwayat Catatan Petik"}
              </h4>
              <p className="mt-0.5 font-mono text-xs tabular-nums text-[#576359] dark:text-[#98A69A]">
                {isEn
                  ? `${visibleLogs.length} of ${scopedLogs.length} entries shown`
                  : `Menampilkan ${visibleLogs.length} dari ${scopedLogs.length} catatan`}
              </p>
            </div>

            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              <div className="relative min-w-0 flex-1 sm:flex-initial">
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8A958B]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={isEn ? "Search notes or plot..." : "Cari blok atau catatan..."}
                  aria-label={
                    isEn ? "Search harvest logs" : "Cari riwayat panen"
                  }
                  className="min-h-[38px] w-full rounded-lg border border-[#D7DDD4] bg-white pl-8 pr-2.5 text-xs text-[#141A15] placeholder:text-[#8A958B] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE] sm:min-h-[36px] sm:w-44"
                />
              </div>

              <select
                value={cadenceFilter}
                onChange={(e) =>
                  setCadenceFilter(e.target.value as "all" | HarvestCadence)
                }
                aria-label={
                  isEn ? "Filter by harvest cadence" : "Filter frekuensi panen"
                }
                className="min-h-[36px] rounded-lg border border-[#D7DDD4] bg-white px-2.5 text-xs font-medium text-[#141A15] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
              >
                <option value="all">{isEn ? "All Frequencies" : "Semua Frekuensi"}</option>
                <option value="daily">{isEn ? "Daily Only" : "Harian Saja"}</option>
                <option value="weekly">{isEn ? "Weekly Only" : "Mingguan Saja"}</option>
              </select>
            </div>
          </div>

          {visibleLogs.length === 0 ? (
            <div className="mt-4 rounded-lg border border-dashed border-[#D7DDD4] bg-[#F8F9F7] p-6 text-center text-xs text-[#576359] dark:border-[#2E3C30] dark:bg-[#1B241C] dark:text-[#98A69A]">
              {scopedLogs.length === 0
                ? isEn
                  ? "No harvest weights recorded yet for this plot."
                  : "Belum ada catatan bobot panen untuk blok ini."
                : isEn
                ? "No entries match your search or frequency filter."
                : "Tidak ada catatan yang cocok dengan pencarian atau filter Anda."}
            </div>
          ) : (
            <div className="mt-4 max-h-[420px] space-y-2.5 overflow-y-auto pr-1">
              {visibleLogs.map((entry) => {
                const block = recordById.get(entry.recordId);
                const cumulativeAtEntry = cumulativeByLogId.get(entry.id) ?? entry.amountKg;
                const ageText = block
                  ? formatAgeAtDate(block.plantedDate, entry.harvestDate, language)
                  : "";
                const cadenceText =
                  entry.cadence === "daily"
                    ? isEn
                      ? "Daily"
                      : "Harian"
                    : isEn
                    ? "Weekly"
                    : "Mingguan";

                return (
                  <div
                    key={entry.id}
                    className="flex items-start justify-between gap-3 rounded-lg border border-[#E2E6DF] bg-[#F8F9F7] p-3.5 dark:border-[#263228] dark:bg-[#1B241C]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                        <span className="inline-flex items-center gap-1 font-mono font-semibold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                          <Calendar
                            className="h-3.5 w-3.5 text-[#15803D] dark:text-[#4ADE80]"
                            aria-hidden="true"
                          />
                          {formatFullDate(entry.harvestDate, language)}
                        </span>
                        {ageText && (
                          <>
                            <span className="text-[#9BA59C]" aria-hidden="true">
                              ·
                            </span>
                            <span className="font-mono text-[11px] tabular-nums text-[#576359] dark:text-[#98A69A]">
                              {ageText}
                            </span>
                          </>
                        )}
                        <span className="text-[#9BA59C]" aria-hidden="true">
                          ·
                        </span>
                        <span
                          className={`font-semibold ${
                            entry.cadence === "daily"
                              ? "text-[#B45309] dark:text-amber-300"
                              : "text-[#15803D] dark:text-[#4ADE80]"
                          }`}
                        >
                          {cadenceText}
                        </span>
                      </div>

                      <p className="mt-1 truncate text-xs font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                        {block?.blockName ?? entry.recordId}
                      </p>

                      {entry.notes && (
                        <p className="mt-0.5 text-xs text-[#576359] dark:text-[#98A69A]">
                          {entry.notes}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right font-mono tabular-nums">
                        <p className="text-sm font-bold text-[#15803D] dark:text-[#4ADE80]">
                          +{formatKg(entry.amountKg, language)} kg
                        </p>
                        <p className="text-[11px] text-[#576359] dark:text-[#98A69A]">
                          Σ {formatKg(cumulativeAtEntry, language)} kg
                        </p>
                      </div>
                      {!readOnly && (
                        <button
                          type="button"
                          onClick={() => onDeleteHarvestLog(entry.id)}
                          aria-label={
                            isEn
                              ? `Delete harvest log from ${entry.harvestDate}`
                              : `Hapus catatan panen tanggal ${entry.harvestDate}`
                          }
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#576359] hover:bg-[#FEF2F2] hover:text-[#B91C1C] dark:text-[#98A69A] dark:hover:bg-[#3B0A0A]/50 dark:hover:text-red-300"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
