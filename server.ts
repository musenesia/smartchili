import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw Object.assign(
      new Error("GEMINI_API_KEY belum dikonfigurasi pada server."),
      { statusCode: 503, code: "GEMINI_KEY_MISSING" }
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function formatGeminiError(err: unknown): { status: number; message: string; code: string } {
  const anyErr = err as { statusCode?: number; status?: number; message?: string; code?: string };
  const status = anyErr?.statusCode || anyErr?.status || 500;
  const rawMessage = anyErr?.message || "Gagal menghubungi layanan Gemini di cloud.";
  if (rawMessage.includes("API_KEY_INVALID") || rawMessage.includes("403") || rawMessage.includes("PERMISSION_DENIED")) {
    return {
      status: 403,
      code: "GEMINI_AUTH_ERROR",
      message: "Kunci API Gemini tidak valid atau belum memiliki izin. Periksa panel Settings > Secrets.",
    };
  }
  if (rawMessage.includes("RESOURCE_EXHAUSTED") || status === 429) {
    return {
      status: 429,
      code: "GEMINI_QUOTA_EXCEEDED",
      message: "Batas kuota API tercapai sementara. Coba lagi sebentar atau aktifkan mode luring di perangkat.",
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    code: anyErr?.code || "GEMINI_UPSTREAM_ERROR",
    message: rawMessage,
  };
}

const GMP_SOLUTION_HEADER = {
  "X-Goog-Maps-Solution-ID": "gmp_mcp_codeassist_v1_aistudio",
};

function getMapsApiKey(): string | null {
  const key =
    process.env.GOOGLE_MAPS_API_KEY ||
    process.env.VITE_GOOGLE_MAPS_API_KEY ||
    "";
  if (!key || key === "MY_GOOGLE_MAPS_API_KEY") {
    return null;
  }
  return key;
}

function toCelsius(temp?: { degrees?: number; unit?: string }): number | null {
  if (typeof temp?.degrees !== "number") return null;
  if (temp.unit === "FAHRENHEIT") {
    return Math.round((((temp.degrees - 32) * 5) / 9) * 10) / 10;
  }
  return Math.round(temp.degrees * 10) / 10;
}

function toMillimeters(qpf?: { quantity?: number; unit?: string }): number {
  if (typeof qpf?.quantity !== "number") return 0;
  if (qpf.unit === "INCHES") {
    return Math.round(qpf.quantity * 25.4 * 10) / 10;
  }
  return Math.round(qpf.quantity * 10) / 10;
}

function extractReadablePlaceName(geocodeJson: any): string | null {
  const results = Array.isArray(geocodeJson?.results) ? geocodeJson.results : [];
  if (results.length === 0) return null;
  const first = results[0];
  const components: Array<{
    longText?: string;
    shortText?: string;
    types?: string[];
  }> = Array.isArray(first?.addressComponents) ? first.addressComponents : [];

  const pick = (type: string) =>
    components.find((c) => Array.isArray(c.types) && c.types.includes(type))?.longText;

  const locality =
    pick("locality") ||
    pick("administrative_area_level_3") ||
    pick("administrative_area_level_2");
  const region = pick("administrative_area_level_1") || pick("country");

  if (locality && region && locality !== region) {
    return `${locality}, ${region}`;
  }
  if (locality || region) {
    return locality || region || null;
  }
  if (typeof first?.formattedAddress === "string" && first.formattedAddress.trim()) {
    return first.formattedAddress.split(",").slice(0, 2).join(",").trim();
  }
  return null;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "12mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      server: "smartchilli-cloud-fallback",
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== "MY_GEMINI_API_KEY"),
      mapsConfigured: Boolean(getMapsApiKey()),
    });
  });

  app.get("/api/maps/config", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.json({
      apiKey: getMapsApiKey(),
    });
  });

  app.get("/api/weather", async (req, res) => {
    try {
      const lat = Number(req.query.lat);
      const lng = Number(req.query.lng);
      const lang = req.query.lang === "en" ? "en" : "id";
      const isEn = lang === "en";

      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        lat < -90 ||
        lat > 90 ||
        lng < -180 ||
        lng > 180
      ) {
        res.status(400).json({
          error: isEn
            ? "Valid latitude and longitude coordinates are required."
            : "Koordinat lintang dan bujur yang valid diperlukan.",
          code: "INVALID_COORDINATES",
        });
        return;
      }

      const mapsKey = getMapsApiKey();
      if (!mapsKey) {
        res.status(503).json({
          error: isEn
            ? "Google Maps weather service key is not configured on the server yet."
            : "Kunci layanan cuaca Google Maps belum tersedia di server.",
          code: "MAPS_KEY_MISSING",
        });
        return;
      }

      const currentUrl = new URL("https://weather.googleapis.com/v1/currentConditions:lookup");
      currentUrl.searchParams.set("key", mapsKey);
      currentUrl.searchParams.set("location.latitude", String(lat));
      currentUrl.searchParams.set("location.longitude", String(lng));
      currentUrl.searchParams.set("unitsSystem", "METRIC");

      const dailyUrl = new URL("https://weather.googleapis.com/v1/forecast/days:lookup");
      dailyUrl.searchParams.set("key", mapsKey);
      dailyUrl.searchParams.set("location.latitude", String(lat));
      dailyUrl.searchParams.set("location.longitude", String(lng));
      dailyUrl.searchParams.set("days", "3");

      const alertsUrl = new URL("https://weather.googleapis.com/v1/publicAlerts:lookup");
      alertsUrl.searchParams.set("key", mapsKey);
      alertsUrl.searchParams.set("location.latitude", String(lat));
      alertsUrl.searchParams.set("location.longitude", String(lng));
      alertsUrl.searchParams.set("languageCode", lang);

      const geocodeUrl = new URL("https://geocode.googleapis.com/v4/geocode/location");
      geocodeUrl.searchParams.set("location.latitude", String(lat));
      geocodeUrl.searchParams.set("location.longitude", String(lng));
      geocodeUrl.searchParams.set("languageCode", lang);

      const [currentRes, dailyRes, alertsRes, geocodeRes] = await Promise.all([
        fetch(currentUrl.toString(), { headers: GMP_SOLUTION_HEADER }),
        fetch(dailyUrl.toString(), { headers: GMP_SOLUTION_HEADER }),
        fetch(alertsUrl.toString(), { headers: GMP_SOLUTION_HEADER }),
        fetch(geocodeUrl.toString(), {
          headers: {
            ...GMP_SOLUTION_HEADER,
            "Content-Type": "application/json",
            "X-Goog-Api-Key": mapsKey,
            "X-Goog-FieldMask": "results.formattedAddress,results.addressComponents",
          },
        }).catch(() => null),
      ]);

      const [currentJson, dailyJson, alertsJson] = await Promise.all([
        currentRes.json().catch(() => ({})),
        dailyRes.json().catch(() => ({})),
        alertsRes.json().catch(() => ({})),
      ]);

      const quotaHit = [
        { res: currentRes, body: currentJson },
        { res: dailyRes, body: dailyJson },
        { res: alertsRes, body: alertsJson },
      ].some(
        ({ res: upstreamRes, body }) =>
          upstreamRes.status === 429 ||
          body?.error?.status === "RESOURCE_EXHAUSTED"
      );

      if (quotaHit) {
        res.status(429).json({
          error: isEn
            ? "Google Maps Platform quota reached."
            : "Kuota Google Maps Platform tercapai.",
          status: "RESOURCE_EXHAUSTED",
        });
        return;
      }

      if (!currentRes.ok && !dailyRes.ok) {
        const msg =
          currentJson?.error?.message ||
          dailyJson?.error?.message ||
          (isEn
            ? "Unable to retrieve weather forecast for this location."
            : "Tidak dapat mengambil prakiraan cuaca untuk lokasi ini.");
        res.status(currentRes.status >= 400 ? currentRes.status : 502).json({
          error: msg,
          code: "WEATHER_UPSTREAM_ERROR",
        });
        return;
      }

      let locationName: string | null = null;
      if (geocodeRes && geocodeRes.ok) {
        const geoJson = await geocodeRes.json().catch(() => null);
        locationName = extractReadablePlaceName(geoJson);
      }

      const currentTempC = toCelsius(currentJson?.temperature);
      const feelsLikeC = toCelsius(currentJson?.feelsLikeTemperature);
      const currentHumidity =
        typeof currentJson?.relativeHumidity === "number"
          ? currentJson.relativeHumidity
          : null;
      const currentPrecipProb =
        typeof currentJson?.precipitation?.probability?.percent === "number"
          ? currentJson.precipitation.probability.percent
          : 0;
      const currentPrecipMm = toMillimeters(currentJson?.precipitation?.qpf);

      const rawDays: any[] = Array.isArray(dailyJson?.forecastDays)
        ? dailyJson.forecastDays
        : [];
      const dailyForecast = rawDays.slice(0, 3).map((d) => {
        const dd = d?.displayDate;
        const dateIso =
          dd?.year && dd?.month && dd?.day
            ? `${dd.year}-${String(dd.month).padStart(2, "0")}-${String(dd.day).padStart(2, "0")}`
            : "";
        const dayPart = d?.daytimeForecast || {};
        const nightPart = d?.nighttimeForecast || {};
        const dayMm = toMillimeters(dayPart?.precipitation?.qpf);
        const nightMm = toMillimeters(nightPart?.precipitation?.qpf);
        const precipProb = Math.max(
          Number(dayPart?.precipitation?.probability?.percent ?? 0),
          Number(nightPart?.precipitation?.probability?.percent ?? 0)
        );
        const thunderProb = Math.max(
          Number(dayPart?.thunderstormProbability ?? 0),
          Number(nightPart?.thunderstormProbability ?? 0)
        );
        return {
          dateIso,
          conditionText:
            dayPart?.weatherCondition?.description?.text ||
            nightPart?.weatherCondition?.description?.text ||
            "",
          iconBaseUri: dayPart?.weatherCondition?.iconBaseUri,
          maxTempC: toCelsius(d?.maxTemperature),
          minTempC: toCelsius(d?.minTemperature),
          maxHeatIndexC: toCelsius(d?.maxHeatIndex || d?.feelsLikeMaxTemperature),
          precipProbPct: precipProb,
          precipMm: Math.round((dayMm + nightMm) * 10) / 10,
          humidityPct:
            typeof dayPart?.relativeHumidity === "number"
              ? dayPart.relativeHumidity
              : typeof nightPart?.relativeHumidity === "number"
              ? nightPart.relativeHumidity
              : null,
          thunderstormProbPct: thunderProb,
        };
      });

      const rawAlerts: any[] = Array.isArray(alertsJson?.weatherAlerts)
        ? alertsJson.weatherAlerts
        : [];
      const publicAlerts = rawAlerts.map((a) => ({
        alertId: String(a?.alertId || a?.eventType || Math.random()),
        title: String(a?.alertTitle?.text || a?.eventType || "Weather Alert"),
        eventType: String(a?.eventType || "WEATHER"),
        severity: a?.severity ? String(a.severity) : undefined,
        areaName: a?.areaName ? String(a.areaName) : undefined,
        description: a?.description ? String(a.description) : undefined,
        dataSource: a?.dataSource
          ? {
              publisher: a.dataSource.publisher,
              name: a.dataSource.name,
              authorityUri: a.dataSource.authorityUri,
            }
          : undefined,
      }));

      res.json({
        lat,
        lng,
        locationName,
        fetchedAtIso: new Date().toISOString(),
        current: {
          tempC: currentTempC,
          feelsLikeC,
          humidityPct: currentHumidity,
          precipProbPct: currentPrecipProb,
          precipMm: currentPrecipMm,
          conditionText: currentJson?.weatherCondition?.description?.text || "",
          iconBaseUri: currentJson?.weatherCondition?.iconBaseUri,
        },
        dailyForecast,
        publicAlerts,
      });
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error
            ? err.message
            : "Gagal mengambil data cuaca lokal.",
        code: "WEATHER_SERVER_ERROR",
      });
    }
  });

  app.post("/api/plant-doctor", async (req, res) => {
    try {
      const { imageBase64, mimeType, organType, symptomNotes, variety, language } = req.body as {
        imageBase64?: string;
        mimeType?: string;
        organType?: string;
        symptomNotes?: string;
        variety?: string;
        language?: "id" | "en";
      };
      const isEn = language === "en";

      if (!imageBase64 || typeof imageBase64 !== "string") {
        res.status(400).json({
          error: isEn ? "Plant photo data is required." : "Data foto tanaman diperlukan.",
          code: "INVALID_INPUT",
        });
        return;
      }

      const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, "");
      const safeMimeType = mimeType && mimeType.startsWith("image/") ? mimeType : "image/jpeg";

      const ai = getAiClient();

      const promptText = isEn
        ? [
            "Analyze this chili pepper plant photo to help a smallholder farmer accurately detect disease or pest problems.",
            `Chili variety: ${variety || "Chili (general)"}`,
            `Plant part photographed: ${organType || "Leaf or fruit"}`,
            symptomNotes ? `Farmer field notes: ${symptomNotes}` : "Additional notes: None.",
            "Your task:",
            "1. Clearly distinguish Anthracnose (Colletotrichum) from Cercospora frog-eye leaf spot, Yellow Leaf Curl Virus (Begomovirus / thrips-whitefly vector), Fusarium/Bacterial Wilt, or Healthy Crop.",
            "2. Provide severity level (Ringan, Sedang, Berat, or Sehat — keep exact severityLevel enum value from schema) and targeted spraying guidance so farmers avoid wasteful blanket spraying.",
            "3. Write all text fields in clear, simple, practical English suited for field farmers.",
          ].join("\n")
        : [
            "Analisis foto tanaman cabai Indonesia berikut untuk membantu petani mendeteksi penyakit atau hama secara akurat.",
            `Jenis cabai: ${variety || "Cabai (umum)"}`,
            `Bagian tanaman yang difoto: ${organType || "Daun atau buah"}`,
            symptomNotes ? `Catatan gejala petani di lapangan: ${symptomNotes}` : "Catatan tambahan: Tidak ada.",
            "Tugas Anda:",
            "1. Bedakan dengan jelas antara Antraknosa/Patek (Colletotrichum), Bercak Daun Cercospora (mata katak), Virus Kuning/Keriting Daun (Begomovirus/vektor thrips-kutu kebul), Layu Fusarium/Bakteri, atau Tanaman Sehat.",
            "2. Berikan tingkat keparahan (Ringan, Sedang, Berat, atau Sehat) dan panduan penyemprotan yang terarah agar petani tidak menyemprot berlebihan.",
            "3. Gunakan Bahasa Indonesia yang sederhana, sopan, praktis, dan mudah dipahami petani di lapangan.",
          ].join("\n");

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: safeMimeType,
                data: cleanBase64,
              },
            },
            { text: promptText },
          ],
        },
        config: {
          systemInstruction: isEn
            ? "You are SmartChilli Plant Doctor for chili farmers. Respond ONLY in JSON matching the schema. Focus on visual accuracy, distinguishing anthracnose vs other issues, severity, and integrated pest management in simple English."
            : "Anda adalah Dokter Tanaman Cabai SmartChilli untuk petani Indonesia. Jawab HANYA dalam JSON sesuai skema. Fokus pada akurasi diagnosis visual, perbedaan antraknosa vs masalah lain, keparahan, serta langkah pengendalian terpadu (sanitasi, rotasi bahan aktif, hindari semprot membabi buta).",
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              diagnosisKey: {
                type: Type.STRING,
                description: "One of: anthracnose | cercospora | leaf_curl_virus | bacterial_wilt | healthy | uncertain",
              },
              diagnosisName: {
                type: Type.STRING,
                description: isEn
                  ? "Primary diagnosis name in clear English, e.g. 'Anthracnose (Colletotrichum Fruit Rot)'"
                  : "Nama diagnosis utama dalam Bahasa Indonesia yang jelas, misal 'Antraknosa (Patek / Colletotrichum)'",
              },
              category: {
                type: Type.STRING,
                description: isEn
                  ? "Category: Fungal | Virus & Vector | Bacterial | Pest | Healthy | Retake Needed"
                  : "Kategori: Jamur | Virus & Vektor | Bakteri | Hama | Sehat | Perlu Foto Ulang",
              },
              confidencePercent: {
                type: Type.INTEGER,
                description: "Visual confidence percentage between 0 and 100",
              },
              differentialDiagnoses: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: isEn
                  ? "1-3 differential comparisons explaining how this differs from anthracnose or leaf spot"
                  : "1-3 kemungkinan pembanding dan alasan pembeda singkat (misal membedakan antraknosa vs bercak cercospora)",
              },
              severityLevel: {
                type: Type.STRING,
                description: "Exact value from: Ringan | Sedang | Berat | Sehat",
              },
              severityGuidance: {
                type: Type.STRING,
                description: isEn
                  ? "Severity explanation and spread risk in 1-2 simple English sentences."
                  : "Penjelasan tingkat keparahan dan risiko penularan dalam 1-2 kalimat Bahasa Indonesia sederhana.",
              },
              sprayingGuidance: {
                type: Type.STRING,
                description: isEn
                  ? "Targeted spraying vs sanitation guidance to prevent unnecessary pesticide spraying."
                  : "Panduan apakah perlu penyemprotan sekarang atau cukup sanitasi/rotasi bahan aktif agar tidak boros pestisida.",
              },
              nextSteps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: isEn
                  ? "3-4 ordered, practical field next steps in simple English."
                  : "3-4 langkah tindakan lapangan yang berurutan dan praktis dalam Bahasa Indonesia sederhana.",
              },
              summarySimpleBahasa: {
                type: Type.STRING,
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
          },
        },
      });

      const rawText = (response.text ?? "{}").trim();
      const parsed = JSON.parse(rawText);
      res.json({
        engine: "cloud-gemini-4-hydrogen",
        routeReason: isEn
          ? "Full image analysis via Gemini cloud fallback"
          : "Analisis gambar penuh melalui fallback awan Gemini",
        result: parsed,
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  app.post("/api/market-advisor", async (req, res) => {
    try {
      const { question, varieties, harvestWindowLabel, cachedMarketContext, language } = req.body as {
        question?: string;
        varieties?: string[];
        harvestWindowLabel?: string;
        cachedMarketContext?: string;
        language?: "id" | "en";
      };
      const isEn = language === "en";

      if (!question || typeof question !== "string" || question.trim().length < 3) {
        res.status(400).json({
          error: isEn ? "Market question cannot be empty." : "Pertanyaan pasar tidak boleh kosong.",
          code: "INVALID_INPUT",
        });
        return;
      }

      const ai = getAiClient();

      const promptText = isEn
        ? [
            `Farmer question: "${question.trim()}"`,
            varieties?.length ? `Chili varieties: ${varieties.join(", ")}` : "",
            harvestWindowLabel ? `Selected harvest window: ${harvestWindowLabel}` : "",
            cachedMarketContext ? `Available local historical & forecast data:\n${cachedMarketContext}` : "",
            "Provide decision-support guidance — NOT a command. Help the farmer weigh staggered planting and oversupply risk in clear English.",
          ]
            .filter(Boolean)
            .join("\n\n")
        : [
            `Pertanyaan petani: "${question.trim()}"`,
            varieties?.length ? `Jenis cabai terkait: ${varieties.join(", ")}` : "",
            harvestWindowLabel ? `Jendela panen yang sedang dicek: ${harvestWindowLabel}` : "",
            cachedMarketContext ? `Data historis & prakiraan lokal yang tersedia:\n${cachedMarketContext}` : "",
            "Berikan jawaban dukungan keputusan (decision support) — BUKAN perintah mutlak. Bantu petani mempertimbangkan penjadwalan tanam bertahap (staggered planting) dan risiko kelebihan pasokan (oversupply).",
          ]
            .filter(Boolean)
            .join("\n\n");

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: promptText,
        config: {
          systemInstruction: isEn
            ? "You are SmartChilli Price & Timing Advisor for chili farmers. Always frame advice as decision support, never as a command. Reference IDR/kg figures from the provided data, explain oversupply/glut risk, and write in plain English."
            : "Anda adalah Penasihat Harga & Waktu Tanam SmartChilli untuk petani cabai Indonesia. Selalu posisikan saran sebagai bahan pertimbangan keputusan, bukan perintah. Gunakan angka Rupiah/kg dari data yang diberikan, jelaskan risiko panen serentak/kelebihan pasokan, dan gunakan Bahasa Indonesia yang mudah dipahami.",
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              answerSimpleBahasa: {
                type: Type.STRING,
                description: isEn
                  ? "Clear, practical main answer in simple English (2-4 sentences)."
                  : "Jawaban utama yang jernih dan membumi dalam Bahasa Indonesia sederhana (2-4 kalimat).",
              },
              comparisonPoints: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: isEn
                  ? "2-4 comparison highlights across varieties or harvest months based on the data."
                  : "2-4 poin perbandingan antar varietas atau antar bulan panen berdasarkan data.",
              },
              oversupplyRiskNote: {
                type: Type.STRING,
                description: isEn
                  ? "Specific note on oversupply risk or price volatility in the asked period."
                  : "Catatan khusus mengenai risiko kelebihan pasokan atau fluktuasi harga pada periode yang ditanyakan.",
              },
              decisionSupportOptions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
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
          },
        },
      });

      const rawText = (response.text ?? "{}").trim();
      const parsed = JSON.parse(rawText);
      res.json({
        engine: "cloud-gemini-4-hydrogen",
        routeReason: "Analisis perbandingan multi-varietas / multi-bulan di awan",
        result: parsed,
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  app.post("/api/planting-insights", async (req, res) => {
    try {
      const {
        blockSummary,
        marketForecastSummary,
        diseaseHistorySummary,
        candidateWindowsSummary,
        language,
      } = req.body as {
        blockSummary?: string;
        marketForecastSummary?: string;
        diseaseHistorySummary?: string;
        candidateWindowsSummary?: string;
        language?: "id" | "en";
      };
      const isEn = language === "en";

      if (!blockSummary || typeof blockSummary !== "string" || blockSummary.trim().length < 5) {
        res.status(400).json({
          error: isEn
            ? "Planting block context is required for AI Insights."
            : "Ringkasan blok tanam diperlukan untuk analisis Wawasan AI.",
          code: "INVALID_INPUT",
        });
        return;
      }

      const ai = getAiClient();

      const promptText = isEn
        ? [
            `Selected Planting Block History:\n${blockSummary}`,
            `Recent Farm & Variety Disease History:\n${diseaseHistorySummary || "No disease scans recorded."}`,
            `Market Price & Oversupply Forecast:\n${marketForecastSummary || ""}`,
            `Candidate Next Transplanting Windows (respecting cycle end & disease break):\n${candidateWindowsSummary || ""}`,
            "Select the best candidate next transplanting date and summarize practical soil-rest, disease rotation, and market timing advice as decision support.",
          ].join("\n\n")
        : [
            `Riwayat Blok Tanam Terpilih:\n${blockSummary}`,
            `Riwayat Penyakit Kebun & Varietas:\n${diseaseHistorySummary || "Belum ada pemindaian penyakit tercatat."}`,
            `Tren Harga & Risiko Kelebihan Pasokan:\n${marketForecastSummary || ""}`,
            `Kandidat Jadwal Tanam Siklus Berikutnya (mempertimbangkan panen selesai & jeda sanitasi):\n${candidateWindowsSummary || ""}`,
            "Pilih waktu mulai tanam siklus berikutnya yang paling ideal dan jelaskan saran jeda sanitasi lahan, pencegahan penyakit berulang, serta timing harga sebagai dukungan keputusan.",
          ].join("\n\n");

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: promptText,
        config: {
          systemInstruction: isEn
            ? "You are SmartChilli Agronomic & Market Cycle Advisor. Analyze the selected plot's history, disease scans, and 12-month chili price forecasts to recommend the strongest next planting date as decision support (never a rigid command). Pick an exact YYYY-MM-DD date from the candidate windows."
            : "Anda adalah Penasihat Agronomi & Siklus Pasar SmartChilli untuk petani cabai Indonesia. Analisis riwayat blok tanam, riwayat penyakit, dan prakiraan harga 12 bulan untuk menyarankan tanggal mulai tanam berikutnya sebagai dukungan keputusan (bukan perintah). Pilih tanggal YYYY-MM-DD yang tepat dari daftar kandidat.",
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              recommendedNextPlantDate: {
                type: Type.STRING,
                description: "Recommended next transplanting date in YYYY-MM-DD format from candidate windows.",
              },
              recommendedNextPlantLabel: {
                type: Type.STRING,
                description: isEn
                  ? "Readable date label (e.g., 15 Feb 2027)."
                  : "Label tanggal yang mudah dibaca (misal: 15 Feb 2027).",
              },
              expectedHarvestWindowLabel: {
                type: Type.STRING,
                description: isEn
                  ? "Expected harvest window month/year resulting from that transplanting date."
                  : "Perkiraan bulan/jendela panen yang dihasilkan dari tanggal tanam tersebut.",
              },
              expectedHarvestPriceRange: {
                type: Type.STRING,
                description: isEn
                  ? "Projected price band in IDR/kg for that harvest window."
                  : "Rentang harga acuan dalam Rp/kg pada jendela panen tersebut.",
              },
              sanitationBreakDays: {
                type: Type.INTEGER,
                description: "Recommended fallow/sanitation rest days between harvest end and next transplant (e.g., 7 to 21).",
              },
              varietySuggestion: {
                type: Type.STRING,
                description: isEn
                  ? "Short variety/rotation suggestion based on market & disease history."
                  : "Saran singkat varietas atau rotasi tanam berdasarkan tren harga & penyakit.",
              },
              headlineSummary: {
                type: Type.STRING,
                description: isEn
                  ? "Concise 2-sentence executive recommendation."
                  : "Ringkasan saran utama dalam 2 kalimat sederhana.",
              },
              marketTrendAnalysis: {
                type: Type.STRING,
                description: isEn
                  ? "1-2 sentences explaining price opportunity and oversupply avoidance."
                  : "1-2 kalimat menjelaskan peluang harga dan cara menghindari panen serentak.",
              },
              diseaseHistoryAnalysis: {
                type: Type.STRING,
                description: isEn
                  ? "1-2 sentences addressing past disease findings or preventive sanitation."
                  : "1-2 kalimat membahas riwayat penyakit kebun atau langkah sanitasi lahan.",
              },
              actionChecklist: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: isEn
                  ? "3 concise preparation steps before next transplanting."
                  : "3 langkah persiapan lahan yang praktis sebelum tanam ulang.",
              },
              decisionSupportNote: {
                type: Type.STRING,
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
          },
        },
      });

      const insightRaw = (response.text ?? "{}").trim();
      const parsedInsight = JSON.parse(insightRaw);
      res.json({
        engine: "cloud-gemini-4-hydrogen",
        routeReason: isEn
          ? "Full block history, disease & market synthesis via Gemini cloud"
          : "Analisis lengkap riwayat blok, penyakit & tren harga melalui awan Gemini",
        result: parsedInsight,
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message, code: formatted.code });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.resolve(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`SmartChilli server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start SmartChilli server:", err);
  process.exit(1);
});
