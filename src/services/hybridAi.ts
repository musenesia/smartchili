import {
  formatRupiah,
  getPathologyLibrary,
  getVarietyLocalized,
} from "../data/chiliData";
import {
  computeHst,
  formatLocalIsoDate,
  parseLocalIsoDate,
} from "./plantingSchedule";
import type {
  AppLanguage,
  ChiliVarietyId,
  DiagnosisKey,
  FertilizerApplication,
  InferenceEngine,
  MarketQaResponse,
  MonthlyPricePoint,
  PlantDiagnosisResult,
  PlantingAiInsightResult,
  PlantingRecord,
  PlantScanRecord,
} from "../types";

export interface DeviceCapabilityInfo {
  nanoSupported: boolean;
  nanoStatusLabel: string;
}

interface ChromeLanguageModelSession {
  prompt: (input: string) => Promise<string>;
  destroy?: () => void;
}

interface ChromeLanguageModelFactory {
  availability?: () => Promise<string>;
  create: (opts?: { systemPrompt?: string }) => Promise<ChromeLanguageModelSession>;
}

function getNanoFactory(): ChromeLanguageModelFactory | null {
  const w = window as unknown as {
    LanguageModel?: ChromeLanguageModelFactory;
    ai?: { languageModel?: ChromeLanguageModelFactory };
  };
  if (w.LanguageModel && typeof w.LanguageModel.create === "function") {
    return w.LanguageModel;
  }
  if (w.ai?.languageModel && typeof w.ai.languageModel.create === "function") {
    return w.ai.languageModel;
  }
  return null;
}

export async function detectDeviceCapability(
  lang: AppLanguage = "id"
): Promise<DeviceCapabilityInfo> {
  const isEn = lang === "en";
  const factory = getNanoFactory();
  if (!factory) {
    return {
      nanoSupported: false,
      nanoStatusLabel: isEn
        ? "Standard device (Offline local triage + Cloud fallback)"
        : "Perangkat standar (Triage luring lokal + Fallback awan)",
    };
  }
  try {
    const status = factory.availability ? await factory.availability() : "available";
    if (status === "available" || status === "readily") {
      return {
        nanoSupported: true,
        nanoStatusLabel: isEn
          ? "Gemini Nano ready on-device"
          : "Gemini Nano aktif di perangkat",
      };
    }
    return {
      nanoSupported: false,
      nanoStatusLabel: isEn
        ? "Local model not downloaded (Offline triage + Cloud fallback)"
        : "Model lokal belum terunduh (Triage luring + Fallback awan)",
    };
  } catch {
    return {
      nanoSupported: false,
      nanoStatusLabel: isEn
        ? "Standard device (Offline local triage + Cloud fallback)"
        : "Perangkat standar (Triage luring lokal + Fallback awan)",
    };
  }
}

export async function imageUrlToBase64(url: string): Promise<{ base64: string; mimeType: string }> {
  if (url.startsWith("data:")) {
    const match = url.match(/^data:([^;]+);base64,(.*)$/);
    return {
      mimeType: match?.[1] || "image/jpeg",
      base64: match?.[2] || "",
    };
  }
  const resp = await fetch(url);
  const blob = await resp.blob();
  const mimeType = blob.type || "image/jpeg";
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Failed to read image file"));
    reader.readAsDataURL(blob);
  });
  const base64 = dataUrl.split(",")[1] || "";
  return { base64, mimeType };
}

interface ColorSignature {
  redRatio: number;
  yellowRatio: number;
  darkSpotRatio: number;
  greenRatio: number;
  graySpotRatio: number;
}

async function analyzeImageColorSignature(imageSrc: string): Promise<ColorSignature> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        const size = 96;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve({ redRatio: 0, yellowRatio: 0, darkSpotRatio: 0, greenRatio: 0, graySpotRatio: 0 });
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);
        let redCount = 0;
        let yellowCount = 0;
        let darkCount = 0;
        let greenCount = 0;
        let grayCount = 0;
        const total = size * size;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);

          if (max < 72 && r >= b) {
            darkCount++;
          } else if (r > 135 && g < 95 && b < 95) {
            redCount++;
          } else if (r > 150 && g > 140 && b < 95) {
            yellowCount++;
          } else if (g > r + 12 && g > b + 12) {
            greenCount++;
          } else if (max - min < 26 && r > 110 && r < 200) {
            grayCount++;
          }
        }

        resolve({
          redRatio: redCount / total,
          yellowRatio: yellowCount / total,
          darkSpotRatio: darkCount / total,
          greenRatio: greenCount / total,
          graySpotRatio: grayCount / total,
        });
      } catch {
        resolve({ redRatio: 0, yellowRatio: 0, darkSpotRatio: 0, greenRatio: 0, graySpotRatio: 0 });
      }
    };
    img.onerror = () => {
      resolve({ redRatio: 0, yellowRatio: 0, darkSpotRatio: 0, greenRatio: 0, graySpotRatio: 0 });
    };
    img.src = imageSrc;
  });
}

function selectLocalDiagnosisKey(
  imageLabel: string,
  organType: string,
  selectedSymptoms: string[],
  sig: ColorSignature
): DiagnosisKey {
  if (selectedSymptoms.includes("sunken_dark_spots")) return "anthracnose";
  if (selectedSymptoms.includes("yellow_curled_leaves")) return "leaf_curl_virus";
  if (selectedSymptoms.includes("frogeye_leaf_spots")) return "cercospora";
  if (selectedSymptoms.includes("sudden_wilting")) return "bacterial_wilt";
  if (selectedSymptoms.includes("healthy_glossy")) return "healthy";

  const lower = imageLabel.toLowerCase();
  if (lower.includes("anthracnose") || lower.includes("patek")) return "anthracnose";
  if (lower.includes("virus") || lower.includes("curl") || lower.includes("keriting")) return "leaf_curl_virus";
  if (lower.includes("cercospora") || lower.includes("mata katak") || lower.includes("frog-eye")) return "cercospora";
  if (lower.includes("healthy") || lower.includes("sehat")) return "healthy";

  if (organType === "Buah" && sig.redRatio > 0.04 && sig.darkSpotRatio > 0.08) {
    return "anthracnose";
  }
  if (sig.yellowRatio > 0.14 && sig.greenRatio > 0.12) {
    return "leaf_curl_virus";
  }
  if (sig.graySpotRatio > 0.08 && sig.greenRatio > 0.18) {
    return "cercospora";
  }
  if (sig.greenRatio > 0.25 && sig.yellowRatio < 0.07 && sig.darkSpotRatio < 0.12) {
    return "healthy";
  }
  return organType === "Buah" ? "anthracnose" : "cercospora";
}

