import { useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CloudRain,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Thermometer,
} from "lucide-react";
import { getVarietyLocalized } from "../data/chiliData";
import {
  computeHst,
  getGrowthStagesForVariety,
  type GrowthStage,
} from "../services/plantingSchedule";
import { REGIONAL_CHILI_HUBS } from "../services/weatherService";
import type {
  AppLanguage,
  ChiliVarietyId,
  LocalWeatherReport,
  PlantingRecord,
  PlantScanRecord,
} from "../types";

interface HealthStatusDashboardProps {
  language: AppLanguage;
  records: PlantingRecord[];
  weatherReport: LocalWeatherReport | null;
  scanHistory?: PlantScanRecord[];
  isOffline?: boolean;
  onSelectHub?: (hubId: string) => void;
}

type RiskTier = "high" | "moderate" | "low";
type RiskFilter = "all" | RiskTier;

interface WeatherConditionsSnapshot {
  locationLabel: string;
  isLiveWeather: boolean;
  tempC: number | null;
  humidityPct: number | null;
  precipProbPct: number;
  precipMm: number;
  moistureIndex: number; // 0..100
  heatVectorIndex: number; // 0..100
  regimeLabel: string;
}

interface BlockHealthAssessment {
  record: PlantingRecord;
  varietyName: string;
  varietyShortCode: string;
  hst: number;
  cycleDays: number;
  stage: GrowthStage | null;
  riskTier: RiskTier;
  riskScore: number; // 0..100
  primaryThreat: string;
  weatherDriverNote: string;
  preventiveCue: string;
}

function deriveWeatherSnapshot(
  weatherReport: LocalWeatherReport | null,
  language: AppLanguage
): WeatherConditionsSnapshot {
  const isEn = language === "en";

  if (weatherReport) {
    const temp = weatherReport.currentTempC;
    const humidity = weatherReport.humidityPct;
    const maxForecastPrecip =
      weatherReport.dailyForecast.length > 0
        ? Math.max(
            weatherReport.precipProbPct,
            ...weatherReport.dailyForecast.slice(0, 3).map((d) => d.precipProbPct)
          )
        : weatherReport.precipProbPct;

    let moistureIndex = 28;
    if (
      weatherReport.riskType === "heavy_rain" ||
      weatherReport.riskType === "both"
    ) {
      moistureIndex += 38;
    }
    if (maxPrecipPrecipHigh(maxForecastPrecip, weatherReport.precipMm)) {
      moistureIndex += Math.min(28, Math.round(maxForecastPrecip * 0.35));
    }
    if (humidity !== null && humidity >= 75) {
      moistureIndex += Math.min(22, Math.round((humidity - 70) * 0.9));
    }
    moistureIndex = Math.max(10, Math.min(96, moistureIndex));

    let heatVectorIndex = 24;
    if (
      weatherReport.riskType === "extreme_heat" ||
      weatherReport.riskType === "both"
    ) {
      heatVectorIndex += 40;
    }
    if (temp !== null && temp >= 30) {
      heatVectorIndex += Math.min(30, Math.round((temp - 29) * 6));
    }
    if (humidity !== null && humidity <= 62) {
      heatVectorIndex += 14;
    }
    heatVectorIndex = Math.max(10, Math.min(95, heatVectorIndex));

    const regimeLabel =
      weatherReport.riskType === "both"
        ? isEn
          ? "Humid & Hot Stress"
          : "Lembap & Panas Tinggi"
        : weatherReport.riskType === "heavy_rain" || moistureIndex >= 64
        ? isEn
          ? "High Rain / Humidity"
          : "Curah Hujan & Lembap Tinggi"
        : weatherReport.riskType === "extreme_heat" || heatVectorIndex >= 64
        ? isEn
          ? "Hot / Dry Vector Pressure"
          : "Panas / Kering Vektor Tinggi"
        : isEn
        ? "Moderate Regional Conditions"
        : "Kondisi Cuaca Wilayah Stabil";

    return {
      locationLabel: weatherReport.locationLabel,
      isLiveWeather: true,
      tempC: temp,
      humidityPct: humidity,
      precipProbPct: maxForecastPrecip,
      precipMm: weatherReport.precipMm,
      moistureIndex,
      heatVectorIndex,
      regimeLabel,
    };
  }

  // Seasonal baseline when live GPS/regional weather has not been fetched yet
  const month = new Date().getMonth() + 1;
  const isRainySeason = month >= 11 || month <= 4;
  const isDrySeason = month >= 6 && month <= 9;

  return {
    locationLabel: isEn
      ? "Seasonal Regional Baseline"
      : "Acuan Musim Wilayah Indonesia",
    isLiveWeather: false,
    tempC: isDrySeason ? 33 : isRainySeason ? 27 : 29,
    humidityPct: isRainySeason ? 84 : isDrySeason ? 58 : 72,
    precipProbPct: isRainySeason ? 70 : isDrySeason ? 15 : 40,
    precipMm: isRainySeason ? 12 : 0,
    moistureIndex: isRainySeason ? 74 : isDrySeason ? 24 : 46,
    heatVectorIndex: isDrySeason ? 72 : isRainySeason ? 28 : 44,
    regimeLabel: isRainySeason
      ? isEn
        ? "Wet Monsoon Baseline (Nov–Apr)"
        : "Musim Hujan (Nov–Apr)"
      : isDrySeason
      ? isEn
        ? "Dry Season Baseline (Jun–Sep)"
        : "Musim Kemarau (Jun–Sep)"
      : isEn
      ? "Transition Season Baseline"
      : "Musim Pancaroba",
  };
}

