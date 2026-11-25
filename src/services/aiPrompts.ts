import type { SchemaRequest } from "firebase/ai";
import type { AppLanguage } from "../types";

/**
 * Prompt, system instruction and structured-output schema builders for Firebase AI
 * Logic. These run in the browser (previously they lived on the Express server) so
 * every inference call is made directly through the Firebase AI Logic SDK, gated by
 * Firebase App Check — no server-side Gemini API key required.
 */

export interface CloudPlan {
  systemInstruction: string;
  prompt: string;
  responseSchema: SchemaRequest;
  thinkingLevel: "LOW" | "MEDIUM";
}

/* --------------------------------- Plant Doctor -------------------------------- */

export interface PlantDoctorPlanInput {
  variety: string;
  organType: string;
  symptomNotes: string;
  lang: AppLanguage;
}

export function buildPlantDoctorPlan(input: PlantDoctorPlanInput): CloudPlan {
  const isEn = input.lang === "en";
  const variety = input.variety || (isEn ? "Chili (general)" : "Cabai (umum)");
  const organType = input.organType || (isEn ? "Leaf or fruit" : "Daun atau buah");

  const prompt = isEn
    ? [
        "Analyze this chili pepper plant photo to help a smallholder farmer accurately detect disease or pest problems.",
        `Chili variety: ${variety}`,
        `Plant part photographed: ${organType}`,
        input.symptomNotes ? `Farmer field notes: ${input.symptomNotes}` : "Additional notes: None.",
        "Your task:",
        "1. Clearly distinguish Anthracnose (Colletotrichum) from Cercospora frog-eye leaf spot, Yellow Leaf Curl Virus (Begomovirus / thrips-whitefly vector), Fusarium/Bacterial Wilt, or Healthy Crop.",
        "2. Provide severity level (Ringan, Sedang, Berat, or Sehat — keep exact severityLevel enum value from schema) and targeted spraying guidance so farmers avoid wasteful blanket spraying.",
        "3. Write all text fields in clear, simple, practical English suited for field farmers.",
      ].join("\n")
    : [
        "Analisis foto tanaman cabai Indonesia berikut untuk membantu petani mendeteksi penyakit atau hama secara akurat.",
        `Jenis cabai: ${variety}`,
        `Bagian tanaman yang difoto: ${organType}`,
        input.symptomNotes ? `Catatan gejala petani di lapangan: ${input.symptomNotes}` : "Catatan tambahan: Tidak ada.",
        "Tugas Anda:",
        "1. Bedakan dengan jelas antara Antraknosa/Patek (Colletotrichum), Bercak Daun Cercospora (mata katak), Virus Kuning/Keriting Daun (Begomovirus/vektor thrips-kutu kebul), Layu Fusarium/Bakteri, atau Tanaman Sehat.",
        "2. Berikan tingkat keparahan (Ringan, Sedang, Berat, atau Sehat) dan panduan penyemprotan yang terarah agar petani tidak menyemprot berlebihan.",
        "3. Gunakan Bahasa Indonesia yang sederhana, sopan, praktis, dan mudah dipahami petani di lapangan.",
      ].join("\n");

  const systemInstruction = isEn
    ? "You are SmartChilli Plant Doctor for chili farmers. Respond ONLY in JSON matching the schema. Focus on visual accuracy, distinguishing anthracnose vs other issues, severity, and integrated pest management in simple English."
    : "Anda adalah Dokter Tanaman Cabai SmartChilli untuk petani Indonesia. Jawab HANYA dalam JSON sesuai skema. Fokus pada akurasi diagnosis visual, perbedaan antraknosa vs masalah lain, keparahan, serta langkah pengendalian terpadu (sanitasi, rotasi bahan aktif, hindari semprot membabi buta).";

  const responseSchema: SchemaRequest = {
    type: "object",
    properties: {
      diagnosisKey: {
        type: "string",
        description:
          "One of: anthracnose | cercospora | leaf_curl_virus | bacterial_wilt | healthy | uncertain",
      },
      diagnosisName: {
        type: "string",
        description: isEn
          ? "Primary diagnosis name in clear English, e.g. 'Anthracnose (Colletotrichum Fruit Rot)'"
          : "Nama diagnosis utama dalam Bahasa Indonesia yang jelas, misal 'Antraknosa (Patek / Colletotrichum)'",
      },
      category: {
        type: "string",
        description: isEn
          ? "Category: Fungal | Virus & Vector | Bacterial | Pest | Healthy | Retake Needed"
          : "Kategori: Jamur | Virus & Vektor | Bakteri | Hama | Sehat | Perlu Foto Ulang",
      },
      confidencePercent: {
        type: "integer",
        description: "Visual confidence percentage between 0 and 100",
      },
      differentialDiagnoses: {
        type: "array",
        items: { type: "string" },
        description: isEn
          ? "1-3 differential comparisons explaining how this differs from anthracnose or leaf spot"
          : "1-3 kemungkinan pembanding dan alasan pembeda singkat (misal membedakan antraknosa vs bercak cercospora)",
      },
      severityLevel: {
        type: "string",
        description: "Exact value from: Ringan | Sedang | Berat | Sehat",
      },
      severityGuidance: {
        type: "string",
        description: isEn
          ? "Severity explanation and spread risk in 1-2 simple English sentences."
          : "Penjelasan tingkat keparahan dan risiko penularan dalam 1-2 kalimat Bahasa Indonesia sederhana.",
      },
      sprayingGuidance: {
        type: "string",
        description: isEn
          ? "Targeted spraying vs sanitation guidance to prevent unnecessary pesticide spraying."
          : "Panduan apakah perlu penyemprotan sekarang atau cukup sanitasi/rotasi bahan aktif agar tidak boros pestisida.",
      },
      nextSteps: {
        type: "array",
        items: { type: "string" },
        description: isEn
          ? "3-4 ordered, practical field next steps in simple English."
          : "3-4 langkah tindakan lapangan yang berurutan dan praktis dalam Bahasa Indonesia sederhana.",
      },
      summarySimpleBahasa: {
        type: "string",
        description: isEn
          ? "Friendly 2-sentence plain-English summary for quick reading in the field."
          : "Ringkasan ramah 2 kalimat dalam Bahasa Indonesia sederhana untuk dibaca cepat di kebun.",
      },
    },
    required: [
      "diagnosisKey",
      "diagnosisName",
      "category",
      "confidencePercent",
      "differentialDiagnoses",
      "severityLevel",
      "severityGuidance",
      "sprayingGuidance",
      "nextSteps",
      "summarySimpleBahasa",
    ],
  };

  return { systemInstruction, prompt, responseSchema, thinkingLevel: "LOW" };
}

