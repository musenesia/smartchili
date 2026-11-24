import { useMemo, useState } from "react";
import {
  CalendarCheck2,
  CheckCircle2,
  CloudRain,
  ShieldAlert,
  Sun,
} from "lucide-react";
import { getVarietyLocalized } from "../data/chiliData";
import {
  computeHst,
  formatLocalIsoDate,
  getGrowthStagesForVariety,
  type GrowthStage,
} from "../services/plantingSchedule";
import type {
  AppLanguage,
  LocalWeatherReport,
  PlantingRecord,
} from "../types";

interface DiseasePreventionCalendarProps {
  language: AppLanguage;
  records: PlantingRecord[];
  weatherReport: LocalWeatherReport | null;
}

type WeatherTrendMode = "auto" | "rainy" | "dry";
type ResolvedWeatherRegime = "rainy" | "heat" | "balanced";
type ActionKind = "spray" | "scout" | "sanitation";

interface BlockPreventionPlan {
  record: PlantingRecord;
  varietyShortCode: string;
  currentHst: number;
  stage: GrowthStage | null;
  targetDisease: string;
  actionKind: ActionKind;
  cadenceDays: number;
  cadenceLabel: string;
  recommendedAction: string;
  sprayingTip: string;
  riskLevel: "high" | "moderate" | "standard";
}

interface CalendarDayCell {
  dayOffset: number;
  dateIso: string;
  dayNumLabel: string;
  monthShortLabel: string;
  weekdayShortLabel: string;
  forecastTag: string | null;
  forecastIsWet: boolean;
  forecastIsHot: boolean;
  tasks: Array<{
    taskKey: string;
    blockId: string;
    blockName: string;
    varietyShortCode: string;
    actionKind: ActionKind;
    targetDisease: string;
    recommendedAction: string;
    sprayingTip: string;
    stageLabel: string;
    riskLevel: "high" | "moderate" | "standard";
  }>;
}

const STORAGE_CHECKS_KEY = "smartchilli_prevention_checks_v1";

