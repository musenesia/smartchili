import { memo, useState } from "react";
import { formatRupiah } from "../data/chiliData";
import type { AnnualPriceBand, AppLanguage, MonthlyPricePoint } from "../types";

export type PriceChartMode = "monthly" | "annual";

interface PriceChartProps {
  language: AppLanguage;
  viewMode: PriceChartMode;
  series: MonthlyPricePoint[];
  annualBands: AnnualPriceBand[];
  highlightedMonthKey: string;
  onSelectMonth?: (point: MonthlyPricePoint) => void;
}

export const PriceChart = memo(function PriceChart({
  language,
  viewMode,
  series,
  annualBands,
  highlightedMonthKey,
  onSelectMonth,
}: PriceChartProps) {
  const isEn = language === "en";
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(null);
  const [hoveredYearIdx, setHoveredYearIdx] = useState<number | null>(null);

  const width = 820;
  const height = 290;
  const padLeft = 64;
  const padRight = 24;
  const padTop = 24;
  const padBottom = 42;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const pressureLabel = (p: MonthlyPricePoint["supplyPressure"]) => {
    if (!isEn) return p;
    if (p === "Tinggi") return "High";
    if (p === "Sedang") return "Moderate";
    return "Low";
  };

  if (viewMode === "annual") {
    const annualValues = annualBands.flatMap((b) => [b.lowRp, b.avgOrMidRp, b.highRp]);
    const maxAnnual = Math.ceil(Math.max(...annualValues) / 10000) * 10000;
    const minAnnual = Math.max(
      0,
      Math.floor(Math.min(...annualValues) / 10000) * 10000 - 5000
    );
    const annualRange = Math.max(10000, maxAnnual - minAnnual);

    const xAtYear = (idx: number) =>
      padLeft +
      ((idx + 0.5) / Math.max(1, annualBands.length)) * plotW;
    const yAtAnnual = (val: number) =>
      padTop + ((maxAnnual - val) / annualRange) * plotH;

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) =>
      Math.round(minAnnual + t * annualRange)
    );

    const histBands = annualBands
      .map((b, idx) => ({ b, idx }))
      .filter(({ b }) => b.kind === "historical");
    const forecastBands = annualBands
      .map((b, idx) => ({ b, idx }))
      .filter(({ b }) => b.kind === "forecast");

    const histLinePath = histBands
      .map(
        ({ b, idx }, i) =>
          `${i === 0 ? "M" : "L"} ${xAtYear(idx).toFixed(1)} ${yAtAnnual(b.avgOrMidRp).toFixed(1)}`
      )
      .join(" ");

    const lastHist = histBands[histBands.length - 1];
    const forecastConnPoints = lastHist
      ? [lastHist, ...forecastBands]
      : forecastBands;
    const forecastLinePath = forecastConnPoints
      .map(
        ({ b, idx }, i) =>
          `${i === 0 ? "M" : "L"} ${xAtYear(idx).toFixed(1)} ${yAtAnnual(b.avgOrMidRp).toFixed(1)}`
      )
      .join(" ");

    const activeBandIdx =
      hoveredYearIdx !== null ? hoveredYearIdx : annualBands.length - 1;
    const activeBand = annualBands[activeBandIdx] || annualBands[0];

    return (
      <div className="w-full">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#576359] dark:text-[#98A69A]">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-2">
              <span className="h-3 w-3 rounded-xs border border-[#15803D]/50 bg-[#15803D]/20 dark:border-[#4ADE80]/50 dark:bg-[#4ADE80]/20" aria-hidden="true" />
              <span>{isEn ? "Historical Range & Avg" : "Rentang & Rata-Rata Historis"}</span>
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="h-3 w-3 rounded-xs border border-dashed border-[#B45309] bg-[#D97706]/20 dark:border-amber-400" aria-hidden="true" />
              <span>{isEn ? "Annual Forecast Range" : "Rentang Prakiraan Tahunan"}</span>
            </span>
          </div>
          <div className="font-mono tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
            {activeBand.label}: {formatRupiah(activeBand.lowRp)} –{" "}
            {formatRupiah(activeBand.highRp)}/kg ({isEn ? "Avg/Mid" : "Tengah"}{" "}
            {formatRupiah(activeBand.avgOrMidRp)})
          </div>
        </div>

        <div className="overflow-x-auto">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="h-auto w-full min-w-[620px]"
            role="img"
            aria-label={
              isEn
                ? "Annual historical chili price and forecast range chart"
                : "Grafik rentang harga historis tahunan dan prakiraan cabai"
            }
          >
            {yTicks.map((val) => {
              const y = yAtAnnual(val);
              return (
                <g key={val}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={width - padRight}
                    y2={y}
                    className="stroke-[#E8ECE5] dark:stroke-[#263228]"
                    strokeWidth="1"
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-[#576359] dark:fill-[#98A69A] font-mono text-[10px] tabular-nums"
                  >
                    {(val / 1000).toFixed(0)}
                    {isEn ? "k" : "rb"}
                  </text>
                </g>
              );
            })}

            {/* Historical & Forecast annual min-to-max vertical range bars */}
            {annualBands.map((band, idx) => {
              const cx = xAtYear(idx);
              const yHigh = yAtAnnual(band.highRp);
              const yLow = yAtAnnual(band.lowRp);
              const barW = 44;
              const isForecast = band.kind === "forecast";
              const isHovered = hoveredYearIdx === idx;

              return (
                <g
                  key={band.year}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredYearIdx(idx)}
                  onMouseLeave={() => setHoveredYearIdx(null)}
                >
                  <rect
                    x={cx - 48}
                    y={padTop}
                    width={96}
                    height={plotH + 24}
                    fill="transparent"
                  />
                  <rect
                    x={cx - barW / 2}
                    y={yHigh}
                    width={barW}
                    height={Math.max(4, yLow - yHigh)}
                    rx="4"
                    fill={isForecast ? "#D97706" : "#15803D"}
                    fillOpacity={isHovered ? 0.26 : 0.16}
                    stroke={isForecast ? "#D97706" : "#15803D"}
                    strokeOpacity={isHovered ? 0.9 : 0.55}
                    strokeWidth={isHovered ? "1.5" : "1"}
                    strokeDasharray={isForecast ? "4 3" : undefined}
                  />
                  <text
                    x={cx}
                    y={yHigh - 6}
                    textAnchor="middle"
                    className="fill-[#576359] dark:fill-[#98A69A] font-mono text-[10px] tabular-nums"
                  >
                    {Math.round(band.highRp / 1000)}
                    {isEn ? "k" : "rb"}
                  </text>
                  <text
                    x={cx}
                    y={yLow + 12}
                    textAnchor="middle"
                    className="fill-[#576359] dark:fill-[#98A69A] font-mono text-[10px] tabular-nums"
                  >
                    {Math.round(band.lowRp / 1000)}
                    {isEn ? "k" : "rb"}
                  </text>
                  <text
                    x={cx}
                    y={height - 12}
                    textAnchor="middle"
                    className={`font-mono text-[11px] ${
                      isForecast
                        ? "fill-[#92400E] dark:fill-amber-300 font-semibold"
                        : "fill-[#141A15] dark:fill-[#EDF2EE] font-medium"
                    }`}
                  >
                    {band.label}
                  </text>
                </g>
              );
            })}

            {/* Average / Midpoint Trend Line */}
            {histLinePath && (
              <path
                d={histLinePath}
                fill="none"
                className="stroke-[#15803D] dark:stroke-[#4ADE80]"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            {forecastLinePath && (
              <path
                d={forecastLinePath}
                fill="none"
                className="stroke-[#B45309] dark:stroke-amber-400"
                strokeWidth="2.5"
                strokeDasharray="6 4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Average / Midpoint Dots */}
            {annualBands.map((band, idx) => {
              const cx = xAtYear(idx);
              const cy = yAtAnnual(band.avgOrMidRp);
              const isForecast = band.kind === "forecast";
              const isHovered = hoveredYearIdx === idx;
              return (
                <circle
                  key={`dot-${band.year}`}
                  cx={cx}
                  cy={cy}
                  r={isHovered ? 6 : 4.5}
                  fill={isForecast ? "#D97706" : "#16A34A"}
                  className="pointer-events-none stroke-white dark:stroke-[#151C16]"
                  strokeWidth="2"
                />
              );
            })}
          </svg>
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#ECEFE9] pt-2.5 text-xs text-[#465148] dark:border-[#263228] dark:text-[#B8C4BA]">
          <span>
            <strong className="font-semibold text-[#141A15] dark:text-[#EDF2EE]">
              {activeBand.label}:
            </strong>{" "}
            {activeBand.driverNote}
          </span>
          <span className="font-mono tabular-nums text-[#465148] dark:text-[#B8C4BA]">
            {isEn ? "Typical Pressure" : "Tekanan Dominan"}:{" "}
            {pressureLabel(activeBand.dominantPressure)}
          </span>
        </div>
      </div>
    );
  }

  // Monthly 24-month view (12M Historical + 12M Annual Forecast)
  const allValues = series.flatMap((d) => [
    d.actualAvgRp ?? d.forecastMidRp,
    d.forecastLowRp,
    d.forecastHighRp,
  ]);
  const maxPrice = Math.ceil(Math.max(...allValues) / 10000) * 10000;
  const minPrice = Math.max(
    0,
    Math.floor(Math.min(...allValues) / 10000) * 10000 - 5000
  );
  const range = Math.max(10000, maxPrice - minPrice);

  const xAt = (idx: number) =>
    padLeft + (idx / Math.max(1, series.length - 1)) * plotW;
  const yAt = (val: number) =>
    padTop + ((maxPrice - val) / range) * plotH;

  const historicalPoints = series
    .map((d, idx) => ({ d, idx }))
    .filter(({ d }) => d.kind === "historical");
  const forecastPoints = series
    .map((d, idx) => ({ d, idx }))
    .filter(({ d }) => d.kind === "forecast");

  const lastHistorical = historicalPoints[historicalPoints.length - 1];
  const forecastLinePoints = lastHistorical
    ? [lastHistorical, ...forecastPoints]
    : forecastPoints;

  const historicalPath = historicalPoints
    .map(
      ({ d, idx }, i) =>
        `${i === 0 ? "M" : "L"} ${xAt(idx).toFixed(1)} ${yAt(
          d.actualAvgRp ?? d.forecastMidRp
        ).toFixed(1)}`
    )
    .join(" ");

  const forecastMidPath = forecastLinePoints
    .map(({ d, idx }, i) => {
      const val =
        d.kind === "historical"
          ? d.actualAvgRp ?? d.forecastMidRp
          : d.forecastMidRp;
      return `${i === 0 ? "M" : "L"} ${xAt(idx).toFixed(1)} ${yAt(val).toFixed(1)}`;
    })
    .join(" ");

  const bandUpper = forecastLinePoints.map(({ d, idx }) => {
    const val =
      d.kind === "historical"
        ? d.actualAvgRp ?? d.forecastMidRp
        : d.forecastHighRp;
    return `${xAt(idx).toFixed(1)} ${yAt(val).toFixed(1)}`;
  });
  const bandLower = [...forecastLinePoints].reverse().map(({ d, idx }) => {
    const val =
      d.kind === "historical"
        ? d.actualAvgRp ?? d.forecastMidRp
        : d.forecastLowRp;
    return `${xAt(idx).toFixed(1)} ${yAt(val).toFixed(1)}`;
  });
  const forecastAreaPath =
    bandUpper.length > 1
      ? `M ${bandUpper.join(" L ")} L ${bandLower.join(" L ")} Z`
      : "";

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) =>
    Math.round(minPrice + t * range)
  );

  const activeIdx =
    hoveredMonthIdx !== null
      ? hoveredMonthIdx
      : series.findIndex((s) => s.monthKey === highlightedMonthKey);
  const activePoint =
    activeIdx >= 0 ? series[activeIdx] : series[series.length - 1];

  return (
    <div className="w-full">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#576359] dark:text-[#98A69A]">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-2">
            <span className="h-0.5 w-5 bg-[#15803D] dark:bg-[#4ADE80]" aria-hidden="true" />
            <span>{isEn ? "12-Mo Historical" : "Historis 12 Bulan"}</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="h-0.5 w-5 border-t-2 border-dashed border-[#B45309] dark:border-amber-400" aria-hidden="true" />
            <span>{isEn ? "12-Mo Forecast & Range" : "Prakiraan 12 Bulan & Rentang"}</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="h-3 w-3 rounded-sm border border-[#B45309]/30 bg-[#B45309]/15 dark:border-amber-400/40 dark:bg-amber-400/20" aria-hidden="true" />
            <span>{isEn ? "Selected Harvest Window" : "Jendela Panen Dipilih"}</span>
          </span>
        </div>
        <div className="font-mono tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
          {activePoint.monthLabel}:{" "}
          {activePoint.kind === "historical"
            ? formatRupiah(activePoint.actualAvgRp ?? activePoint.forecastMidRp)
            : `${formatRupiah(activePoint.forecastLowRp)} – ${formatRupiah(
                activePoint.forecastHighRp
              )}`}
          /kg
        </div>
      </div>

      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full min-w-[620px]"
          role="img"
          aria-label={
            isEn
              ? "12-month historical chili price and 12-month annual forecast range chart"
              : "Grafik pola harga historis 12 bulan dan rentang prakiraan tahunan 12 bulan cabai"
          }
        >
          {yTicks.map((val) => {
            const y = yAt(val);
            return (
              <g key={val}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  className="stroke-[#E8ECE5] dark:stroke-[#263228]"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-[#576359] dark:fill-[#98A69A] font-mono text-[10px] tabular-nums"
                >
                  {(val / 1000).toFixed(0)}
                  {isEn ? "k" : "rb"}
                </text>
              </g>
            );
          })}

          {lastHistorical && (
            <line
              x1={xAt(lastHistorical.idx)}
              y1={padTop}
              x2={xAt(lastHistorical.idx)}
              y2={height - padBottom}
              className="stroke-[#CBD5C8] dark:stroke-[#38493B]"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
          )}

          {series.map((point, idx) => {
            if (point.monthKey !== highlightedMonthKey) return null;
            const cx = xAt(idx);
            const bandW = plotW / Math.max(1, series.length - 1);
            return (
              <rect
                key={point.monthKey}
                x={cx - bandW * 0.42}
                y={padTop}
                width={bandW * 0.84}
                height={plotH}
                rx="4"
                fill="#D97706"
                fillOpacity="0.13"
                stroke="#D97706"
                strokeOpacity="0.45"
                strokeWidth="1"
              />
            );
          })}

          {forecastAreaPath && (
            <path d={forecastAreaPath} fill="#D97706" fillOpacity="0.16" />
          )}

          <path
            d={historicalPath}
            fill="none"
            className="stroke-[#15803D] dark:stroke-[#4ADE80]"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          <path
            d={forecastMidPath}
            fill="none"
            className="stroke-[#B45309] dark:stroke-amber-400"
            strokeWidth="2.5"
            strokeDasharray="6 4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {series.map((point, idx) => {
            const val =
              point.kind === "historical"
                ? point.actualAvgRp ?? point.forecastMidRp
                : point.forecastMidRp;
            const cx = xAt(idx);
            const cy = yAt(val);
            const isHighlighted = point.monthKey === highlightedMonthKey;
            const isHovered = hoveredMonthIdx === idx;
            const isHighRisk = point.supplyPressure === "Tinggi";
            const showTick =
              idx % 3 === 0 ||
              idx === series.length - 1 ||
              isHighlighted ||
              isHovered;

            return (
              <g
                key={point.monthKey}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredMonthIdx(idx)}
                onMouseLeave={() => setHoveredMonthIdx(null)}
                onClick={() => onSelectMonth?.(point)}
              >
                <rect
                  x={cx - 14}
                  y={padTop}
                  width={28}
                  height={plotH + 24}
                  fill="transparent"
                />
                <circle
                  cx={cx}
                  cy={cy}
                  r={isHovered || isHighlighted ? 5.25 : 3.25}
                  fill={
                    isHighRisk
                      ? "#DC2626"
                      : point.kind === "historical"
                      ? "#16A34A"
                      : "#D97706"
                  }
                  className="stroke-white dark:stroke-[#151C16]"
                  strokeWidth="1.75"
                />
                {showTick && (
                  <text
                    x={cx}
                    y={height - 14}
                    textAnchor="middle"
                    className={`font-mono text-[10px] ${
                      isHighlighted
                        ? "fill-[#92400E] dark:fill-amber-300 font-semibold"
                        : "fill-[#576359] dark:fill-[#98A69A]"
                    }`}
                  >
                    {point.shortLabel}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#ECEFE9] pt-2.5 text-xs text-[#465148] dark:border-[#263228] dark:text-[#B8C4BA]">
        <span>
          <strong className="font-semibold text-[#141A15] dark:text-[#EDF2EE]">
            {activePoint.monthLabel}:
          </strong>{" "}
          {activePoint.driverNote}
        </span>
        <span className="font-mono tabular-nums text-[#465148] dark:text-[#B8C4BA]">
          {isEn ? "Supply Pressure" : "Tekanan Pasokan"}:{" "}
          {pressureLabel(activePoint.supplyPressure)}
        </span>
      </div>
    </div>
  );
});