/* ------------------------------- Market Advisor ------------------------------- */

export interface MarketAdvisorPlanInput {
  question: string;
  varieties: string[];
  harvestWindowLabel?: string;
  cachedMarketContext?: string;
  lang: AppLanguage;
}

export function buildMarketAdvisorPlan(input: MarketAdvisorPlanInput): CloudPlan {
  const isEn = input.lang === "en";

  const prompt = isEn
    ? [
        `Farmer question: "${input.question.trim()}"`,
        input.varieties.length ? `Chili varieties: ${input.varieties.join(", ")}` : "",
        input.harvestWindowLabel ? `Selected harvest window: ${input.harvestWindowLabel}` : "",
        input.cachedMarketContext
          ? `Available local historical & forecast data:\n${input.cachedMarketContext}`
          : "",
        "Provide decision-support guidance — NOT a command. Help the farmer weigh staggered planting and oversupply risk in clear English.",
      ]
        .filter(Boolean)
        .join("\n\n")
    : [
        `Pertanyaan petani: "${input.question.trim()}"`,
        input.varieties.length ? `Jenis cabai terkait: ${input.varieties.join(", ")}` : "",
        input.harvestWindowLabel ? `Jendela panen yang sedang dicek: ${input.harvestWindowLabel}` : "",
        input.cachedMarketContext
          ? `Data historis & prakiraan lokal yang tersedia:\n${input.cachedMarketContext}`
          : "",
        "Berikan jawaban dukungan keputusan (decision support) — BUKAN perintah mutlak. Bantu petani mempertimbangkan penjadwalan tanam bertahap (staggered planting) dan risiko kelebihan pasokan (oversupply).",
      ]
        .filter(Boolean)
        .join("\n\n");

  const systemInstruction = isEn
    ? "You are SmartChilli Price & Timing Advisor for chili farmers. Always frame advice as decision support, never as a command. Reference IDR/kg figures from the provided data, explain oversupply/glut risk, and write in plain English."
    : "Anda adalah Penasihat Harga & Waktu Tanam SmartChilli untuk petani cabai Indonesia. Selalu posisikan saran sebagai bahan pertimbangan keputusan, bukan perintah. Gunakan angka Rupiah/kg dari data yang diberikan, jelaskan risiko panen serentak/kelebihan pasokan, dan gunakan Bahasa Indonesia yang mudah dipahami.";

  const responseSchema: SchemaRequest = {
    type: "object",
    properties: {
      answerSimpleBahasa: {
        type: "string",
        description: isEn
          ? "Clear, practical main answer in simple English (2-4 sentences)."
          : "Jawaban utama yang jernih dan membumi dalam Bahasa Indonesia sederhana (2-4 kalimat).",
      },
      comparisonPoints: {
        type: "array",
        items: { type: "string" },
        description: isEn
          ? "2-4 comparison highlights across varieties or harvest months based on the data."
          : "2-4 poin perbandingan antar varietas atau antar bulan panen berdasarkan data.",
      },
      oversupplyRiskNote: {
        type: "string",
        description: isEn
          ? "Specific note on oversupply risk or price volatility in the asked period."
          : "Catatan khusus mengenai risiko kelebihan pasokan atau fluktuasi harga pada periode yang ditanyakan.",
      },
      decisionSupportOptions: {
        type: "array",
        items: { type: "string" },
        description: isEn
          ? "2-3 staggered-planting decision-support options."
          : "2-3 opsi pertimbangan tanam bertahap (staggered planting) sebagai dukungan keputusan.",
      },
    },
    required: [
      "answerSimpleBahasa",
      "comparisonPoints",
      "oversupplyRiskNote",
      "decisionSupportOptions",
    ],
  };

  return { systemInstruction, prompt, responseSchema, thinkingLevel: "MEDIUM" };
}