async function runOnDeviceNanoPlantExplanation(
  baseDiagnosis: PlantDiagnosisResult,
  varietyLabel: string,
  organType: string,
  symptomNotes: string,
  lang: AppLanguage
): Promise<string | null> {
  const factory = getNanoFactory();
  if (!factory) return null;
  try {
    const isEn = lang === "en";
    const session = await factory.create({
      systemPrompt: isEn
        ? "You are SmartChilli field assistant. Explain this chili plant diagnosis in 2 very simple, friendly English sentences for farmers."
        : "Anda adalah asisten lapangan SmartChilli. Jelaskan diagnosis tanaman cabai dalam 2 kalimat Bahasa Indonesia yang sangat sederhana dan ramah untuk petani.",
    });
    const prompt = isEn
      ? `Variety: ${varietyLabel}. Organ: ${organType}. Initial finding: ${baseDiagnosis.diagnosisName} (Severity: ${baseDiagnosis.severityLevel}). Notes: ${symptomNotes || "none"}. Summarize practical next steps without unnecessary spraying in 2 sentences.`
      : `Varietas: ${varietyLabel}. Bagian: ${organType}. Dugaan awal: ${baseDiagnosis.diagnosisName} (Tingkat: ${baseDiagnosis.severityLevel}). Catatan petani: ${symptomNotes || "tidak ada"}. Ringkas saran praktis tanpa menyemprot berlebihan dalam 2 kalimat.`;
    const text = await session.prompt(prompt);
    session.destroy?.();
    return text?.trim() || null;
  } catch {
    return null;
  }
}

export interface PlantDoctorInput {
  imageSrc: string;
  imageLabel: string;
  varietyId: ChiliVarietyId;
  organType: "Buah" | "Daun" | "Tanaman";
  selectedSymptoms: string[];
  symptomNotes: string;
  isOffline: boolean;
  preferOnDevice: boolean;
  language?: AppLanguage;
  signal?: AbortSignal;
}

export interface PlantDoctorOutput {
  engine: InferenceEngine;
  servedOnDevice: boolean;
  routeReason: string;
  latencyMs: number;
  diagnosis: PlantDiagnosisResult;
  needsCloudVerification: boolean;
}

export async function diagnoseChiliPlant(input: PlantDoctorInput): Promise<PlantDoctorOutput> {
  const started = performance.now();
  const lang: AppLanguage = input.language ?? "id";
  const isEn = lang === "en";
  const varietyName = getVarietyLocalized(input.varietyId, lang).name;
  const pathologyLib = getPathologyLibrary(lang);

  if (input.isOffline || input.preferOnDevice) {
    const sig = await analyzeImageColorSignature(input.imageSrc);
    const key = selectLocalDiagnosisKey(
      input.imageLabel,
      input.organType,
      input.selectedSymptoms,
      sig
    );
    const base = { ...pathologyLib[key] };
    const nanoSummary = await runOnDeviceNanoPlantExplanation(
      base,
      varietyName,
      input.organType,
      input.symptomNotes,
      lang
    );
    const latencyMs = Math.max(18, Math.round(performance.now() - started));

    if (nanoSummary) {
      base.summarySimpleBahasa = nanoSummary;
      return {
        engine: "on-device-gemini-nano",
        servedOnDevice: true,
        routeReason: input.isOffline
          ? isEn
            ? "Offline — processed directly on-device by Gemini Nano"
            : "Tanpa sinyal — diproses langsung di perangkat oleh Gemini Nano"
          : isEn
          ? "Data-saver mode — processed on-device by Gemini Nano"
          : "Mode hemat kuota — diproses di perangkat oleh Gemini Nano",
        latencyMs,
        diagnosis: base,
        needsCloudVerification: input.selectedSymptoms.length === 0,
      };
    }

    return {
      engine: "on-device-cached-triage",
      servedOnDevice: true,
      routeReason: input.isOffline
        ? isEn
          ? "Offline — local cached triage on phone (farm data stays on device)"
          : "Tanpa sinyal — triage lokal tersimpan di ponsel (data kebun tetap di perangkat)"
        : isEn
        ? "Fast on-device triage using local symptom library"
        : "Triage cepat di perangkat menggunakan pustaka gejala lokal",
      latencyMs,
      diagnosis: base,
      needsCloudVerification: true,
    };
  }

  const { base64, mimeType } = await imageUrlToBase64(input.imageSrc);
  const response = await fetch("/api/plant-doctor", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: input.signal,
    body: JSON.stringify({
      imageBase64: base64,
      mimeType,
      organType: input.organType,
      symptomNotes: input.symptomNotes,
      variety: varietyName,
      language: lang,
    }),
  });

  const payload = (await response.json()) as {
    engine?: InferenceEngine;
    routeReason?: string;
    result?: PlantDiagnosisResult;
    error?: string;
  };

  if (!response.ok || !payload.result) {
    throw new Error(
      payload.error ||
        (isEn
          ? "Failed to analyze photo via cloud fallback."
          : "Gagal memproses foto melalui fallback awan.")
    );
  }

  return {
    engine: "cloud-gemini-4-hydrogen",
    servedOnDevice: false,
    routeReason:
      payload.routeReason ||
      (isEn
        ? "Full-resolution visual analysis via automatic cloud fallback"
        : "Analisis visual resolusi penuh otomatis melalui fallback awan"),
    latencyMs: Math.round(performance.now() - started),
    diagnosis: payload.result,
    needsCloudVerification: false,
  };
}

