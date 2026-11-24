import { useState } from "react";
import {
  CheckCircle2,
  ClipboardCheck,
  Cloud,
  Cpu,
  Loader2,
  Lock,
  Play,
  Users,
  XCircle,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { getHeldOutTestSet } from "../data/chiliData";
import { diagnoseChiliPlant } from "../services/hybridAi";
import type {
  AppLanguage,
  BenchmarkRunRow,
  InferenceLogEntry,
  PilotFeedbackEntry,
} from "../types";

interface PilotImpactViewProps {
  language: AppLanguage;
  isOffline: boolean;
  inferenceLogs: InferenceLogEntry[];
  benchmarkRows: BenchmarkRunRow[];
  onSaveBenchmarkRows: (rows: BenchmarkRunRow[]) => void;
  onLogInference: (entry: InferenceLogEntry) => void;
  pilotFeedback: PilotFeedbackEntry[];
  onSavePilotFeedback: (entry: PilotFeedbackEntry) => void;
}

type SprayImpactCode = "reduced_unnecessary" | "targeted_choice" | "no_change";
type PlantingChangeCode = "stagger_two_waves" | "shift_avoid_glut" | "keep_original";

export function PilotImpactView({
  language,
  isOffline,
  inferenceLogs,
  benchmarkRows,
  onSaveBenchmarkRows,
  onLogInference,
  pilotFeedback,
  onSavePilotFeedback,
}: PilotImpactViewProps) {
  const isEn = language === "en";
  const { can } = useAuth();
  const canRunBenchmark = can("pilot:run_benchmark");
  const canSubmitFeedback = can("pilot:submit_feedback");
  const heldOutTestSet = getHeldOutTestSet(language);

  const [runningBenchmark, setRunningBenchmark] = useState<"local" | "cloud" | null>(null);
  const [benchmarkError, setBenchmarkError] = useState<string | null>(null);

  // Pilot feedback form state
  const [groupName, setGroupName] = useState("");
  const [region, setRegion] = useState("");
  const [memberCount, setMemberCount] = useState("18");
  const [diagnosisClarityRating, setDiagnosisClarityRating] = useState("5");
  const [timingUsefulnessRating, setTimingUsefulnessRating] = useState("4");
  const [languageEaseRating, setLanguageEaseRating] = useState("5");
  const [sprayOption, setSprayOption] = useState<SprayImpactCode>("reduced_unnecessary");
  const [plantingOption, setPlantingOption] =
    useState<PlantingChangeCode>("stagger_two_waves");
  const [notes, setNotes] = useState("");
  const [feedbackSavedNotice, setFeedbackSavedNotice] = useState(false);

  const sprayLabel = (code: SprayImpactCode) => {
    if (isEn) {
      if (code === "reduced_unnecessary") return "Reduced unnecessary routine spraying";
      if (code === "targeted_choice") return "More accurate fungicide vs insecticide choice";
      return "No change in spraying habits yet";
    }
    if (code === "reduced_unnecessary") return "Mengurangi semprot rutin yang tidak perlu";
    if (code === "targeted_choice") return "Lebih tepat memilih fungisida vs insektisida";
    return "Belum ada perubahan pola semprot";
  };

  const plantingLabel = (code: PlantingChangeCode) => {
    if (isEn) {
      if (code === "stagger_two_waves") return "Split planting schedule into 2 staggered waves";
      if (code === "shift_avoid_glut") return "Shifted planting to avoid peak harvest glut";
      return "Kept initial planting schedule";
    }
    if (code === "stagger_two_waves") return "Membagi jadwal tanam menjadi 2 gelombang";
    if (code === "shift_avoid_glut") return "Menggeser tanam menghindari risiko panen raya";
    return "Tetap mengikuti jadwal tanam awal";
  };

  const runHeldOutEvaluation = async (mode: "local" | "cloud") => {
    if (!canRunBenchmark) return;
    setRunningBenchmark(mode);
    setBenchmarkError(null);
    const rows: BenchmarkRunRow[] = [];

    try {
      for (const sample of heldOutTestSet) {
        const out = await diagnoseChiliPlant({
          imageSrc: sample.imagePath,
          imageLabel: sample.title,
          varietyId: sample.varietyId,
          organType: sample.organType,
          selectedSymptoms: mode === "local" ? sample.observedSymptoms : [],
          symptomNotes: "",
          isOffline: mode === "local",
          preferOnDevice: mode === "local",
          language,
        });

        const matched = out.diagnosis.diagnosisKey === sample.groundTruthKey;
        rows.push({
          sampleId: sample.id,
          title: sample.title,
          expectedKey: sample.groundTruthKey,
          expectedLabel: sample.groundTruthLabel,
          predictedKey: out.diagnosis.diagnosisKey,
          predictedLabel: out.diagnosis.diagnosisName,
          confidencePercent: out.diagnosis.confidencePercent,
          matched,
          engine: out.engine,
          latencyMs: out.latencyMs,
        });

        onLogInference({
          id: `log-bench-${sample.id}-${Date.now()}`,
          timestamp: new Date().toLocaleTimeString(isEn ? "en-US" : "id-ID", {
            hour: "2-digit",
            minute: "2-digit",
          }),
          feature: isEn ? "Held-Out Test" : "Uji Set Terpisah",
          engine: out.engine,
          servedOnDevice: out.servedOnDevice,
          offlineAtTime: mode === "local",
          latencyMs: out.latencyMs,
          summary: `${isEn ? "Test case" : "Set uji"}: ${sample.title}`,
        });
      }
      onSaveBenchmarkRows(rows);
    } catch (err) {
      setBenchmarkError(
        err instanceof Error
          ? err.message
          : isEn
            ? "Failed to run held-out accuracy test."
            : "Gagal menjalankan uji akurasi set terpisah."
      );
    } finally {
      setRunningBenchmark(null);
    }
  };

  const totalQueries = inferenceLogs.length;
  const onDeviceQueries = inferenceLogs.filter((l) => l.servedOnDevice).length;
  const cloudQueries = totalQueries - onDeviceQueries;
  const onDevicePercent =
    totalQueries > 0 ? Math.round((onDeviceQueries / totalQueries) * 100) : 0;

  const matchedCount = benchmarkRows.filter((r) => r.matched).length;
  const accuracyPercent =
    benchmarkRows.length > 0
      ? Math.round((matchedCount / benchmarkRows.length) * 100)
      : null;
  const avgLatencyMs =
    benchmarkRows.length > 0
      ? Math.round(
        benchmarkRows.reduce((acc, r) => acc + r.latencyMs, 0) / benchmarkRows.length
      )
      : null;

  const handleSubmitFeedback = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmitFeedback) return;
    if (!groupName.trim() || !region.trim()) return;

    const entry: PilotFeedbackEntry = {
      id: `fb-${Date.now()}`,
      createdAt: new Date().toLocaleDateString(isEn ? "en-US" : "id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
      groupName: groupName.trim(),
      region: region.trim(),
      memberCount: Math.max(1, Number(memberCount) || 1),
      diagnosisClarityRating: Number(diagnosisClarityRating),
      timingUsefulnessRating: Number(timingUsefulnessRating),
      languageEaseRating: Number(languageEaseRating),
      sprayReductionReported: sprayLabel(sprayOption),
      plantingChangeReported: plantingLabel(plantingOption),
      notes: notes.trim(),
    };
    onSavePilotFeedback(entry);
    setGroupName("");
    setRegion("");
    setNotes("");
    setFeedbackSavedNotice(true);
    setTimeout(() => setFeedbackSavedNotice(false), 3000);
  };

  const fillTemplateFeedback = () => {
    setGroupName("Poktan Tani Makmur");
    setRegion(isEn ? "Cikajang District, Garut" : "Kec. Cikajang, Kab. Garut");
    setMemberCount("24");
    setDiagnosisClarityRating("5");
    setTimingUsefulnessRating("4");
    setLanguageEaseRating("5");
    setSprayOption("reduced_unnecessary");
    setPlantingOption("stagger_two_waves");
    setNotes(
      isEn
        ? "Farmers found it easier to separate early anthracnose from ordinary leaf spots offline in the field, and adjusted planting dates ahead of peak harvest."
        : "Petani terbantu membedakan patek awal dari bercak daun biasa saat di kebun tanpa sinyal, serta lebih hati-hati menyusun tanam jelang panen raya."
    );
  };

  return (
    <section aria-labelledby="uji-pilot-heading" className="space-y-8">
      <div>
        <h1
          id="uji-pilot-heading"
          className="font-display text-2xl font-bold tracking-tight text-[#141A15] dark:text-[#EDF2EE] sm:text-3xl"
          style={{ textWrap: "balance" }}
        >
          {isEn
            ? "Impact Evaluation & Farmer Group Pilot"
            : "Evaluasi Dampak & Uji Lapangan Kelompok Tani"}
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#465148] dark:text-[#B8C4BA] sm:text-base">
          {isEn
            ? "Three core SmartChili success metrics: diagnosis accuracy on held-out chili photos, share of queries served on-device with no network, and pilot feedback from a farmer group."
            : "Tiga ukuran keberhasilan utama SmartChili: akurasi diagnosis pada foto uji terpisah, porsi kueri yang selesai langsung di perangkat tanpa sinyal, dan catatan umpan balik kelompok tani."}
        </p>
      </div>

      {/* 3 Core Success KPIs */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-[#E2E6DF] bg-white p-5 dark:border-[#263228] dark:bg-[#151C16]">
          <p className="text-xs font-medium text-[#576359] dark:text-[#98A69A]">
            {isEn
              ? "1. Held-Out Chili Photo Accuracy"
              : "1. Akurasi Set Uji Foto Cabai"}
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
            {accuracyPercent !== null
              ? `${accuracyPercent}%`
              : isEn
                ? "Not tested"
                : "Belum diuji"}
          </p>
          <p className="mt-1 text-xs text-[#576359] dark:text-[#98A69A]">
            {benchmarkRows.length > 0
              ? isEn
                ? `${matchedCount} of ${benchmarkRows.length} photos matched (avg ${avgLatencyMs} ms)`
                : `${matchedCount} dari ${benchmarkRows.length} foto cocok (rata-rata ${avgLatencyMs} ms)`
              : isEn
                ? "Run the 4-photo held-out evaluation below to measure accuracy."
                : "Jalankan evaluasi 4 foto set uji di bawah untuk mengukur akurasi."}
          </p>
        </div>

        <div className="rounded-xl border border-[#E2E6DF] bg-white p-5 dark:border-[#263228] dark:bg-[#151C16]">
          <p className="text-xs font-medium text-[#576359] dark:text-[#98A69A]">
            {isEn
              ? "2. Share of Queries Served On-Device (Offline)"
              : "2. Porsi Kueri Selesai Di Perangkat (Tanpa Jaringan)"}
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#15803D] dark:text-[#4ADE80]">
            {totalQueries > 0 ? `${onDevicePercent}%` : "0%"}
          </p>
          <p className="mt-1 font-mono text-xs tabular-nums text-[#576359] dark:text-[#98A69A]">
            {isEn
              ? `${onDeviceQueries} on-device · ${cloudQueries} cloud fallback (of ${totalQueries} queries)`
              : `${onDeviceQueries} lokal · ${cloudQueries} fallback awan (dari ${totalQueries} kueri)`}
          </p>
        </div>

        <div className="rounded-xl border border-[#E2E6DF] bg-white p-5 dark:border-[#263228] dark:bg-[#151C16]">
          <p className="text-xs font-medium text-[#576359] dark:text-[#98A69A]">
            {isEn
              ? "3. Farmer Group Pilot Reports"
              : "3. Catatan Uji Coba Kelompok Tani"}
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
            {isEn ? `${pilotFeedback.length} reports` : `${pilotFeedback.length} laporan`}
          </p>
          <p className="mt-1 text-xs text-[#576359] dark:text-[#98A69A]">
            {pilotFeedback.length > 0
              ? isEn
                ? `Latest: ${pilotFeedback[0].groupName} (${pilotFeedback[0].region})`
                : `Terakhir: ${pilotFeedback[0].groupName} (${pilotFeedback[0].region})`
              : isEn
                ? "Stored locally on device for field extension summary."
                : "Tersimpan lokal di perangkat untuk rekap pendampingan lapangan."}
          </p>
        </div>
      </div>

      {/* Section 1: Held-out Benchmark Runner */}
      <div className="rounded-xl border border-[#E2E6DF] bg-white p-5 dark:border-[#263228] dark:bg-[#151C16] sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-[#141A15] dark:text-[#EDF2EE]">
              {isEn
                ? "Held-Out Accuracy Benchmark (4 Field Cases)"
                : "Pengujian Akurasi Set Uji Terpisah (4 Kasus Lapangan)"}
            </h2>
            <p className="mt-1 text-xs text-[#576359] dark:text-[#98A69A]">
              {isEn
                ? "Compares system diagnoses against reference agronomy labels for Anthracnose, Leaf Curl Virus, Cercospora Spot, and Healthy Crop."
                : "Membandingkan hasil diagnosis sistem terhadap label agronomi rujukan untuk Antraknosa, Virus Kuning, Bercak Cercospora, dan Tanaman Sehat."}
            </p>
          </div>
          {canRunBenchmark ? (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={runningBenchmark !== null}
                onClick={() => runHeldOutEvaluation("local")}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D7DDD4] bg-[#F8F9F7] px-3.5 py-2 text-xs font-semibold text-[#141A15] transition-colors hover:bg-[#ECEFE9] disabled:opacity-50 dark:border-[#2E3C30] dark:bg-[#182019] dark:text-[#EDF2EE] dark:hover:bg-[#202B22] whitespace-nowrap"
              >
                {runningBenchmark === "local" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Cpu className="h-3.5 w-3.5 text-[#B45309] dark:text-amber-300" aria-hidden="true" />
                )}
                <span>{isEn ? "Test On-Device (Offline)" : "Uji Di Perangkat (Luring)"}</span>
              </button>

              <button
                type="button"
                disabled={runningBenchmark !== null || isOffline}
                onClick={() => runHeldOutEvaluation("cloud")}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#15803D] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#166534] disabled:opacity-50 dark:bg-[#149343] dark:hover:bg-[#137337] whitespace-nowrap"
              >
                {runningBenchmark === "cloud" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{isEn ? "Test Cloud Vision (Gemini)" : "Uji Vision Awan (Gemini)"}</span>
              </button>
            </div>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#576359] dark:text-[#98A69A]">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isEn ? "Benchmark restricted" : "Uji akurasi terbatas"}</span>
            </span>
          )}
        </div>

        {benchmarkError && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#991B1B] dark:border-red-800/60 dark:bg-red-950/35 dark:text-red-200"
          >
            {benchmarkError}
          </div>
        )}

        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2E6DF] text-xs font-medium text-[#576359] dark:border-[#263228] dark:text-[#98A69A]">
                <th className="py-2.5 pr-4">{isEn ? "Test Photo Sample" : "Sampel Foto Uji"}</th>
                <th className="py-2.5 pr-4">
                  {isEn ? "Reference Agronomy Label" : "Label Rujukan Agronomi"}
                </th>
                <th className="py-2.5 pr-4">
                  {isEn ? "System Prediction" : "Hasil Prediksi Sistem"}
                </th>
                <th className="py-2.5 pr-4">{isEn ? "Inference Engine" : "Mesin Inferensi"}</th>
                <th className="py-2.5 pr-4 text-right">{isEn ? "Confidence" : "Keyakinan"}</th>
                <th className="py-2.5 text-right">{isEn ? "Status" : "Status"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEFE9] dark:divide-[#222D24]">
              {heldOutTestSet.map((sample) => {
                const row = benchmarkRows.find((r) => r.sampleId === sample.id);
                return (
                  <tr key={sample.id}>
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={sample.imagePath}
                          alt={sample.title}
                          referrerPolicy="no-referrer"
                          className="h-10 w-12 rounded-md border border-[#E2E6DF] object-cover dark:border-[#2E3C30] shrink-0"
                        />
                        <span className="text-xs font-medium text-[#141A15] dark:text-[#EDF2EE]">
                          {sample.title}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-xs text-[#465148] dark:text-[#B8C4BA]">
                      {sample.groundTruthLabel}
                    </td>
                    <td className="py-3 pr-4 text-xs font-medium text-[#141A15] dark:text-[#EDF2EE]">
                      {row ? row.predictedLabel : "—"}
                    </td>
                    <td className="py-3 pr-4 text-xs text-[#576359] dark:text-[#98A69A]">
                      {row
                        ? row.engine === "cloud-gemini-4-hydrogen"
                          ? "Cloud Gemini"
                          : row.engine === "on-device-gemini-nano"
                            ? "Gemini Nano"
                            : isEn
                              ? "Local Triage"
                              : "Triage Lokal"
                        : isEn
                          ? "Not run yet"
                          : "Belum dijalankan"}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums text-[#465148] dark:text-[#B8C4BA]">
                      {row ? `${row.confidencePercent}% · ${row.latencyMs} ms` : "—"}
                    </td>
                    <td className="py-3 text-right text-xs">
                      {!row ? (
                        <span className="text-[#8A958B] dark:text-[#6C7A6E]">
                          {isEn ? "Pending" : "Menunggu"}
                        </span>
                      ) : row.matched ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#15803D] dark:text-[#4ADE80]">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{isEn ? "Matched" : "Cocok"}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-semibold text-[#B91C1C] dark:text-red-300">
                          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{isEn ? "Mismatch" : "Berbeda"}</span>
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Section 2 & 3 Split: Inference Routing Log + Farmer Group Pilot Feedback */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Routing Audit Ledger */}
        <div className="min-w-0 rounded-xl border border-[#E2E6DF] bg-white p-4 dark:border-[#263228] dark:bg-[#151C16] sm:p-6 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-[#141A15] dark:text-[#EDF2EE]">
              {isEn ? "Session Hybrid Routing Ledger" : "Catatan Rute Hibrida Sesi Ini"}
            </h2>
            <span className="font-mono text-xs tabular-nums text-[#576359] dark:text-[#98A69A]">
              {isEn ? `${inferenceLogs.length} queries` : `${inferenceLogs.length} kueri`}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#576359] dark:text-[#98A69A]">
            {isEn
              ? "Shows automatic split between on-device offline inference and cloud fallback."
              : "Menunjukkan pembagian otomatis antara pemrosesan di perangkat (tanpa jaringan) dan fallback awan."}
          </p>

          {inferenceLogs.length === 0 ? (
            <p className="mt-5 text-sm text-[#576359] dark:text-[#98A69A]">
              {isEn
                ? "No queries logged yet. Inspect a plant photo, ask a market question, or run the held-out benchmark above."
                : "Belum ada kueri tercatat. Coba periksa foto tanaman, ajukan pertanyaan harga, atau jalankan uji set terpisah di atas."}
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-[#ECEFE9] dark:divide-[#222D24]">
              {inferenceLogs.slice(0, 8).map((log) => (
                <li key={log.id} className="py-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#141A15] dark:text-[#EDF2EE]">
                      {log.servedOnDevice ? (
                        <Cpu className="h-3.5 w-3.5 text-[#B45309] dark:text-amber-300" aria-hidden="true" />
                      ) : (
                        <Cloud className="h-3.5 w-3.5 text-[#15803D] dark:text-[#4ADE80]" aria-hidden="true" />
                      )}
                      <span>
                        {isEn
                          ? log.feature === "Dokter Tanaman"
                            ? "Plant Doctor"
                            : log.feature === "Penasihat Harga"
                              ? "Price Advisor"
                              : log.feature === "Uji Set Terpisah"
                                ? "Held-Out Test"
                                : log.feature
                          : log.feature === "Plant Doctor"
                            ? "Dokter Tanaman"
                            : log.feature === "Price Advisor"
                              ? "Penasihat Harga"
                              : log.feature === "Held-Out Test"
                                ? "Uji Set Terpisah"
                                : log.feature}
                      </span>
                    </span>
                    <span className="font-mono tabular-nums text-[#576359] dark:text-[#98A69A]">
                      {log.servedOnDevice
                        ? isEn
                          ? "On-Device"
                          : "Di Perangkat"
                        : isEn
                          ? "Cloud"
                          : "Awan"}{" "}
                      · {log.latencyMs} ms
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[#576359] dark:text-[#98A69A]">{log.summary}</p>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Farmer Group Pilot Feedback Form & Saved Reports */}
        <div className="min-w-0 rounded-xl border border-[#E2E6DF] bg-white p-4 dark:border-[#263228] dark:bg-[#151C16] sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-[#15803D] dark:text-[#4ADE80]" aria-hidden="true" />
              <h2 className="font-display text-base font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                {isEn
                  ? "Farmer Group Pilot Feedback Form"
                  : "Formulir Umpan Balik Uji Coba Kelompok Tani"}
              </h2>
            </div>
            {canSubmitFeedback && (
              <button
                type="button"
                onClick={fillTemplateFeedback}
                className="text-xs font-medium text-[#15803D] underline-offset-4 hover:underline dark:text-[#4ADE80]"
              >
                {isEn ? "Fill Sample Report" : "Isi Contoh Laporan"}
              </button>
            )}
          </div>
          <p className="mt-1 text-xs text-[#576359] dark:text-[#98A69A]">
            {isEn
              ? "Record observations from a farmer group after testing Plant Doctor and Price Advisor in the field."
              : "Catat hasil pendampingan satu kelompok tani setelah mencoba Dokter Tanaman dan Penasihat Harga di lapangan."}
          </p>

          {canSubmitFeedback ? (
            <form onSubmit={handleSubmitFeedback} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="fb-group"
                    className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
                  >
                    {isEn ? "Farmer Group Name" : "Nama Kelompok Tani"}
                  </label>
                  <input
                    id="fb-group"
                    required
                    type="text"
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                    placeholder="e.g., Poktan Tani Makmur"
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 text-sm text-[#141A15] placeholder:text-[#8A958B] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE] dark:placeholder:text-[#6C7A6E]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="fb-region"
                    className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
                  >
                    {isEn ? "District / Production Hub" : "Kecamatan / Sentra"}
                  </label>
                  <input
                    id="fb-region"
                    required
                    type="text"
                    value={region}
                    onChange={(e) => setRegion(e.target.value)}
                    placeholder={isEn ? "e.g., Cikajang, Garut" : "Misal: Cikajang, Garut"}
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 text-sm text-[#141A15] placeholder:text-[#8A958B] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE] dark:placeholder:text-[#6C7A6E]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="fb-members"
                    className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
                  >
                    {isEn ? "Members Attended" : "Jumlah Anggota Hadir"}
                  </label>
                  <input
                    id="fb-members"
                    type="number"
                    min={1}
                    max={500}
                    value={memberCount}
                    onChange={(e) => setMemberCount(e.target.value)}
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 font-mono text-sm tabular-nums text-[#141A15] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="fb-r1"
                    className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
                  >
                    {isEn ? "Diagnosis Clarity (1–5)" : "Kejelasan Diagnosis (1–5)"}
                  </label>
                  <select
                    id="fb-r1"
                    value={diagnosisClarityRating}
                    onChange={(e) => setDiagnosisClarityRating(e.target.value)}
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 text-sm text-[#141A15] dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
                  >
                    <option value="5">{isEn ? "5 — Very Clear" : "5 — Sangat Jelas"}</option>
                    <option value="4">{isEn ? "4 — Clear" : "4 — Jelas"}</option>
                    <option value="3">{isEn ? "3 — Fair" : "3 — Cukup"}</option>
                    <option value="2">{isEn ? "2 — Unclear" : "2 — Kurang Jelas"}</option>
                    <option value="1">{isEn ? "1 — Confusing" : "1 — Sulit Dipahami"}</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="fb-r2"
                    className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
                  >
                    {isEn ? "Timing Usefulness (1–5)" : "Manfaat Jadwal Tanam (1–5)"}
                  </label>
                  <select
                    id="fb-r2"
                    value={timingUsefulnessRating}
                    onChange={(e) => setTimingUsefulnessRating(e.target.value)}
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 text-sm text-[#141A15] dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
                  >
                    <option value="5">{isEn ? "5 — Very Helpful" : "5 — Sangat Membantu"}</option>
                    <option value="4">{isEn ? "4 — Helpful" : "4 — Membantu"}</option>
                    <option value="3">{isEn ? "3 — Fair" : "3 — Cukup"}</option>
                    <option value="2">{isEn ? "2 — Less Relevant" : "2 — Kurang Relevan"}</option>
                    <option value="1">{isEn ? "1 — Not Helpful" : "1 — Tidak Membantu"}</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="fb-r3"
                    className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
                  >
                    {isEn ? "Language Ease (1–5)" : "Kemudahan Bahasa (1–5)"}
                  </label>
                  <select
                    id="fb-r3"
                    value={languageEaseRating}
                    onChange={(e) => setLanguageEaseRating(e.target.value)}
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 text-sm text-[#141A15] dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
                  >
                    <option value="5">{isEn ? "5 — Very Easy" : "5 — Sangat Mudah"}</option>
                    <option value="4">{isEn ? "4 — Easy" : "4 — Mudah"}</option>
                    <option value="3">{isEn ? "3 — Fair" : "3 — Cukup"}</option>
                    <option value="2">{isEn ? "2 — Too Technical" : "2 — Terlalu Teknis"}</option>
                    <option value="1">{isEn ? "1 — Difficult" : "1 — Sulit"}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="fb-spray"
                    className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
                  >
                    {isEn ? "Spraying Impact" : "Dampak Penyemprotan"}
                  </label>
                  <select
                    id="fb-spray"
                    value={sprayOption}
                    onChange={(e) => setSprayOption(e.target.value as SprayImpactCode)}
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 text-xs text-[#141A15] dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
                  >
                    <option value="reduced_unnecessary">
                      {sprayLabel("reduced_unnecessary")}
                    </option>
                    <option value="targeted_choice">{sprayLabel("targeted_choice")}</option>
                    <option value="no_change">{sprayLabel("no_change")}</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="fb-plant"
                    className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
                  >
                    {isEn ? "Planting Plan Adjustment" : "Rencana Pola Tanam"}
                  </label>
                  <select
                    id="fb-plant"
                    value={plantingOption}
                    onChange={(e) => setPlantingOption(e.target.value as PlantingChangeCode)}
                    className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 text-xs text-[#141A15] dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
                  >
                    <option value="stagger_two_waves">
                      {plantingLabel("stagger_two_waves")}
                    </option>
                    <option value="shift_avoid_glut">{plantingLabel("shift_avoid_glut")}</option>
                    <option value="keep_original">{plantingLabel("keep_original")}</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="fb-notes"
                  className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
                >
                  {isEn ? "Qualitative Farmer Notes" : "Catatan Kualitatif Petani"}
                </label>
                <textarea
                  id="fb-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={
                    isEn
                      ? "Suggestions on local terms, field camera ergonomics, or market feedback..."
                      : "Saran perbaikan istilah lokal, kendala kamera di lahan, atau masukan pasar..."
                  }
                  className="mt-1 w-full rounded-lg border border-[#D7DDD4] bg-white p-3 text-sm text-[#141A15] placeholder:text-[#8A958B] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE] dark:placeholder:text-[#6C7A6E]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="submit"
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#15803D] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#166534] dark:bg-[#149343] dark:hover:bg-[#137337]"
                >
                  <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {isEn
                      ? "Save Farmer Group Feedback"
                      : "Simpan Umpan Balik Kelompok Tani"}
                  </span>
                </button>
                {feedbackSavedNotice && (
                  <span className="text-xs font-medium text-[#15803D] dark:text-[#4ADE80]">
                    {isEn
                      ? "Pilot feedback report saved on device."
                      : "Laporan uji coba tersimpan di perangkat."}
                  </span>
                )}
              </div>
            </form>
          ) : (
            <div className="mt-4 rounded-lg border border-dashed border-[#D7DDD4] bg-[#F8F9F7] p-4 text-xs text-[#465148] dark:border-[#2E3C30] dark:bg-[#1B241C] dark:text-[#B8C4BA]">
              <div className="flex items-start gap-2.5">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#576359] dark:text-[#98A69A]" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                    {isEn
                      ? "Feedback submission is restricted for your role"
                      : "Pengiriman umpan balik dibatasi untuk peran Anda"}
                  </p>
                  <p className="mt-1 leading-relaxed">
                    {isEn
                      ? "Switch to an Admin or Agronomist account to record new farmer group pilot reports."
                      : "Beralih ke akun Admin atau Agronomis untuk mencatat laporan uji coba kelompok tani baru."}
                  </p>
                </div>
              </div>
            </div>
          )}

          {pilotFeedback.length > 0 && (
            <div className="mt-6 space-y-3 border-t border-[#ECEFE9] pt-5 dark:border-[#222D24]">
              <h3 className="text-xs font-semibold text-[#576359] dark:text-[#98A69A]">
                {isEn ? "Saved Pilot Feedback History" : "Riwayat Umpan Balik Tersimpan"}
              </h3>
              {pilotFeedback.map((fb) => (
                <div
                  key={fb.id}
                  className="rounded-lg border border-[#E2E6DF] bg-[#F8F9F7] p-3.5 text-xs dark:border-[#263228] dark:bg-[#1B241C]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                      {fb.groupName} · {fb.region}
                    </span>
                    <span className="font-mono tabular-nums text-[#576359] dark:text-[#98A69A]">
                      {isEn
                        ? `${fb.memberCount} farmers · ${fb.createdAt}`
                        : `${fb.memberCount} petani · ${fb.createdAt}`}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[#465148] dark:text-[#B8C4BA]">
                    {isEn
                      ? `Diagnosis ${fb.diagnosisClarityRating}/5 · Timing ${fb.timingUsefulnessRating}/5 · Language ${fb.languageEaseRating}/5`
                      : `Diagnosis ${fb.diagnosisClarityRating}/5 · Jadwal Tanam ${fb.timingUsefulnessRating}/5 · Bahasa ${fb.languageEaseRating}/5`}
                  </p>
                  <p className="mt-1 text-[#2D382F] dark:text-[#D5DFD6]">
                    {fb.sprayReductionReported} · {fb.plantingChangeReported}
                  </p>
                  {fb.notes && (
                    <p className="mt-1.5 italic text-[#465148] dark:text-[#B8C4BA]">“{fb.notes}”</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
