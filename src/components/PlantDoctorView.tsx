import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Cloud,
  Cpu,
  ImageOff,
  Loader2,
  Lock,
  ShieldAlert,
  Sprout,
  Upload,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import {
  getHeldOutTestSet,
  getSymptomChips,
  getVarietyLocalized,
} from "../data/chiliData";
import { diagnoseChiliPlant } from "../services/hybridAi";
import type {
  AppLanguage,
  ChiliVarietyId,
  InferenceEngine,
  InferenceLogEntry,
  PlantScanRecord,
  SeverityLevel,
} from "../types";

interface PlantDoctorViewProps {
  language: AppLanguage;
  isOffline: boolean;
  scanHistory: PlantScanRecord[];
  onSaveScan: (record: PlantScanRecord) => void;
  onUpdateScan: (record: PlantScanRecord) => void;
  onLogInference: (entry: InferenceLogEntry) => void;
  fileInputTriggerRef: React.RefObject<HTMLInputElement | null>;
}

function engineDisplayName(engine: InferenceEngine, lang: AppLanguage): string {
  const isEn = lang === "en";
  if (engine === "on-device-gemini-nano") {
    return isEn ? "On-Device (Gemini Nano)" : "Di Perangkat (Gemini Nano)";
  }
  if (engine === "on-device-cached-triage") {
    return isEn ? "On-Device (Offline Local Triage)" : "Di Perangkat (Triage Lokal Luring)";
  }
  return isEn ? "Cloud Fallback (Gemini 4 Hydrogen)" : "Fallback Awan (Gemini 4 Hydrogen)";
}

function severityVisual(level: SeverityLevel, lang: AppLanguage) {
  const isEn = lang === "en";
  switch (level) {
    case "Berat":
      return {
        label: isEn ? "Severe — Immediate Action Needed" : "Keparahan Berat — Penanganan Segera",
        colorClass: "text-[#B91C1C] dark:text-red-300",
        bgClass: "bg-[#FEF2F2] border-[#FECACA] dark:bg-red-950/35 dark:border-red-800/60",
        Icon: ShieldAlert,
      };
    case "Sedang":
      return {
        label: isEn ? "Moderate — Targeted Control" : "Keparahan Sedang — Kendalikan Terarah",
        colorClass: "text-[#B45309] dark:text-amber-300",
        bgClass: "bg-[#FFFBEB] border-[#FDE68A] dark:bg-amber-950/35 dark:border-amber-800/60",
        Icon: AlertTriangle,
      };
    case "Sehat":
      return {
        label: isEn ? "Healthy — No Spray Needed" : "Kondisi Sehat — Tidak Perlu Semprot",
        colorClass: "text-[#15803D] dark:text-emerald-300",
        bgClass: "bg-[#F0FDF4] border-[#BBF7D0] dark:bg-emerald-950/35 dark:border-emerald-800/60",
        Icon: CheckCircle2,
      };
    default:
      return {
        label: isEn ? "Mild — Scout & Sanitize" : "Keparahan Ringan — Pantau & Sanitasi",
        colorClass: "text-[#15803D] dark:text-emerald-300",
        bgClass: "bg-[#F0FDF4] border-[#BBF7D0] dark:bg-emerald-950/35 dark:border-emerald-800/60",
        Icon: Sprout,
      };
  }
}

