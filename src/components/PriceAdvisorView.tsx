import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Cloud,
  Cpu,
  Info,
  Loader2,
  Lock,
  Send,
  TrendingUp,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import {
  formatRupiah,
  getSampleMarketQuestions,
  getVarietyLocalized,
} from "../data/chiliData";
import { askMarketAdvisor, isDeepMarketQuestion } from "../services/hybridAi";
import type {
  AppLanguage,
  ChiliVarietyId,
  InferenceLogEntry,
  MarketQaItem,
  ThemeMode,
} from "../types";
import { AnnualPriceRangeCard } from "./AnnualPriceRangeCard";
import { PriceChart, type PriceChartMode } from "./PriceChart";
import { RegionalHubPriceTrendsCard } from "./RegionalHubPriceTrendsCard";

interface PriceAdvisorViewProps {
  language: AppLanguage;
  theme?: ThemeMode;
  isOffline: boolean;
  selectedHubId?: string;
  weatherCoords?: { lat: number; lng: number } | null;
  onSelectHub?: (hubId: string) => void;
  qaHistory: MarketQaItem[];
  onSaveQa: (item: MarketQaItem) => void;
  onLogInference: (entry: InferenceLogEntry) => void;
  onAddPlantingFromPlan?: (varietyId: ChiliVarietyId, offsetWeeks: number, targetLabel: string) => void;
}

const STAGGER_OPTIONS = [
  { offsetWeeks: 0, labelId: "Tanam Minggu Ini", labelEn: "Plant This Week", targetMonthKey: "2027-02" },
  { offsetWeeks: 3, labelId: "Tunda +3 Minggu", labelEn: "Delay +3 Weeks", targetMonthKey: "2027-03" },
  { offsetWeeks: 6, labelId: "Tunda +6 Minggu", labelEn: "Delay +6 Weeks", targetMonthKey: "2027-04" },
  { offsetWeeks: 9, labelId: "Tunda +9 Minggu", labelEn: "Delay +9 Weeks", targetMonthKey: "2027-05" },
] as const;