/* ------------------------------ Planting Insights ------------------------------ */

export interface PlantingInsightsPlanInput {
  blockSummary: string;
  marketForecastSummary: string;
  diseaseHistorySummary: string;
  candidateWindowsSummary: string;
  lang: AppLanguage;
}

export function buildPlantingInsightsPlan(input: PlantingInsightsPlanInput): CloudPlan {
  const isEn = input.lang === "en";

  const prompt = isEn
    ? [
        `Selected Planting Block History:\n${input.blockSummary}`,
        `Recent Farm & Variety Disease History:\n${input.diseaseHistorySummary || "No disease scans recorded."}`,
        `Market Price & Oversupply Forecast:\n${input.marketForecastSummary || ""}`,
        `Candidate Next Transplanting Windows (respecting cycle end & disease break):\n${input.candidateWindowsSummary || ""}`,
        "Select the best candidate next transplanting date and summarize practical soil-rest, disease rotation, and market timing advice as decision support.",
      ].join("\n\n")
    : [
        `Riwayat Blok Tanam Terpilih:\n${input.blockSummary}`,
        `Riwayat Penyakit Kebun & Varietas:\n${input.diseaseHistorySummary || "Belum ada pemindaian penyakit tercatat."}`,
        `Tren Harga & Risiko Kelebihan Pasokan:\n${input.marketForecastSummary || ""}`,
        `Kandidat Jadwal Tanam Siklus Berikutnya (mempertimbangkan panen selesai & jeda sanitasi):\n${input.candidateWindowsSummary || ""}`,
        "Pilih waktu mulai tanam siklus berikutnya yang paling ideal dan jelaskan saran jeda sanitasi lahan, pencegahan penyakit berulang, serta timing harga sebagai dukungan keputusan.",
      ].join("\n\n");

  const systemInstruction = isEn
    ? "You are SmartChilli Agronomic & Market Cycle Advisor. Analyze the selected plot's history, disease scans, and 12-month chili price forecasts to recommend the strongest next planting date as decision support (never a rigid command). Pick an exact YYYY-MM-DD date from the candidate windows."
    : "Anda adalah Penasihat Agronomi & Siklus Pasar SmartChilli untuk petani cabai Indonesia. Analisis riwayat blok tanam, riwayat penyakit, dan prakiraan harga 12 bulan untuk menyarankan tanggal mulai tanam berikutnya sebagai dukungan keputusan (bukan perintah). Pilih tanggal YYYY-MM-DD yang tepat dari daftar kandidat.";

  const responseSchema: SchemaRequest = {
    type: "object",
    properties: {
      recommendedNextPlantDate: {
        type: "string",
        description: "Recommended next transplanting date in YYYY-MM-DD format from candidate windows.",
      },
      recommendedNextPlantLabel: {
        type: "string",
        description: isEn
          ? "Readable date label (e.g., 15 Feb 2027)."
          : "Label tanggal yang mudah dibaca (misal: 15 Feb 2027).",
      },
      expectedHarvestWindowLabel: {
        type: "string",
        description: isEn
          ? "Expected harvest window month/year resulting from that transplanting date."
          : "Perkiraan bulan/jendela panen yang dihasilkan dari tanggal tanam tersebut.",
      },
      expectedHarvestPriceRange: {
        type: "string",
        description: isEn
          ? "Projected price band in IDR/kg for that harvest window."
          : "Rentang harga acuan dalam Rp/kg pada jendela panen tersebut.",
      },
      sanitationBreakDays: {
        type: "integer",
        description:
          "Recommended fallow/sanitation rest days between harvest end and next transplant (e.g., 7 to 21).",
      },
      varietySuggestion: {
        type: "string",
        description: isEn
          ? "Short variety/rotation suggestion based on market & disease history."
          : "Saran singkat varietas atau rotasi tanam berdasarkan tren harga & penyakit.",
      },
      headlineSummary: {
        type: "string",
        description: isEn
          ? "Concise 2-sentence executive recommendation."
          : "Ringkasan saran utama dalam 2 kalimat sederhana.",
      },
      marketTrendAnalysis: {
        type: "string",
        description: isEn
          ? "1-2 sentences explaining price opportunity and oversupply avoidance."
          : "1-2 kalimat menjelaskan peluang harga dan cara menghindari panen serentak.",
      },
      diseaseHistoryAnalysis: {
        type: "string",
        description: isEn
          ? "1-2 sentences addressing past disease findings or preventive sanitation."
          : "1-2 kalimat membahas riwayat penyakit kebun atau langkah sanitasi lahan.",
      },
      actionChecklist: {
        type: "array",
        items: { type: "string" },
        description: isEn
          ? "3 concise preparation steps before next transplanting."
          : "3 langkah persiapan lahan yang praktis sebelum tanam ulang.",
      },
      decisionSupportNote: {
        type: "string",
        description: isEn
          ? "Brief reminder that this timing is decision support adaptable to local rainfall and seed readiness."
          : "Pengingat singkat bahwa saran ini bersifat dukungan keputusan menyesuaikan hujan dan kesiapan bibit.",
      },
    },
    required: [
      "recommendedNextPlantDate",
      "recommendedNextPlantLabel",
      "expectedHarvestWindowLabel",
      "expectedHarvestPriceRange",
      "sanitationBreakDays",
      "varietySuggestion",
      "headlineSummary",
      "marketTrendAnalysis",
      "diseaseHistoryAnalysis",
      "actionChecklist",
      "decisionSupportNote",
    ],
  };

  return { systemInstruction, prompt, responseSchema, thinkingLevel: "MEDIUM" };
}