export function PlantDoctorView({
  language,
  isOffline,
  scanHistory,
  onSaveScan,
  onUpdateScan,
  onLogInference,
  fileInputTriggerRef,
}: PlantDoctorViewProps) {
  const isEn = language === "en";
  const { can } = useAuth();
  const canDiagnose = can("doctor:diagnose");
  const samples = getHeldOutTestSet(language);
  const symptomChips = getSymptomChips(language);
  const defaultSample = samples[0];

  const [imageSrc, setImageSrc] = useState<string>(defaultSample.imagePath);
  const [imageLabel, setImageLabel] = useState<string>(defaultSample.title);
  const [imgBroken, setImgBroken] = useState(false);

  const [varietyId, setVarietyId] = useState<ChiliVarietyId>(defaultSample.varietyId);
  const [organType, setOrganType] = useState<"Buah" | "Daun" | "Tanaman">(defaultSample.organType);
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>(defaultSample.observedSymptoms);
  const [symptomNotes, setSymptomNotes] = useState<string>("");
  const [preferOnDevice, setPreferOnDevice] = useState<boolean>(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeResult, setActiveResult] = useState<PlantScanRecord | null>(
    scanHistory[0] || null
  );
  const localDropRef = useRef<HTMLDivElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const handleFileChange = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setImageSrc(String(reader.result));
      setImageLabel(file.name);
      setImgBroken(false);
      setErrorMsg(null);
      setSelectedSymptoms([]);
    };
    reader.readAsDataURL(file);
  };

  const handleSelectSample = (sampleId: string) => {
    const found = samples.find((s) => s.id === sampleId);
    if (!found) return;
    setImageSrc(found.imagePath);
    setImageLabel(found.title);
    setVarietyId(found.varietyId);
    setOrganType(found.organType);
    setSelectedSymptoms(found.observedSymptoms);
    setImgBroken(false);
    setErrorMsg(null);
  };

  const toggleSymptom = (id: string) => {
    setSelectedSymptoms((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const organDisplayLabel = (organ: "Buah" | "Daun" | "Tanaman") => {
    if (!isEn) return organ;
    if (organ === "Buah") return "Fruit";
    if (organ === "Daun") return "Leaf";
    return "Whole Plant";
  };

  const runDiagnosis = async (forceOfflineMode?: boolean) => {
    if (!canDiagnose) return;
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setLoading(true);
    setErrorMsg(null);
    const effectiveOffline = forceOfflineMode ?? isOffline;
    try {
      const output = await diagnoseChiliPlant({
        imageSrc,
        imageLabel,
        varietyId,
        organType,
        selectedSymptoms,
        symptomNotes,
        isOffline: effectiveOffline,
        preferOnDevice,
        language,
        signal: controller.signal,
      });

      const record: PlantScanRecord = {
        id: `scan-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString(isEn ? "en-US" : "id-ID", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        varietyLabel: getVarietyLocalized(varietyId, language).shortCode,
        organType,
        imagePreview: imageSrc,
        imageLabel,
        engine: output.engine,
        offlineAtTime: effectiveOffline,
        routeReason: output.routeReason,
        latencyMs: output.latencyMs,
        diagnosis: output.diagnosis,
        needsCloudVerification: output.needsCloudVerification,
      };

      setActiveResult(record);
      onSaveScan(record);
      onLogInference({
        id: `log-${Date.now()}`,
        timestamp: record.timestamp,
        feature: "Dokter Tanaman",
        engine: output.engine,
        servedOnDevice: output.servedOnDevice,
        offlineAtTime: effectiveOffline,
        latencyMs: output.latencyMs,
        summary: `${output.diagnosis.diagnosisName} (${organDisplayLabel(organType)})`,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isEn
          ? "Error while analyzing plant photo."
          : "Terjadi kendala saat menganalisis foto tanaman."
      );
    } finally {
      setLoading(false);
    }
  };

  const verifySavedWithCloud = async (record: PlantScanRecord) => {
    if (!canDiagnose || isOffline) return;
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setLoading(true);
    setErrorMsg(null);
    try {
      const output = await diagnoseChiliPlant({
        imageSrc: record.imagePreview,
        imageLabel: record.imageLabel,
        varietyId,
        organType: record.organType as "Buah" | "Daun" | "Tanaman",
        selectedSymptoms,
        symptomNotes,
        isOffline: false,
        preferOnDevice: false,
        language,
        signal: controller.signal,
      });
      const updated: PlantScanRecord = {
        ...record,
        engine: output.engine,
        offlineAtTime: false,
        routeReason: isEn
          ? "Re-verified via cloud fallback once signal returned"
          : "Diverifikasi ulang melalui fallback awan saat sinyal kembali",
        latencyMs: output.latencyMs,
        diagnosis: output.diagnosis,
        needsCloudVerification: false,
      };
      setActiveResult(updated);
      onUpdateScan(updated);
      onLogInference({
        id: `log-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString(isEn ? "en-US" : "id-ID", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        feature: "Dokter Tanaman",
        engine: output.engine,
        servedOnDevice: false,
        offlineAtTime: false,
        latencyMs: output.latencyMs,
        summary: `${isEn ? "Cloud verify" : "Verifikasi awan"}: ${output.diagnosis.diagnosisName}`,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isEn
          ? "Cloud verification failed."
          : "Gagal melakukan verifikasi awan."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section aria-labelledby="dokter-tanaman-heading" className="space-y-8">
      <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <h1
            id="dokter-tanaman-heading"
            className="font-display text-2xl font-bold tracking-tight text-[#141A15] dark:text-[#EDF2EE] sm:text-3xl"
            style={{ textWrap: "balance" }}
          >
            {isEn ? "Chili Plant Doctor" : "Dokter Tanaman Cabai"}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#465148] dark:text-[#B8C4BA] sm:text-base">
            {isEn
              ? "Photograph a chili leaf or fruit to separate anthracnose from leaf spot or viral curl, complete with severity guidance and targeted spraying next steps."
              : "Foto daun atau buah cabai untuk membedakan antraknosa (patek) dari bercak daun maupun serangan virus, lengkap dengan panduan keparahan dan langkah semprot yang tepat sasaran."}
          </p>
        </div>
        <div className="text-xs text-[#576359] dark:text-[#98A69A]">
          <span>{isEn ? "Offline triage on phone" : "Triage luring di ponsel"}</span>
          <span aria-hidden="true" className="mx-1.5">·</span>
          <span>{isEn ? "Auto cloud fallback when needed" : "Otomatis ke awan saat perlu analisis penuh"}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left Column */}
        <div className="min-w-0 rounded-xl border border-[#E2E6DF] bg-white p-4 dark:border-[#263228] dark:bg-[#151C16] sm:p-6 lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <h2 className="font-display text-base font-semibold text-[#141A15] dark:text-[#EDF2EE]">
              {isEn ? "1. Photo & Field Observation" : "1. Foto & Pengamatan Lapangan"}
            </h2>
            <button
              type="button"
              onClick={() => fileInputTriggerRef.current?.click()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D7DDD4] bg-[#F8F9F7] px-3 py-1.5 text-xs font-semibold text-[#141A15] transition-colors hover:bg-[#ECEFE9] dark:border-[#2E3C30] dark:bg-[#182019] dark:text-[#EDF2EE] dark:hover:bg-[#202B22] whitespace-nowrap shrink-0"
            >
              <Camera className="h-3.5 w-3.5 text-[#15803D] dark:text-[#4ADE80]" aria-hidden="true" />
              <span>{isEn ? "Take / Upload Photo" : "Ambil / Unggah Foto"}</span>
            </button>
            <input
              ref={fileInputTriggerRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              onChange={(e) => handleFileChange(e.target.files?.[0])}
            />
          </div>

          <div
            ref={localDropRef}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleFileChange(e.dataTransfer.files?.[0]);
            }}
            className="mt-4 overflow-hidden rounded-lg border border-[#E2E6DF] bg-[#F2F4F0] dark:border-[#263228] dark:bg-[#0F1410]"
          >
            {!imgBroken ? (
              <div className="relative aspect-[4/3] w-full">
                <img
                  src={imageSrc}
                  alt={isEn ? `Chili plant sample: ${imageLabel}` : `Foto sampel tanaman cabai: ${imageLabel}`}
                  referrerPolicy="no-referrer"
                  onError={() => setImgBroken(true)}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent px-3.5 py-2.5 text-xs text-white">
                  <span className="font-medium">{imageLabel}</span>
                </div>
              </div>
            ) : (
              <div className="flex aspect-[4/3] flex-col items-center justify-center gap-2 p-6 text-center text-[#576359] dark:text-[#98A69A]">
                <ImageOff className="h-8 w-8 text-[#9BA59C]" aria-hidden="true" />
                <p className="text-sm font-medium text-[#141A15] dark:text-[#EDF2EE]">{imageLabel}</p>
                <p className="text-xs">
                  {isEn
                    ? "Preview unavailable; please re-upload from your device."
                    : "Pratinjau foto tidak tersedia; silakan unggah ulang foto dari perangkat."}
                </p>
              </div>
            )}
          </div>

          <div className="mt-4">
            <p className="text-xs font-medium text-[#465148] dark:text-[#B8C4BA]">
              {isEn ? "Or test quickly with field sample photos:" : "Atau uji cepat dengan contoh foto lapangan:"}
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {samples.map((sample) => {
                const isSelected = imageSrc === sample.imagePath;
                const shortTag =
                  sample.groundTruthKey === "anthracnose"
                    ? isEn ? "Anthracnose" : "Patek"
                    : sample.groundTruthKey === "leaf_curl_virus"
                    ? "Virus"
                    : sample.groundTruthKey === "cercospora"
                    ? isEn ? "Leaf Spot" : "Bercak"
                    : isEn ? "Healthy" : "Sehat";

                return (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => handleSelectSample(sample.id)}
                    className={`group overflow-hidden rounded-lg border text-left transition-colors ${
                      isSelected
                        ? "border-[#15803D] ring-2 ring-[#15803D]/20 dark:border-[#4ADE80] dark:ring-[#4ADE80]/25"
                        : "border-[#E2E6DF] hover:border-[#9BA59C] dark:border-[#263228] dark:hover:border-[#3E5041]"
                    }`}
                    title={sample.title}
                  >
                    <div className="aspect-[4/3] w-full bg-[#F2F4F0] dark:bg-[#0F1410]">
                      <img
                        src={sample.imagePath}
                        alt={sample.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <span className="block truncate px-1.5 py-1 text-[11px] font-medium text-[#2D382F] dark:text-[#D5DFD6]">
                      {shortTag}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]">
                {isEn ? "Plant Part" : "Bagian Tanaman"}
              </label>
              <div className="mt-1.5 flex rounded-lg border border-[#D7DDD4] bg-[#F8F9F7] p-0.5 dark:border-[#2E3C30] dark:bg-[#0F1410]">
                {(["Buah", "Daun", "Tanaman"] as const).map((organ) => (
                  <button
                    key={organ}
                    type="button"
                    onClick={() => setOrganType(organ)}
                    className={`min-h-[36px] flex-1 rounded-md px-2 text-xs font-medium transition-colors whitespace-nowrap ${
                      organType === organ
                        ? "bg-white text-[#141A15] shadow-xs dark:bg-[#1F2920] dark:text-[#EDF2EE]"
                        : "text-[#576359] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
                    }`}
                  >
                    {organDisplayLabel(organ)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="doctor-variety" className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]">
                {isEn ? "Chili Type" : "Jenis Cabai"}
              </label>
              <select
                id="doctor-variety"
                value={varietyId}
                onChange={(e) => setVarietyId(e.target.value as ChiliVarietyId)}
                className="mt-1.5 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 text-xs font-medium text-[#141A15] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
              >
                <option value="cmk">{getVarietyLocalized("cmk", language).name}</option>
                <option value="crm">{getVarietyLocalized("crm", language).name}</option>
                <option value="cmb">{getVarietyLocalized("cmb", language).name}</option>
              </select>
            </div>
          </div>

          <div className="mt-4">
            <p className="text-xs font-medium text-[#465148] dark:text-[#B8C4BA]">
              {isEn
                ? "Additional visible signs (improves offline triage):"
                : "Ciri tambahan yang terlihat (membantu triage tanpa sinyal):"}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {symptomChips.map((chip) => {
                const active = selectedSymptoms.includes(chip.id);
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => toggleSymptom(chip.id)}
                    className={`min-h-[36px] rounded-lg border px-2.5 py-1 text-left text-xs transition-colors ${
                      active
                        ? "border-[#15803D] bg-[#F0FDF4] font-medium text-[#14532D] dark:border-[#4ADE80] dark:bg-[#0B1C16] dark:text-emerald-200"
                        : "border-[#E2E6DF] bg-[#F8F9F7] text-[#465148] hover:border-[#9BA59C] dark:border-[#263228] dark:bg-[#182019] dark:text-[#B8C4BA] dark:hover:border-[#3E5041]"
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-4">
            <label htmlFor="symptom-notes" className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]">
              {isEn ? "Short Farmer Notes (optional)" : "Catatan Singkat Petani (opsional)"}
            </label>
            <input
              id="symptom-notes"
              type="text"
              value={symptomNotes}
              onChange={(e) => setSymptomNotes(e.target.value)}
              placeholder={
                isEn
                  ? "e.g. appeared after 3 days of rain, only on 5 border plants"
                  : "Misal: muncul setelah hujan 3 hari, baru di 5 pohon pinggir"
              }
              className="mt-1.5 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 text-sm text-[#141A15] placeholder:text-[#8A958B] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE] dark:placeholder:text-[#6B7A6D]"
            />
          </div>

          <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#ECEFE9] pt-4 dark:border-[#263228]">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#465148] dark:text-[#B8C4BA]">
              <input
                type="checkbox"
                checked={preferOnDevice}
                onChange={(e) => setPreferOnDevice(e.target.checked)}
                className="h-4 w-4 rounded border-[#CBD5C8] accent-[#15803D]"
              />
              <span>
                {isEn ? "Prefer on-device processing (save data)" : "Utamakan proses di perangkat (hemat kuota)"}
              </span>
            </label>
          </div>

          {canDiagnose ? (
            <button
              type="button"
              disabled={loading}
              onClick={() => runDiagnosis()}
              className="mt-4 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#15803D] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#166534] disabled:opacity-60 dark:bg-[#149343] dark:hover:bg-[#137337]"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>{isEn ? "Analyzing Plant Photo..." : "Menganalisis Foto Tanaman..."}</span>
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {isOffline || preferOnDevice
                      ? isEn
                        ? "Diagnose On-Device (Offline)"
                        : "Periksa di Perangkat (Tanpa Sinyal)"
                      : isEn
                      ? "Inspect & Diagnose Plant"
                      : "Periksa & Diagnosis Tanaman"}
                  </span>
                </>
              )}
            </button>
          ) : (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-[#E2E6DF] bg-[#F8F9F7] px-3.5 py-2.5 text-xs text-[#465148] dark:border-[#263228] dark:bg-[#0F1410] dark:text-[#B8C4BA]">
              <Lock className="h-4 w-4 shrink-0 text-[#B45309] dark:text-amber-300" aria-hidden="true" />
              <span>
                {isEn
                  ? "Running plant diagnostics requires Farmer, Agronomist, or Admin access."
                  : "Menjalankan diagnosis penyakit memerlukan peran Petani, Agronomis, atau Admin."}
              </span>
            </div>
          )}
        </div>

        {/* Right Column */}
        <div className="min-w-0 rounded-xl border border-[#E2E6DF] bg-white p-4 dark:border-[#263228] dark:bg-[#151C16] sm:p-6 lg:col-span-7">
          {errorMsg && (
            <div
              role="alert"
              className="mb-5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#991B1B] dark:border-red-800/60 dark:bg-red-950/35 dark:text-red-200"
            >
              <p className="font-semibold">
                {isEn ? "Cloud connection issue" : "Koneksi awan terkendala"}
              </p>
              <p className="mt-1 text-xs leading-relaxed">{errorMsg}</p>
              <button
                type="button"
                onClick={() => runDiagnosis(true)}
                className="mt-3 min-h-[36px] rounded-lg border border-[#991B1B]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#991B1B] hover:bg-[#FEF2F2] dark:border-red-700/60 dark:bg-[#131914] dark:text-red-200"
              >
                {isEn
                  ? "Continue with On-Device Offline Triage"
                  : "Lanjutkan dengan Triage Luring di Perangkat"}
              </button>
            </div>
          )}

          {!activeResult ? (
            <div className="flex min-h-[420px] flex-col items-center justify-center text-center">
              <Sprout className="h-10 w-10 text-[#15803D] dark:text-[#4ADE80]" aria-hidden="true" />
              <h2 className="mt-3 font-display text-lg font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                {isEn ? "Ready to Inspect Chili Leaves or Fruit" : "Siap Memeriksa Daun atau Buah Cabai"}
              </h2>
              <p className="mt-1.5 max-w-md text-sm leading-relaxed text-[#576359] dark:text-[#98A69A]">
                {isEn
                  ? "Pick one of the sample field photos on the left or upload your own photo, then run inspection. In zero-signal areas, triage runs directly on your device."
                  : "Pilih salah satu contoh foto lapangan di sebelah kiri atau unggah foto dari kebun, lalu tekan tombol periksa. Di area tanpa sinyal, hasil tetap keluar langsung dari perangkat Anda."}
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="border-b border-[#ECEFE9] pb-4 dark:border-[#263228]">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#576359] dark:text-[#98A69A]">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#2D382F] dark:text-[#D5DFD6]">
                    {activeResult.engine === "cloud-gemini-4-hydrogen" ? (
                      <Cloud className="h-3.5 w-3.5 text-[#15803D] dark:text-[#4ADE80]" aria-hidden="true" />
                    ) : (
                      <Cpu className="h-3.5 w-3.5 text-[#B45309] dark:text-amber-400" aria-hidden="true" />
                    )}
                    <span>{engineDisplayName(activeResult.engine, language)}</span>
                  </span>
                  <div className="flex items-center gap-2 font-mono tabular-nums">
                    <span>{activeResult.timestamp}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeResult.latencyMs} ms</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {isEn ? "Confidence" : "Keyakinan"} {activeResult.diagnosis.confidencePercent}%
                    </span>
                  </div>
                </div>

                <h2 className="mt-2 font-display text-xl font-bold text-[#141A15] dark:text-[#EDF2EE] sm:text-2xl">
                  {activeResult.diagnosis.diagnosisName}
                </h2>
                <p className="mt-1 text-xs text-[#576359] dark:text-[#98A69A]">
                  {isEn ? "Category" : "Kategori"}: {activeResult.diagnosis.category}
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  {isEn ? "Variety" : "Varietas"}: {activeResult.varietyLabel}
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  {isEn ? "Route" : "Rute"}: {activeResult.routeReason}
                </p>

                {activeResult.needsCloudVerification && !isOffline && canDiagnose && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E2E6DF] bg-[#F8F9F7] px-3.5 py-2.5 text-xs text-[#2D382F] dark:border-[#263228] dark:bg-[#1B241C] dark:text-[#D5DFD6]">
                    <span>
                      {isEn
                        ? "Created offline on-device. Signal is now available if you want full cloud photo verification."
                        : "Hasil ini dibuat secara luring di ponsel. Sinyal kini tersedia bila ingin verifikasi gambar penuh di awan."}
                    </span>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => verifySavedWithCloud(activeResult)}
                      className="min-h-[34px] rounded-md bg-[#15803D] px-3 py-1 text-xs font-semibold text-white hover:bg-[#166534] dark:bg-[#149343] whitespace-nowrap shrink-0"
                    >
                      {isEn ? "Verify via Cloud" : "Verifikasi via Awan"}
                    </button>
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-xs font-semibold tracking-wide text-[#576359] dark:text-[#98A69A]">
                  {isEn ? "Plain-Language Summary" : "Penjelasan Ringkas"}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#141A15] dark:text-[#EDF2EE]">
                  {activeResult.diagnosis.summarySimpleBahasa}
                </p>
              </div>

              {(() => {
                const sev = severityVisual(activeResult.diagnosis.severityLevel, language);
                const SevIcon = sev.Icon;
                return (
                  <div className={`rounded-lg border p-4 ${sev.bgClass}`}>
                    <div className={`flex items-center gap-2 text-sm font-semibold ${sev.colorClass}`}>
                      <SevIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{sev.label}</span>
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#2D382F] dark:text-[#D5DFD6]">
                      {activeResult.diagnosis.severityGuidance}
                    </p>
                  </div>
                );
              })()}

              <div>
                <h3 className="font-display text-sm font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                  {isEn ? "Anthracnose vs. Other Possibilities" : "Pembanding Antraknosa vs Masalah Lain"}
                </h3>
                <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-[#465148] dark:text-[#B8C4BA]">
                  {activeResult.diagnosis.differentialDiagnoses.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#9BA59C] dark:bg-[#576359] shrink-0" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="border-t border-[#ECEFE9] pt-4 dark:border-[#263228]">
                <h3 className="font-display text-sm font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                  {isEn ? "Targeted Spraying Guidance" : "Panduan Penyemprotan Terarah"}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#465148] dark:text-[#B8C4BA]">
                  {activeResult.diagnosis.sprayingGuidance}
                </p>
              </div>

              <div className="border-t border-[#ECEFE9] pt-4 dark:border-[#263228]">
                <h3 className="font-display text-sm font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                  {isEn ? "Recommended Next Steps" : "Langkah Selanjutnya di Kebun"}
                </h3>
                <ol className="mt-2.5 space-y-2 text-sm leading-relaxed text-[#141A15] dark:text-[#EDF2EE]">
                  {activeResult.diagnosis.nextSteps.map((step, idx) => (
                    <li key={idx} className="flex items-start gap-3">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#F2F4F0] font-mono text-xs font-semibold text-[#15803D] tabular-nums dark:bg-[#1E2A20] dark:text-[#4ADE80]">
                        {idx + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Local Scan History Table */}
      <div className="rounded-xl border border-[#E2E6DF] bg-white p-5 dark:border-[#263228] dark:bg-[#151C16] sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-[#141A15] dark:text-[#EDF2EE]">
              {isEn ? "Field Inspection Log (Stored on Phone)" : "Catatan Pemeriksaan Kebun (Tersimpan di Ponsel)"}
            </h2>
            <p className="text-xs text-[#576359] dark:text-[#98A69A]">
              {isEn
                ? "Diagnosis history stays locally on your device for full offline access."
                : "Riwayat diagnosis tetap tersimpan lokal di perangkat Anda sehingga aman dipakai tanpa jaringan."}
            </p>
          </div>
          <span className="font-mono text-xs tabular-nums text-[#576359] dark:text-[#98A69A]">
            {scanHistory.length} {isEn ? "records" : "catatan"}
          </span>
        </div>

        {scanHistory.length === 0 ? (
          <p className="mt-4 text-sm text-[#576359] dark:text-[#98A69A]">
            {isEn
              ? "No inspections saved yet. Upload a photo or select a sample above to start logging field checks."
              : "Belum ada pemeriksaan tersimpan di sesi ini. Unggah foto atau pilih contoh di atas untuk mulai mencatat kondisi kebun."}
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#E2E6DF] text-xs font-medium text-[#576359] dark:border-[#263228] dark:text-[#98A69A]">
                  <th className="py-2.5 pr-4">{isEn ? "Time" : "Waktu"}</th>
                  <th className="py-2.5 pr-4">{isEn ? "Sample / Part" : "Sampel / Bagian"}</th>
                  <th className="py-2.5 pr-4">{isEn ? "Likely Diagnosis" : "Dugaan Diagnosis"}</th>
                  <th className="py-2.5 pr-4">{isEn ? "Severity" : "Keparahan"}</th>
                  <th className="py-2.5 pr-4">{isEn ? "Inference Route" : "Pemrosesan"}</th>
                  <th className="py-2.5 text-right">{isEn ? "Latency" : "Latensi"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEFE9] dark:divide-[#222D24]">
                {scanHistory.map((rec) => (
                  <tr
                    key={rec.id}
                    onClick={() => setActiveResult(rec)}
                    className="cursor-pointer transition-colors hover:bg-[#F8F9F7] dark:hover:bg-[#1B241C]"
                  >
                    <td className="py-2.5 pr-4 font-mono text-xs tabular-nums text-[#576359] dark:text-[#98A69A]">
                      {rec.timestamp}
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-[#141A15] dark:text-[#EDF2EE]">
                      <span className="font-medium">
                        {organDisplayLabel(rec.organType as "Buah" | "Daun" | "Tanaman")}
                      </span>
                      <span className="text-[#576359] dark:text-[#98A69A]"> · {rec.varietyLabel}</span>
                    </td>
                    <td className="py-2.5 pr-4 text-xs font-medium text-[#141A15] dark:text-[#EDF2EE]">
                      {rec.diagnosis.diagnosisName}
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-[#465148] dark:text-[#B8C4BA]">
                      {rec.diagnosis.severityLevel}
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-[#465148] dark:text-[#B8C4BA]">
                      {engineDisplayName(rec.engine, language)}
                    </td>
                    <td className="py-2.5 text-right font-mono text-xs tabular-nums text-[#576359] dark:text-[#98A69A]">
                      {rec.latencyMs} ms
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