function maxPrecipPrecipHigh(precipProbPct: number, precipMm: number): boolean {
  return precipProbPct >= 35 || precipMm >= 2;
}

function getVarietySusceptibilityOffset(
  varietyId: ChiliVarietyId,
  dominantMode: "moisture" | "heat"
): number {
  if (dominantMode === "moisture") {
    if (varietyId === "cmb") return 10; // Large pods trap surface moisture longer
    if (varietyId === "cmk") return 6;
    return 1; // CRM upright pods dry slightly faster
  }
  if (varietyId === "crm") return 8; // Tender shoots vulnerable to thrips/mites in heat
  if (varietyId === "cmk") return 5;
  return 2;
}

function evaluateRecordHealth(
  rec: PlantingRecord,
  weather: WeatherConditionsSnapshot,
  scanHistory: PlantScanRecord[],
  language: AppLanguage
): BlockHealthAssessment {
  const isEn = language === "en";
  const variety = getVarietyLocalized(rec.varietyId, language);
  const stages = getGrowthStagesForVariety(rec.varietyId, language);
  const hst = computeHst(rec.plantedDate);
  const cycleDays = rec.varietyId === "crm" ? 115 : 105;
  const clampedHst = Math.max(0, hst);
  const stage =
    stages.find((s) => clampedHst >= s.startHst && clampedHst <= s.endHst) ??
    stages[stages.length - 1] ??
    null;
  const stageId = stage?.id ?? "vegetatif";

  // Count non-healthy field scans linked to this variety or farm-wide
  const recentScans = scanHistory.filter(
    (s) =>
      s.diagnosis.diagnosisKey !== "healthy" &&
      s.diagnosis.diagnosisKey !== "uncertain" &&
      (s.varietyLabel.toLowerCase().includes(variety.shortCode.toLowerCase()) ||
        s.varietyLabel.toLowerCase().includes(variety.name.toLowerCase()))
  );
  const historyPenalty = Math.min(12, recentScans.length * 6);

  const moistureDominant = weather.moistureIndex >= weather.heatVectorIndex;
  const dominantIndex = moistureDominant
    ? weather.moistureIndex
    : weather.heatVectorIndex;

  let stageVulnerability = 0;
  let primaryThreat = "";
  let weatherDriverNote = "";
  let preventiveCue = "";

  if (moistureDominant) {
    if (stageId === "vegetatif") {
      stageVulnerability = 4;
      primaryThreat = isEn
        ? "Collar Rot & Damping-Off"
        : "Busuk Pangkal Batang & Rebah Semai";
      weatherDriverNote = isEn
        ? `Wet soil risk (${weather.precipProbPct}% rain chance) around young stems`
        : `Risiko tanah becek (${weather.precipProbPct}% peluang hujan) di pangkal muda`;
      preventiveCue = isEn
        ? "Keep bed furrows drained; check stem bases for water-soaked spots."
        : "Jaga saluran drainase antar bedengan; cek pangkal batang dari busuk basah.";
    } else if (stageId === "berbunga") {
      stageVulnerability = 10;
      primaryThreat = isEn
        ? "Cercospora Leaf Spot & Bud Drop"
        : "Bercak Daun Mata Katak & Rontok Bunga";
      weatherDriverNote = isEn
        ? `Humid canopy (${weather.humidityPct ?? 80}% RH) accelerates fungal spores`
        : `Kelembapan tajuk tinggi (RH ${weather.humidityPct ?? 80}%) memicu spora jamur`;
      preventiveCue = isEn
        ? "Prune wet lower leaves and apply calcium/boron + preventive contact protectant."
        : "Rompes daun bawah lembap dan berikan kalsium + fungisida kontak pencegah.";
    } else if (stageId === "pengisian_buah") {
      stageVulnerability = 16;
      primaryThreat = isEn
        ? "Fruit Anthracnose (Patek)"
        : "Antraknosa Buah (Patek)";
      weatherDriverNote = isEn
        ? `Fruit-fill stage peaks fungal susceptibility during rain (${weather.precipProbPct}%)`
        : `Fase isi buah paling rentan infeksi patek saat hujan (${weather.precipProbPct}%)`;
      preventiveCue = isEn
        ? "Shorten protectant spray interval to 4–5 days and remove spotted young pods."
        : "Percepat jadwal semprot pencegah tiap 4–5 hari dan buang buah muda berlesi.";
    } else {
      stageVulnerability = 14;
      primaryThreat = isEn
        ? "Post-Rain Anthracnose Pod Rot"
        : "Busuk Buah Patek Menjelang Petik";
      weatherDriverNote = isEn
        ? `Ripe pods exposed to moisture (${weather.humidityPct ?? 80}% RH)`
        : `Buah matang rentan busuk pada kelembapan tinggi (RH ${weather.humidityPct ?? 80}%)`;
      preventiveCue = isEn
        ? "Pick ripe pods early morning after dew dries and sort spotted fruit separately."
        : "Petik buah matang segera setelah embun kering dan pisahkan buah bergejala patek.";
    }
  } else {
    // Heat & Vector Dominant
    if (stageId === "vegetatif" || stageId === "berbunga") {
      stageVulnerability = 15;
      primaryThreat = isEn
        ? "Thrips, Whitefly & Leaf Curl Virus"
        : "Thrips, Kutu Kebul & Virus Kuning Keriting";
      weatherDriverNote = isEn
        ? `Warm weather (${weather.tempC ?? 33}°C) speeds vector reproduction on young shoots`
        : `Suhu hangat (${weather.tempC ?? 33}°C) mempercepat perkembangbiakan hama pucuk`;
      preventiveCue = isEn
        ? "Inspect shoot undersides for thrips/whiteflies and keep yellow sticky traps active."
        : "Periksa balik daun pucuk dari thrips/kutu kebul dan pasang perangkap kuning.";
    } else if (stageId === "pengisian_buah") {
      stageVulnerability = 9;
      primaryThreat = isEn
        ? "Red Mites & Blossom-End Stress"
        : "Tungau Merah & Busuk Ujung Buah";
      weatherDriverNote = isEn
        ? `Heat stress (${weather.tempC ?? 33}°C) reduces calcium flow to sizing pods`
        : `Suhu terik (${weather.tempC ?? 33}°C) menghambat serapan kalsium buah`;
      preventiveCue = isEn
        ? "Maintain consistent root watering and scout bronze curled leaves for mites."
        : "Jaga kelembapan tanah merata dan pantau daun menggulung ke bawah akibat tungau.";
    } else {
      stageVulnerability = 7;
      primaryThreat = isEn
        ? "Fruit Fly & Sunscald Pressure"
        : "Lalat Buah & Luka Terik";
      weatherDriverNote = isEn
        ? `Warm dry conditions (${weather.tempC ?? 32}°C) raise fruit fly activity`
        : `Cuaca hangat kering (${weather.tempC ?? 32}°C) meningkatkan serangan lalat buah`;
      preventiveCue = isEn
        ? "Refresh border methyl-eugenol traps and harvest mature pods on schedule."
        : "Perbarui perangkap lalat buah di tepi bedengan dan petik rutin tepat waktu.";
    }
  }

  const varietyOffset = getVarietySusceptibilityOffset(
    rec.varietyId,
    moistureDominant ? "moisture" : "heat"
  );

  const rawScore = Math.round(
    dominantIndex * 0.72 + stageVulnerability + varietyOffset + historyPenalty
  );
  const riskScore = Math.max(12, Math.min(96, rawScore));

  const riskTier: RiskTier =
    riskScore >= 68 ? "high" : riskScore >= 44 ? "moderate" : "low";

  return {
    record: rec,
    varietyName: variety.name,
    varietyShortCode: variety.shortCode,
    hst,
    cycleDays,
    stage,
    riskTier,
    riskScore,
    primaryThreat,
    weatherDriverNote,
    preventiveCue,
  };
}

