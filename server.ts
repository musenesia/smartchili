import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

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
      server: "smartchilli",
      aiPoweredBy: "firebase-ai-logic",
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

  // AI inference (plant doctor, market advisor, planting insights) now runs
  // client-side through Firebase AI Logic with hybrid on-device/cloud routing,
  // gated by Firebase App Check. See src/services/firebaseAi.ts and
  // src/services/hybridAi.ts. This server only serves the PWA shell, /api/health,
  // /api/maps/config and /api/weather.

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
