import type {
  AppLanguage,
  LocalWeatherReport,
  PublicWeatherAlertItem,
  WeatherForecastDay,
  WeatherRiskType,
} from "../types";

export interface ChiliHubLocation {
  id: string;
  labelId: string;
  labelEn: string;
  lat: number;
  lng: number;
}

export const REGIONAL_CHILI_HUBS: ChiliHubLocation[] = [
  {
    id: "garut",
    labelId: "Cikajang, Garut (Jawa Barat)",
    labelEn: "Cikajang, Garut (West Java)",
    lat: -7.367,
    lng: 107.798,
  },
  {
    id: "brebes",
    labelId: "Brebes (Jawa Tengah)",
    labelEn: "Brebes (Central Java)",
    lat: -6.871,
    lng: 109.042,
  },
  {
    id: "kediri",
    labelId: "Pare, Kediri (Jawa Timur)",
    labelEn: "Pare, Kediri (East Java)",
    lat: -7.768,
    lng: 112.196,
  },
  {
    id: "karo",
    labelId: "Berastagi, Karo (Sumatera Utara)",
    labelEn: "Berastagi, Karo (North Sumatra)",
    lat: 3.196,
    lng: 98.508,
  },
];

const SESSION_CACHE_KEY = "smartchilli_weather_session_v1";
const SESSION_TTL_MS = 30 * 60 * 1000;

export type GeolocationErrorCode = "unsupported" | "denied" | "timeout" | "unavailable";

export function detectBrowserCoordinates(): Promise<{ lat: number; lng: number }> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      reject(new Error("unsupported"));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: Math.round(pos.coords.latitude * 10000) / 10000,
          lng: Math.round(pos.coords.longitude * 10000) / 10000,
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(new Error("denied"));
        } else if (err.code === err.TIMEOUT) {
          reject(new Error("timeout"));
        } else {
          reject(new Error("unavailable"));
        }
      },
      {
        enableHighAccuracy: false,
        timeout: 7000,
        maximumAge: 300000,
      }
    );
  });
}