export function isDeepMarketQuestion(question: string): boolean {
  const q = question.toLowerCase();
  const deepMarkers = [
    "banding",
    "compare",
    "comparison",
    "vs",
    "antara",
    "between",
    "multi",
    "beberapa bulan",
    "several months",
    "strategi",
    "strategy",
    "semua jenis",
    "all varieties",
    "ketiga",
    "selisih",
    "difference",
    "rotasi",
    "simulasi",
    "gabung",
  ];
  const varietiesMentioned = [
    q.includes("keriting") || q.includes("curly") || q.includes("cmk"),
    q.includes("rawit") || q.includes("bird") || q.includes("crm"),
    q.includes("besar") || q.includes("large") || q.includes("cmb"),
  ].filter(Boolean).length;

  return varietiesMentioned >= 2 || deepMarkers.some((m) => q.includes(m));
}

function buildLocalCachedMarketAnswer(
  question: string,
  activeVarietyId: ChiliVarietyId,
  harvestMonthKey: string,
  lang: AppLanguage
): MarketQaResponse {
  const q = question.toLowerCase();
  const isEn = lang === "en";
  let targetId: ChiliVarietyId = activeVarietyId;
  if (q.includes("rawit") || q.includes("bird") || q.includes("crm")) targetId = "crm";
  else if (q.includes("besar") || q.includes("teropong") || q.includes("large") || q.includes("cmb")) targetId = "cmb";
  else if (q.includes("keriting") || q.includes("curly") || q.includes("cmk")) targetId = "cmk";

  const profile = getVarietyLocalized(targetId, lang);
  const forecasts = profile.series.filter((p) => p.kind === "forecast");
  const selectedWindow =
    forecasts.find((p) => p.monthKey === harvestMonthKey) || forecasts[2] || forecasts[0];
  const highRiskMonths = forecasts.filter((p) => p.supplyPressure === "Tinggi");
  const lowestForecast = [...forecasts].sort((a, b) => a.forecastMidRp - b.forecastMidRp)[0];
  const highestForecast = [...forecasts].sort((a, b) => b.forecastMidRp - a.forecastMidRp)[0];

  const isOversupplyAsk =
    q.includes("turun") ||
    q.includes("anjlok") ||
    q.includes("banjir") ||
    q.includes("risiko") ||
    q.includes("murah") ||
    q.includes("drop") ||
    q.includes("fall") ||
    q.includes("glut") ||
    q.includes("risk");

  if (isEn) {
    const answerSimpleBahasa = isOversupplyAsk
      ? `Based on cached price data on your phone for ${profile.name}, the highest price-drop risk appears in ${highRiskMonths.map((m) => m.monthLabel).join(" and ") || lowestForecast.monthLabel}, with typical averages dipping toward ${formatRupiah(lowestForecast.forecastLowRp)}–${formatRupiah(lowestForecast.forecastHighRp)}/kg. Use this as decision support to avoid overlapping peak harvests.`
      : `For ${profile.name}, the current reference spot price is around ${formatRupiah(profile.currentSpotPriceRp)}/kg. For the ${selectedWindow.monthLabel} harvest window, the forecast band sits at ${formatRupiah(selectedWindow.forecastLowRp)}–${formatRupiah(selectedWindow.forecastHighRp)}/kg with ${selectedWindow.supplyPressure === "Tinggi" ? "high" : selectedWindow.supplyPressure === "Sedang" ? "moderate" : "low"} supply pressure.`;

    return {
      answerSimpleBahasa,
      comparisonPoints: [
        `Strongest cached seasonal window: ${highestForecast.monthLabel} (${formatRupiah(highestForecast.forecastLowRp)}–${formatRupiah(highestForecast.forecastHighRp)}/kg).`,
        `Heaviest supply-glut window: ${lowestForecast.monthLabel} (${formatRupiah(lowestForecast.forecastLowRp)}–${formatRupiah(lowestForecast.forecastHighRp)}/kg) — ${lowestForecast.driverNote}`,
        `12-month historical average for ${profile.shortCode}: ${formatRupiah(profile.twelveMonthAvgRp)}/kg.`,
      ],
      oversupplyRiskNote:
        highRiskMonths.length > 0
          ? `Oversupply warning in ${highRiskMonths.map((m) => m.shortLabel).join(", ")}. This is not a command against planting, rather a cue to stagger picking away from regional gluts.`
          : "Oversupply risk looks moderate in the selected harvest window.",
      decisionSupportOptions: [
        "Consider splitting your plot into 2 planting waves spaced 2–3 weeks apart so harvests do not peak all at once.",
        "Coordinate transplanting dates with neighboring farmer-group plots to spread local market volume.",
      ],
    };
  }

  const answerSimpleBahasa = isOversupplyAsk
    ? `Berdasarkan data harga tersimpan di ponsel untuk ${profile.name}, risiko penurunan harga paling besar terlihat pada ${highRiskMonths.map((m) => m.monthLabel).join(" dan ") || lowestForecast.monthLabel}, dengan perkiraan rata-rata turun ke kisaran ${formatRupiah(lowestForecast.forecastLowRp)}–${formatRupiah(lowestForecast.forecastHighRp)}/kg. Pola ini bersifat pendukung keputusan agar jadwal petik tidak menumpuk di satu bulan.`
    : `Untuk ${profile.name}, harga acuan saat ini berada di sekitar ${formatRupiah(profile.currentSpotPriceRp)}/kg. Pada jendela panen ${selectedWindow.monthLabel}, rentang prakiraan berada di ${formatRupiah(selectedWindow.forecastLowRp)}–${formatRupiah(selectedWindow.forecastHighRp)}/kg dengan tekanan pasokan ${selectedWindow.supplyPressure.toLowerCase()}.`;

  return {
    answerSimpleBahasa,
    comparisonPoints: [
      `Puncak peluang harga tersimpan: ${highestForecast.monthLabel} (${formatRupiah(highestForecast.forecastLowRp)}–${formatRupiah(highestForecast.forecastHighRp)}/kg).`,
      `Titik tekanan pasokan terberat: ${lowestForecast.monthLabel} (${formatRupiah(lowestForecast.forecastLowRp)}–${formatRupiah(lowestForecast.forecastHighRp)}/kg) — ${lowestForecast.driverNote}`,
      `Rata-rata 12 bulan terakhir ${profile.shortCode}: ${formatRupiah(profile.twelveMonthAvgRp)}/kg.`,
    ],
    oversupplyRiskNote:
      highRiskMonths.length > 0
        ? `Waspada kelebihan pasokan pada ${highRiskMonths.map((m) => m.shortLabel).join(", ")}. Ini bukan larangan menanam, melainkan pengingat untuk menghindari panen serentak bersama sentra besar.`
        : "Tekanan kelebihan pasokan tergolong moderat pada jendela yang dipilih.",
    decisionSupportOptions: [
      "Pertimbangkan membagi lahan menjadi 2 jadwal tanam selisih 2–3 minggu agar hasil panen tersebar.",
      "Koordinasikan jadwal semai dengan kelompok tani setempat agar tidak memetik puncak panen di minggu yang sama.",
    ],
  };
}