function loadSavedChecks(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_CHECKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveChecks(keys: string[]): void {
  try {
    localStorage.setItem(STORAGE_CHECKS_KEY, JSON.stringify(keys.slice(-150)));
  } catch {
    // Ignore storage constraints
  }
}

function getSeasonalDefaultRegime(): ResolvedWeatherRegime {
  // Indonesian monsoon seasonality: Nov-Apr typically rainy/wet; Jun-Sep typically dry/hot
  const month = new Date().getMonth() + 1;
  if (month >= 11 || month <= 4) return "rainy";
  if (month >= 6 && month <= 9) return "heat";
  return "balanced";
}

function buildBlockPreventionPlan(
  rec: PlantingRecord,
  regime: ResolvedWeatherRegime,
  language: AppLanguage
): BlockPreventionPlan {
  const isEn = language === "en";
  const variety = getVarietyLocalized(rec.varietyId, language);
  const stages = getGrowthStagesForVariety(rec.varietyId, language);
  const currentHst = Math.max(0, computeHst(rec.plantedDate));
  const stage =
    stages.find((s) => currentHst >= s.startHst && currentHst <= s.endHst) ??
    stages[stages.length - 1] ??
    null;
  const stageId = stage?.id ?? "vegetatif";

  // Rainy / High Humidity regime increases Anthracnose, Cercospora, and Phytophthora pressure
  if (regime === "rainy") {
    if (stageId === "vegetatif") {
      return {
        record: rec,
        varietyShortCode: variety.shortCode,
        currentHst,
        stage,
        targetDisease: isEn
          ? "Damping-off & Collar Rot (Phytophthora)"
          : "Rebah Kecambah & Busuk Pangkal Batang",
        actionKind: "scout",
        cadenceDays: 4,
        cadenceLabel: isEn ? "Every 4 days" : "Tiap 4 hari",
        recommendedAction: isEn
          ? "Clear furrow drainage after rain, check stem bases for water-soaked rot, and apply preventive Trichoderma / copper drench if puddles linger."
          : "Bersihkan saluran drainase setelah hujan, periksa pangkal batang dari gejala busuk basah, dan kocor pencegah hayati/tembaga bila bedengan lembap.",
        sprayingTip: isEn
          ? "Apply before afternoon rain; add sticker/spreader."
          : "Aplikasikan pagi hari sebelum hujan sore; gunakan perekat.",
        riskLevel: "moderate",
      };
    }

    if (stageId === "berbunga") {
      return {
        record: rec,
        varietyShortCode: variety.shortCode,
        currentHst,
        stage,
        targetDisease: isEn
          ? "Cercospora Leaf Spot & Early Anthracnose"
          : "Bercak Daun Serkospora & Antraknosa Awal",
        actionKind: "spray",
        cadenceDays: 5,
        cadenceLabel: isEn ? "Every 5 days" : "Tiap 5 hari",
        recommendedAction: isEn
          ? "Apply preventive contact protectant (mancozeb/copper) to protect new branches and buds; prune lower leaves touching wet mulch."
          : "Semprot fungisida kontak pencegah untuk melindungi cabang dan bakal bunga; pangkas daun terbawah yang menyentuh mulsa basah.",
        sprayingTip: isEn
          ? "Spray 06:00–08:30 once morning dew dries so droplets hold."
          : "Semprot pukul 06.00–08.30 setelah embun mengering agar larutan menempel.",
        riskLevel: "high",
      };
    }

    if (stageId === "pengisian_buah") {
      return {
        record: rec,
        varietyShortCode: variety.shortCode,
        currentHst,
        stage,
        targetDisease: isEn
          ? "Fruit Anthracnose (Patek) & Bacterial Spot"
          : "Antraknosa Buah (Patek) & Bercak Bakteri",
        actionKind: "spray",
        cadenceDays: 4,
        cadenceLabel: isEn ? "Every 4 days" : "Tiap 4 hari",
        recommendedAction: isEn
          ? "Shorten preventive spray cycle to 4 days during rain spikes, rotate active ingredients, and immediately bag any sunken-spotted green pods."
          : "Perpendek interval semprot pencegah menjadi tiap 4 hari saat hujan tinggi, rotasi bahan aktif, dan segera buang buah muda berlesi patek.",
        sprayingTip: isEn
          ? "Cover fruit skin undersides cleanly; avoid spraying during wind/rain."
          : "Ratakan kabut semprot ke permukaan buah; tunda jika mendung pekat segera turun hujan.",
        riskLevel: "high",
      };
    }

    return {
      record: rec,
      varietyShortCode: variety.shortCode,
      currentHst,
      stage,
      targetDisease: isEn
        ? "Anthracnose Post-Rain Pod Rot"
        : "Patek & Busuk Buah Musim Hujan",
      actionKind: "sanitation",
      cadenceDays: 3,
      cadenceLabel: isEn ? "Every 3 days" : "Tiap 3 hari",
      recommendedAction: isEn
        ? "Harvest ripe pods before morning showers, separate spotted pods first, and apply short-PHI protectant right after picking waves."
        : "Petik buah matang segera, pisahkan buah bergejala patek dalam kantong terpisah, dan semprot pelindung aman pra-panen tepat setelah gelombang petik.",
      sprayingTip: isEn
        ? "Strictly respect pre-harvest interval (PHI) before picking."
        : "Patuhi jeda aman semprot ke petik (PHI) minimal 3–5 hari sesuai label.",
      riskLevel: "high",
    };
  }

  // Hot / Dry regime increases Thrips, Mites, Whitefly & Leaf Curl Virus pressure
  if (regime === "heat") {
    if (stageId === "vegetatif" || stageId === "berbunga") {
      return {
        record: rec,
        varietyShortCode: variety.shortCode,
        currentHst,
        stage,
        targetDisease: isEn
          ? "Thrips, Whitefly & Leaf Curl Virus (Begomovirus)"
          : "Thrips, Kutu Kebul & Virus Kuning Keriting",
        actionKind: "spray",
        cadenceDays: 4,
        cadenceLabel: isEn ? "Every 4 days" : "Tiap 4 hari",
        recommendedAction: isEn
          ? "Scout young shoot undersides at sunrise for thrips/whiteflies; deploy yellow sticky traps and alternate botanical/vector control before leaf curl spreads."
          : "Periksa balik pucuk daun muda tiap pagi dari thrips dan kutu kebul; pasang perangkap kuning dan rotasi pengendali vektor sejak dini.",
        sprayingTip: isEn
          ? "Direct nozzles upward under young shoot leaves; water roots before heat."
          : "Arahkan nosel ke bawah permukaan daun pucuk; siram akar sebelum puncak panas.",
        riskLevel: "high",
      };
    }

    if (stageId === "pengisian_buah") {
      return {
        record: rec,
        varietyShortCode: variety.shortCode,
        currentHst,
        stage,
        targetDisease: isEn
          ? "Red Mites & Calcium Blossom-End Stress"
          : "Tungau Merah & Busuk Ujung Buah (Kekurangan Kalsium)",
        actionKind: "scout",
        cadenceDays: 5,
        cadenceLabel: isEn ? "Every 5 days" : "Tiap 5 hari",
        recommendedAction: isEn
          ? "Check curling bronze leaves for mites, maintain steady soil moisture to aid calcium uptake, and spray targeted miticide only if threshold is reached."
          : "Amati daun mengeriting ke bawah akibat tungau, jaga kelembapan tanah merata agar kalsium terserap baik, dan semprot terarah hanya bila ambang hama terlihat.",
        sprayingTip: isEn
          ? "Spray late afternoon (16:00–17:30) in hot weather to avoid leaf scorch."
          : "Semprot sore hari (16.00–17.30) saat cuaca terik agar daun tidak terbakar.",
        riskLevel: "moderate",
      };
    }

    return {
      record: rec,
      varietyShortCode: variety.shortCode,
      currentHst,
      stage,
      targetDisease: isEn
        ? "Fruit Fly & Sunscald Monitoring"
        : "Lalat Buah & Luka Terik Matahari",
      actionKind: "sanitation",
      cadenceDays: 4,
      cadenceLabel: isEn ? "Every 4 days" : "Tiap 4 hari",
      recommendedAction: isEn
        ? "Pick ripe pods regularly, refresh methyl-eugenol fruit fly traps along block borders, and collect fallen punctured fruit."
        : "Petik buah matang teratur, perbarui perangkap lalat buah di tepi blok, dan kumpulkan buah gugur yang tersengat.",
      sprayingTip: isEn
        ? "Keep trap bait active; avoid unnecessary foliar sprays near harvest."
        : "Pertahankan perangkap lalat buah dan hindari semprot berlebih menjelang petik.",
      riskLevel: "moderate",
    };
  }

  // Balanced / Normal weather baseline
  return {
    record: rec,
    varietyShortCode: variety.shortCode,
    currentHst,
    stage,
    targetDisease:
      stageId === "pengisian_buah" || stageId === "panen"
        ? isEn
          ? "Routine Anthracnose & Fruit Fly Check"
          : "Pemantauan Rutin Patek & Lalat Buah"
        : isEn
        ? "Routine Aphids, Thrips & Leaf Spot Check"
        : "Pemantauan Rutin Thrips & Bercak Daun",
    actionKind: stageId === "panen" ? "sanitation" : "scout",
    cadenceDays: 7,
    cadenceLabel: isEn ? "Every 7 days" : "Tiap 7 hari",
    recommendedAction: isEn
      ? "Conduct weekly morning canopy walk across 20 sample plants; spray protectants only when dew lingers or spots appear."
      : "Lakukan patroli kebun mingguan pada 20 tanaman sampel; gunakan semprotan pelindung hanya jika embun bertahan lama atau bercak awal ditemukan.",
    sprayingTip: isEn
      ? "Target early morning calm air for best coverage."
      : "Lakukan saat udara tenang pagi hari agar cakupan merata.",
    riskLevel: "standard",
  };
}

export function DiseasePreventionCalendar({
  language,
  records,
  weatherReport,
}: DiseasePreventionCalendarProps) {
  const isEn = language === "en";
  const locale = isEn ? "en-US" : "id-ID";
  const dayUnit = isEn ? "DAT" : "HST";

  const [trendMode, setTrendMode] = useState<WeatherTrendMode>("auto");
  const [selectedBlockFilter, setSelectedBlockFilter] = useState<string>("all");
  const [selectedDayOffset, setSelectedDayOffset] = useState<number>(0);
  const [checkedKeys, setCheckedKeys] = useState<string[]>(() => loadSavedChecks());

  // Resolve weather regime from live weatherReport or seasonal fallback
  const detectedRegime: ResolvedWeatherRegime = useMemo(() => {
    if (!weatherReport) return getSeasonalDefaultRegime();
    if (weatherReport.riskType === "heavy_rain" || weatherReport.riskType === "both") {
      return "rainy";
    }
    if (weatherReport.riskType === "extreme_heat") {
      return "heat";
    }
    const maxPrecipProb = Math.max(
      weatherReport.precipProbPct,
      ...weatherReport.dailyForecast.map((d) => d.precipProbPct)
    );
    if (maxPrecipProb >= 55) return "rainy";
    return "balanced";
  }, [weatherReport]);

  const activeRegime: ResolvedWeatherRegime =
    trendMode === "rainy"
      ? "rainy"
      : trendMode === "dry"
      ? "heat"
      : detectedRegime;

  const filteredRecords = useMemo(() => {
    if (selectedBlockFilter === "all") return records;
    const found = records.filter((r) => r.id === selectedBlockFilter);
    return found.length > 0 ? found : records;
  }, [records, selectedBlockFilter]);

  const blockPlans = useMemo(
    () =>
      filteredRecords.map((rec) =>
        buildBlockPreventionPlan(rec, activeRegime, language)
      ),
    [filteredRecords, activeRegime, language]
  );

  // Build 14-day forward calendar cells starting from Today (dayOffset 0..13)
  const calendarDays: CalendarDayCell[] = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return Array.from({ length: 14 }, (_, dayOffset) => {
      const d = new Date(today);
      d.setDate(today.getDate() + dayOffset);
      const dateIso = formatLocalIsoDate(d);

      const forecastDay =
        weatherReport?.dailyForecast.find((f) => f.dateIso === dateIso) ??
        weatherReport?.dailyForecast[dayOffset] ??
        null;

      const forecastIsWet = forecastDay
        ? forecastDay.precipProbPct >= 55 || forecastDay.precipMm >= 5
        : false;
      const forecastIsHot = forecastDay
        ? typeof forecastDay.maxTempC === "number" && forecastDay.maxTempC >= 33
        : false;

      let forecastTag: string | null = null;
      if (forecastDay) {
        if (forecastIsWet) {
          forecastTag = `${forecastDay.precipProbPct}% rain`;
          if (!isEn) forecastTag = `${forecastDay.precipProbPct}% hujan`;
        } else if (typeof forecastDay.maxTempC === "number") {
          forecastTag = `${Math.round(forecastDay.maxTempC)}°C`;
        }
      }

      const tasks: CalendarDayCell["tasks"] = [];
      blockPlans.forEach((plan, blockIdx) => {
        // Stagger start offset slightly per block so all blocks don't collide on day 0 unnecessarily unless 1-2 blocks
        const staggerOffset = blockIdx % Math.min(2, plan.cadenceDays);
        if ((dayOffset - staggerOffset + plan.cadenceDays) % plan.cadenceDays === 0) {
          tasks.push({
            taskKey: `${plan.record.id}:${dateIso}:${activeRegime}`,
            blockId: plan.record.id,
            blockName: plan.record.blockName,
            varietyShortCode: plan.varietyShortCode,
            actionKind: plan.actionKind,
            targetDisease: plan.targetDisease,
            recommendedAction: plan.recommendedAction,
            sprayingTip: plan.sprayingTip,
            stageLabel: plan.stage?.label ?? "",
            riskLevel: plan.riskLevel,
          });
        }
      });

      return {
        dayOffset,
        dateIso,
        dayNumLabel: d.toLocaleDateString(locale, { day: "2-digit" }),
        monthShortLabel: d.toLocaleDateString(locale, { month: "short" }),
        weekdayShortLabel: d.toLocaleDateString(locale, { weekday: "short" }),
        forecastTag,
        forecastIsWet,
        forecastIsHot,
        tasks,
      };
    });
  }, [blockPlans, weatherReport, activeRegime, isEn, locale]);

  const activeDayCell =
    calendarDays.find((d) => d.dayOffset === selectedDayOffset) ?? calendarDays[0];

  const handleToggleTaskDone = (taskKey: string) => {
    setCheckedKeys((prev) => {
      const next = prev.includes(taskKey)
        ? prev.filter((k) => k !== taskKey)
        : [...prev, taskKey];
      saveChecks(next);
      return next;
    });
  };

  const regimeBannerInfo = useMemo(() => {
    if (activeRegime === "rainy") {
      return {
        Icon: CloudRain,
        label: isEn
          ? "High Wet-Weather Fungal Risk"
          : "Risiko Tinggi Jamur Musim Hujan",
        detail: weatherReport
          ? `${weatherReport.locationLabel} · ${weatherReport.precipProbPct}% ${
              isEn ? "rain chance" : "peluang hujan"
            }`
          : isEn
          ? "Shortened 3–5 day preventive interval for Anthracnose & Leaf Spot"
          : "Interval pencegah dipercepat 3–5 hari untuk cegah Patek & Bercak Daun",
        accentText: "text-[#B45309] dark:text-amber-300",
      };
    }
    if (activeRegime === "heat") {
      return {
        Icon: Sun,
        label: isEn
          ? "Dry / Heat Vector Alert"
          : "Waspada Hama Vektor Cuaca Panas",
        detail: weatherReport
          ? `${weatherReport.locationLabel} · ${
              weatherReport.currentTempC ?? "34"
            }°C`
          : isEn
          ? "Frequent 4–5 day scouting for Thrips, Mites & Leaf Curl Virus"
          : "Patroli tiap 4–5 hari untuk Thrips, Tungau & Virus Kuning",
        accentText: "text-[#B91C1C] dark:text-red-300",
      };
    }
    return {
      Icon: ShieldAlert,
      label: isEn
        ? "Balanced Weather Baseline"
        : "Cuaca Berimbang (Patroli Rutin)",
      detail: weatherReport
        ? `${weatherReport.locationLabel} · ${weatherReport.conditionText}`
        : isEn
        ? "Weekly 7-day preventive scouting across active blocks"
        : "Pemantauan pencegah rutin mingguan (7 hari) di blok aktif",
      accentText: "text-[#15803D] dark:text-[#4ADE80]",
    };
  }, [activeRegime, weatherReport, isEn]);

  const RegimeIcon = regimeBannerInfo.Icon;

  const actionKindLabel = (kind: ActionKind) => {
    if (kind === "spray") return isEn ? "Preventive Spray" : "Semprot Pencegah";
    if (kind === "sanitation")
      return isEn ? "Sanitation Pick" : "Petik & Sanitasi";
    return isEn ? "Field Scouting" : "Patroli Kebun";
  };

  return (
    <section
      aria-labelledby="disease-calendar-heading"
      className="rounded-xl border border-[#E2E6DF] bg-white p-5 dark:border-[#263228] dark:bg-[#151C16] sm:p-6"
    >
      {/* Header Row */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2
            id="disease-calendar-heading"
            className="flex items-center gap-2 font-display text-lg font-semibold text-[#141A15] dark:text-[#EDF2EE]"
          >
            <CalendarCheck2
              className="h-4.5 w-4.5 text-[#15803D] dark:text-[#4ADE80]"
              aria-hidden="true"
            />
            <span>
              {isEn
                ? "Disease Prevention Calendar"
                : "Kalender Pencegahan Penyakit"}
            </span>
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#576359] dark:text-[#98A69A] sm:text-sm">
            {isEn
              ? "Proactive spraying and canopy scouting schedule tailored to each block's growth stage and local weather pressure."
              : "Jadwal proaktif penyemprotan pelindung dan patroli kebun yang menyesuaikan fase tumbuh tiap blok serta tren cuaca setempat."}
          </p>
        </div>

        {/* Weather Regime Override + Block Filter */}
        <div className="flex flex-wrap items-center gap-2.5">
          {records.length > 1 && (
            <div>
              <label htmlFor="prev-cal-block-filter" className="sr-only">
                {isEn ? "Filter calendar by block" : "Filter kalender menurut blok"}
              </label>
              <select
                id="prev-cal-block-filter"
                value={selectedBlockFilter}
                onChange={(e) => setSelectedBlockFilter(e.target.value)}
                className="min-h-[36px] rounded-lg border border-[#D7DDD4] bg-[#F8F9F7] px-3 text-xs font-medium text-[#141A15] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
              >
                <option value="all">
                  {isEn ? "All Blocks" : "Semua Blok"} ({records.length})
                </option>
                {records.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.blockName}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div
            role="group"
            aria-label={isEn ? "Weather risk scenario" : "Skenario kondisi cuaca"}
            className="inline-flex items-center gap-0.5 rounded-lg border border-[#D7DDD4] bg-[#F2F4F0] p-0.5 dark:border-[#2E3C30] dark:bg-[#0F1410]"
          >
            {(
              [
                {
                  id: "auto",
                  label: weatherReport
                    ? isEn
                      ? "Live Weather"
                      : "Cuaca Lokal"
                    : isEn
                    ? "Auto Season"
                    : "Musim Otomatis",
                },
                { id: "rainy", label: isEn ? "Rainy" : "Hujan" },
                { id: "dry", label: isEn ? "Hot / Dry" : "Panas / Kering" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTrendMode(opt.id)}
                className={`min-h-[32px] rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  trendMode === opt.id
                    ? "bg-white text-[#141A15] shadow-xs dark:bg-[#202B22] dark:text-[#EDF2EE]"
                    : "text-[#576359] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Weather & Season Pressure Readout */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-y border-[#ECEFE9] py-3 text-xs dark:border-[#222D24]">
        <div className="flex items-center gap-2">
          <RegimeIcon
            className={`h-4 w-4 shrink-0 ${regimeBannerInfo.accentText}`}
            aria-hidden="true"
          />
          <span className={`font-semibold ${regimeBannerInfo.accentText}`}>
            {regimeBannerInfo.label}
          </span>
          <span aria-hidden="true" className="text-[#9BA59C] dark:text-[#576359]">
            ·
          </span>
          <span className="text-[#465148] dark:text-[#B8C4BA]">
            {regimeBannerInfo.detail}
          </span>
        </div>

        <span className="font-mono text-[11px] tabular-nums text-[#576359] dark:text-[#98A69A]">
          {isEn ? "14-Day Rolling Window" : "Jendela 14 Hari ke Depan"}
        </span>
      </div>

      {records.length === 0 ? (
        <div className="mt-5 flex flex-col items-center justify-center rounded-lg border border-dashed border-[#D7DDD4] bg-[#F8F9F7] px-4 py-8 text-center dark:border-[#2E3C30] dark:bg-[#1B241C]">
          <CalendarCheck2
            className="h-6 w-6 text-[#9BA59C] dark:text-[#6C7A6E]"
            aria-hidden="true"
          />
          <p className="mt-2 text-sm font-medium text-[#141A15] dark:text-[#EDF2EE]">
            {isEn
              ? "Add a planting block to generate your prevention calendar"
              : "Tambahkan blok tanam untuk menyusun kalender pencegahan penyakit"}
          </p>
          <p className="mt-1 max-w-md text-xs text-[#576359] dark:text-[#98A69A]">
            {isEn
              ? "Recommended spraying and canopy scouting checkpoints adjust automatically to each plot's growth stage and rainy or dry weather trends."
              : "Jadwal semprot pelindung dan patroli kebun akan menyesuaikan otomatis dengan umur blok tanam serta risiko cuaca hujan atau kemarau."}
          </p>
        </div>
      ) : (
        <div className="mt-5 space-y-6">
          {/* 14-Day Calendar Strip (2 rows of 7 days) */}
          <div
            role="grid"
            aria-label={
              isEn
                ? "14-day disease prevention calendar"
                : "Kalender pencegahan penyakit 14 hari"
            }
            className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-7"
          >
            {calendarDays.map((day) => {
              const isSelected = day.dayOffset === selectedDayOffset;
              const hasHighRisk = day.tasks.some((t) => t.riskLevel === "high");
              const allDone =
                day.tasks.length > 0 &&
                day.tasks.every((t) => checkedKeys.includes(t.taskKey));

              return (
                <button
                  key={day.dateIso}
                  type="button"
                  onClick={() => setSelectedDayOffset(day.dayOffset)}
                  className={`flex min-h-[88px] flex-col justify-between rounded-lg border p-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#15803D] ${
                    isSelected
                      ? "border-[#15803D] bg-[#F0FDF4] dark:border-[#4ADE80] dark:bg-[#0D1E17]"
                      : day.tasks.length > 0
                      ? "border-[#E2E6DF] bg-[#F8F9F7] hover:border-[#9BA59C] dark:border-[#263228] dark:bg-[#182019] dark:hover:border-[#4ADE80]/50"
                      : "border-[#ECEFE9] bg-white hover:border-[#D7DDD4] dark:border-[#222D24] dark:bg-[#101611]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-1">
                    <div>
                      <span className="block text-[10px] font-medium text-[#576359] dark:text-[#98A69A]">
                        {day.dayOffset === 0
                          ? isEn
                            ? "Today"
                            : "Hari Ini"
                          : day.weekdayShortLabel}
                      </span>
                      <span className="font-mono text-xs font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                        {day.dayNumLabel} {day.monthShortLabel}
                      </span>
                    </div>

                    {day.forecastTag && (
                      <span
                        className={`font-mono text-[10px] tabular-nums ${
                          day.forecastIsWet
                            ? "font-semibold text-[#B45309] dark:text-amber-300"
                            : day.forecastIsHot
                            ? "font-semibold text-[#B91C1C] dark:text-red-300"
                            : "text-[#576359] dark:text-[#98A69A]"
                        }`}
                      >
                        {day.forecastTag}
                      </span>
                    )}
                  </div>

                  <div className="mt-2 text-[11px]">
                    {day.tasks.length === 0 ? (
                      <span className="text-[#8A958B] dark:text-[#6C7A6E]">
                        {isEn ? "Rest / observe" : "Pantau ringan"}
                      </span>
                    ) : (
                      <span
                        className={`font-medium ${
                          allDone
                            ? "line-through text-[#576359] dark:text-[#98A69A]"
                            : hasHighRisk
                            ? "text-[#B45309] dark:text-amber-300"
                            : "text-[#15803D] dark:text-[#4ADE80]"
                        }`}
                      >
                        {day.tasks.length}{" "}
                        {day.tasks.length === 1
                          ? actionKindLabel(day.tasks[0].actionKind)
                          : isEn
                          ? "block actions"
                          : "aksi blok"}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Day Action Details */}
          {activeDayCell && (
            <div className="border-t border-[#ECEFE9] pt-5 dark:border-[#222D24]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-sm font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                  {isEn ? "Scheduled Actions for" : "Rencana Aksi Tanggal"}{" "}
                  <span className="font-mono tabular-nums">
                    {activeDayCell.dayNumLabel} {activeDayCell.monthShortLabel}
                  </span>
                  {activeDayCell.dayOffset === 0
                    ? isEn
                      ? " (Today)"
                      : " (Hari Ini)"
                    : ""}
                </h3>
                {activeDayCell.forecastTag && (
                  <span className="font-mono text-xs tabular-nums text-[#576359] dark:text-[#98A69A]">
                    {isEn ? "Forecast:" : "Prakiraan:"} {activeDayCell.forecastTag}
                  </span>
                )}
              </div>

              {activeDayCell.tasks.length === 0 ? (
                <p className="mt-2 text-xs text-[#576359] dark:text-[#98A69A]">
                  {isEn
                    ? "No preventive spray scheduled on this day. Keep doing quick visual morning checks during routine watering."
                    : "Tidak ada jadwal semprot pencegah pada hari ini. Lanjutkan pengamatan visual singkat saat penyiraman pagi."}
                </p>
              ) : (
                <div className="mt-3 divide-y divide-[#ECEFE9] dark:divide-[#222D24]">
                  {activeDayCell.tasks.map((task) => {
                    const isDone = checkedKeys.includes(task.taskKey);
                    return (
                      <div
                        key={task.taskKey}
                        className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-start"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                              {task.blockName}
                            </span>
                            <span aria-hidden="true" className="text-[#9BA59C]">
                              ·
                            </span>
                            <span className="text-[#576359] dark:text-[#98A69A]">
                              {task.varietyShortCode} · {task.stageLabel}
                            </span>
                            <span aria-hidden="true" className="text-[#9BA59C]">
                              ·
                            </span>
                            <span
                              className={`font-semibold ${
                                task.riskLevel === "high"
                                  ? "text-[#B45309] dark:text-amber-300"
                                  : "text-[#15803D] dark:text-[#4ADE80]"
                              }`}
                            >
                              {actionKindLabel(task.actionKind)}: {task.targetDisease}
                            </span>
                          </div>

                          <p
                            className={`text-xs leading-relaxed text-[#465148] dark:text-[#B8C4BA] ${
                              isDone ? "line-through opacity-65" : ""
                            }`}
                          >
                            {task.recommendedAction}
                          </p>
                          <p className="text-[11px] text-[#576359] dark:text-[#98A69A]">
                            {isEn ? "Timing note:" : "Waktu terbaik:"} {task.sprayingTip}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleToggleTaskDone(task.taskKey)}
                          className={`inline-flex min-h-[34px] items-center gap-1.5 self-start rounded-md border px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                            isDone
                              ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D] dark:border-emerald-800/60 dark:bg-[#0D1E17] dark:text-[#4ADE80]"
                              : "border-[#D7DDD4] bg-[#F8F9F7] text-[#141A15] hover:border-[#15803D] hover:text-[#15803D] dark:border-[#2E3C30] dark:bg-[#0E120E] dark:text-[#EDF2EE] dark:hover:border-[#4ADE80] dark:hover:text-[#4ADE80]"
                          }`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {isDone
                              ? isEn
                                ? "Completed"
                                : "Sudah Dilakukan"
                              : isEn
                              ? "Mark Done"
                              : "Tandai Selesai"}
                          </span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Block Cadence Summary Table */}
          <div className="border-t border-[#ECEFE9] pt-4 dark:border-[#222D24]">
            <h3 className="text-xs font-semibold text-[#141A15] dark:text-[#EDF2EE]">
              {isEn
                ? "Active Block Prevention Cadence Summary"
                : "Ringkasan Interval Pencegahan per Blok"}
            </h3>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E2E6DF] text-[11px] font-medium text-[#576359] dark:border-[#263228] dark:text-[#98A69A]">
                    <th className="py-2 pr-3">{isEn ? "Block" : "Blok"}</th>
                    <th className="py-2 pr-3">{isEn ? "Current Stage" : "Fase Tumbuh"}</th>
                    <th className="py-2 pr-3">{isEn ? "Primary Threat" : "Ancaman Utama"}</th>
                    <th className="py-2 pr-3">{isEn ? "Action Mode" : "Jenis Aksi"}</th>
                    <th className="py-2 text-right">{isEn ? "Cadence" : "Interval"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEFE9] dark:divide-[#222D24]">
                  {blockPlans.map((plan) => (
                    <tr
                      key={plan.record.id}
                      className="hover:bg-[#F8F9F7] dark:hover:bg-[#1B241C]"
                    >
                      <td className="py-2.5 pr-3 font-medium text-[#141A15] dark:text-[#EDF2EE]">
                        {plan.record.blockName} ·{" "}
                        <span className="font-mono text-[11px] text-[#576359] dark:text-[#98A69A]">
                          {plan.varietyShortCode}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-[#465148] dark:text-[#B8C4BA]">
                        {plan.stage?.label ?? "—"} ·{" "}
                        <span className="font-mono tabular-nums">
                          {dayUnit} {plan.currentHst}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-[#465148] dark:text-[#B8C4BA]">
                        {plan.targetDisease}
                      </td>
                      <td
                        className={`py-2.5 pr-3 font-medium ${
                          plan.riskLevel === "high"
                            ? "text-[#B45309] dark:text-amber-300"
                            : "text-[#15803D] dark:text-[#4ADE80]"
                        }`}
                      >
                        {actionKindLabel(plan.actionKind)}
                      </td>
                      <td className="py-2.5 text-right font-mono font-semibold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                        {plan.cadenceLabel}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
