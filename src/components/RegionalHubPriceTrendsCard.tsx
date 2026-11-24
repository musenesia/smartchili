import { useMemo, useState } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { MapPin, TrendingUp } from "lucide-react";
import { formatRupiah, getVarietyLocalized } from "../data/chiliData";
import {
  REGIONAL_HUB_MARKET_PROFILES,
  resolveEffectiveHubId,
  type RegionalHubId,
} from "../data/regionalMarketPrices";
import { REGIONAL_CHILI_HUBS } from "../services/weatherService";
import type { AppLanguage, ChiliVarietyId, ThemeMode } from "../types";

interface RegionalHubPriceTrendsCardProps {
  language: AppLanguage;
  theme: ThemeMode;
  activeVarietyId: ChiliVarietyId;
  selectedHubId: string;
  weatherCoords?: { lat: number; lng: number } | null;
  onSelectHub: (hubId: string) => void;
  onSelectVariety: (varietyId: ChiliVarietyId) => void;
}

type HistoryTimeframe = "monthly_12m" | "annual_4y";

interface HubChartRow {
  key: string;
  shortLabel: string;
  fullLabel: string;
  cmkRp: number;
  crmRp: number;
  cmbRp: number;
  driverNote: string;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{
    payload?: HubChartRow;
  }>;
  language: AppLanguage;
  visibleVarieties: Record<ChiliVarietyId, boolean>;
}

const VARIETY_SERIES_META: Record<
  ChiliVarietyId,
  {
    code: string;
    labelId: string;
    labelEn: string;
    strokeLight: string;
    strokeDark: string;
    dotBg: string;
  }
> = {
  cmk: {
    code: "CMK",
    labelId: "Cabai Merah Keriting",
    labelEn: "Curly Red Chili",
    strokeLight: "#15803D",
    strokeDark: "#4ADE80",
    dotBg: "bg-[#15803D] dark:bg-[#4ADE80]",
  },
  crm: {
    code: "CRM",
    labelId: "Cabai Rawit Merah",
    labelEn: "Red Bird's Eye Chili",
    strokeLight: "#DC2626",
    strokeDark: "#F87171",
    dotBg: "bg-[#DC2626] dark:bg-[#F87171]",
  },
  cmb: {
    code: "CMB",
    labelId: "Cabai Merah Besar",
    labelEn: "Large Red Chili",
    strokeLight: "#D97706",
    strokeDark: "#FBBF24",
    dotBg: "bg-[#D97706] dark:bg-[#FBBF24]",
  },
};

function HubTrendTooltip({
  active,
  payload,
  language,
  visibleVarieties,
}: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0 || !payload[0]?.payload) {
    return null;
  }

  const row = payload[0].payload;
  const rows: Array<{
    id: ChiliVarietyId;
    value: number;
  }> = [
    { id: "crm", value: row.crmRp },
    { id: "cmk", value: row.cmkRp },
    { id: "cmb", value: row.cmbRp },
  ];

  return (
    <div className="max-w-[260px] rounded-lg border border-[#D7DDD4] bg-white px-3.5 py-2.5 text-xs shadow-lg dark:border-[#2E3C30] dark:bg-[#0F1410]">
      <p className="font-display font-semibold text-[#141A15] dark:text-[#EDF2EE]">
        {row.fullLabel}
      </p>
      <div className="mt-2 space-y-1 border-t border-[#ECEFE9] pt-2 font-mono text-[11px] tabular-nums dark:border-[#222D24]">
        {rows.map((item) => {
          if (!visibleVarieties[item.id]) return null;
          const meta = VARIETY_SERIES_META[item.id];
          return (
            <div
              key={item.id}
              className="flex items-center justify-between gap-4"
            >
              <span className="inline-flex items-center gap-1.5 text-[#465148] dark:text-[#B8C4BA]">
                <span
                  className={`h-2 w-2 rounded-xs ${meta.dotBg}`}
                  aria-hidden="true"
                />
                <span>{meta.code}</span>
              </span>
              <span className="font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                {formatRupiah(item.value)}/kg
              </span>
            </div>
          );
        })}
      </div>
      {row.driverNote && (
        <p className="mt-2 border-t border-[#ECEFE9] pt-1.5 text-[11px] leading-snug text-[#576359] dark:border-[#222D24] dark:text-[#98A69A]">
          {row.driverNote}
        </p>
      )}
    </div>
  );
}