export interface MarketAdvisorInput {
  question: string;
  activeVarietyId: ChiliVarietyId;
  harvestMonthKey: string;
  isOffline: boolean;
  language?: AppLanguage;
  signal?: AbortSignal;
}

export interface MarketAdvisorOutput {
  engine: InferenceEngine;
  servedOnDevice: boolean;
  routeReason: string;
  latencyMs: number;
  response: MarketQaResponse;
}

export async function askMarketAdvisor(input: MarketAdvisorInput): Promise<MarketAdvisorOutput> {
  const started = performance.now();
  const lang: AppLanguage = input.language ?? "id";
  const isEn = lang === "en";
  const deepQuery = isDeepMarketQuestion(input.question);

  if (input.isOffline || !deepQuery) {
    const cached = buildLocalCachedMarketAnswer(
      input.question,
      input.activeVarietyId,
      input.harvestMonthKey,
      lang
    );

    const factory = getNanoFactory();
    if (factory) {
      try {
        const profile = getVarietyLocalized(input.activeVarietyId, lang);
        const summaryContext = profile.series
          .filter((s) => s.kind === "forecast")
          .map((s) => `${s.monthLabel}: IDR ${s.forecastLowRp}-${s.forecastHighRp}/kg (${s.supplyPressure})`)
          .join("; ");
        const session = await factory.create({
          systemPrompt: isEn
            ? "You are SmartChilli price advisor. Answer in 2 simple English sentences as decision support, never as a command."
            : "Anda asisten harga cabai SmartChilli. Jawab dalam 2 kalimat Bahasa Indonesia sederhana sebagai dukungan keputusan, bukan perintah.",
        });
        const nanoReply = await session.prompt(
          isEn
            ? `Farmer question: "${input.question}". Cached data (${profile.name}): ${summaryContext}.`
            : `Pertanyaan petani: "${input.question}". Data tersimpan (${profile.name}): ${summaryContext}.`
        );
        session.destroy?.();
        if (nanoReply?.trim()) {
          cached.answerSimpleBahasa = nanoReply.trim();
          return {
            engine: "on-device-gemini-nano",
            servedOnDevice: true,
            routeReason: input.isOffline
              ? isEn
                ? "Offline — answered on-device by Gemini Nano from cached price data"
                : "Tanpa sinyal — dijawab di perangkat oleh Gemini Nano dari data harga tersimpan"
              : isEn
              ? "Single-variety lookup answered quickly on-device by Gemini Nano"
              : "Pertanyaan tunggal dijawab cepat di perangkat oleh Gemini Nano",
            latencyMs: Math.max(15, Math.round(performance.now() - started)),
            response: cached,
          };
        }
      } catch {
        // Fall through cleanly
      }
    }

    return {
      engine: "on-device-cached-triage",
      servedOnDevice: true,
      routeReason: input.isOffline
        ? isEn
          ? "Offline — answered directly from cached local price data on phone"
          : "Tanpa sinyal — dijawab langsung dari basis data harga lokal di ponsel"
        : isEn
        ? "Lightweight query answered directly on-device from cached data (saves mobile data)"
        : "Kueri ringan dijawab langsung di perangkat dari data harga tersimpan (hemat kuota)",
      latencyMs: Math.max(8, Math.round(performance.now() - started)),
      response: cached,
    };
  }

  const cachedMarketContext = (["cmk", "crm", "cmb"] as const)
    .map((id) => {
      const v = getVarietyLocalized(id, lang);
      const forecastLines = v.series
        .filter((s) => s.kind === "forecast")
        .map(
          (s) =>
            `${s.monthLabel}: ${formatRupiah(s.forecastLowRp)}–${formatRupiah(s.forecastHighRp)}/kg (mid ${formatRupiah(s.forecastMidRp)}), supply pressure ${s.supplyPressure} (${s.driverNote})`
        )
        .join("\n  ");
      return `${v.name} (Spot ${formatRupiah(v.currentSpotPriceRp)}/kg, 12m avg ${formatRupiah(v.twelveMonthAvgRp)}/kg):\n  ${forecastLines}`;
    })
    .join("\n\n");

  const activeProfile = getVarietyLocalized(input.activeVarietyId, lang);
  const selectedMonth = activeProfile.series.find((s) => s.monthKey === input.harvestMonthKey);

  const res = await fetch("/api/market-advisor", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: input.signal,
    body: JSON.stringify({
      question: input.question,
      varieties: (["cmk", "crm", "cmb"] as const).map(
        (id) => getVarietyLocalized(id, lang).name
      ),
      harvestWindowLabel: selectedMonth?.monthLabel,
      cachedMarketContext,
      language: lang,
    }),
  });

  const payload = (await res.json()) as {
    engine?: InferenceEngine;
    routeReason?: string;
    result?: MarketQaResponse;
    error?: string;
  };

  if (!res.ok || !payload.result) {
    throw new Error(
      payload.error ||
        (isEn
          ? "Failed to run market comparison in cloud."
          : "Gagal memproses perbandingan pasar di awan.")
    );
  }

  return {
    engine: "cloud-gemini-4-hydrogen",
    servedOnDevice: false,
    routeReason:
      payload.routeReason ||
      (isEn
        ? "Multi-variety / multi-month comparison routed automatically to cloud"
        : "Pertanyaan perbandingan multi-varietas / multi-bulan dirutekan otomatis ke awan"),
    latencyMs: Math.round(performance.now() - started),
    response: payload.result,
  };
}

