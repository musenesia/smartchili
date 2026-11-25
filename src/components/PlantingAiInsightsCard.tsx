import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CalendarPlus,
  CheckCircle2,
  Cpu,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { getVarietyLocalized } from "../data/chiliData";
import {
  generatePlantingAiInsights,
  type PlantingInsightsOutput,
} from "../services/hybridAi";
import { computeHst } from "../services/plantingSchedule";
import type {
  AppLanguage,
  ChiliVarietyId,
  FertilizerApplication,
  InferenceLogEntry,
  PlantingRecord,
  PlantScanRecord,
} from "../types";

interface PlantingAiInsightsCardProps {
  language: AppLanguage;
  records: PlantingRecord[];
  fertilizerApplications: FertilizerApplication[];
  scanHistory: PlantScanRecord[];
  isOffline: boolean;
  canRunInsights?: boolean;
  canWritePlantings?: boolean;
  onLogInference: (entry: InferenceLogEntry) => void;
  onScheduleNextCycle: (record: PlantingRecord) => void;
}

export function PlantingAiInsightsCard({
  language,
  records,
  fertilizerApplications,
  scanHistory,
  isOffline,
  canRunInsights = true,
  canWritePlantings = true,
  onLogInference,
  onScheduleNextCycle,
}: PlantingAiInsightsCardProps) {
  const isEn = language === "en";
  const dayUnit = isEn ? "DAT" : "HST";

  const [selectedRecordId, setSelectedRecordId] = useState<string>(
    () => records[0]?.id ?? ""
  );
  const [preferOnDevice, setPreferOnDevice] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resultByRecordId, setResultByRecordId] = useState<
    Record<string, PlantingInsightsOutput>
  >({});
  const [scheduledRecordKey, setScheduledRecordKey] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (records.length === 0) {
      setSelectedRecordId("");
      return;
    }
    if (!records.some((r) => r.id === selectedRecordId)) {
      setSelectedRecordId(records[0].id);
    }
  }, [records, selectedRecordId]);

  const selectedRecord = useMemo(
    () => records.find((r) => r.id === selectedRecordId) ?? records[0] ?? null,
    [records, selectedRecordId]
  );

  const selectedSnapshot = useMemo(() => {
    if (!selectedRecord) return null;
    const variety = getVarietyLocalized(selectedRecord.varietyId, language);
    const currentHst = computeHst(selectedRecord.plantedDate);
    const cycleDays = selectedRecord.varietyId === "crm" ? 115 : 105;
    const fertCount = fertilizerApplications.filter(
      (f) => f.recordId === selectedRecord.id
    ).length;

    const diseaseScans = scanHistory.filter(
      (s) =>
        s.diagnosis.diagnosisKey !== "healthy" &&
        s.diagnosis.diagnosisKey !== "uncertain"
    );
    const matchedDiseaseScans = diseaseScans.filter(
      (s) =>
        s.varietyLabel.toLowerCase().includes(variety.shortCode.toLowerCase()) ||
        s.varietyLabel.toLowerCase().includes(variety.name.toLowerCase())
    );
    const activeDiseaseCount =
      matchedDiseaseScans.length > 0 ? matchedDiseaseScans.length : diseaseScans.length;

    return {
      variety,
      currentHst,
      cycleDays,
      fertCount,
      activeDiseaseCount,
      diseaseScopeLabel:
        matchedDiseaseScans.length > 0
          ? isEn
            ? `${matchedDiseaseScans.length} variety disease scans`
            : `${matchedDiseaseScans.length} temuan penyakit varietas`
          : diseaseScans.length > 0
          ? isEn
            ? `${diseaseScans.length} farm-wide disease scans`
            : `${diseaseScans.length} temuan penyakit kebun`
          : isEn
          ? "No disease scans yet"
          : "Belum ada temuan penyakit",
    };
  }, [selectedRecord, language, fertilizerApplications, scanHistory, isEn]);

  const activeResult = selectedRecord
    ? resultByRecordId[selectedRecord.id] ?? null
    : null;

  const runInsightsAnalysis = async (forceLocal = false) => {
    if (!canRunInsights || !selectedRecord) return;
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setLoading(true);
    setErrorMsg(null);
    setScheduledRecordKey(null);

    try {
      const output = await generatePlantingAiInsights({
        record: selectedRecord,
        fertilizerApplications,
        scanHistory,
        isOffline,
        preferOnDevice: forceLocal || preferOnDevice,
        language,
        signal: controller.signal,
      });

      setResultByRecordId((prev) => ({
        ...prev,
        [selectedRecord.id]: output,
      }));

      onLogInference({
        id: `log-insight-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString(isEn ? "en-US" : "id-ID", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        feature: isEn ? "AI Insights" : "Wawasan AI",
        engine: output.engine,
        servedOnDevice: output.servedOnDevice,
        offlineAtTime: isOffline,
        latencyMs: output.latencyMs,
        summary: `${selectedRecord.blockName} -> ${output.insight.recommendedNextPlantDate} (${output.insight.expectedHarvestWindowLabel})`,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isEn
          ? "Unable to generate AI cycle insights."
          : "Gagal memproses wawasan AI jadwal tanam."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleScheduleNext = () => {
    if (!canWritePlantings || !selectedRecord || !activeResult) return;
    const { insight } = activeResult;
    const varietyId: ChiliVarietyId = selectedRecord.varietyId;
    const nextRecord: PlantingRecord = {
      id: `plant-ai-${Date.now()}`,
      blockName: isEn
        ? `${selectedRecord.blockName} (Next Cycle)`
        : `${selectedRecord.blockName} (Siklus Berikutnya)`,
      varietyId,
      plantedDate: insight.recommendedNextPlantDate,
      areaNote: selectedRecord.areaNote,
      expectedHarvestKg: selectedRecord.expectedHarvestKg,
      completedMilestones: [],
      dismissedReminders: [],
      createdAt: new Date().toLocaleDateString(isEn ? "en-US" : "id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
    };
    onScheduleNextCycle(nextRecord);
    setScheduledRecordKey(
      `${selectedRecord.id}:${insight.recommendedNextPlantDate}`
    );
  };

  const getEngineLabel = (engine: PlantingInsightsOutput["engine"]) => {
    if (engine === "cloud-gemini-4-hydrogen") {
      return isEn ? "Gemini Cloud" : "Gemini Awan";
    }
    if (engine === "on-device-gemini-nano") {
      return isEn ? "Gemini Nano (On-Device)" : "Gemini Nano (Perangkat)";
    }
    return isEn ? "Offline Local Model" : "Kalkulasi Lokal Luring";
  };

  const isAlreadyScheduled =
    selectedRecord &&
    activeResult &&
    scheduledRecordKey ===
      `${selectedRecord.id}:${activeResult.insight.recommendedNextPlantDate}`;

  return (
    <div className="rounded-xl border border-[#E2E6DF] bg-white p-5 dark:border-[#263228] dark:bg-[#151C16] sm:p-6">
      <div className="flex flex-col gap-4 border-b border-[#E2E6DF] pb-4 dark:border-[#263228] lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles
              className="h-4 w-4 text-[#15803D] dark:text-[#4ADE80]"
              aria-hidden="true"
            />
            <h2 className="font-display text-base font-semibold text-[#141A15] dark:text-[#EDF2EE]">
              {isEn
                ? "AI Insights — Next Cycle Timing"
                : "Wawasan AI — Waktu Tanam Berikutnya"}
            </h2>
          </div>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#576359] dark:text-[#98A69A]">
            {isEn
              ? "Analyzes the selected plot's cycle progress, fertilizer and yield logs, Plant Doctor disease history, and 12-month chili price trends to suggest when to start the next cycle."
              : "Menganalisis riwayat blok tanam terpilih, catatan pupuk & panen, riwayat penyakit Dokter Tanaman, dan prakiraan harga 12 bulan untuk menyarankan jadwal mulai tanam berikutnya."}
          </p>
        </div>

        {records.length > 0 && (
          <div className="flex flex-wrap items-center gap-2.5">
            <label htmlFor="ai-insights-block-select" className="sr-only">
              {isEn ? "Select planting block" : "Pilih blok tanam"}
            </label>
            <select
              id="ai-insights-block-select"
              value={selectedRecord?.id ?? ""}
              onChange={(e) => {
                setSelectedRecordId(e.target.value);
                setErrorMsg(null);
                setScheduledRecordKey(null);
              }}
              className="min-h-[38px] rounded-lg border border-[#D7DDD4] bg-[#F8F9F7] px-3 py-1.5 text-xs font-medium text-[#141A15] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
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

            {canRunInsights ? (
              <>
                <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#E2E6DF] bg-[#F8F9F7] px-3 py-1.5 text-xs text-[#465148] dark:border-[#263228] dark:bg-[#0F1410] dark:text-[#B8C4BA]">
                  <input
                    type="checkbox"
                    checked={preferOnDevice || isOffline}
                    disabled={isOffline}
                    onChange={(e) => setPreferOnDevice(e.target.checked)}
                    className="h-3.5 w-3.5 rounded accent-[#15803D]"
                  />
                  <span className="whitespace-nowrap">
                    {isOffline
                      ? isEn
                        ? "Offline local mode"
                        : "Mode luring lokal"
                      : isEn
                      ? "On-device only"
                      : "Hemat kuota (lokal)"}
                  </span>
                </label>

                <button
                  type="button"
                  onClick={() => runInsightsAnalysis(false)}
                  disabled={loading || !selectedRecord}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#15803D] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0 dark:bg-[#1FB155] dark:text-[#07140B] dark:hover:bg-[#43C873]"
                >
                  {loading ? (
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {loading
                      ? isEn
                        ? "Analyzing..."
                        : "Menganalisis..."
                      : activeResult
                      ? isEn
                        ? "Refresh Insights"
                        : "Perbarui Wawasan"
                      : isEn
                      ? "Analyze Next Cycle"
                      : "Analisis Siklus Berikutnya"}
                  </span>
                </button>
              </>
            ) : (
              <span className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-dashed border-[#D7DDD4] bg-[#F8F9F7] px-3 py-1.5 text-xs font-medium text-[#576359] dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#98A69A]">
                <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {isEn ? "AI Insights: Read-only role" : "Wawasan AI: Peran hanya-baca"}
                </span>
              </span>
            )}
          </div>
        )}
      </div>

      {records.length === 0 || !selectedRecord || !selectedSnapshot ? (
        <p className="mt-4 text-xs text-[#576359] dark:text-[#98A69A]">
          {isEn
            ? "Add at least one planting record above to unlock AI Insights for next-cycle market and disease timing."
            : "Tambahkan minimal satu catatan tanam di atas untuk menggunakan Wawasan AI dalam menentukan jadwal siklus berikutnya."}
        </p>
      ) : (
        <div className="mt-4 space-y-4">
          {/* Selected record baseline summary strip */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#465148] dark:text-[#B8C4BA]">
            <span className="font-semibold text-[#141A15] dark:text-[#EDF2EE]">
              {selectedRecord.blockName}
            </span>
            <span aria-hidden="true">·</span>
            <span>{selectedSnapshot.variety.name}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {selectedSnapshot.currentHst >= 0
                ? `${dayUnit} ${selectedSnapshot.currentHst}/${selectedSnapshot.cycleDays}`
                : isEn
                ? `Starts in ${Math.abs(selectedSnapshot.currentHst)}d`
                : `Mulai ${Math.abs(selectedSnapshot.currentHst)}h lagi`}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {isEn
                ? `${selectedSnapshot.fertCount} fertilizer logs`
                : `${selectedSnapshot.fertCount} catatan pupuk`}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {selectedSnapshot.diseaseScopeLabel}
            </span>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 p-3.5 text-xs text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
            >
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">
                      {isEn
                        ? "Cloud AI analysis failed"
                        : "Analisis AI awan gagal dijalankan"}
                    </p>
                    <p className="mt-0.5 opacity-90">{errorMsg}</p>
                  </div>
                </div>
                {canRunInsights && (
                  <button
                    type="button"
                    onClick={() => runInsightsAnalysis(true)}
                    disabled={loading}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-red-300 bg-white px-3 py-1 text-xs font-semibold text-red-900 hover:bg-red-100 whitespace-nowrap shrink-0 dark:border-red-800 dark:bg-[#131914] dark:text-red-200 dark:hover:bg-[#3B0A0A]"
                  >
                    <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {isEn
                        ? "Use Offline Cached Insights"
                        : "Gunakan Analisis Lokal Luring"}
                    </span>
                  </button>
                )}
              </div>
            </div>
          )}

          {!activeResult && !loading && !errorMsg && (
            <div className="border-t border-dashed border-[#D7DDD4] pt-4 text-xs leading-relaxed text-[#576359] dark:border-[#2E3C30] dark:text-[#98A69A]">
              {!canRunInsights
                ? isEn
                  ? "Generating AI next-cycle insights requires a Farmer, Agronomist, or Admin account."
                  : "Menjalankan analisis AI siklus berikutnya memerlukan akun Petani, Agronomis, atau Admin."
                : isEn
                ? `Click "Analyze Next Cycle" to evaluate ${selectedRecord.blockName}'s harvest finish date, sanitize time for ${selectedSnapshot.diseaseScopeLabel.toLowerCase()}, and best price window.`
                : `Tekan "Analisis Siklus Berikutnya" untuk menghitung selesai panen ${selectedRecord.blockName}, jeda sanitasi berdasarkan ${selectedSnapshot.diseaseScopeLabel.toLowerCase()}, dan peluang harga jual terbaik.`}
            </div>
          )}

          {activeResult && (
            <div className="space-y-5 border-t border-[#E2E6DF] pt-4 dark:border-[#263228]">
              {/* Route telemetry + 1-click schedule action */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#576359] dark:text-[#98A69A]">
                  <span className="font-semibold text-[#15803D] dark:text-[#4ADE80]">
                    {getEngineLabel(activeResult.engine)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {activeResult.latencyMs} ms
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{activeResult.routeReason}</span>
                </div>

                {canWritePlantings && (
                  <button
                    type="button"
                    onClick={handleScheduleNext}
                    disabled={Boolean(isAlreadyScheduled)}
                    className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      isAlreadyScheduled
                        ? "border border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D] dark:border-emerald-800 dark:bg-[#0C1D16] dark:text-[#4ADE80]"
                        : "border border-[#15803D] bg-white text-[#15803D] hover:bg-[#F0FDF4] dark:border-[#4ADE80] dark:bg-[#0E120E] dark:text-[#4ADE80] dark:hover:bg-[#1B291E]"
                    }`}
                  >
                    {isAlreadyScheduled ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {isEn
                            ? "Scheduled in Planting Log"
                            : "Tersimpan di Catatan Tanam"}
                        </span>
                      </>
                    ) : (
                      <>
                        <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {isEn
                            ? `Schedule ${activeResult.insight.recommendedNextPlantLabel}`
                            : `Jadwalkan Tanam ${activeResult.insight.recommendedNextPlantLabel}`}
                        </span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {/* Key Timing KPIs */}
              <div className="grid grid-cols-2 divide-y divide-[#E2E6DF] border-y border-[#E2E6DF] dark:divide-[#263228] dark:border-[#263228] lg:grid-cols-4 lg:divide-x lg:divide-y-0">
                <div className="py-3 pr-4">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-[#576359] dark:text-[#98A69A]">
                    {isEn ? "Best Next Transplant" : "Saran Mulai Tanam"}
                  </p>
                  <p className="mt-1 font-display text-base font-bold tabular-nums text-[#15803D] dark:text-[#4ADE80]">
                    {activeResult.insight.recommendedNextPlantLabel}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#576359] dark:text-[#98A69A]">
                    {activeResult.insight.recommendedNextPlantDate}
                  </p>
                </div>

                <div className="py-3 px-0 lg:px-4">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-[#576359] dark:text-[#98A69A]">
                    {isEn ? "Sanitation Break" : "Jeda Sanitasi Lahan"}
                  </p>
                  <p className="mt-1 font-mono text-base font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                    {activeResult.insight.sanitationBreakDays}{" "}
                    {isEn ? "days" : "hari"}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#576359] dark:text-[#98A69A]">
                    {isEn ? "Soil rest & cleanup" : "Istirahat & olah bedengan"}
                  </p>
                </div>

                <div className="py-3 pr-4 lg:px-4">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-[#576359] dark:text-[#98A69A]">
                    {isEn ? "Target Harvest Window" : "Perkiraan Awal Panen"}
                  </p>
                  <p className="mt-1 font-display text-base font-bold text-[#141A15] dark:text-[#EDF2EE]">
                    {activeResult.insight.expectedHarvestWindowLabel}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#576359] dark:text-[#98A69A]">
                    {selectedSnapshot.variety.shortCode} (
                    {selectedRecord.varietyId === "crm" ? 80 : 75} {dayUnit})
                  </p>
                </div>

                <div className="py-3 pl-0 lg:pl-4">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-[#576359] dark:text-[#98A69A]">
                    {isEn ? "Projected Price Band" : "Rentang Harga Target"}
                  </p>
                  <p className="mt-1 font-mono text-sm font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE] sm:text-base">
                    {activeResult.insight.expectedHarvestPriceRange}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#576359] dark:text-[#98A69A]">
                    {isEn ? "Farm-gate / wholesale ref." : "Acuan grosir / sentra"}
                  </p>
                </div>
              </div>

              {/* Headline Recommendation */}
              <div className="space-y-1.5">
                <p className="text-sm font-medium leading-relaxed text-[#141A15] dark:text-[#EDF2EE]">
                  {activeResult.insight.headlineSummary}
                </p>
                <p className="text-xs leading-relaxed text-[#465148] dark:text-[#B8C4BA]">
                  <span className="font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                    {isEn ? "Variety & rotation note: " : "Saran varietas & rotasi: "}
                  </span>
                  {activeResult.insight.varietySuggestion}
                </p>
              </div>

              {/* Market Trend vs Disease History Split */}
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div className="space-y-1.5 border-t border-[#E2E6DF] pt-3 dark:border-[#263228]">
                  <h3 className="flex items-center gap-1.5 font-display text-xs font-semibold uppercase tracking-wider text-[#15803D] dark:text-[#4ADE80]">
                    <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {isEn
                        ? "Market & Supply Trend"
                        : "Tren Pasar & Risiko Pasokan"}
                    </span>
                  </h3>
                  <p className="text-xs leading-relaxed text-[#2D382F] dark:text-[#D5DFD6]">
                    {activeResult.insight.marketTrendAnalysis}
                  </p>
                </div>

                <div className="space-y-1.5 border-t border-[#E2E6DF] pt-3 dark:border-[#263228]">
                  <h3 className="flex items-center gap-1.5 font-display text-xs font-semibold uppercase tracking-wider text-[#B45309] dark:text-amber-300">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {isEn
                        ? "Disease History & Sanitation"
                        : "Riwayat Penyakit & Sanitasi"}
                    </span>
                  </h3>
                  <p className="text-xs leading-relaxed text-[#2D382F] dark:text-[#D5DFD6]">
                    {activeResult.insight.diseaseHistoryAnalysis}
                  </p>
                </div>
              </div>

              {/* Pre-Planting Action Checklist */}
              <div className="border-t border-[#E2E6DF] pt-3 dark:border-[#263228]">
                <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-[#576359] dark:text-[#98A69A]">
                  {isEn
                    ? "Preparation Steps Before Next Transplanting"
                    : "Langkah Persiapan Sebelum Tanam Ulang"}
                </h3>
                <ol className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#2D382F] dark:text-[#D5DFD6]">
                  {activeResult.insight.actionChecklist.map((step, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono text-[11px] font-semibold tabular-nums text-[#15803D] dark:text-[#4ADE80]">
                        0{idx + 1}.
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <p className="text-[11px] italic text-[#576359] dark:text-[#98A69A]">
                {activeResult.insight.decisionSupportNote}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