export function PriceAdvisorView({
  language,
  theme = "dark",
  isOffline,
  selectedHubId = "",
  weatherCoords = null,
  onSelectHub,
  qaHistory,
  onSaveQa,
  onLogInference,
  onAddPlantingFromPlan,
}: PriceAdvisorViewProps) {
  const isEn = language === "en";
  const { can } = useAuth();
  const canSavePlantingPlan = can("plantings:write");
  const canAskMarketAi = can("market:ask_cloud");
  const [varietyId, setVarietyId] = useState<ChiliVarietyId>("cmk");
  const [staggerIdx, setStaggerIdx] = useState<number>(0);
  const [question, setQuestion] = useState<string>("");
  const [loadingQa, setLoadingQa] = useState(false);
  const [qaError, setQaError] = useState<string | null>(null);
  const [planSavedNotice, setPlanSavedNotice] = useState(false);
  const [chartMode, setChartMode] = useState<PriceChartMode>("monthly");
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const profile = getVarietyLocalized(varietyId, language);
  const sampleQuestions = getSampleMarketQuestions(language);
  const staggerChoice = STAGGER_OPTIONS[staggerIdx];
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(staggerChoice.targetMonthKey);

  const forecastSeries = profile.series.filter((p) => p.kind === "forecast");
  const activeHarvestPoint =
    forecastSeries.find((p) => p.monthKey === selectedMonthKey) || forecastSeries[2];

  const handleSelectStagger = (idx: number) => {
    setStaggerIdx(idx);
    setSelectedMonthKey(STAGGER_OPTIONS[idx].targetMonthKey);
  };

  const handleAsk = async (customQuestion?: string) => {
    if (!canAskMarketAi) return;
    const qText = (customQuestion ?? question).trim();
    if (!qText) return;
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setLoadingQa(true);
    setQaError(null);

    try {
      const output = await askMarketAdvisor({
        question: qText,
        activeVarietyId: varietyId,
        harvestMonthKey: activeHarvestPoint.monthKey,
        isOffline,
        language,
        signal: controller.signal,
      });

      const item: MarketQaItem = {
        id: `qa-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString(isEn ? "en-US" : "id-ID", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        question: qText,
        engine: output.engine,
        offlineAtTime: isOffline,
        routeReason: output.routeReason,
        latencyMs: output.latencyMs,
        response: output.response,
      };
      onSaveQa(item);
      onLogInference({
        id: `log-${Date.now()}`,
        timestamp: item.timestamp,
        feature: "Penasihat Harga",
        engine: output.engine,
        servedOnDevice: output.servedOnDevice,
        offlineAtTime: isOffline,
        latencyMs: output.latencyMs,
        summary: qText.slice(0, 56),
      });
      if (!customQuestion) setQuestion("");
    } catch (err) {
      setQaError(
        err instanceof Error
          ? err.message
          : isEn
          ? "Failed to answer market question."
          : "Gagal memproses pertanyaan harga."
      );
    } finally {
      setLoadingQa(false);
    }
  };

  const pressureText =
    activeHarvestPoint.supplyPressure === "Tinggi"
      ? isEn ? "High" : "Tinggi"
      : activeHarvestPoint.supplyPressure === "Sedang"
      ? isEn ? "Moderate" : "Sedang"
      : isEn ? "Low" : "Rendah";

  const oversupplyVisual =
    activeHarvestPoint.supplyPressure === "Tinggi"
      ? {
          title: isEn
            ? "High Oversupply-Risk Warning"
            : "Peringatan Risiko Kelebihan Pasokan Tinggi",
          desc: isEn
            ? "Many producing centers risk harvesting at once in this month. Consider staggered planting or pre-arranged processor buyers so you are not forced to sell into a glut."
            : "Banyak sentra berpotensi panen bersamaan pada bulan ini. Pertimbangkan menanam bertahap atau menyiapkan serapan pasar olahan agar tidak menjual saat harga jatuh.",
          boxClass: "border-[#FECACA] bg-[#FEF2F2] dark:border-red-800/60 dark:bg-red-950/35",
          textClass: "text-[#B91C1C] dark:text-red-300",
          Icon: AlertTriangle,
        }
      : activeHarvestPoint.supplyPressure === "Sedang"
      ? {
          title: isEn ? "Moderate Oversupply Risk" : "Risiko Kelebihan Pasokan Sedang",
          desc: isEn
            ? "Market supply looks balanced yet sensitive to neighboring peak harvests. Splitting planting across two staggered waves is still advised."
            : "Pasokan pasar diperkirakan berimbang namun tetap peka terhadap panen raya daerah tetangga. Pembagian jadwal tanam dua tahap tetap disarankan.",
          boxClass: "border-[#FDE68A] bg-[#FFFBEB] dark:border-amber-800/60 dark:bg-amber-950/35",
          textClass: "text-[#B45309] dark:text-amber-300",
          Icon: CalendarClock,
        }
      : {
          title: isEn ? "Low Oversupply Risk" : "Risiko Kelebihan Pasokan Rendah",
          desc: isEn
            ? "Demand tends to stay healthy relative to supply. Keep monitoring rainy-weather anthracnose risk during this period."
            : "Permintaan cenderung seimbang atau menguat terhadap pasokan. Tetap perhatikan risiko hujan dan serangan patek di periode ini.",
          boxClass: "border-[#BBF7D0] bg-[#F0FDF4] dark:border-emerald-800/60 dark:bg-emerald-950/35",
          textClass: "text-[#15803D] dark:text-emerald-300",
          Icon: CheckCircle2,
        };

  const RiskIcon = oversupplyVisual.Icon;
  const queryWillRouteCloud = !isOffline && isDeepMarketQuestion(question);

  return (
    <section aria-labelledby="penasihat-harga-heading" className="space-y-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1
            id="penasihat-harga-heading"
            className="font-display text-2xl font-bold tracking-tight text-[#141A15] dark:text-[#EDF2EE] sm:text-3xl"
            style={{ textWrap: "balance" }}
          >
            {isEn ? "Chili Price & Planting Timing Advisor" : "Penasihat Harga & Waktu Tanam Cabai"}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#465148] dark:text-[#B8C4BA] sm:text-base">
            {isEn
              ? "12-month & annual (2023–2027) historical price patterns, harvest-window forecast ranges, and oversupply-risk warnings to help farmers stagger planting."
              : "Pola harga historis 12 bulan & tahunan (2023–2027), rentang prakiraan panen, dan peringatan risiko kelebihan pasokan untuk membantu petani mengatur jadwal tanam secara bertahap."}
          </p>
        </div>

        <div
          role="group"
          aria-label={isEn ? "Select chili type" : "Pilih jenis cabai"}
          className="flex w-full flex-wrap gap-1 rounded-xl border border-[#D7DDD4] bg-[#F2F4F0] p-1 dark:border-[#2E3C30] dark:bg-[#161E17] lg:inline-flex lg:w-auto"
        >
          {(["cmk", "crm", "cmb"] as ChiliVarietyId[]).map((id) => {
            const v = getVarietyLocalized(id, language);
            const active = varietyId === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setVarietyId(id)}
                className={`min-h-[40px] flex-1 rounded-lg px-3 py-1.5 text-center text-xs font-semibold transition-colors whitespace-nowrap sm:min-h-[38px] lg:flex-initial lg:px-3.5 ${
                  active
                    ? "bg-white text-[#141A15] shadow-xs dark:bg-[#202B22] dark:text-[#EDF2EE]"
                    : "text-[#465148] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
                }`}
              >
                {v.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Decision Support Framing Banner */}
      <div className="flex items-start gap-3 rounded-xl border border-[#E2E6DF] bg-white px-5 py-3.5 text-xs leading-relaxed text-[#465148] dark:border-[#263228] dark:bg-[#151C16] dark:text-[#B8C4BA] sm:text-sm">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D] dark:text-[#4ADE80]" aria-hidden="true" />
        <p>
          <strong className="font-semibold text-[#141A15] dark:text-[#EDF2EE]">
            {isEn ? "Decision Support, Not a Command:" : "Dukungan Keputusan, Bukan Perintah:"}
          </strong>{" "}
          {isEn
            ? "Figures below show seasonal forecast ranges for discussion with your farmer group. Final planting timing always depends on your water, capital, and labor availability."
            : "Angka di bawah adalah rentang prakiraan musiman untuk bahan pertimbangan bersama kelompok tani. Keputusan waktu tanam tetap menyesuaikan ketersediaan air, modal, dan tenaga kebun Bapak/Ibu."}
        </p>
      </div>

      {/* 4-column summary strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#E2E6DF] bg-white p-4 dark:border-[#263228] dark:bg-[#151C16]">
          <p className="text-xs text-[#576359] dark:text-[#98A69A]">
            {isEn ? "Current Reference Price" : "Harga Acuan Saat Ini"}
          </p>
          <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
            {formatRupiah(profile.currentSpotPriceRp)}
            <span className="text-xs font-normal text-[#576359] dark:text-[#98A69A]">/kg</span>
          </p>
          <p className="mt-1 text-xs text-[#576359] dark:text-[#98A69A]">
            {isEn ? "Centers:" : "Sentra:"} {profile.keySentras}
          </p>
        </div>

        <div className="rounded-xl border border-[#E2E6DF] bg-white p-4 dark:border-[#263228] dark:bg-[#151C16]">
          <p className="text-xs text-[#576359] dark:text-[#98A69A]">
            {isEn ? "12-Month Average" : "Rata-Rata 12 Bulan Terakhir"}
          </p>
          <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
            {formatRupiah(profile.twelveMonthAvgRp)}
            <span className="text-xs font-normal text-[#576359] dark:text-[#98A69A]">/kg</span>
          </p>
          <p className="mt-1 text-xs text-[#576359] dark:text-[#98A69A]">
            {isEn ? "Cycle:" : "Siklus panen:"} {profile.cycleDaysLabel}
          </p>
        </div>

        <div className="rounded-xl border border-[#E2E6DF] bg-white p-4 dark:border-[#263228] dark:bg-[#151C16]">
          <p className="text-xs text-[#576359] dark:text-[#98A69A]">
            {isEn ? "Harvest Window" : "Rentang Jendela Panen"} ({activeHarvestPoint.shortLabel})
          </p>
          <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#B45309] dark:text-amber-300">
            {formatRupiah(activeHarvestPoint.forecastLowRp)} – {formatRupiah(activeHarvestPoint.forecastHighRp)}
          </p>
          <p className="mt-1 text-xs text-[#576359] dark:text-[#98A69A]">
            {isEn ? "Midpoint:" : "Titik tengah:"} {formatRupiah(activeHarvestPoint.forecastMidRp)}/kg
          </p>
        </div>

        <div className="rounded-xl border border-[#E2E6DF] bg-white p-4 dark:border-[#263228] dark:bg-[#151C16]">
          <p className="text-xs text-[#576359] dark:text-[#98A69A]">
            {isEn ? "Oversupply Risk" : "Risiko Kelebihan Pasokan"}
          </p>
          <p className={`mt-1 flex items-center gap-1.5 font-display text-lg font-bold ${oversupplyVisual.textClass}`}>
            <RiskIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{isEn ? `${pressureText} Risk` : `Risiko ${pressureText}`}</span>
          </p>
          <p className="mt-1 text-xs text-[#576359] dark:text-[#98A69A]">
            {isEn ? "Target month:" : "Bulan target:"} {activeHarvestPoint.monthLabel}
          </p>
        </div>
      </div>

      {/* Main Chart + Harvest Simulator */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div className="min-w-0 rounded-xl border border-[#E2E6DF] bg-white p-4 dark:border-[#263228] dark:bg-[#151C16] sm:p-6 lg:col-span-8">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-base font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                {chartMode === "annual"
                  ? isEn
                    ? `Annual Historical Price & Forecast Range (${profile.shortCode}, 2023–2027)`
                    : `Harga Historis Tahunan & Rentang Prakiraan (${profile.shortCode}, 2023–2027)`
                  : isEn
                  ? `12-Month Historical & Annual Forecast Range (${profile.shortCode})`
                  : `Historis 12 Bulan & Rentang Prakiraan Tahunan (${profile.shortCode})`}
              </h2>
              <p className="text-xs text-[#576359] dark:text-[#98A69A]">{profile.volatilityNote}</p>
            </div>

            <div
              role="group"
              aria-label={isEn ? "Chart horizon view" : "Tampilan rentang waktu grafik"}
              className="inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-lg border border-[#D7DDD4] bg-[#F2F4F0] p-0.5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden dark:border-[#2E3C30] dark:bg-[#0F1410] shrink-0"
            >
              <button
                type="button"
                onClick={() => setChartMode("monthly")}
                className={`min-h-[32px] rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  chartMode === "monthly"
                    ? "bg-white text-[#141A15] shadow-xs dark:bg-[#202B22] dark:text-[#EDF2EE]"
                    : "text-[#465148] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
                }`}
              >
                {isEn ? "Monthly (12M + 12M)" : "Bulanan (12B + 12B)"}
              </button>
              <button
                type="button"
                onClick={() => setChartMode("annual")}
                className={`min-h-[32px] rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  chartMode === "annual"
                    ? "bg-white text-[#141A15] shadow-xs dark:bg-[#202B22] dark:text-[#EDF2EE]"
                    : "text-[#465148] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
                }`}
              >
                {isEn ? "Annual (2023–2027)" : "Tahunan (2023–2027)"}
              </button>
            </div>
          </div>

          <PriceChart
            language={language}
            viewMode={chartMode}
            series={profile.series}
            annualBands={profile.annualBands}
            highlightedMonthKey={activeHarvestPoint.monthKey}
            onSelectMonth={(point) => {
              if (point.kind === "forecast") {
                setSelectedMonthKey(point.monthKey);
              }
            }}
          />
        </div>

        <div className="min-w-0 space-y-5 rounded-xl border border-[#E2E6DF] bg-white p-4 dark:border-[#263228] dark:bg-[#151C16] sm:p-6 lg:col-span-4">
          <div>
            <h2 className="font-display text-base font-semibold text-[#141A15] dark:text-[#EDF2EE]">
              {isEn ? "Harvest Window Simulator" : "Simulasi Jendela Panen"}
            </h2>
            <p className="mt-1 text-xs text-[#576359] dark:text-[#98A69A]">
              {isEn
                ? `Shift planting timing to preview projected harvest price range (${profile.cycleDaysLabel}).`
                : `Geser rencana waktu tanam untuk melihat perubahan perkiraan harga panen (${profile.cycleDaysLabel}).`}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {STAGGER_OPTIONS.map((opt, idx) => {
              const active = staggerIdx === idx && selectedMonthKey === opt.targetMonthKey;
              return (
                <button
                  key={opt.labelId}
                  type="button"
                  onClick={() => handleSelectStagger(idx)}
                  className={`min-h-[42px] rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                    active
                      ? "border-[#15803D] bg-[#F0FDF4] text-[#14532D] font-semibold dark:border-[#4ADE80] dark:bg-[#0B1C16] dark:text-emerald-200"
                      : "border-[#E2E6DF] bg-[#F8F9F7] text-[#465148] hover:border-[#9BA59C] dark:border-[#263228] dark:bg-[#182019] dark:text-[#B8C4BA] dark:hover:border-[#3E5041]"
                  }`}
                >
                  <span className="block">{isEn ? opt.labelEn : opt.labelId}</span>
                  <span className="font-mono text-[11px] text-[#576359] dark:text-[#98A69A]">
                    {isEn ? "Harvest" : "Panen"}{" "}
                    {
                      forecastSeries.find((p) => p.monthKey === opt.targetMonthKey)
                        ?.shortLabel
                    }
                  </span>
                </button>
              );
            })}
          </div>

          <div className={`rounded-lg border p-4 ${oversupplyVisual.boxClass}`}>
            <div className={`flex items-center gap-2 text-xs font-bold ${oversupplyVisual.textClass}`}>
              <RiskIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{oversupplyVisual.title}</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#2D382F] dark:text-[#D5DFD6]">
              {oversupplyVisual.desc}
            </p>
          </div>

          <div className="border-t border-[#ECEFE9] pt-4 text-xs leading-relaxed text-[#465148] dark:border-[#263228] dark:text-[#B8C4BA]">
            <p className="font-semibold text-[#141A15] dark:text-[#EDF2EE]">
              {isEn ? "Staggered Planting Suggestion:" : "Saran Penjadwalan Bertahap:"}
            </p>
            <p className="mt-1">
              {activeHarvestPoint.supplyPressure === "Tinggi"
                ? isEn
                  ? `Avoid planting 100% of your plot if harvest lands in ${activeHarvestPoint.monthLabel}. Split planting into 2–3 waves spaced 2 weeks apart so part of your crop reaches stronger windows.`
                  : `Hindari menanam 100% lahan sekaligus jika panen jatuh di ${activeHarvestPoint.monthLabel}. Bagi tanam menjadi 2–3 gelombang berjarak 2 minggu agar sebagian hasil tetap mendapat harga lebih baik.`
                : isEn
                ? `${activeHarvestPoint.monthLabel} shows ${pressureText.toLowerCase()} supply pressure. Reserving 20–30% of your plot for a follow-up wave helps smooth farm cashflow.`
                : `Jendela ${activeHarvestPoint.monthLabel} memiliki tekanan pasokan ${activeHarvestPoint.supplyPressure.toLowerCase()}. Tetap sisihkan 20–30% lahan untuk gelombang susulan agar arus kas kebun terjaga.`}
            </p>
            {onAddPlantingFromPlan && canSavePlantingPlan ? (
              <div className="mt-3">
                <button
                  type="button"
                  onClick={() => {
                    onAddPlantingFromPlan(
                      varietyId,
                      staggerChoice.offsetWeeks,
                      activeHarvestPoint.shortLabel
                    );
                    setPlanSavedNotice(true);
                    setTimeout(() => setPlanSavedNotice(false), 3000);
                  }}
                  className="min-h-[38px] w-full rounded-lg border border-[#15803D] bg-[#F0FDF4] px-3 py-2 text-xs font-semibold text-[#14532D] transition-colors hover:bg-[#DCFCE7] dark:border-[#4ADE80]/70 dark:bg-[#0B1C16] dark:text-emerald-200 dark:hover:bg-[#0C3023]"
                >
                  {planSavedNotice
                    ? isEn
                      ? "Saved to Planting Log & Reminders"
                      : "Tersimpan ke Catatan Tanam & Pengingat"
                    : isEn
                    ? "Save This Plan for Fertilizer & Harvest Reminders"
                    : "Catat Rencana Ini untuk Pengingat Pupuk & Panen"}
                </button>
              </div>
            ) : (
              <p className="mt-3 flex items-center gap-1.5 text-[11px] font-medium text-[#576359] dark:text-[#98A69A]">
                <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {isEn
                    ? "Read-only role: saving planting schedules requires Farmer, Agronomist, or Admin access."
                    : "Mode baca-saja: menyimpan jadwal tanam memerlukan peran Petani, Agronomis, atau Admin."}
                </span>
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Regional Hub Historical Market Price Trends (Recharts) */}
      <RegionalHubPriceTrendsCard
        language={language}
        theme={theme}
        activeVarietyId={varietyId}
        selectedHubId={selectedHubId}
        weatherCoords={weatherCoords}
        onSelectHub={(hubId) => onSelectHub?.(hubId)}
        onSelectVariety={setVarietyId}
      />

      {/* Annual Historical Price & 2027 Forecast Range Breakdown */}
      <AnnualPriceRangeCard
        language={language}
        activeVarietyId={varietyId}
        onSelectVariety={setVarietyId}
      />

      {/* Hybrid Price Q&A */}
      <div className="rounded-xl border border-[#E2E6DF] bg-white p-5 dark:border-[#263228] dark:bg-[#151C16] sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-[#141A15] dark:text-[#EDF2EE]">
              {isEn ? "Ask the Price Advisor (Hybrid Inference)" : "Tanya Penasihat Harga (Inferensi Hibrida)"}
            </h2>
            <p className="mt-1 text-xs text-[#576359] dark:text-[#98A69A]">
              {isEn
                ? "Single-variety cached questions run directly on-device with zero data. Multi-variety or multi-month comparisons route automatically to cloud fallback when online."
                : "Pertanyaan tunggal dari data harga tersimpan dijawab langsung di ponsel (tanpa kuota/sinyal). Pertanyaan perbandingan multi-varietas atau multi-bulan otomatis dirutekan ke awan saat sinyal ada."}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#465148] dark:text-[#B8C4BA]">
            {isOffline || !queryWillRouteCloud ? (
              <Cpu className="h-3.5 w-3.5 text-[#B45309] dark:text-amber-400" aria-hidden="true" />
            ) : (
              <Cloud className="h-3.5 w-3.5 text-[#15803D] dark:text-[#4ADE80]" aria-hidden="true" />
            )}
            <span>
              {isOffline
                ? isEn
                  ? "Active route: On-Device Cached Data"
                  : "Rute aktif: Data Tersimpan di Perangkat"
                : queryWillRouteCloud
                ? isEn
                  ? "Auto route: Cloud Fallback (Deep Comparison)"
                  : "Rute otomatis: Fallback Awan (Analisis Perbandingan)"
                : isEn
                ? "Auto route: On-Device (Cached Data)"
                : "Rute otomatis: Di Perangkat (Data Tersimpan)"}
            </span>
          </span>
        </div>

        {canAskMarketAi ? (
          <>
            <div className="mt-4 flex flex-wrap gap-2">
              {sampleQuestions.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  disabled={loadingQa}
                  onClick={() => {
                    setQuestion(sample.label);
                    handleAsk(sample.label);
                  }}
                  className="min-h-[36px] rounded-lg border border-[#D7DDD4] bg-[#F8F9F7] px-3 py-1.5 text-left text-xs font-medium text-[#2D382F] transition-colors hover:border-[#15803D] hover:bg-[#F0FDF4] dark:border-[#2E3C30] dark:bg-[#182019] dark:text-[#D5DFD6] dark:hover:border-[#4ADE80] dark:hover:bg-[#0D1E17]"
                >
                  {sample.label}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAsk();
              }}
              className="mt-4 flex flex-col gap-2 sm:flex-row"
            >
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={
                  isEn
                    ? "Ask e.g.: Compare bird's eye and curly chili for March–May harvest..."
                    : "Tulis pertanyaan, misal: Bandingkan cabai rawit merah dan keriting untuk panen Maret–Mei..."
                }
                className="min-h-[44px] flex-1 rounded-lg border border-[#D7DDD4] bg-white px-3.5 text-sm text-[#141A15] placeholder:text-[#8A958B] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE] dark:placeholder:text-[#6B7A6D]"
              />
              <button
                type="submit"
                disabled={loadingQa || !question.trim()}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#15803D] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#166534] disabled:opacity-50 dark:bg-[#149343] dark:hover:bg-[#137337] whitespace-nowrap shrink-0"
              >
                {loadingQa ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>{isEn ? "Preparing Answer..." : "Menyusun Jawaban..."}</span>
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" aria-hidden="true" />
                    <span>{isEn ? "Ask Advisor" : "Tanya Penasihat"}</span>
                  </>
                )}
              </button>
            </form>
          </>
        ) : (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-[#E2E6DF] bg-[#F8F9F7] px-3.5 py-2.5 text-xs text-[#465148] dark:border-[#263228] dark:bg-[#0F1410] dark:text-[#B8C4BA]">
            <Lock className="h-4 w-4 shrink-0 text-[#B45309] dark:text-amber-300" aria-hidden="true" />
            <span>
              {isEn
                ? "Read-only role: asking live Price Advisor AI queries is restricted to Farmer and Admin accounts. Saved market Q&A entries remain readable below."
                : "Mode baca-saja: pengajuan pertanyaan baru ke Penasihat Harga AI hanya untuk peran Petani dan Admin. Riwayat jawaban tersimpan tetap dapat dibaca di bawah."}
            </span>
          </div>
        )}

        {qaError && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-xs text-[#991B1B] dark:border-red-800/60 dark:bg-red-950/35 dark:text-red-200"
          >
            {qaError}
          </div>
        )}

        {qaHistory.length > 0 && (
          <div className="mt-6 space-y-4 border-t border-[#ECEFE9] pt-5 dark:border-[#263228]">
            {qaHistory.map((item) => (
              <article
                key={item.id}
                className="rounded-lg border border-[#E2E6DF] bg-[#F8F9F7] p-4 dark:border-[#263228] dark:bg-[#1B241C]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#576359] dark:text-[#98A69A]">
                  <span className="font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                    “{item.question}”
                  </span>
                  <div className="flex items-center gap-2 font-mono tabular-nums">
                    <span>
                      {item.engine === "cloud-gemini-4-hydrogen"
                        ? isEn ? "Cloud Fallback" : "Fallback Awan"
                        : item.engine === "on-device-gemini-nano"
                        ? isEn ? "Local Gemini Nano" : "Gemini Nano Lokal"
                        : isEn ? "Local Cached Data" : "Data Lokal Tersimpan"}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{item.latencyMs} ms</span>
                  </div>
                </div>

                <p className="mt-2.5 text-sm leading-relaxed text-[#141A15] dark:text-[#EDF2EE]">
                  {item.response.answerSimpleBahasa}
                </p>

                {item.response.comparisonPoints.length > 0 && (
                  <ul className="mt-3 space-y-1 text-xs leading-relaxed text-[#465148] dark:text-[#B8C4BA]">
                    {item.response.comparisonPoints.map((pt, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <TrendingUp className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#15803D] dark:text-[#4ADE80]" aria-hidden="true" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="mt-3 border-t border-[#E2E6DF] pt-2.5 text-xs text-[#465148] dark:border-[#263228] dark:text-[#B8C4BA]">
                  <p>
                    <strong className="font-semibold text-[#92400E] dark:text-amber-300">
                      {isEn ? "Supply Risk Note:" : "Catatan Risiko Pasokan:"}
                    </strong>{" "}
                    {item.response.oversupplyRiskNote}
                  </p>
                  {item.response.decisionSupportOptions.length > 0 && (
                    <p className="mt-1">
                      <strong className="font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                        {isEn ? "Decision Options:" : "Opsi Pertimbangan:"}
                      </strong>{" "}
                      {item.response.decisionSupportOptions.join(" ")}
                    </p>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