export function HealthStatusDashboard({
  language,
  records,
  weatherReport,
  scanHistory = [],
  isOffline = false,
  onSelectHub,
}: HealthStatusDashboardProps) {
  const isEn = language === "en";
  const dayUnit = isEn ? "DAT" : "HST";
  const [riskFilter, setRiskFilter] = useState<RiskFilter>("all");

  const weatherSnapshot = useMemo(
    () => deriveWeatherSnapshot(weatherReport, language),
    [weatherReport, language]
  );

  // Active planting records are blocks currently in-cycle (0 <= HST <= cycleEnd + 7)
  // If a user only has scheduled future blocks (HST < 0) or finished blocks, keep active list clear and also track counts
  const { activeAssessments, inactiveCount } = useMemo(() => {
    const active: BlockHealthAssessment[] = [];
    let inactive = 0;

    for (const rec of records) {
      const hst = computeHst(rec.plantedDate);
      const cycleEnd = rec.varietyId === "crm" ? 115 : 105;
      if (hst >= 0 && hst <= cycleEnd + 7) {
        active.push(
          evaluateRecordHealth(rec, weatherSnapshot, scanHistory, language)
        );
      } else {
        inactive++;
      }
    }

    // Sort highest risk first so urgent blocks sit at the top
    active.sort((a, b) => b.riskScore - a.riskScore);
    return { activeAssessments: active, inactiveCount: inactive };
  }, [records, weatherSnapshot, scanHistory, language]);

  const counts = useMemo(() => {
    const high = activeAssessments.filter((a) => a.riskTier === "high").length;
    const moderate = activeAssessments.filter(
      (a) => a.riskTier === "moderate"
    ).length;
    const low = activeAssessments.filter((a) => a.riskTier === "low").length;
    return { high, moderate, low, total: activeAssessments.length };
  }, [activeAssessments]);

  const filteredAssessments = useMemo(() => {
    if (riskFilter === "all") return activeAssessments;
    return activeAssessments.filter((a) => a.riskTier === riskFilter);
  }, [activeAssessments, riskFilter]);

  const overallTier: RiskTier =
    counts.high > 0 ? "high" : counts.moderate > 0 ? "moderate" : "low";

  const tierStyle = (tier: RiskTier) => {
    if (tier === "high") {
      return {
        label: isEn ? "High Risk" : "Risiko Tinggi",
        text: "text-[#B91C1C] dark:text-red-400",
        bar: "bg-[#DC2626] dark:bg-red-500",
        surface: "bg-[#FEF2F2] dark:bg-red-950/30",
        Icon: ShieldAlert,
      };
    }
    if (tier === "moderate") {
      return {
        label: isEn ? "Moderate Risk" : "Risiko Sedang",
        text: "text-[#B45309] dark:text-amber-300",
        bar: "bg-[#D97706] dark:bg-amber-400",
        surface: "bg-[#FFFBEB] dark:bg-amber-950/25",
        Icon: AlertTriangle,
      };
    }
    return {
      label: isEn ? "Low Risk" : "Risiko Rendah",
      text: "text-[#15803D] dark:text-[#4ADE80]",
      bar: "bg-[#16A34A] dark:bg-[#4ADE80]",
      surface: "bg-[#F0FDF4] dark:bg-emerald-950/25",
      Icon: ShieldCheck,
    };
  };

  return (
    <section
      aria-labelledby="health-status-heading"
      className="rounded-xl border border-[#E2E6DF] bg-white p-5 dark:border-[#263228] dark:bg-[#151C16] sm:p-6"
    >
      {/* Header Row */}
      <div className="flex flex-col gap-4 border-b border-[#E2E6DF] pb-4 dark:border-[#263228] lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h2
            id="health-status-heading"
            className="flex items-center gap-2 font-display text-lg font-semibold text-[#141A15] dark:text-[#EDF2EE]"
          >
            <Activity
              className="h-4.5 w-4.5 text-[#15803D] dark:text-[#4ADE80]"
              aria-hidden="true"
            />
            <span>
              {isEn
                ? "Health Status & Weather Risk Summary"
                : "Ringkasan Status Kesehatan & Risiko Cuaca"}
            </span>
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#576359] dark:text-[#98A69A] sm:text-sm">
            {isEn
              ? "Color-coded disease susceptibility levels for each active planting block driven by regional humidity, rainfall, temperature, and growth stage."
              : "Indikator warna tingkat kerentanan penyakit tiap blok tanam aktif berdasarkan kondisi kelembapan, curah hujan, suhu wilayah, dan fase tumbuh tanaman."}
          </p>
        </div>

        {/* Regional Weather Context Readout + Optional Quick Region Selector if not loaded */}
        <div className="flex flex-col items-start gap-2 lg:items-end">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#465148] dark:text-[#B8C4BA]">
            <span className="inline-flex items-center gap-1 font-semibold text-[#141A15] dark:text-[#EDF2EE]">
              <MapPin className="h-3.5 w-3.5 text-[#15803D] dark:text-[#4ADE80]" aria-hidden="true" />
              <span>{weatherSnapshot.locationLabel}</span>
            </span>
            <span aria-hidden="true" className="text-[#9BA59C]">·</span>
            <span className="inline-flex items-center gap-1 font-mono tabular-nums">
              <Thermometer className="h-3 w-3" aria-hidden="true" />
              <span>{weatherSnapshot.tempC !== null ? `${weatherSnapshot.tempC}°C` : "—"}</span>
            </span>
            <span aria-hidden="true" className="text-[#9BA59C]">·</span>
            <span className="font-mono tabular-nums">
              RH {weatherSnapshot.humidityPct !== null ? `${weatherSnapshot.humidityPct}%` : "—"}
            </span>
            <span aria-hidden="true" className="text-[#9BA59C]">·</span>
            <span className="inline-flex items-center gap-1 font-mono tabular-nums">
              {weatherSnapshot.moistureIndex >= weatherSnapshot.heatVectorIndex ? (
                <CloudRain className="h-3 w-3 text-[#B45309] dark:text-amber-300" aria-hidden="true" />
              ) : (
                <Sun className="h-3 w-3 text-[#B91C1C] dark:text-red-400" aria-hidden="true" />
              )}
              <span>
                {weatherSnapshot.precipProbPct}%{" "}
                {isEn ? "rain" : "hujan"}
              </span>
            </span>
          </div>

          {!weatherSnapshot.isLiveWeather && onSelectHub && !isOffline && (
            <div className="flex items-center gap-2">
              <label htmlFor="health-region-select" className="sr-only">
                {isEn ? "Select regional weather hub" : "Pilih wilayah cuaca sentra"}
              </label>
              <select
                id="health-region-select"
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) onSelectHub(e.target.value);
                }}
                className="min-h-[34px] rounded-md border border-[#D7DDD4] bg-[#F8F9F7] px-2.5 text-xs text-[#141A15] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
              >
                <option value="" disabled>
                  {isEn
                    ? "Load live regional weather..."
                    : "Muat cuaca sentra langsung..."}
                </option>
                {REGIONAL_CHILI_HUBS.map((hub) => (
                  <option key={hub.id} value={hub.id}>
                    {isEn ? hub.labelEn : hub.labelId}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {activeAssessments.length === 0 ? (
        <div className="mt-4 py-4 text-xs text-[#576359] dark:text-[#98A69A]">
          {records.length === 0
            ? isEn
              ? "No active planting blocks recorded yet. Add a planting block below to monitor weather-driven disease susceptibility."
              : "Belum ada blok tanam aktif. Tambahkan catatan blok tanam di bawah untuk memantau tingkat kerentanan penyakit terhadap cuaca."
            : isEn
            ? `All ${records.length} logged blocks are currently outside the active field cycle (pre-transplant or completed harvest).`
            : `Seluruh ${records.length} catatan blok saat ini berada di luar masa tanam aktif (belum tanam atau selesai panen).`}
        </div>
      ) : (
        <div className="mt-4 space-y-5">
          {/* Distribution Overview Strip + Interactive Tier Filter */}
          <div className="flex flex-col gap-4 border-b border-[#ECEFE9] pb-4 dark:border-[#222D24] md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap items-center gap-6">
              <div>
                <p className="text-[11px] font-medium text-[#576359] dark:text-[#98A69A]">
                  {isEn ? "Active Blocks Monitored" : "Blok Aktif Dipantau"}
                </p>
                <p className="mt-0.5 font-mono text-xl font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                  {counts.total}
                  {inactiveCount > 0 && (
                    <span className="ml-1.5 text-xs font-normal text-[#576359] dark:text-[#98A69A]">
                      ({inactiveCount}{" "}
                      {isEn ? "scheduled/done" : "terjadwal/selesai"})
                    </span>
                  )}
                </p>
              </div>

              <div className="h-8 w-px bg-[#E2E6DF] dark:bg-[#263228]" aria-hidden="true" />

              <div className="flex flex-wrap items-center gap-4 text-xs">
                <div className="flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-xs bg-[#DC2626] dark:bg-red-500"
                    aria-hidden="true"
                  />
                  <span className="font-mono font-bold tabular-nums text-[#B91C1C] dark:text-red-400">
                    {counts.high}
                  </span>
                  <span className="text-[#465148] dark:text-[#B8C4BA]">
                    {isEn ? "High" : "Tinggi"}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-xs bg-[#D97706] dark:bg-amber-400"
                    aria-hidden="true"
                  />
                  <span className="font-mono font-bold tabular-nums text-[#B45309] dark:text-amber-300">
                    {counts.moderate}
                  </span>
                  <span className="text-[#465148] dark:text-[#B8C4BA]">
                    {isEn ? "Moderate" : "Sedang"}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-xs bg-[#16A34A] dark:bg-[#4ADE80]"
                    aria-hidden="true"
                  />
                  <span className="font-mono font-bold tabular-nums text-[#15803D] dark:text-[#4ADE80]">
                    {counts.low}
                  </span>
                  <span className="text-[#465148] dark:text-[#B8C4BA]">
                    {isEn ? "Low" : "Rendah"}
                  </span>
                </div>
              </div>
            </div>

            {/* Interactive Filter Tabs */}
            <div
              role="group"
              aria-label={
                isEn ? "Filter blocks by risk level" : "Saring blok berdasar risiko"
              }
              className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-[#D7DDD4] bg-[#F2F4F0] p-0.5 dark:border-[#2E3C30] dark:bg-[#0F1410]"
            >
              {(
                [
                  { id: "all", label: `${isEn ? "All" : "Semua"} (${counts.total})` },
                  { id: "high", label: `${isEn ? "High" : "Tinggi"} (${counts.high})` },
                  {
                    id: "moderate",
                    label: `${isEn ? "Moderate" : "Sedang"} (${counts.moderate})`,
                  },
                  { id: "low", label: `${isEn ? "Low" : "Rendah"} (${counts.low})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRiskFilter(tab.id)}
                  className={`min-h-[32px] rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    riskFilter === tab.id
                      ? "bg-white text-[#141A15] shadow-xs dark:bg-[#202B22] dark:text-[#EDF2EE]"
                      : "text-[#576359] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Stacked Proportion Bar */}
          <div>
            <div className="flex items-center justify-between text-[11px] text-[#576359] dark:text-[#98A69A]">
              <span>
                {isEn
                  ? `Regional Regime: ${weatherSnapshot.regimeLabel}`
                  : `Pola Cuaca Wilayah: ${weatherSnapshot.regimeLabel}`}
              </span>
              <span className={`font-semibold ${tierStyle(overallTier).text}`}>
                {counts.high > 0
                  ? isEn
                    ? `${counts.high} block(s) need priority monitoring`
                    : `${counts.high} blok perlu pengawasan prioritas`
                  : counts.moderate > 0
                  ? isEn
                    ? "Moderate preventive watch across plots"
                    : "Pemantauan pencegah tingkat sedang"
                  : isEn
                  ? "All active plots in low-risk band"
                  : "Semua blok aktif berada pada risiko rendah"}
              </span>
            </div>
            <div
              className="mt-1.5 flex h-2 w-full overflow-hidden rounded-full bg-[#ECEFE9] dark:bg-[#222D24]"
              aria-hidden="true"
            >
              {counts.high > 0 && (
                <div
                  className="h-full bg-[#DC2626] dark:bg-red-500"
                  style={{ width: `${(counts.high / counts.total) * 100}%` }}
                />
              )}
              {counts.moderate > 0 && (
                <div
                  className="h-full bg-[#D97706] dark:bg-amber-400"
                  style={{ width: `${(counts.moderate / counts.total) * 100}%` }}
                />
              )}
              {counts.low > 0 && (
                <div
                  className="h-full bg-[#16A34A] dark:bg-[#4ADE80]"
                  style={{ width: `${(counts.low / counts.total) * 100}%` }}
                />
              )}
            </div>
          </div>

          {/* Per-Record Color-Coded Health Rows */}
          {filteredAssessments.length === 0 ? (
            <p className="py-3 text-xs text-[#576359] dark:text-[#98A69A]">
              {isEn
                ? "No active planting blocks match the selected risk filter."
                : "Tidak ada blok tanam aktif pada kategori risiko yang dipilih."}
            </p>
          ) : (
            <div className="divide-y divide-[#ECEFE9] dark:divide-[#222D24]">
              {filteredAssessments.map((item) => {
                const style = tierStyle(item.riskTier);
                const TierIcon = style.Icon;

                return (
                  <div
                    key={item.record.id}
                    className="grid grid-cols-1 gap-4 py-4 first:pt-1 last:pb-1 lg:grid-cols-12 lg:items-center"
                  >
                    {/* Column 1: Block Identity & Stage */}
                    <div className="lg:col-span-4">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <h3 className="font-display text-sm font-bold text-[#141A15] dark:text-[#EDF2EE]">
                          {item.record.blockName}
                        </h3>
                        <span aria-hidden="true" className="text-[#9BA59C]">
                          ·
                        </span>
                        <span className="font-mono text-xs text-[#576359] dark:text-[#98A69A]">
                          {item.varietyShortCode}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#576359] dark:text-[#98A69A]">
                        <span className="font-mono tabular-nums font-medium text-[#2D382F] dark:text-[#D5DFD6]">
                          {dayUnit} {item.hst}/{item.cycleDays}
                        </span>
                        {item.stage ? ` · ${item.stage.label}` : ""}
                        {item.record.areaNote ? ` · ${item.record.areaNote}` : ""}
                      </p>
                    </div>

                    {/* Column 2: Color-Coded Risk Indicator + Meter Bar */}
                    <div className="lg:col-span-3">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span
                          className={`inline-flex items-center gap-1.5 font-semibold ${style.text}`}
                        >
                          <TierIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{style.label}</span>
                        </span>
                        <span className="font-mono text-xs font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                          {item.riskScore}/100
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#ECEFE9] dark:bg-[#222D24]">
                        <div
                          className={`h-full rounded-full transition-all ${style.bar}`}
                          style={{ width: `${item.riskScore}%` }}
                        />
                      </div>
                      <p className="mt-1 text-[11px] text-[#576359] dark:text-[#98A69A]">
                        {item.weatherDriverNote}
                      </p>
                    </div>

                    {/* Column 3: Susceptible Disease & Preventive Action */}
                    <div className="lg:col-span-5">
                      <p className="text-xs font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                        {isEn ? "Primary Watch:" : "Kerentanan Utama:"}{" "}
                        <span className={style.text}>{item.primaryThreat}</span>
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-[#465148] dark:text-[#B8C4BA]">
                        {item.preventiveCue}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