export interface PlantingInsightsInput {
  record: PlantingRecord;
  fertilizerApplications: FertilizerApplication[];
  scanHistory: PlantScanRecord[];
  isOffline: boolean;
  preferOnDevice: boolean;
  language?: AppLanguage;
  signal?: AbortSignal;
}

export interface PlantingInsightsOutput {
  engine: InferenceEngine;
  servedOnDevice: boolean;
  routeReason: string;
  latencyMs: number;
  insight: PlantingAiInsightResult;
}

interface CandidateWindow {
  plantDateIso: string;
  plantDateLabel: string;
  harvestDateLabel: string;
  harvestMonthPoint: MonthlyPricePoint;
  score: number;
}

function findForecastPointForDate(
  series: MonthlyPricePoint[],
  targetDate: Date
): MonthlyPricePoint {
  const forecasts = series.filter((s) => s.kind === "forecast");
  const pool = forecasts.length > 0 ? forecasts : series;
  const monthStr = String(targetDate.getMonth() + 1).padStart(2, "0");
  const exactKey = `${targetDate.getFullYear()}-${monthStr}`;
  const exact = pool.find((p) => p.monthKey === exactKey);
  if (exact) return exact;
  const seasonal = pool.find((p) => p.monthKey.endsWith(`-${monthStr}`));
  return seasonal || pool[0];
}