function formatDayLabel(dateIso: string, idx: number, lang: AppLanguage): string {
  const isEn = lang === "en";
  if (idx === 0) return isEn ? "Today" : "Hari Ini";
  if (idx === 1) return isEn ? "Tomorrow" : "Besok";
  if (!dateIso) return isEn ? `Day ${idx + 1}` : `Hari ${idx + 1}`;
  const [y, m, d] = dateIso.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString(isEn ? "en-US" : "id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

function evaluateChiliWeatherRisk(params: {
  currentTempC: number | null;
  currentHumidity: number | null;
  currentPrecipProb: number;
  currentPrecipMm: number;
  dailyForecast: WeatherForecastDay[];
  publicAlerts: PublicWeatherAlertItem[];
  language: AppLanguage;
}): {
  riskType: WeatherRiskType;
  alertHeadline: string;
  diseaseImpactSummary: string;
  actionChecklist: string[];
} {
  const {
    currentTempC,
    currentHumidity,
    currentPrecipProb,
    currentPrecipMm,
    dailyForecast,
    publicAlerts,
    language,
  } = params;
  const isEn = language === "en";

  const hasRainAlert = publicAlerts.some((a) =>
    /FLOOD|RAIN|STORM|THUNDER|MONSOON|WIND/i.test(a.eventType + " " + a.title)
  );
  const hasHeatAlert = publicAlerts.some((a) =>
    /HEAT|DROUGHT|EXCESSIVE_HEAT/i.test(a.eventType + " " + a.title)
  );

  const rainDays = dailyForecast.filter(
    (d) =>
      d.precipMm >= 15 ||
      (d.precipProbPct >= 65 && d.precipMm >= 4) ||
      d.precipProbPct >= 75 ||
      d.thunderstormProbPct >= 50
  );
  const currentHeavyRain =
    currentPrecipMm >= 10 ||
    (currentPrecipProb >= 75 && (currentHumidity ?? 0) >= 85);

  const heavyRain = hasRainAlert || rainDays.length > 0 || currentHeavyRain;

  const heatDays = dailyForecast.filter(
    (d) =>
      (typeof d.maxTempC === "number" && d.maxTempC >= 34) ||
      (typeof d.maxHeatIndexC === "number" && d.maxHeatIndexC >= 36)
  );
  const currentExtremeHeat = typeof currentTempC === "number" && currentTempC >= 34;

  const extremeHeat = hasHeatAlert || heatDays.length > 0 || currentExtremeHeat;

  const peakRainMm = Math.max(
    currentPrecipMm,
    ...dailyForecast.map((d) => d.precipMm || 0)
  );
  const peakRainProb = Math.max(
    currentPrecipProb,
    ...dailyForecast.map((d) => d.precipProbPct || 0)
  );
  const peakTempC = Math.max(
    currentTempC ?? -99,
    ...dailyForecast.map((d) => d.maxTempC ?? -99)
  );

  if (heavyRain && extremeHeat) {
    return {
      riskType: "both",
      alertHeadline: isEn
        ? `Weather Alert: Heavy rain (${peakRainProb}% / ${peakRainMm} mm) & extreme heat (${peakTempC}°C) forecasted`
        : `Peringatan Cuaca: Hujan lebat (${peakRainProb}% / ${peakRainMm} mm) & panas ekstrem (${peakTempC}°C) diperkirakan`,
      diseaseImpactSummary: isEn
        ? "Alternating intense heat and downpours sharply increase Anthracnose (Colletotrichum) fruit rot, Cercospora leaf spot, and vector-borne Yellow Leaf Curl Virus pressure."
        : "Peralihan panas terik dan hujan lebat memicu lonjakan risiko Patek/Antraknosa buah, Bercak Daun Cercospora, serta serangan Thrips/Kutu Kebul pembawa Virus Kuning.",
      actionChecklist: isEn
        ? [
            "Clear bed drainage furrows before rain and pick ripening red pods early.",
            "Avoid spraying fungicides right before rain; monitor shoot undersides for thrips/whiteflies.",
          ]
        : [
            "Bersihkan saluran drainase bedengan sebelum hujan dan petik buah matang lebih awal.",
            "Tunda penyemprotan menjelang hujan; pantau balik daun pucuk dari thrips dan kutu kebul.",
          ],
    };
  }

  if (heavyRain) {
    return {
      riskType: "heavy_rain",
      alertHeadline: isEn
        ? `Heavy Rain Alert: Up to ${peakRainProb}% chance (${peakRainMm} mm) in 3-day forecast`
        : `Peringatan Hujan Lebat: Peluang hingga ${peakRainProb}% (${peakRainMm} mm) dalam 3 hari ke depan`,
      diseaseImpactSummary: isEn
        ? "Prolonged canopy wetness accelerates Anthracnose (Colletotrichum) fruit rot, Cercospora frog-eye leaf spot, and root waterlogging/bacterial wilt spread."
        : "Kelembapan tinggi dan daun basah berkepanjangan mempercepat penyebaran Patek/Antraknosa buah, Bercak Daun Cercospora, dan Layu Bakteri lewat genangan.",
      actionChecklist: isEn
        ? [
            "Pick and remove any spotted red pods promptly so spores do not splash onto healthy fruit.",
            "Spray protective fungicide only during dry morning windows after dew clears.",
          ]
        : [
            "Segera petik dan buang buah berbercak patek agar spora tidak memercik ke buah sehat.",
            "Lakukan penyemprotan hanya pada pagi hari yang cerah setelah embun kering.",
          ],
    };
  }

  if (extremeHeat) {
    return {
      riskType: "extreme_heat",
      alertHeadline: isEn
        ? `Extreme Heat Alert: Peak temperature ${peakTempC}°C forecasted`
        : `Peringatan Panas Ekstrem: Suhu puncak mencapai ${peakTempC}°C`,
      diseaseImpactSummary: isEn
        ? "High heat stress causes chili blossom drop and accelerates Thrips, Mite, and Whitefly breeding—increasing Yellow Leaf Curl Virus transmission."
        : "Suhu terik memicu kerontokan bunga cabai serta mempercepat perkembangbiakan Thrips, Tungau, dan Kutu Kebul penular Virus Kuning.",
      actionChecklist: isEn
        ? [
            "Irrigate beds early morning or late afternoon; apply organic mulch if soil dries rapidly.",
            "Inspect young shoots for curling and install yellow sticky traps to slow whitefly spread.",
          ]
        : [
            "Siram bedengan pada pagi atau sore hari dan jaga mulsa agar kelembapan akar stabil.",
            "Periksa keriting pada daun pucuk dan pasang perangkap likat kuning untuk kutu kebul.",
          ],
    };
  }

  return {
    riskType: "none",
    alertHeadline: isEn
      ? "Favorable Field Weather: No heavy rain or extreme heat alert in 3-day forecast"
      : "Cuaca Kebun Kondusif: Tidak ada peringatan hujan lebat atau panas ekstrem 3 hari ke depan",
    diseaseImpactSummary: isEn
      ? "Routine 3–4 day scouting remains recommended—especially inspecting shoot undersides and lower leaves."
      : "Tetap lakukan pengamatan rutin setiap 3–4 hari pada balik daun pucuk dan buah bagian bawah.",
    actionChecklist: [],
  };
}

export function loadCachedWeatherSession(): LocalWeatherReport | null {
  try {
    const raw = sessionStorage.getItem(SESSION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { savedAt: number; report: LocalWeatherReport };
    if (Date.now() - parsed.savedAt > SESSION_TTL_MS) {
      sessionStorage.removeItem(SESSION_CACHE_KEY);
      return null;
    }
    return parsed.report;
  } catch {
    return null;
  }
}

export async function fetchLocalWeatherReport(params: {
  lat: number;
  lng: number;
  language: AppLanguage;
  locationLabelOverride?: string;
}): Promise<LocalWeatherReport> {
  const { lat, lng, language, locationLabelOverride } = params;
  const isEn = language === "en";

  const url = `/api/weather?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(
    lng
  )}&lang=${encodeURIComponent(language)}`;

  const res = await fetch(url);
  const payload = await res.json().catch(() => ({}));

  if (
    res.status === 429 ||
    payload?.status === "RESOURCE_EXHAUSTED" ||
    payload?.error?.status === "RESOURCE_EXHAUSTED"
  ) {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("gmp-quota-exceeded"));
    }
    throw new Error(
      payload?.error ||
        (isEn
          ? "Google Maps Platform quota reached."
          : "Kuota Google Maps Platform tercapai.")
    );
  }

  if (!res.ok) {
    throw new Error(
      payload?.error ||
        (isEn
          ? "Unable to fetch local weather forecast."
          : "Gagal mengambil prakiraan cuaca lokal.")
    );
  }

  const rawDays: any[] = Array.isArray(payload.dailyForecast) ? payload.dailyForecast : [];
  const dailyForecast: WeatherForecastDay[] = rawDays.map((d, idx) => ({
    dateIso: String(d.dateIso || ""),
    label: formatDayLabel(String(d.dateIso || ""), idx, language),
    conditionText: String(d.conditionText || ""),
    iconBaseUri: d.iconBaseUri,
    maxTempC: typeof d.maxTempC === "number" ? d.maxTempC : null,
    minTempC: typeof d.minTempC === "number" ? d.minTempC : null,
    maxHeatIndexC: typeof d.maxHeatIndexC === "number" ? d.maxHeatIndexC : null,
    precipProbPct: Number(d.precipProbPct ?? 0),
    precipMm: Number(d.precipMm ?? 0),
    humidityPct: typeof d.humidityPct === "number" ? d.humidityPct : null,
    thunderstormProbPct: Number(d.thunderstormProbPct ?? 0),
  }));

  const currentTempC =
    typeof payload?.current?.tempC === "number" ? payload.current.tempC : null;
  const feelsLikeC =
    typeof payload?.current?.feelsLikeC === "number" ? payload.current.feelsLikeC : null;
  const humidityPct =
    typeof payload?.current?.humidityPct === "number" ? payload.current.humidityPct : null;
  const precipProbPct = Number(payload?.current?.precipProbPct ?? 0);
  const precipMm = Number(payload?.current?.precipMm ?? 0);
  const publicAlerts: PublicWeatherAlertItem[] = Array.isArray(payload.publicAlerts)
    ? payload.publicAlerts
    : [];

  const risk = evaluateChiliWeatherRisk({
    currentTempC,
    currentHumidity: humidityPct,
    currentPrecipProb: precipProbPct,
    currentPrecipMm: precipMm,
    dailyForecast,
    publicAlerts,
    language,
  });

  const coordFallback = `${lat.toFixed(2)}°, ${lng.toFixed(2)}°`;
  const locationLabel =
    locationLabelOverride || payload.locationName || coordFallback;

  const report: LocalWeatherReport = {
    lat,
    lng,
    locationLabel,
    fetchedAtIso: String(payload.fetchedAtIso || new Date().toISOString()),
    currentTempC,
    feelsLikeC,
    humidityPct,
    precipProbPct,
    precipMm,
    conditionText: String(payload?.current?.conditionText || ""),
    iconBaseUri: payload?.current?.iconBaseUri,
    dailyForecast,
    publicAlerts,
    riskType: risk.riskType,
    alertHeadline: risk.alertHeadline,
    diseaseImpactSummary: risk.diseaseImpactSummary,
    actionChecklist: risk.actionChecklist,
  };

  try {
    sessionStorage.setItem(
      SESSION_CACHE_KEY,
      JSON.stringify({ savedAt: Date.now(), report })
    );
  } catch {
    // Ignore storage issues
  }

  return report;
}
