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
import { TrendingDown, TrendingUp } from "lucide-react";
import { PEST_DISEASE_META } from "../data/pestAlerts";
import type {
  AppLanguage,
  PestDiseaseCategory,
  RegionalPestReport,
  ThemeMode,
} from "../types";

interface PestTrendChartCardProps {
  language: AppLanguage;
  theme: ThemeMode;
  reports: RegionalPestReport[];
  scopeLabel: string;
}

type ChartMode = "severity" | "disease";

interface TrendDayPoint {
  isoDate: string;
  shortLabel: string;
  fullLabel: string;
  total: number;
  severe: number;
  moderate: number;
  low: number;
  rolling7d: number;
  affectedHa: number;
  anthracnose: number;
  leaf_curl_virus: number;
  cercospora: number;
  bacterial_wilt: number;
  thrips_mites: number;
  armyworm: number;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{
    payload?: TrendDayPoint;
  }>;
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function PestTrendChartCard({
  language,
  theme,
  reports,
  scopeLabel,
}: PestTrendChartCardProps) {
  const isEn = language === "en";
  const isDark = theme === "dark";
  const [chartMode, setChartMode] = useState<ChartMode>("severity");

  const { dailySeries, stats } = useMemo(() => {
    const today = new Date();
    const baseMidnight = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate()
    );

    const byDate = new Map<string, RegionalPestReport[]>();
    for (const r of reports) {
      const existing = byDate.get(r.reportedDate) || [];
      existing.push(r);
      byDate.set(r.reportedDate, existing);
    }

    const rawPoints: TrendDayPoint[] = [];
    for (let offset = 29; offset >= 0; offset--) {
      const d = new Date(baseMidnight);
      d.setDate(d.getDate() - offset);
      const iso = toIsoDate(d);
      const dayReports = byDate.get(iso) || [];

      const severe = dayReports.filter((r) => r.severity === "severe").length;
      const moderate = dayReports.filter((r) => r.severity === "moderate").length;
      const low = dayReports.filter((r) => r.severity === "low").length;
      const affectedHa =
        Math.round(
          dayReports.reduce((sum, r) => sum + r.affectedHectares, 0) * 10
        ) / 10;

      const diseaseCount = (key: PestDiseaseCategory) =>
        dayReports.filter((r) => r.diseaseKey === key).length;

      rawPoints.push({
        isoDate: iso,
        shortLabel: d.toLocaleDateString(isEn ? "en-US" : "id-ID", {
          day: "2-digit",
          month: "short",
        }),
        fullLabel: d.toLocaleDateString(isEn ? "en-US" : "id-ID", {
          weekday: "short",
          day: "2-digit",
          month: "short",
          year: "numeric",
        }),
        total: dayReports.length,
        severe,
        moderate,
        low,
        rolling7d: 0,
        affectedHa,
        anthracnose: diseaseCount("anthracnose"),
        leaf_curl_virus: diseaseCount("leaf_curl_virus"),
        cercospora: diseaseCount("cercospora"),
        bacterial_wilt: diseaseCount("bacterial_wilt"),
        thrips_mites: diseaseCount("thrips_mites"),
        armyworm: diseaseCount("armyworm"),
      });
    }

    // Compute 7-day rolling sum of reports so farmers spot rising outbreak velocity
    for (let i = 0; i < rawPoints.length; i++) {
      let sum7 = 0;
      for (let j = Math.max(0, i - 6); j <= i; j++) {
        sum7 += rawPoints[j].total;
      }
      rawPoints[i].rolling7d = sum7;
    }

    const total30d = rawPoints.reduce((s, p) => s + p.total, 0);
    const totalHa30d =
      Math.round(rawPoints.reduce((s, p) => s + p.affectedHa, 0) * 10) / 10;
    const recent7d = rawPoints.slice(23).reduce((s, p) => s + p.total, 0);
    const prior7d = rawPoints.slice(16, 23).reduce((s, p) => s + p.total, 0);
    const delta7d = recent7d - prior7d;

    let peakPoint: TrendDayPoint | null = null;
    for (const pt of rawPoints) {
      if (!peakPoint || pt.total > peakPoint.total || (pt.total === peakPoint.total && pt.severe > peakPoint.severe)) {
        peakPoint = pt;
      }
    }

    return {
      dailySeries: rawPoints,
      stats: {
        total30d,
        totalHa30d,
        recent7d,
        prior7d,
        delta7d,
        peakPoint: peakPoint && peakPoint.total > 0 ? peakPoint : null,
      },
    };
  }, [reports, isEn]);