export function RegionalHubPriceTrendsCard({
  language,
  theme,
  activeVarietyId,
  selectedHubId,
  weatherCoords,
  onSelectHub,
  onSelectVariety,
}: RegionalHubPriceTrendsCardProps) {
  const isEn = language === "en";
  const isDark = theme === "dark";

  const [timeframe, setTimeframe] = useState<HistoryTimeframe>("monthly_12m");
  const [visibleVarieties, setVisibleVarieties] = useState<
    Record<ChiliVarietyId, boolean>
  >({
    cmk: true,
    crm: true,
    cmb: true,
  });

  const { hubId, isNearestFromGps } = useMemo(
    () => resolveEffectiveHubId(selectedHubId, weatherCoords),
    [selectedHubId, weatherCoords]
  );

  const hubProfile = REGIONAL_HUB_MARKET_PROFILES[hubId];

  const chartData = useMemo<HubChartRow[]>(() => {
    if (timeframe === "annual_4y") {
      return hubProfile.annualHistory.map((item) => ({
        key: item.year,
        shortLabel: isEn ? item.labelEn : item.labelId,
        fullLabel: isEn ? `Annual Avg ${item.labelEn}` : `Rata-Rata ${item.labelId}`,
        cmkRp: item.cmkRp,
        crmRp: item.crmRp,
        cmbRp: item.cmbRp,
        driverNote: isEn ? item.driverNoteEn : item.driverNoteId,
      }));
    }

    return hubProfile.monthlyHistory.map((item) => ({
      key: item.monthKey,
      shortLabel: isEn ? item.shortLabelEn : item.shortLabelId,
      fullLabel: isEn ? item.monthLabelEn : item.monthLabelId,
      cmkRp: item.cmkRp,
      crmRp: item.crmRp,
      cmbRp: item.cmbRp,
      driverNote: isEn ? item.driverNoteEn : item.driverNoteId,
    }));
  }, [hubProfile, timeframe, isEn]);

  const varietyStats = useMemo(() => {
    const computeFor = (key: "cmkRp" | "crmRp" | "cmbRp") => {
      const vals = chartData.map((d) => d[key]);
      const min = Math.min(...vals);
      const max = Math.max(...vals);
      const avg = Math.round(
        vals.reduce((sum, v) => sum + v, 0) / Math.max(1, vals.length)
      );
      const latest = vals[vals.length - 1] ?? 0;
      const first = vals[0] ?? latest;
      const deltaPct = first > 0 ? ((latest - first) / first) * 100 : 0;
      return { min, max, avg, latest, deltaPct };
    };

    const statsById: Record<
      ChiliVarietyId,
      { min: number; max: number; avg: number; latest: number; deltaPct: number }
    > = {
      cmk: computeFor("cmkRp"),
      crm: computeFor("crmRp"),
      cmb: computeFor("cmbRp"),
    };

    let peakPeriod = chartData[0];
    let peakPrice = 0;
    let peakVariety: ChiliVarietyId = "crm";
    for (const row of chartData) {
      const candidates: Array<[ChiliVarietyId, number]> = [
        ["cmk", visibleVarieties.cmk ? row.cmkRp : -1],
        ["crm", visibleVarieties.crm ? row.crmRp : -1],
        ["cmb", visibleVarieties.cmb ? row.cmbRp : -1],
      ];
      for (const [vid, val] of candidates) {
        if (val > peakPrice) {
          peakPrice = val;
          peakPeriod = row;
          peakVariety = vid;
        }
      }
    }

    return { statsById, peakPeriod, peakPrice, peakVariety };
  }, [chartData, visibleVarieties]);

  const toggleVariety = (id: ChiliVarietyId) => {
    setVisibleVarieties((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      if (!next.cmk && !next.crm && !next.cmb) {
        return prev;
      }
      return next;
    });
  };

  const activeAvgRp = varietyStats.statsById[activeVarietyId].avg;
  const activeVarietyDataKey =
    activeVarietyId === "cmk"
      ? "cmkRp"
      : activeVarietyId === "crm"
      ? "crmRp"
      : "cmbRp";

  const axisColor = isDark ? "#98A69A" : "#576359";
  const gridColor = isDark ? "rgba(152,166,154,0.16)" : "rgba(87,99,89,0.14)";
  const activeStroke = isDark
    ? VARIETY_SERIES_META[activeVarietyId].strokeDark
    : VARIETY_SERIES_META[activeVarietyId].strokeLight;

  return (
    <section
      aria-labelledby="regional-hub-price-trends-heading"
      className="rounded-xl border border-[#E2E6DF] bg-white p-5 dark:border-[#263228] dark:bg-[#151C16] sm:p-6"
    >
      {/* Header & Controls */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <TrendingUp
              className="h-4 w-4 shrink-0 text-[#15803D] dark:text-[#4ADE80]"
              aria-hidden="true"
            />
            <h2
              id="regional-hub-price-trends-heading"
              className="font-display text-base font-semibold text-[#141A15] dark:text-[#EDF2EE]"
            >
              {isEn
                ? "Historical Market Price Trends by Regional Hub"
                : "Tren Harga Pasar Historis per Sentra Wilayah"}
            </h2>
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#576359] dark:text-[#98A69A]">
            <span className="inline-flex items-center gap-1 font-medium text-[#141A15] dark:text-[#EDF2EE]">
              <MapPin className="h-3.5 w-3.5 text-[#15803D] dark:text-[#4ADE80]" aria-hidden="true" />
              <span>{isEn ? hubProfile.hubNameEn : hubProfile.hubNameId}</span>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {isEn ? hubProfile.wholesaleMarketEn : hubProfile.wholesaleMarketId}
            </span>
            {isNearestFromGps && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  {isEn ? "Matched to nearest GPS hub" : "Cocok dengan sentra terdekat GPS"}
                </span>
              </>
            )}
          </div>

          <p className="mt-1.5 max-w-3xl text-xs leading-relaxed text-[#465148] dark:text-[#B8C4BA]">
            {isEn ? hubProfile.seasonalNoteEn : hubProfile.seasonalNoteId}
          </p>
        </div>

        {/* Hub & Horizon Controls */}
        <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center lg:w-auto lg:shrink-0">
          <label className="inline-flex w-full min-w-0 items-center sm:w-auto">
            <span className="sr-only">
              {isEn ? "Select regional hub" : "Pilih sentra wilayah"}
            </span>
            <select
              value={hubId}
              onChange={(e) => onSelectHub(e.target.value as RegionalHubId)}
              aria-label={isEn ? "Selected regional hub" : "Sentra wilayah dipilih"}
              className="min-h-[38px] w-full max-w-full rounded-lg border border-[#D7DDD4] bg-white px-3 py-1.5 text-xs font-semibold text-[#141A15] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE] dark:focus:border-[#4ADE80] sm:w-auto"
            >
              {REGIONAL_CHILI_HUBS.map((hub) => (
                <option key={hub.id} value={hub.id}>
                  {isEn ? hub.labelEn : hub.labelId}
                </option>
              ))}
            </select>
          </label>

          <div
            role="tablist"
            aria-label={isEn ? "Historical price period" : "Periode harga historis"}
            className="inline-flex w-full max-w-full items-center gap-1 overflow-x-auto rounded-lg border border-[#E2E6DF] bg-[#F2F4F0] p-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden dark:border-[#263228] dark:bg-[#0F1410] sm:w-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={timeframe === "monthly_12m"}
              onClick={() => setTimeframe("monthly_12m")}
              className={`min-h-[34px] flex-1 rounded-md px-3 py-1 text-center text-xs font-semibold transition-colors whitespace-nowrap shrink-0 sm:min-h-[32px] sm:flex-initial ${
                timeframe === "monthly_12m"
                  ? "bg-white text-[#15803D] shadow-xs dark:bg-[#182019] dark:text-[#4ADE80]"
                  : "text-[#576359] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
              }`}
            >
              {isEn ? "12 Months (2025–2026)" : "12 Bulan (2025–2026)"}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={timeframe === "annual_4y"}
              onClick={() => setTimeframe("annual_4y")}
              className={`min-h-[34px] flex-1 rounded-md px-3 py-1 text-center text-xs font-semibold transition-colors whitespace-nowrap shrink-0 sm:min-h-[32px] sm:flex-initial ${
                timeframe === "annual_4y"
                  ? "bg-white text-[#15803D] shadow-xs dark:bg-[#182019] dark:text-[#4ADE80]"
                  : "text-[#576359] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
              }`}
            >
              {isEn ? "Annual (2023–2026)" : "Tahunan (2023–2026)"}
            </button>
          </div>
        </div>
      </div>

      {/* 4-column Hub Summary KPI Strip */}
      <div className="mt-4 grid grid-cols-2 gap-4 border-y border-[#ECEFE9] py-4 sm:grid-cols-4 dark:border-[#222D24]">
        {(["cmk", "crm", "cmb"] as ChiliVarietyId[]).map((vid) => {
          const st = varietyStats.statsById[vid];
          const meta = VARIETY_SERIES_META[vid];
          const isFocused = vid === activeVarietyId;
          return (
            <div key={vid}>
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#576359] dark:text-[#98A69A]">
                <span className={`h-2 w-2 rounded-xs ${meta.dotBg}`} aria-hidden="true" />
                <span>
                  {meta.code} · {isEn ? meta.labelEn : meta.labelId}
                </span>
              </div>
              <p
                className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                  isFocused
                    ? "text-[#15803D] dark:text-[#4ADE80]"
                    : "text-[#141A15] dark:text-[#EDF2EE]"
                }`}
              >
                {formatRupiah(st.avg)}
                <span className="text-xs font-normal text-[#576359] dark:text-[#98A69A]">
                  /kg
                </span>
              </p>
              <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#576359] dark:text-[#98A69A]">
                {formatRupiah(st.min)} – {formatRupiah(st.max)}
              </p>
            </div>
          );
        })}

        <div>
          <p className="text-[11px] font-medium text-[#576359] dark:text-[#98A69A]">
            {isEn ? "Hub Period Peak" : "Puncak Harga Sentra"}
          </p>
          <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#B45309] dark:text-amber-300">
            {formatRupiah(varietyStats.peakPrice)}
            <span className="text-xs font-normal text-[#576359] dark:text-[#98A69A]">
              /kg
            </span>
          </p>
          <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#576359] dark:text-[#98A69A]">
            {VARIETY_SERIES_META[varietyStats.peakVariety].code} ·{" "}
            {varietyStats.peakPeriod?.shortLabel ?? "—"}
          </p>
        </div>
      </div>

      {/* Variety Series Visibility Controls */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-[#576359] dark:text-[#98A69A]">
            {isEn ? "Plot varieties:" : "Tampilkan varietas:"}
          </span>
          {(["cmk", "crm", "cmb"] as ChiliVarietyId[]).map((vid) => {
            const meta = VARIETY_SERIES_META[vid];
            const active = visibleVarieties[vid];
            return (
              <button
                key={vid}
                type="button"
                aria-pressed={active}
                onClick={() => toggleVariety(vid)}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? "border-[#15803D]/50 bg-[#F0FDF4] text-[#141A15] dark:border-[#4ADE80]/50 dark:bg-[#1B291E] dark:text-[#EDF2EE]"
                    : "border-[#E2E6DF] bg-[#F8F9F7] text-[#576359] opacity-65 hover:opacity-100 dark:border-[#263228] dark:bg-[#182019] dark:text-[#98A69A]"
                }`}
              >
                <span className={`h-2.5 w-2.5 rounded-xs ${meta.dotBg}`} aria-hidden="true" />
                <span>{meta.code}</span>
              </button>
            );
          })}
        </div>

        <p className="font-mono text-[11px] tabular-nums text-[#576359] dark:text-[#98A69A]">
          {isEn
            ? `Dashed line: ${VARIETY_SERIES_META[activeVarietyId].code} period avg (${formatRupiah(activeAvgRp)}/kg)`
            : `Garis putus: rata-rata ${VARIETY_SERIES_META[activeVarietyId].code} (${formatRupiah(activeAvgRp)}/kg)`}
        </p>
      </div>

      {/* Recharts Historical Trend Chart */}
      <div className="mt-3 h-[240px] w-full min-w-0 sm:h-[290px]">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={chartData}
            margin={{ top: 12, right: 10, left: 0, bottom: 4 }}
          >
            <defs>
              <linearGradient id="hubFocusAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={activeStroke} stopOpacity={0.18} />
                <stop offset="95%" stopColor={activeStroke} stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="shortLabel"
              tick={{ fill: axisColor, fontSize: 11 }}
              axisLine={{ stroke: gridColor }}
              tickLine={false}
              interval="preserveStartEnd"
              minTickGap={18}
            />
            <YAxis
              tick={{ fill: axisColor, fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={52}
              tickFormatter={(val: number) =>
                `${Math.round(val / 1000)}${isEn ? "k" : "rb"}`
              }
              domain={[15000, "auto"]}
            />
            <Tooltip
              cursor={{ stroke: axisColor, strokeOpacity: 0.35, strokeDasharray: "3 3" }}
              content={
                <HubTrendTooltip
                  language={language}
                  visibleVarieties={visibleVarieties}
                />
              }
            />
            <ReferenceLine
              y={activeAvgRp}
              stroke={activeStroke}
              strokeDasharray="4 4"
              strokeOpacity={0.65}
            />

            {visibleVarieties[activeVarietyId] && (
              <Area
                type="monotone"
                dataKey={activeVarietyDataKey}
                fill="url(#hubFocusAreaGrad)"
                stroke="none"
                isAnimationActive={false}
              />
            )}

            {visibleVarieties.crm && (
              <Line
                type="monotone"
                dataKey="crmRp"
                name="CRM"
                stroke={
                  isDark
                    ? VARIETY_SERIES_META.crm.strokeDark
                    : VARIETY_SERIES_META.crm.strokeLight
                }
                strokeWidth={activeVarietyId === "crm" ? 3 : 2}
                dot={{ r: activeVarietyId === "crm" ? 4 : 3, strokeWidth: 0 }}
                activeDot={{ r: 6 }}
              />
            )}
            {visibleVarieties.cmk && (
              <Line
                type="monotone"
                dataKey="cmkRp"
                name="CMK"
                stroke={
                  isDark
                    ? VARIETY_SERIES_META.cmk.strokeDark
                    : VARIETY_SERIES_META.cmk.strokeLight
                }
                strokeWidth={activeVarietyId === "cmk" ? 3 : 2}
                dot={{ r: activeVarietyId === "cmk" ? 4 : 3, strokeWidth: 0 }}
                activeDot={{ r: 6 }}
              />
            )}
            {visibleVarieties.cmb && (
              <Line
                type="monotone"
                dataKey="cmbRp"
                name="CMB"
                stroke={
                  isDark
                    ? VARIETY_SERIES_META.cmb.strokeDark
                    : VARIETY_SERIES_META.cmb.strokeLight
                }
                strokeWidth={activeVarietyId === "cmb" ? 3 : 2}
                dot={{ r: activeVarietyId === "cmb" ? 4 : 3, strokeWidth: 0 }}
                activeDot={{ r: 6 }}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Per-Variety Hub Spread Comparison Table */}
      <div className="mt-4 overflow-x-auto border-t border-[#ECEFE9] pt-4 dark:border-[#222D24]">
        <table className="w-full min-w-[620px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#ECEFE9] text-[11px] font-medium text-[#576359] dark:border-[#222D24] dark:text-[#98A69A]">
              <th className="py-2 pr-3">{isEn ? "Chili Variety" : "Varietas Cabai"}</th>
              <th className="px-3 py-2 text-right">{isEn ? "Period Low" : "Terendah"}</th>
              <th className="px-3 py-2 text-right">{isEn ? "Period Avg" : "Rata-Rata"}</th>
              <th className="px-3 py-2 text-right">{isEn ? "Period Peak" : "Puncak"}</th>
              <th className="px-3 py-2 text-right">
                {timeframe === "monthly_12m"
                  ? isEn
                    ? "Latest (Nov 26)"
                    : "Terakhir (Nov 26)"
                  : isEn
                  ? "Latest (2026)"
                  : "Terakhir (2026)"}
              </th>
              <th className="py-2 pl-3 text-right">{isEn ? "Advisor Focus" : "Fokus Penasihat"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#ECEFE9] dark:divide-[#222D24]">
            {(["cmk", "crm", "cmb"] as ChiliVarietyId[]).map((vid) => {
              const st = varietyStats.statsById[vid];
              const meta = VARIETY_SERIES_META[vid];
              const vProfile = getVarietyLocalized(vid, language);
              const isSelected = vid === activeVarietyId;
              return (
                <tr
                  key={vid}
                  className={
                    isSelected
                      ? "bg-[#F0FDF4]/60 dark:bg-emerald-950/20"
                      : undefined
                  }
                >
                  <td className="py-2.5 pr-3">
                    <div className="flex items-center gap-2 font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                      <span className={`h-2.5 w-2.5 rounded-xs ${meta.dotBg}`} aria-hidden="true" />
                      <span>{vProfile.name}</span>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#465148] dark:text-[#B8C4BA]">
                    {formatRupiah(st.min)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                    {formatRupiah(st.avg)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#B45309] dark:text-amber-300">
                    {formatRupiah(st.max)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-[#15803D] dark:text-[#4ADE80]">
                    {formatRupiah(st.latest)}
                  </td>
                  <td className="py-2.5 pl-3 text-right">
                    <button
                      type="button"
                      onClick={() => onSelectVariety(vid)}
                      className={`min-h-[30px] rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        isSelected
                          ? "border-[#15803D] bg-[#15803D] text-white dark:border-[#4ADE80] dark:bg-[#149343]"
                          : "border-[#D7DDD4] bg-white text-[#141A15] hover:border-[#15803D] hover:text-[#15803D] dark:border-[#2E3C30] dark:bg-[#0E120E] dark:text-[#EDF2EE] dark:hover:border-[#4ADE80] dark:hover:text-[#4ADE80]"
                      }`}
                    >
                      {isSelected
                        ? isEn
                          ? "Active"
                          : "Aktif"
                        : isEn
                        ? "Analyze"
                        : "Analisis"}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