function buildPlantingInsightsContext(
  record: PlantingRecord,
  fertilizerApplications: FertilizerApplication[],
  scanHistory: PlantScanRecord[],
  lang: AppLanguage
) {
  const isEn = lang === "en";
  const locale = isEn ? "en-US" : "id-ID";
  const profile = getVarietyLocalized(record.varietyId, lang);
  const harvestStartHst = record.varietyId === "crm" ? 80 : 75;
  const cycleEndHst = record.varietyId === "crm" ? 115 : 105;
  const currentHst = computeHst(record.plantedDate);

  const plantedObj = parseLocalIsoDate(record.plantedDate);
  const cycleEndObj = new Date(plantedObj);
  cycleEndObj.setDate(cycleEndObj.getDate() + cycleEndHst);

  const blockFertLogs = fertilizerApplications.filter((f) => f.recordId === record.id);
  const latestFert = [...blockFertLogs].sort((a, b) =>
    b.appliedDate.localeCompare(a.appliedDate)
  )[0];

  const diseaseScans = scanHistory.filter(
    (s) =>
      s.diagnosis.diagnosisKey !== "healthy" && s.diagnosis.diagnosisKey !== "uncertain"
  );
  const varietyDiseaseScans = diseaseScans.filter(
    (s) =>
      s.varietyLabel.toLowerCase().includes(profile.shortCode.toLowerCase()) ||
      s.varietyLabel.toLowerCase().includes(profile.name.toLowerCase())
  );
  const relevantDiseases =
    varietyDiseaseScans.length > 0 ? varietyDiseaseScans : diseaseScans;

  const anthracnoseCount = relevantDiseases.filter(
    (s) => s.diagnosis.diagnosisKey === "anthracnose"
  ).length;
  const virusCount = relevantDiseases.filter(
    (s) => s.diagnosis.diagnosisKey === "leaf_curl_virus"
  ).length;
  const cercosporaCount = relevantDiseases.filter(
    (s) => s.diagnosis.diagnosisKey === "cercospora"
  ).length;
  const wiltCount = relevantDiseases.filter(
    (s) => s.diagnosis.diagnosisKey === "bacterial_wilt"
  ).length;
  const severeCount = relevantDiseases.filter(
    (s) => s.diagnosis.severityLevel === "Berat"
  ).length;

  let sanitationBreakDays = 7;
  if (wiltCount > 0) {
    sanitationBreakDays = 21;
  } else if (relevantDiseases.length >= 2 || severeCount > 0) {
    sanitationBreakDays = 14;
  } else if (relevantDiseases.length === 1) {
    sanitationBreakDays = 10;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const earliestFromToday = new Date(today);
  earliestFromToday.setDate(earliestFromToday.getDate() + 3);

  const earliestAfterCycle = new Date(cycleEndObj);
  earliestAfterCycle.setDate(earliestAfterCycle.getDate() + sanitationBreakDays);

  const baseStartDate =
    earliestAfterCycle.getTime() > earliestFromToday.getTime()
      ? earliestAfterCycle
      : earliestFromToday;

  const candidates: CandidateWindow[] = [];
  for (let i = 0; i < 8; i++) {
    const candidatePlant = new Date(baseStartDate);
    candidatePlant.setDate(candidatePlant.getDate() + i * 21);

    const candidateHarvestStart = new Date(candidatePlant);
    candidateHarvestStart.setDate(candidateHarvestStart.getDate() + harvestStartHst);

    const monthPoint = findForecastPointForDate(profile.series, candidateHarvestStart);
    const pressureAdjustment =
      monthPoint.supplyPressure === "Rendah"
        ? 4500
        : monthPoint.supplyPressure === "Tinggi"
        ? -6500
        : 0;
    const score = monthPoint.forecastMidRp + pressureAdjustment;

    candidates.push({
      plantDateIso: formatLocalIsoDate(candidatePlant),
      plantDateLabel: candidatePlant.toLocaleDateString(locale, {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
      harvestDateLabel: `${candidateHarvestStart.toLocaleDateString(locale, {
        month: "short",
        year: "numeric",
      })} (${monthPoint.monthLabel})`,
      harvestMonthPoint: monthPoint,
      score,
    });
  }

  const bestCandidate = [...candidates].sort((a, b) => b.score - a.score)[0];

  // Compare varieties for rotation suggestion
  const allVarietyStats = (["cmk", "crm", "cmb"] as const).map((vid) => {
    const v = getVarietyLocalized(vid, lang);
    const point = findForecastPointForDate(
      v.series,
      (() => {
        const d = parseLocalIsoDate(bestCandidate.plantDateIso);
        d.setDate(d.getDate() + (vid === "crm" ? 80 : 75));
        return d;
      })()
    );
    return { id: vid, profile: v, point };
  });
  const topAltVariety = [...allVarietyStats]
    .filter((v) => v.id !== record.varietyId)
    .sort((a, b) => b.point.forecastMidRp - a.point.forecastMidRp)[0];

  const varietySuggestion =
    wiltCount > 0
      ? isEn
        ? `Rotate temporarily out of ${profile.shortCode} (or use grafted/wilt-tolerant rootstock) after solarization; ${topAltVariety.profile.name} shows ${formatRupiah(topAltVariety.point.forecastMidRp)}/kg mid-price in that window.`
        : `Pertimbangkan rotasi sementara dari ${profile.shortCode} (atau gunakan bibit tahan layu) setelah sanitasi tanah; ${topAltVariety.profile.name} mencatat harga tengah ${formatRupiah(topAltVariety.point.forecastMidRp)}/kg di jendela tersebut.`
      : bestCandidate.harvestMonthPoint.supplyPressure === "Tinggi" && topAltVariety
      ? isEn
        ? `Keep ${profile.shortCode} in staggered waves or split 30% into ${topAltVariety.profile.shortCode} (${formatRupiah(topAltVariety.point.forecastMidRp)}/kg) to diversify market risk.`
        : `Pertahankan ${profile.shortCode} secara bertahap atau sisihkan 30% bedengan untuk ${topAltVariety.profile.shortCode} (${formatRupiah(topAltVariety.point.forecastMidRp)}/kg) guna membagi risiko pasar.`
      : isEn
      ? `Continue with ${profile.name}, pairing clean nursery seedlings with preventive rotation.`
      : `Lanjutkan dengan ${profile.name} menggunakan bibit sehat bebas gejala dan pemupukan berimbang.`;

  const yieldSummary =
    record.expectedHarvestKg !== undefined && record.actualHarvestKg !== undefined
      ? `${record.actualHarvestKg} kg actual vs ${record.expectedHarvestKg} kg target (${Math.round((record.actualHarvestKg / Math.max(1, record.expectedHarvestKg)) * 100)}%)`
      : record.expectedHarvestKg !== undefined
      ? `${record.expectedHarvestKg} kg target`
      : "No target yield entered yet";

  const blockSummary = [
    `Block: ${record.blockName}`,
    `Variety: ${profile.name} (${profile.shortCode}), cycle ${cycleEndHst} days, first pick ${harvestStartHst} DAT`,
    `Planted: ${record.plantedDate} (Current age: ${currentHst} DAT), Expected cycle end: ${formatLocalIsoDate(cycleEndObj)}`,
    `Plot size/note: ${record.areaNote}`,
    `Yield history: ${yieldSummary}`,
    `Milestones completed: ${record.completedMilestones.length}/6`,
    `Fertilizer applications logged: ${blockFertLogs.length}${latestFert ? ` (latest: ${latestFert.fertilizerType} ${latestFert.quantity}${latestFert.unit} on ${latestFert.appliedDate})` : ""}`,
  ].join("\n");

  const diseaseHistorySummary =
    relevantDiseases.length === 0
      ? isEn
        ? "No active disease detections recorded in Plant Doctor scans (clean farm baseline -> 7-day sanitation break sufficient)."
        : "Belum ada deteksi penyakit aktif di riwayat Dokter Tanaman (kondisi bersih -> cukup jeda sanitasi 7 hari)."
      : [
          `Total disease scans matched: ${relevantDiseases.length} (variety-specific: ${varietyDiseaseScans.length})`,
          `Breakdown: Anthracnose=${anthracnoseCount}, Leaf Curl Virus=${virusCount}, Cercospora=${cercosporaCount}, Bacterial/Fusarium Wilt=${wiltCount}, Severe cases=${severeCount}`,
          `Recent findings: ${relevantDiseases
            .slice(0, 4)
            .map((s) => `${s.diagnosis.diagnosisName} [${s.diagnosis.severityLevel}] on ${s.timestamp}`)
            .join("; ")}`,
          `Recommended minimum sanitation fallow break: ${sanitationBreakDays} days`,
        ].join("\n");

  const marketForecastSummary = profile.series
    .filter((s) => s.kind === "forecast")
    .map(
      (s) =>
        `${s.monthLabel}: ${formatRupiah(s.forecastLowRp)}-${formatRupiah(s.forecastHighRp)}/kg (mid ${formatRupiah(s.forecastMidRp)}), supply=${s.supplyPressure} (${s.driverNote})`
    )
    .join("\n");

  const candidateWindowsSummary = candidates
    .map(
      (c) =>
        `- Plant ${c.plantDateIso} (${c.plantDateLabel}) -> Harvest ~${c.harvestDateLabel}: ${formatRupiah(c.harvestMonthPoint.forecastLowRp)}-${formatRupiah(c.harvestMonthPoint.forecastHighRp)}/kg, supply pressure=${c.harvestMonthPoint.supplyPressure} (${c.harvestMonthPoint.driverNote})`
    )
    .join("\n");

  return {
    profile,
    currentHst,
    cycleEndHst,
    blockFertLogs,
    relevantDiseases,
    anthracnoseCount,
    virusCount,
    cercosporaCount,
    wiltCount,
    sanitationBreakDays,
    candidates,
    bestCandidate,
    varietySuggestion,
    blockSummary,
    diseaseHistorySummary,
    marketForecastSummary,
    candidateWindowsSummary,
  };
}

function buildLocalPlantingInsight(
  ctx: ReturnType<typeof buildPlantingInsightsContext>,
  record: PlantingRecord,
  lang: AppLanguage
): PlantingAiInsightResult {
  const isEn = lang === "en";
  const best = ctx.bestCandidate;
  const priceBand = `${formatRupiah(best.harvestMonthPoint.forecastLowRp)}–${formatRupiah(best.harvestMonthPoint.forecastHighRp)}/kg`;

  if (isEn) {
    const diseaseMsg =
      ctx.wiltCount > 0
        ? `Previous bacterial/fusarium wilt detections call for at least a ${ctx.sanitationBreakDays}-day fallow break with soil solarization, dolomite lime, and Trichoderma before replanting.`
        : ctx.anthracnoseCount > 0 || ctx.virusCount > 0
        ? `Past scans recorded ${ctx.anthracnoseCount} anthracnose and ${ctx.virusCount} leaf-curl virus findings, so clearing old crop residue and allowing a ${ctx.sanitationBreakDays}-day sanitation gap lowers carry-over pressure.`
        : `No serious disease outbreaks were logged for ${record.blockName}, so a ${ctx.sanitationBreakDays}-day bed cleanup and basal compost refresh is adequate before replanting.`;

    const checklist: string[] = [
      `Observe a ${ctx.sanitationBreakDays}-day bed rest after clearing ${record.blockName} crop residues.`,
      ctx.wiltCount > 0
        ? "Apply dolomite lime and Trichoderma compost along bed holes and check drainage channels."
        : ctx.virusCount > 0
        ? "Place yellow sticky traps around nursery beds and weed field borders before transplanting."
        : "Refresh plastic mulch holes, mix basal organic compost + NPK, and inspect seedlings before transplanting.",
      `Target transplanting around ${best.plantDateLabel} so early picking aligns with ${best.harvestMonthPoint.monthLabel} (${priceBand}).`,
    ];

    return {
      recommendedNextPlantDate: best.plantDateIso,
      recommendedNextPlantLabel: best.plantDateLabel,
      expectedHarvestWindowLabel: best.harvestMonthPoint.monthLabel,
      expectedHarvestPriceRange: priceBand,
      sanitationBreakDays: ctx.sanitationBreakDays,
      varietySuggestion: ctx.varietySuggestion,
      headlineSummary: `For ${record.blockName}, target transplanting the next cycle around ${best.plantDateLabel} after a ${ctx.sanitationBreakDays}-day field sanitation break. First picks will reach market in ${best.harvestMonthPoint.monthLabel}, where cached forecasts project ${priceBand} with ${best.harvestMonthPoint.supplyPressure.toLowerCase()} oversupply pressure.`,
      marketTrendAnalysis: `${best.harvestMonthPoint.monthLabel} offers the strongest balance of price (${priceBand}) and lower regional glut risk: ${best.harvestMonthPoint.driverNote}`,
      diseaseHistoryAnalysis: diseaseMsg,
      actionChecklist: checklist,
      decisionSupportNote:
        "Decision support only — adjust the exact transplanting date based on local rainfall, nursery seedling readiness, and farmer-group water schedules.",
    };
  }

  const diseaseMsgId =
    ctx.wiltCount > 0
      ? `Riwayat layu bakteri/fusarium membutuhkan jeda sanitasi minimal ${ctx.sanitationBreakDays} hari disertai kapur dolomit, solarisasi bedengan, dan Trichoderma sebelum tanam ulang.`
      : ctx.anthracnoseCount > 0 || ctx.virusCount > 0
      ? `Riwayat kebun mencatat ${ctx.anthracnoseCount} temuan patek dan ${ctx.virusCount} virus keriting, sehingga pembersihan sisa tanaman plus jeda ${ctx.sanitationBreakDays} hari penting memutus siklus patogen.`
      : `Belum ada riwayat penyakit berat untuk ${record.blockName}, sehingga jeda sanitasi ${ctx.sanitationBreakDays} hari untuk olah bedengan dan kompos dasar sudah memadai.`;

  const checklistId: string[] = [
    `Berikan jeda istirahat bedengan ${ctx.sanitationBreakDays} hari setelah pembersihan sisa tanaman ${record.blockName}.`,
    ctx.wiltCount > 0
      ? "Taburkan kapur dolomit dan agens hayati Trichoderma di lubang tanam serta lancarkan saluran drainase."
      : ctx.virusCount > 0
      ? "Pasang perangkap likat kuning di sekitar persemaian dan bersihkan gulma inang kutu kebul sebelum pindah tanam."
      : "Perbaiki lubang mulsa, tambahkan pupuk dasar kompos + NPK seimbang, dan pilih bibit sehat seragam.",
    `Mulai tanam di kisaran ${best.plantDateLabel} agar panen awal masuk pada ${best.harvestMonthPoint.monthLabel} (${priceBand}).`,
  ];

  return {
    recommendedNextPlantDate: best.plantDateIso,
    recommendedNextPlantLabel: best.plantDateLabel,
    expectedHarvestWindowLabel: best.harvestMonthPoint.monthLabel,
    expectedHarvestPriceRange: priceBand,
    sanitationBreakDays: ctx.sanitationBreakDays,
    varietySuggestion: ctx.varietySuggestion,
    headlineSummary: `Untuk ${record.blockName}, jadwalkan tanam siklus berikutnya sekitar ${best.plantDateLabel} setelah jeda sanitasi lahan ${ctx.sanitationBreakDays} hari. Petikan awal akan masuk pasar pada ${best.harvestMonthPoint.monthLabel} dengan prakiraan harga ${priceBand} dan tekanan pasokan ${best.harvestMonthPoint.supplyPressure.toLowerCase()}.`,
    marketTrendAnalysis: `${best.harvestMonthPoint.monthLabel} menawarkan kombinasi harga terbaik (${priceBand}) tanpa penumpukan pasokan sentra: ${best.harvestMonthPoint.driverNote}`,
    diseaseHistoryAnalysis: diseaseMsgId,
    actionChecklist: checklistId,
    decisionSupportNote:
      "Bersifat dukungan keputusan — sesuaikan tanggal pasti pindah tanam dengan curah hujan lokal, umur bibit persemaian, dan jadwal pengairan kelompok tani.",
  };
}

export async function generatePlantingAiInsights(
  input: PlantingInsightsInput
): Promise<PlantingInsightsOutput> {
  const started = performance.now();
  const lang: AppLanguage = input.language ?? "id";
  const isEn = lang === "en";

  const ctx = buildPlantingInsightsContext(
    input.record,
    input.fertilizerApplications,
    input.scanHistory,
    lang
  );

  if (input.isOffline || input.preferOnDevice) {
    const localInsight = buildLocalPlantingInsight(ctx, input.record, lang);

    const factory = getNanoFactory();
    if (factory) {
      try {
        const session = await factory.create({
          systemPrompt: isEn
            ? "You are SmartChilli cycle planner. Rewrite this planting recommendation in 2 friendly sentences for a farmer."
            : "Anda perencana siklus tanam SmartChilli. Ringkas saran waktu tanam berikutnya dalam 2 kalimat Bahasa Indonesia yang ramah petani.",
        });
        const nanoSummary = await session.prompt(
          isEn
            ? `Block ${input.record.blockName} (${ctx.profile.name}): Recommended transplant ${localInsight.recommendedNextPlantLabel} after ${localInsight.sanitationBreakDays}d break, targeting ${localInsight.expectedHarvestWindowLabel} (${localInsight.expectedHarvestPriceRange}). Disease note: ${localInsight.diseaseHistoryAnalysis}`
            : `Blok ${input.record.blockName} (${ctx.profile.name}): Saran tanam ${localInsight.recommendedNextPlantLabel} setelah jeda ${localInsight.sanitationBreakDays} hari, target panen ${localInsight.expectedHarvestWindowLabel} (${localInsight.expectedHarvestPriceRange}). Catatan penyakit: ${localInsight.diseaseHistoryAnalysis}`
        );
        session.destroy?.();
        if (nanoSummary?.trim()) {
          localInsight.headlineSummary = nanoSummary.trim();
          return {
            engine: "on-device-gemini-nano",
            servedOnDevice: true,
            routeReason: input.isOffline
              ? isEn
                ? "Offline — cycle timing synthesized on-device by Gemini Nano"
                : "Tanpa sinyal — saran siklus disusun di perangkat oleh Gemini Nano"
              : isEn
              ? "On-device mode — synthesized locally by Gemini Nano"
              : "Mode perangkat — disusun langsung di perangkat oleh Gemini Nano",
            latencyMs: Math.max(16, Math.round(performance.now() - started)),
            insight: localInsight,
          };
        }
      } catch {
        // Fall back cleanly to local cached insight calculation
      }
    }

    return {
      engine: "on-device-cached-triage",
      servedOnDevice: true,
      routeReason: input.isOffline
        ? isEn
          ? "Offline — generated locally from cached market series and farm history"
          : "Tanpa sinyal — dihitung lokal dari data harga tersimpan & riwayat kebun"
        : isEn
        ? "On-device mode — local cycle & price-window optimizer"
        : "Mode perangkat — kalkulator siklus & jendela harga lokal",
      latencyMs: Math.max(10, Math.round(performance.now() - started)),
      insight: localInsight,
    };
  }

  const res = await fetch("/api/planting-insights", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: input.signal,
    body: JSON.stringify({
      blockSummary: ctx.blockSummary,
      marketForecastSummary: ctx.marketForecastSummary,
      diseaseHistorySummary: ctx.diseaseHistorySummary,
      candidateWindowsSummary: ctx.candidateWindowsSummary,
      language: lang,
    }),
  });

  const payload = (await res.json()) as {
    engine?: InferenceEngine;
    routeReason?: string;
    result?: PlantingAiInsightResult;
    error?: string;
  };

  if (!res.ok || !payload.result) {
    throw new Error(
      payload.error ||
        (isEn
          ? "Failed to generate AI Planting Insights from cloud."
          : "Gagal menyusun Wawasan AI Jadwal Tanam dari awan.")
    );
  }

  return {
    engine: "cloud-gemini-4-hydrogen",
    servedOnDevice: false,
    routeReason:
      payload.routeReason ||
      (isEn
        ? "Full block history, disease & market synthesis via Gemini cloud"
        : "Analisis lengkap riwayat blok, penyakit & tren harga melalui awan Gemini"),
    latencyMs: Math.round(performance.now() - started),
    insight: payload.result,
  };
}