  const gridStroke = isDark ? "#233025" : "#ECEFE9";
  const axisColor = isDark ? "#98A69A" : "#576359";
  const lineColor = isDark ? "#FBBF24" : "#141A15";

  const renderTooltip = ({ active, payload }: CustomTooltipProps) => {
    if (!active || !payload || payload.length === 0) return null;
    const pt = payload[0]?.payload;
    if (!pt) return null;

    const diseaseEntries = (Object.keys(PEST_DISEASE_META) as PestDiseaseCategory[])
      .map((key) => ({
        key,
        count: pt[key],
        meta: PEST_DISEASE_META[key],
      }))
      .filter((entry) => entry.count > 0);

    return (
      <div className="min-w-[210px] rounded-lg border border-[#D7DDD4] bg-white p-3 text-xs shadow-md dark:border-[#2E3C30] dark:bg-[#121813]">
        <p className="font-display font-bold text-[#141A15] dark:text-[#EDF2EE]">
          {pt.fullLabel}
        </p>

        <div className="mt-1.5 flex items-center justify-between gap-4 border-b border-[#ECEFE9] pb-1.5 dark:border-[#222D24]">
          <span className="text-[#576359] dark:text-[#98A69A]">
            {isEn ? "Reports logged" : "Total laporan"}
          </span>
          <span className="font-mono font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
            {pt.total} ({pt.affectedHa} ha)
          </span>
        </div>

        {chartMode === "severity" ? (
          <div className="mt-2 space-y-1">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-[#465148] dark:text-[#B8C4BA]">
                <span className="h-2 w-2 rounded-xs bg-[#DC2626]" />
                {isEn ? "Severe" : "Berat"}
              </span>
              <span className="font-mono font-semibold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                {pt.severe}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-[#465148] dark:text-[#B8C4BA]">
                <span className="h-2 w-2 rounded-xs bg-[#D97706]" />
                {isEn ? "Moderate" : "Sedang"}
              </span>
              <span className="font-mono font-semibold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                {pt.moderate}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-[#465148] dark:text-[#B8C4BA]">
                <span className="h-2 w-2 rounded-xs bg-[#15803D]" />
                {isEn ? "Low" : "Ringan"}
              </span>
              <span className="font-mono font-semibold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                {pt.low}
              </span>
            </div>
          </div>
        ) : diseaseEntries.length > 0 ? (
          <div className="mt-2 space-y-1">
            {diseaseEntries.map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between gap-3"
              >
                <span className="inline-flex items-center gap-1.5 text-[#465148] dark:text-[#B8C4BA]">
                  <span
                    className="h-2 w-2 rounded-xs"
                    style={{ backgroundColor: item.meta.pinBg }}
                  />
                  {isEn ? item.meta.labelEn : item.meta.labelId}
                </span>
                <span className="font-mono font-semibold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                  {item.count}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-[11px] text-[#576359] dark:text-[#98A69A]">
            {isEn ? "No incidents reported on this day." : "Tidak ada laporan pada hari ini."}
          </p>
        )}

        <div className="mt-2 flex items-center justify-between gap-3 border-t border-[#ECEFE9] pt-1.5 text-[11px] text-[#576359] dark:border-[#222D24] dark:text-[#98A69A]">
          <span>{isEn ? "7-day rolling load" : "Akumulasi 7 hari"}</span>
          <span className="font-mono font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
            {pt.rolling7d}
          </span>
        </div>
      </div>
    );
  };

  return (
    <section
      aria-labelledby="pest-trend-chart-heading"
      className="rounded-xl border border-[#E2E6DF] bg-white p-5 dark:border-[#263228] dark:bg-[#151C16]"
    >
      {/* Header + Mode Switch */}
      <div className="flex flex-col gap-4 border-b border-[#ECEFE9] pb-4 dark:border-[#222D24] sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#576359] dark:text-[#98A69A]">
            {isEn
              ? `30-Day Outbreak Frequency · ${scopeLabel}`
              : `Frekuensi Laporan 30 Hari · ${scopeLabel}`}
          </p>
          <h2
            id="pest-trend-chart-heading"
            className="mt-0.5 font-display text-base font-bold text-[#141A15] dark:text-[#EDF2EE] sm:text-lg"
          >
            {isEn
              ? "Regional Pest Alert Frequency & Outbreak Velocity"
              : "Tren Frekuensi Serangan & Laju Peringatan Hama 30 Hari"}
          </h2>
          <p className="mt-1 text-xs text-[#576359] dark:text-[#98A69A]">
            {isEn
              ? "Compare daily report spikes against the 7-day rolling outbreak load line to anticipate regional spread."
              : "Bandingkan lonjakan laporan harian dengan garis akumulasi 7 hari untuk mengantisipasi sebaran wabah wilayah."}
          </p>
        </div>

        <div
          role="group"
          aria-label={isEn ? "Chart breakdown mode" : "Mode rincian grafik"}
          className="inline-flex max-w-full shrink-0 self-start overflow-x-auto rounded-lg border border-[#D7DDD4] bg-[#F8F9F7] p-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden dark:border-[#2E3C30] dark:bg-[#0F1410]"
        >
          <button
            type="button"
            onClick={() => setChartMode("severity")}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              chartMode === "severity"
                ? "bg-white text-[#141A15] shadow-xs dark:bg-[#1B231C] dark:text-[#EDF2EE]"
                : "text-[#576359] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
            }`}
          >
            {isEn ? "By Severity" : "Per Keparahan"}
          </button>
          <button
            type="button"
            onClick={() => setChartMode("disease")}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              chartMode === "disease"
                ? "bg-white text-[#141A15] shadow-xs dark:bg-[#1B231C] dark:text-[#EDF2EE]"
                : "text-[#576359] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
            }`}
          >
            {isEn ? "By Disease" : "Per Penyakit"}
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div>
          <p className="text-[11px] font-medium text-[#576359] dark:text-[#98A69A]">
            {isEn ? "30-Day Reports" : "Total Laporan 30 Hari"}
          </p>
          <p className="mt-0.5 font-mono text-xl font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
            {stats.total30d}
          </p>
        </div>

        <div>
          <p className="text-[11px] font-medium text-[#576359] dark:text-[#98A69A]">
            {isEn ? "Last 7d vs Prior 7d" : "7 Hari Terakhir vs Sebelumnya"}
          </p>
          <p
            className={`mt-0.5 inline-flex items-center gap-1 font-mono text-xl font-bold tabular-nums ${
              stats.delta7d > 0
                ? "text-[#DC2626] dark:text-red-400"
                : stats.delta7d < 0
                ? "text-[#15803D] dark:text-[#4ADE80]"
                : "text-[#141A15] dark:text-[#EDF2EE]"
            }`}
          >
            {stats.delta7d > 0 ? (
              <TrendingUp className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : stats.delta7d < 0 ? (
              <TrendingDown className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : null}
            <span>
              {stats.recent7d} ({stats.delta7d >= 0 ? `+${stats.delta7d}` : stats.delta7d})
            </span>
          </p>
        </div>

        <div>
          <p className="text-[11px] font-medium text-[#576359] dark:text-[#98A69A]">
            {isEn ? "Peak Single Day" : "Puncak Harian"}
          </p>
          <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE] sm:text-base">
            {stats.peakPoint
              ? `${stats.peakPoint.total} (${stats.peakPoint.shortLabel})`
              : "—"}
          </p>
        </div>

        <div>
          <p className="text-[11px] font-medium text-[#576359] dark:text-[#98A69A]">
            {isEn ? "Affected Area (30d)" : "Luas Terdampak (30h)"}
          </p>
          <p className="mt-0.5 font-mono text-xl font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
            {stats.totalHa30d} ha
          </p>
        </div>
      </div>

      {/* Recharts Visualization */}
      <div className="mt-5 h-[220px] w-full min-w-0 sm:h-[270px]">
        {stats.total30d === 0 ? (
          <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-[#D7DDD4] text-xs text-[#576359] dark:border-[#2E3C30] dark:text-[#98A69A]">
            {isEn
              ? "No reported pest alerts in the last 30 days for the current filter selection."
              : "Belum ada laporan peringatan hama dalam 30 hari terakhir untuk filter terpilih."}
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={dailySeries}
              margin={{ top: 8, right: 6, left: -18, bottom: 2 }}
            >
              <CartesianGrid strokeDasharray="3 4" stroke={gridStroke} vertical={false} />
              <XAxis
                dataKey="shortLabel"
                tick={{ fill: axisColor, fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: gridStroke }}
                interval="preserveStartEnd"
                minTickGap={22}
              />
              <YAxis
                yAxisId="daily"
                allowDecimals={false}
                tick={{ fill: axisColor, fontSize: 11 }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                yAxisId="rolling"
                orientation="right"
                allowDecimals={false}
                tick={{ fill: axisColor, fontSize: 11 }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                cursor={{
                  fill: isDark ? "rgba(255,255,255,0.04)" : "rgba(20,26,21,0.04)",
                }}
                content={renderTooltip}
              />

              {chartMode === "severity" ? (
                <>
                  <Bar
                    yAxisId="daily"
                    dataKey="low"
                    stackId="reports"
                    name={isEn ? "Low" : "Ringan"}
                    fill="#15803D"
                    radius={[0, 0, 0, 0]}
                    maxBarSize={18}
                  />
                  <Bar
                    yAxisId="daily"
                    dataKey="moderate"
                    stackId="reports"
                    name={isEn ? "Moderate" : "Sedang"}
                    fill="#D97706"
                    radius={[0, 0, 0, 0]}
                    maxBarSize={18}
                  />
                  <Bar
                    yAxisId="daily"
                    dataKey="severe"
                    stackId="reports"
                    name={isEn ? "Severe" : "Berat"}
                    fill="#DC2626"
                    radius={[3, 3, 0, 0]}
                    maxBarSize={18}
                  />
                </>
              ) : (
                (Object.keys(PEST_DISEASE_META) as PestDiseaseCategory[]).map(
                  (diseaseKey, idx, arr) => {
                    const meta = PEST_DISEASE_META[diseaseKey];
                    const isTop = idx === arr.length - 1;
                    return (
                      <Bar
                        key={diseaseKey}
                        yAxisId="daily"
                        dataKey={diseaseKey}
                        stackId="reports"
                        name={isEn ? meta.labelEn : meta.labelId}
                        fill={meta.pinBg}
                        radius={isTop ? [3, 3, 0, 0] : [0, 0, 0, 0]}
                        maxBarSize={18}
                      />
                    );
                  }
                )
              )}

              <Line
                yAxisId="rolling"
                type="monotone"
                dataKey="rolling7d"
                name={isEn ? "7-day rolling total" : "Akumulasi 7 hari"}
                stroke={lineColor}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4, fill: lineColor }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Inline Legend Footer */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#ECEFE9] pt-3 text-[11px] text-[#576359] dark:border-[#222D24] dark:text-[#98A69A]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          {chartMode === "severity" ? (
            <>
              <span className="inline-flex items-center gap-1.5 font-medium text-[#141A15] dark:text-[#EDF2EE]">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#DC2626]" />
                {isEn ? "Severe" : "Berat"}
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-[#141A15] dark:text-[#EDF2EE]">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#D97706]" />
                {isEn ? "Moderate" : "Sedang"}
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-[#141A15] dark:text-[#EDF2EE]">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#15803D]" />
                {isEn ? "Low" : "Ringan"}
              </span>
            </>
          ) : (
            (Object.keys(PEST_DISEASE_META) as PestDiseaseCategory[]).map((key) => {
              const meta = PEST_DISEASE_META[key];
              return (
                <span
                  key={key}
                  className="inline-flex items-center gap-1.5 font-medium text-[#141A15] dark:text-[#EDF2EE]"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-xs"
                    style={{ backgroundColor: meta.pinBg }}
                  />
                  {isEn ? meta.labelEn : meta.labelId}
                </span>
              );
            })
          )}
        </div>

        <span className="inline-flex items-center gap-1.5 font-medium text-[#141A15] dark:text-[#EDF2EE]">
          <span
            aria-hidden="true"
            className="inline-block h-0.5 w-4"
            style={{ backgroundColor: lineColor }}
          />
          {isEn
            ? "7-day rolling report total (right axis)"
            : "Akumulasi 7 hari (sumbu kanan)"}
        </span>
      </div>
    </section>
  );
}
