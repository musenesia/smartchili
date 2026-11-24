import { useMemo, useState } from "react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Calculator } from "lucide-react";
import {
  computeYieldProjections,
  summarizeYieldProjections,
  type MilestoneHorizon,
  type PlotYieldProjection,
} from "../services/yieldProjection";
import type { AppLanguage, HarvestLogEntry, PlantingRecord } from "../types";

interface YieldProjectionCardProps {
  language: AppLanguage;
  records: PlantingRecord[];
  harvestLogs: HarvestLogEntry[];
}

interface ChartRow {
  blockName: string;
  shortName: string;
  harvestedSoFarKg: number;
  projectedRemainingKg: number;
  projectedFinalKg: number;
  expectedHarvestKg: number | null;
  harvestRateKgPerDay: number;
  remainingDays: number;
  targetMilestoneDateFormatted: string;
  targetMilestoneHst: number;
  status: PlotYieldProjection["status"];
}

interface ProjectionTooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{
    payload?: ChartRow;
  }>;
  language: AppLanguage;
}

function formatKg(value: number, language: AppLanguage, decimals = 0): string {
  return value.toLocaleString(language === "en" ? "en-US" : "id-ID", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function ProjectionChartTooltip({
  active,
  payload,
  language,
}: ProjectionTooltipProps) {
  if (!active || !payload || payload.length === 0 || !payload[0]?.payload) {
    return null;
  }

  const row = payload[0].payload;
  const isEn = language === "en";
  const dayUnit = isEn ? "DAT" : "HST";

  return (
    <div className="min-w-[210px] rounded-lg border border-[#D7DDD4] bg-white px-3.5 py-2.5 text-xs shadow-lg dark:border-[#2E3C30] dark:bg-[#0F1410]">
      <p className="font-display font-semibold text-[#141A15] dark:text-[#EDF2EE]">
        {row.blockName}
      </p>
      <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#576359] dark:text-[#98A69A]">
        {isEn ? "Milestone:" : "Tonggak:"} {row.targetMilestoneDateFormatted} (
        {row.targetMilestoneHst} {dayUnit})
      </p>
      <div className="mt-2 space-y-1 border-t border-[#ECEFE9] pt-2 font-mono text-[11px] tabular-nums dark:border-[#222D24]">
        <div className="flex items-center justify-between gap-4">
          <span className="text-[#576359] dark:text-[#98A69A]">
            {isEn ? "Harvested so far" : "Terpanen"}
          </span>
          <span className="font-semibold text-[#15803D] dark:text-[#4ADE80]">
            {formatKg(row.harvestedSoFarKg, language, 1)} kg
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-[#576359] dark:text-[#98A69A]">
            {isEn ? "Projected remaining" : "Proyeksi sisa"}
          </span>
          <span className="font-semibold text-[#16A34A] dark:text-[#86EFAC]">
            +{formatKg(row.projectedRemainingKg, language, 1)} kg
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-[#576359] dark:text-[#98A69A]">
            {isEn ? "Picking rate" : "Laju petik"}
          </span>
          <span className="text-[#141A15] dark:text-[#EDF2EE]">
            {formatKg(row.harvestRateKgPerDay, language, 1)} kg/
            {isEn ? "d" : "hr"} · {row.remainingDays}
            {isEn ? "d left" : "h lagi"}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-[#ECEFE9] pt-1 font-semibold dark:border-[#222D24]">
          <span className="text-[#141A15] dark:text-[#EDF2EE]">
            {isEn ? "Est. final yield" : "Est. hasil akhir"}
          </span>
          <span className="text-[#141A15] dark:text-[#EDF2EE]">
            {formatKg(row.projectedFinalKg, language, 0)} kg
          </span>
        </div>
        {row.expectedHarvestKg !== null && (
          <div className="flex items-center justify-between gap-4">
            <span className="text-[#B45309] dark:text-amber-300">
              {isEn ? "Plot target" : "Target blok"}
            </span>
            <span className="font-semibold text-[#B45309] dark:text-amber-300">
              {formatKg(row.expectedHarvestKg, language, 0)} kg
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

export function YieldProjectionCard({
  language,
  records,
  harvestLogs,
}: YieldProjectionCardProps) {
  const isEn = language === "en";
  const dayUnit = isEn ? "DAT" : "HST";

  const [horizon, setHorizon] = useState<MilestoneHorizon>("cycle_end");
  const [selectedRecordId, setSelectedRecordId] = useState<string>("all");

  const allProjections = useMemo(
    () => computeYieldProjections(records, harvestLogs, horizon, language),
    [records, harvestLogs, horizon, language]
  );

  const visibleProjections = useMemo(() => {
    if (selectedRecordId === "all") return allProjections;
    const filtered = allProjections.filter(
      (p) => p.recordId === selectedRecordId
    );
    return filtered.length > 0 ? filtered : allProjections;
  }, [allProjections, selectedRecordId]);

  const summary = useMemo(
    () => summarizeYieldProjections(visibleProjections),
    [visibleProjections]
  );

  const chartData = useMemo<ChartRow[]>(() => {
    return visibleProjections.map((p) => ({
      blockName: p.blockName,
      shortName:
        p.blockName.length > 16
          ? `${p.blockName.slice(0, 14)}…`
          : p.blockName,
      harvestedSoFarKg: Math.round(p.harvestedSoFarKg * 10) / 10,
      projectedRemainingKg: Math.round(p.projectedRemainingKg * 10) / 10,
      projectedFinalKg: Math.round(p.projectedFinalKg * 10) / 10,
      expectedHarvestKg:
        p.expectedHarvestKg !== null ? Math.round(p.expectedHarvestKg) : null,
      harvestRateKgPerDay: Math.round(p.harvestRateKgPerDay * 10) / 10,
      remainingDays: p.remainingDays,
      targetMilestoneDateFormatted: p.targetMilestoneDateFormatted,
      targetMilestoneHst: p.targetMilestoneHst,
      status: p.status,
    }));
  }, [visibleProjections]);

  const hasAnyActiveOrTargetData = chartData.some(
    (d) =>
      d.harvestedSoFarKg > 0 ||
      d.projectedRemainingKg > 0 ||
      (d.expectedHarvestKg ?? 0) > 0
  );

  const hasAnyHarvestRate = visibleProjections.some(
    (p) => p.harvestRateKgPerDay > 0
  );

  const activeSelectionValid =
    selectedRecordId === "all" ||
    allProjections.some((p) => p.recordId === selectedRecordId);
  const effectiveSelectValue = activeSelectionValid ? selectedRecordId : "all";

  return (
    <section
      aria-labelledby="yield-projection-heading"
      className="rounded-xl border border-[#E2E6DF] bg-white p-5 dark:border-[#263228] dark:bg-[#151C16]"
    >
      {/* Header & Controls */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Calculator
              className="h-4 w-4 text-[#15803D] dark:text-[#4ADE80]"
              aria-hidden="true"
            />
            <h3
              id="yield-projection-heading"
              className="font-display text-base font-semibold text-[#141A15] dark:text-[#EDF2EE]"
            >
              {isEn ? "Final Yield Projection" : "Proyeksi Total Hasil Panen"}
            </h3>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-[#576359] dark:text-[#98A69A]">
            {isEn
              ? "Estimates final harvest output from each plot's live picking pace (kg/day) and days left until the milestone harvest date."
              : "Menghitung estimasi hasil panen akhir dari laju petik berjalan (kg/hari) dan sisa hari menuju tanggal tonggak panen."}
          </p>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 lg:w-auto">
          {/* Horizon Toggle */}
          <div
            role="tablist"
            aria-label={isEn ? "Milestone horizon" : "Horizon tonggak panen"}
            className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-lg border border-[#E2E6DF] bg-[#F2F4F0] p-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden dark:border-[#263228] dark:bg-[#0F1410]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={horizon === "cycle_end"}
              onClick={() => setHorizon("cycle_end")}
              className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                horizon === "cycle_end"
                  ? "bg-white text-[#15803D] shadow-xs dark:bg-[#182019] dark:text-[#4ADE80]"
                  : "text-[#576359] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
              }`}
            >
              {isEn ? "Harvest Cycle End" : "Akhir Siklus Panen"}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={horizon === "peak_harvest"}
              onClick={() => setHorizon("peak_harvest")}
              className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                horizon === "peak_harvest"
                  ? "bg-white text-[#15803D] shadow-xs dark:bg-[#182019] dark:text-[#4ADE80]"
                  : "text-[#576359] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
              }`}
            >
              {isEn ? "Peak Harvest Milestone" : "Tonggak Panen Puncak"}
            </button>
          </div>

          {/* Plot Filter */}
          {records.length > 1 && (
            <label className="inline-flex w-full min-w-0 items-center sm:w-auto">
              <span className="sr-only">
                {isEn ? "Filter by planting plot" : "Filter blok tanam"}
              </span>
              <select
                value={effectiveSelectValue}
                onChange={(e) => setSelectedRecordId(e.target.value)}
                className="min-h-[38px] w-full max-w-full rounded-lg border border-[#D7DDD4] bg-white px-3 py-1.5 text-xs font-medium text-[#141A15] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE] dark:focus:border-[#4ADE80] sm:w-auto"
              >
                <option value="all">
                  {isEn ? "All Plots" : "Semua Blok"} ({records.length})
                </option>
                {allProjections.map((p) => (
                  <option key={p.recordId} value={p.recordId}>
                    {p.blockName} ({p.varietyShortCode})
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </div>

      {records.length === 0 ? (
        <div className="mt-4 rounded-lg border border-dashed border-[#D7DDD4] bg-[#F8F9F7] px-4 py-6 text-center text-xs text-[#576359] dark:border-[#2E3C30] dark:bg-[#1B241C] dark:text-[#98A69A]">
          {isEn
            ? "Add or load demo planting plots first to calculate milestone yield projections."
            : "Tambahkan atau muat blok tanam demo terlebih dahulu untuk menghitung proyeksi hasil panen."}
        </div>
      ) : (
        <>
          {/* 4-column Summary KPI Strip */}
          <div className="mt-4 grid grid-cols-2 gap-4 border-y border-[#ECEFE9] py-4 sm:grid-cols-4 dark:border-[#222D24]">
            <div>
              <p className="text-[11px] font-medium text-[#576359] dark:text-[#98A69A]">
                {isEn ? "Harvested So Far" : "Sudah Dipanen"}
              </p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                {formatKg(summary.totalHarvestedKg, language, 0)}{" "}
                <span className="text-xs font-medium text-[#576359] dark:text-[#98A69A]">
                  kg
                </span>
              </p>
              <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#576359] dark:text-[#98A69A]">
                {isEn
                  ? `${summary.projectingCount} active · ${summary.awaitingCount} pre-harvest`
                  : `${summary.projectingCount} aktif · ${summary.awaitingCount} pra-panen`}
              </p>
            </div>

            <div>
              <p className="text-[11px] font-medium text-[#576359] dark:text-[#98A69A]">
                {isEn ? "Current Harvest Rate" : "Laju Panen Berjalan"}
              </p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                {formatKg(summary.combinedHarvestRateKgPerDay, language, 1)}{" "}
                <span className="text-xs font-medium text-[#576359] dark:text-[#98A69A]">
                  {isEn ? "kg/day" : "kg/hr"}
                </span>
              </p>
              <p className="mt-0.5 text-[11px] text-[#576359] dark:text-[#98A69A]">
                {hasAnyHarvestRate
                  ? isEn
                    ? "Across actively picking plots"
                    : "Total dari blok yang sedang dipetik"
                  : isEn
                  ? "Log first harvest to compute rate"
                  : "Catat panen pertama untuk hitung laju"}
              </p>
            </div>

            <div>
              <p className="text-[11px] font-medium text-[#576359] dark:text-[#98A69A]">
                {isEn ? "Remaining Window" : "Sisa Waktu Panen"}
              </p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                {summary.avgRemainingDays}{" "}
                <span className="text-xs font-medium text-[#576359] dark:text-[#98A69A]">
                  {isEn ? "days" : "hari"}
                </span>
              </p>
              <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#576359] dark:text-[#98A69A]">
                {visibleProjections.length === 1
                  ? `${visibleProjections[0].targetMilestoneDateFormatted} (${visibleProjections[0].targetMilestoneHst} ${dayUnit})`
                  : horizon === "cycle_end"
                  ? isEn
                    ? "Avg left to 105/115 DAT"
                    : "Rata-rata menuju 105/115 HST"
                  : isEn
                  ? "Avg left to 88/95 DAT peak"
                  : "Rata-rata menuju puncak 88/95 HST"}
              </p>
            </div>

            <div>
              <p className="text-[11px] font-medium text-[#576359] dark:text-[#98A69A]">
                {isEn ? "Est. Final Yield" : "Proyeksi Hasil Akhir"}
              </p>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#15803D] dark:text-[#4ADE80]">
                {formatKg(summary.totalProjectedFinalKg, language, 0)}{" "}
                <span className="text-xs font-medium">kg</span>
              </p>
              {summary.activeVarianceKg !== null &&
              summary.activeVariancePct !== null ? (
                <p
                  className={`mt-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                    summary.activeVarianceKg >= 0
                      ? "text-[#15803D] dark:text-[#4ADE80]"
                      : "text-[#B45309] dark:text-amber-300"
                  }`}
                >
                  {summary.activeVarianceKg >= 0 ? "+" : ""}
                  {formatKg(summary.activeVarianceKg, language, 0)} kg (
                  {summary.activeVariancePct >= 0 ? "+" : ""}
                  {summary.activeVariancePct.toFixed(1)}%{" "}
                  {isEn ? "vs target" : "dr target"})
                </p>
              ) : (
                <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#576359] dark:text-[#98A69A]">
                  {summary.projectedAdditionalKg > 0
                    ? `+${formatKg(summary.projectedAdditionalKg, language, 0)} kg ${
                        isEn ? "projected" : "proyeksi sisa"
                      }`
                    : isEn
                    ? "Awaiting active picking logs"
                    : "Menunggu catatan panen aktif"}
                </p>
              )}
            </div>
          </div>

          {/* Transparent Projection Formula Note */}
          <p className="mt-3 font-mono text-[11px] tabular-nums text-[#576359] dark:text-[#98A69A]">
            {isEn
              ? "Formula: Est. Final Yield = Harvested So Far + (Current Rate kg/day × Remaining Days to Milestone Date)"
              : "Rumus: Proyeksi Akhir = Sudah Dipanen + (Laju Berjalan kg/hari × Sisa Hari ke Tanggal Tonggak)"}
          </p>

          {/* Recharts Stacked Bar + Target Reference Chart */}
          {hasAnyActiveOrTargetData && (
            <div className="mt-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium text-[#141A15] dark:text-[#EDF2EE]">
                  {isEn
                    ? "Harvested vs. Projected Remaining Output by Plot"
                    : "Hasil Terpanen vs. Proyeksi Tambahan per Blok"}
                </span>
                <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#576359] dark:text-[#98A69A]">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-xs bg-[#15803D]"
                      aria-hidden="true"
                    />
                    {isEn ? "Harvested so far" : "Sudah dipanen"}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-xs bg-[#86EFAC]"
                      aria-hidden="true"
                    />
                    {isEn ? "Projected remaining" : "Proyeksi sisa"}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-0.5 w-3.5 bg-[#D97706]"
                      aria-hidden="true"
                    />
                    {isEn ? "Expected target" : "Target panen"}
                  </span>
                </div>
              </div>

              <div className="h-[210px] w-full min-w-0 sm:h-[235px]">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={chartData}
                    margin={{ top: 10, right: 12, left: 0, bottom: 4 }}
                  >
                    <CartesianGrid
                      stroke="rgba(128,140,130,0.18)"
                      strokeDasharray="3 3"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="shortName"
                      tick={{ fill: "#6E7B70", fontSize: 11 }}
                      axisLine={{ stroke: "rgba(128,140,130,0.28)" }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: "#6E7B70", fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      width={48}
                      tickFormatter={(v: number) =>
                        v >= 1000 ? `${(v / 1000).toFixed(1)}t` : `${v}`
                      }
                    />
                    <Tooltip
                      cursor={{ fill: "rgba(21, 128, 61, 0.06)" }}
                      content={<ProjectionChartTooltip language={language} />}
                    />
                    <Bar
                      dataKey="harvestedSoFarKg"
                      stackId="yield"
                      fill="#15803D"
                      radius={[0, 0, 4, 4]}
                      maxBarSize={48}
                    />
                    <Bar
                      dataKey="projectedRemainingKg"
                      stackId="yield"
                      fill="#86EFAC"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={48}
                    />
                    <Line
                      type="monotone"
                      dataKey="expectedHarvestKg"
                      stroke="#D97706"
                      strokeWidth={2}
                      strokeDasharray="4 4"
                      dot={{ r: 4, fill: "#D97706", strokeWidth: 0 }}
                      activeDot={{ r: 5 }}
                      connectNulls={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Per-Plot Projection Breakdown Table */}
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#ECEFE9] text-[11px] font-medium text-[#576359] dark:border-[#222D24] dark:text-[#98A69A]">
                  <th className="py-2 pr-3">
                    {isEn ? "Plot & Age" : "Blok & Umur"}
                  </th>
                  <th className="px-3 py-2">
                    {isEn ? "Target Milestone Date" : "Tanggal Tonggak"}
                  </th>
                  <th className="px-3 py-2 text-right">
                    {isEn ? "Harvested" : "Terpanen"}
                  </th>
                  <th className="px-3 py-2 text-right">
                    {isEn ? "Current Rate" : "Laju Petik"}
                  </th>
                  <th className="px-3 py-2 text-right">
                    {isEn ? "Remaining" : "Sisa Waktu"}
                  </th>
                  <th className="px-3 py-2 text-right">
                    {isEn ? "Est. Final Yield" : "Proyeksi Akhir"}
                  </th>
                  <th className="py-2 pl-3 text-right">
                    {isEn ? "vs. Target" : "vs. Target"}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEFE9] dark:divide-[#222D24]">
                {visibleProjections.map((p) => {
                  const statusLabel =
                    p.status === "projecting"
                      ? isEn
                        ? "Active picking"
                        : "Sedang panen"
                      : p.status === "completed_cycle"
                      ? isEn
                        ? "Milestone reached"
                        : "Mencapai tonggak"
                      : isEn
                      ? `Starts in ${p.daysUntilHarvestStart}d`
                      : `Mulai ${p.daysUntilHarvestStart}h lagi`;

                  return (
                    <tr
                      key={p.recordId}
                      className="text-[#141A15] dark:text-[#EDF2EE]"
                    >
                      <td className="py-2.5 pr-3 align-top">
                        <div className="font-semibold">{p.blockName}</div>
                        <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[#576359] dark:text-[#98A69A]">
                          {p.varietyShortCode} · {p.currentHst} {dayUnit} ·{" "}
                          <span
                            className={
                              p.status === "projecting"
                                ? "text-[#15803D] dark:text-[#4ADE80]"
                                : p.status === "completed_cycle"
                                ? "text-[#465148] dark:text-[#B8C4BA]"
                                : "text-[#B45309] dark:text-amber-300"
                            }
                          >
                            {statusLabel}
                          </span>
                        </div>
                      </td>

                      <td className="px-3 py-2.5 align-top font-mono tabular-nums">
                        <div>{p.targetMilestoneDateFormatted}</div>
                        <div className="mt-0.5 text-[11px] text-[#576359] dark:text-[#98A69A]">
                          {p.targetMilestoneHst} {dayUnit}
                        </div>
                      </td>

                      <td className="px-3 py-2.5 text-right align-top font-mono tabular-nums">
                        {p.harvestedSoFarKg > 0 ? (
                          <>
                            <div className="font-semibold">
                              {formatKg(p.harvestedSoFarKg, language, 1)} kg
                            </div>
                            <div className="mt-0.5 text-[11px] text-[#576359] dark:text-[#98A69A]">
                              {p.logCount > 0
                                ? isEn
                                  ? `${p.logCount} logs / ${p.activeHarvestDays}d`
                                  : `${p.logCount} petik / ${p.activeHarvestDays}h`
                                : isEn
                                ? "Manual total"
                                : "Total manual"}
                            </div>
                          </>
                        ) : (
                          <span className="text-[#576359] dark:text-[#98A69A]">
                            0 kg
                          </span>
                        )}
                      </td>

                      <td className="px-3 py-2.5 text-right align-top font-mono tabular-nums">
                        {p.harvestRateKgPerDay > 0 ? (
                          <span>
                            {formatKg(p.harvestRateKgPerDay, language, 1)}{" "}
                            <span className="text-[#576359] dark:text-[#98A69A]">
                              {isEn ? "kg/d" : "kg/hr"}
                            </span>
                          </span>
                        ) : (
                          <span className="text-[#576359] dark:text-[#98A69A]">
                            —
                          </span>
                        )}
                      </td>

                      <td className="px-3 py-2.5 text-right align-top font-mono tabular-nums">
                        {p.remainingDays > 0 ? (
                          <span>
                            {p.remainingDays} {isEn ? "d" : "h"}
                          </span>
                        ) : (
                          <span className="text-[#576359] dark:text-[#98A69A]">
                            0 {isEn ? "d" : "h"}
                          </span>
                        )}
                      </td>

                      <td className="px-3 py-2.5 text-right align-top font-mono tabular-nums">
                        {p.projectedFinalKg > 0 ? (
                          <>
                            <div className="font-bold text-[#15803D] dark:text-[#4ADE80]">
                              {formatKg(p.projectedFinalKg, language, 0)} kg
                            </div>
                            {p.projectedRemainingKg > 0 && (
                              <div className="mt-0.5 text-[11px] text-[#576359] dark:text-[#98A69A]">
                                +{formatKg(p.projectedRemainingKg, language, 0)}{" "}
                                kg
                              </div>
                            )}
                          </>
                        ) : (
                          <span className="text-[11px] text-[#576359] dark:text-[#98A69A]">
                            {isEn ? "Pre-harvest" : "Pra-panen"}
                          </span>
                        )}
                      </td>

                      <td className="py-2.5 pl-3 text-right align-top font-mono tabular-nums">
                        {p.expectedHarvestKg !== null ? (
                          <>
                            <div className="text-[11px] text-[#576359] dark:text-[#98A69A]">
                              {isEn ? "Target" : "Target"}{" "}
                              {formatKg(p.expectedHarvestKg, language, 0)} kg
                            </div>
                            {p.varianceKg !== null && p.variancePct !== null ? (
                              <div
                                className={`mt-0.5 font-semibold ${
                                  p.varianceKg >= 0
                                    ? "text-[#15803D] dark:text-[#4ADE80]"
                                    : "text-[#B45309] dark:text-amber-300"
                                }`}
                              >
                                {p.varianceKg >= 0 ? "+" : ""}
                                {formatKg(p.varianceKg, language, 0)} kg (
                                {p.variancePct >= 0 ? "+" : ""}
                                {p.variancePct.toFixed(0)}%)
                              </div>
                            ) : (
                              <div className="mt-0.5 text-[11px] text-[#576359] dark:text-[#98A69A]">
                                {isEn ? "Awaiting logs" : "Belum panen"}
                              </div>
                            )}
                          </>
                        ) : (
                          <span className="text-[11px] text-[#576359] dark:text-[#98A69A]">
                            —
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
