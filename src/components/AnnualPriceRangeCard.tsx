import { formatRupiah, getVarietyLocalized } from "../data/chiliData";
import type { AppLanguage, ChiliVarietyId } from "../types";

interface AnnualPriceRangeCardProps {
  language: AppLanguage;
  activeVarietyId: ChiliVarietyId;
  onSelectVariety: (id: ChiliVarietyId) => void;
}

export function AnnualPriceRangeCard({
  language,
  activeVarietyId,
  onSelectVariety,
}: AnnualPriceRangeCardProps) {
  const isEn = language === "en";
  const profile = getVarietyLocalized(activeVarietyId, language);

  const allMin = Math.min(...profile.annualBands.map((b) => b.lowRp));
  const allMax = Math.max(...profile.annualBands.map((b) => b.highRp));
  const scaleMin = Math.max(0, Math.floor(allMin / 5000) * 5000 - 5000);
  const scaleMax = Math.ceil(allMax / 5000) * 5000 + 5000;
  const span = Math.max(10000, scaleMax - scaleMin);

  const histBands = profile.annualBands.filter((b) => b.kind === "historical");
  const forecastBand = profile.annualBands.find((b) => b.kind === "forecast");
  const histMin = Math.min(...histBands.map((b) => b.lowRp));
  const histMax = Math.max(...histBands.map((b) => b.highRp));
  const histAvg = Math.round(
    histBands.reduce((acc, b) => acc + b.avgOrMidRp, 0) / Math.max(1, histBands.length)
  );

  const varieties: ChiliVarietyId[] = ["cmk", "crm", "cmb"];

  return (
    <div className="rounded-xl border border-[#E2E6DF] bg-white p-5 dark:border-[#263228] dark:bg-[#151C16] sm:p-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h2 className="font-display text-base font-semibold text-[#141A15] dark:text-[#EDF2EE]">
            {isEn
              ? `Annual Historical Price & 2027 Forecast Range (${profile.shortCode})`
              : `Ringkasan Harga Historis Tahunan & Rentang Prakiraan 2027 (${profile.shortCode})`}
          </h2>
          <p className="mt-1 text-xs text-[#576359] dark:text-[#98A69A]">
            {isEn
              ? "Year-by-year farm-gate low, annual average/midpoint, and seasonal peak across 2023–2027 to help evaluate multi-year price volatility."
              : "Perbandingan harga terendah tahunan, rata-rata/titik tengah, dan puncak musiman 2023–2027 untuk membaca rentang fluktuasi tahunan."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div>
            <span className="text-[#576359] dark:text-[#98A69A]">
              {isEn ? "2023–2026 Historical:" : "Historis 2023–2026:"}
            </span>{" "}
            <span className="font-mono font-semibold tabular-nums text-[#15803D] dark:text-[#4ADE80]">
              {formatRupiah(histMin)} – {formatRupiah(histMax)}
            </span>{" "}
            <span className="font-mono text-[#576359] dark:text-[#98A69A] tabular-nums">
              ({isEn ? "Avg" : "Rata-rata"} {formatRupiah(histAvg)})
            </span>
          </div>
          {forecastBand && (
            <div>
              <span className="text-[#576359] dark:text-[#98A69A]">
                {isEn ? "2027 Forecast:" : "Prakiraan 2027:"}
              </span>{" "}
              <span className="font-mono font-semibold tabular-nums text-[#B45309] dark:text-amber-300">
                {formatRupiah(forecastBand.lowRp)} – {formatRupiah(forecastBand.highRp)}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Annual Range Rows */}
      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[700px] text-left text-xs">
          <thead>
            <tr className="border-b border-[#E2E6DF] text-[#576359] dark:border-[#263228] dark:text-[#98A69A]">
              <th className="py-2 pr-4 font-medium">{isEn ? "Year" : "Tahun"}</th>
              <th className="py-2 pr-4 font-medium text-right">
                {isEn ? "Annual Floor" : "Terendah"}
              </th>
              <th className="py-2 pr-4 font-medium w-[220px]">
                {isEn ? "Annual Price Range Band" : "Pita Rentang Harga Tahunan"}
              </th>
              <th className="py-2 pr-4 font-medium text-right">
                {isEn ? "Avg / Mid" : "Rata-Rata / Tengah"}
              </th>
              <th className="py-2 pr-4 font-medium text-right">
                {isEn ? "Annual Peak" : "Puncak"}
              </th>
              <th className="py-2 font-medium">{isEn ? "Primary Driver" : "Pemicu Utama"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#ECEFE9] dark:divide-[#222D24]">
            {profile.annualBands.map((band) => {
              const leftPct = ((band.lowRp - scaleMin) / span) * 100;
              const widthPct = ((band.highRp - band.lowRp) / span) * 100;
              const midPct = ((band.avgOrMidRp - scaleMin) / span) * 100;
              const isForecast = band.kind === "forecast";

              return (
                <tr
                  key={band.year}
                  className={
                    isForecast
                      ? "bg-[#FFFBEB]/60 dark:bg-amber-950/20"
                      : undefined
                  }
                >
                  <td className="py-3 pr-4 font-mono font-semibold text-[#141A15] dark:text-[#EDF2EE] whitespace-nowrap">
                    {band.label}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums text-[#465148] dark:text-[#B8C4BA] whitespace-nowrap">
                    {formatRupiah(band.lowRp)}
                  </td>
                  <td className="py-3 pr-4">
                    <div className="relative h-4 w-full rounded bg-[#F2F4F0] dark:bg-[#1B241C]">
                      <div
                        className={`absolute top-1 bottom-1 rounded ${
                          isForecast
                            ? "border border-dashed border-[#B45309] bg-[#D97706]/30 dark:border-amber-400 dark:bg-amber-400/25"
                            : "bg-[#15803D]/25 dark:bg-[#4ADE80]/30"
                        }`}
                        style={{
                          left: `${Math.max(0, leftPct)}%`,
                          width: `${Math.max(4, widthPct)}%`,
                        }}
                      />
                      <div
                        title={`${band.label}: ${formatRupiah(band.avgOrMidRp)}/kg`}
                        className={`absolute top-0.5 bottom-0.5 w-1 rounded-xs ${
                          isForecast
                            ? "bg-[#B45309] dark:bg-amber-300"
                            : "bg-[#15803D] dark:bg-[#4ADE80]"
                        }`}
                        style={{
                          left: `${Math.min(98, Math.max(1, midPct))}%`,
                        }}
                      />
                    </div>
                  </td>
                  <td
                    className={`py-3 pr-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                      isForecast
                        ? "text-[#B45309] dark:text-amber-300"
                        : "text-[#15803D] dark:text-[#4ADE80]"
                    }`}
                  >
                    {formatRupiah(band.avgOrMidRp)}
                  </td>
                  <td className="py-3 pr-4 text-right font-mono tabular-nums text-[#141A15] dark:text-[#EDF2EE] whitespace-nowrap">
                    {formatRupiah(band.highRp)}
                  </td>
                  <td className="py-3 text-[#465148] dark:text-[#B8C4BA]">
                    {band.driverNote}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* 3-Variety 2027 Annual Forecast Comparison */}
      <div className="mt-5 border-t border-[#ECEFE9] pt-4 dark:border-[#222D24]">
        <p className="text-xs font-semibold text-[#141A15] dark:text-[#EDF2EE]">
          {isEn
            ? "2027 Annual Forecast Range Across All 3 Chili Types"
            : "Perbandingan Rentang Prakiraan Tahunan 2027 Ketiga Jenis Cabai"}
        </p>
        <div className="mt-2.5 grid grid-cols-1 gap-3 md:grid-cols-3">
          {varieties.map((id) => {
            const v = getVarietyLocalized(id, language);
            const f2027 = v.annualBands.find((b) => b.year === "2027");
            if (!f2027) return null;
            const isActive = id === activeVarietyId;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectVariety(id)}
                className={`rounded-lg border p-3 text-left transition-colors ${
                  isActive
                    ? "border-[#15803D] bg-[#F0FDF4] dark:border-[#4ADE80] dark:bg-[#0D1E17]"
                    : "border-[#E2E6DF] bg-[#F8F9F7] hover:border-[#9BA59C] dark:border-[#263228] dark:bg-[#182019] dark:hover:border-[#3E5041]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-xs font-bold text-[#141A15] dark:text-[#EDF2EE]">
                    {v.name}
                  </span>
                  <span className="font-mono text-[11px] font-semibold tabular-nums text-[#B45309] dark:text-amber-300">
                    {isEn ? "Mid" : "Tengah"} {formatRupiah(f2027.avgOrMidRp)}
                  </span>
                </div>
                <p className="mt-1 font-mono text-xs tabular-nums text-[#465148] dark:text-[#B8C4BA]">
                  {isEn ? "Annual range:" : "Rentang tahunan:"}{" "}
                  {formatRupiah(f2027.lowRp)} – {formatRupiah(f2027.highRp)}/kg
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
