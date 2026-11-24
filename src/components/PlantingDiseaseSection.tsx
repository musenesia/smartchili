import { useMemo, useState } from "react";
import { Activity, CalendarCheck2, ShieldAlert } from "lucide-react";
import type {
  AppLanguage,
  LocalWeatherReport,
  PlantingRecord,
  PlantScanRecord,
} from "../types";
import { DiseasePreventionCalendar } from "./DiseasePreventionCalendar";
import { HealthStatusDashboard } from "./HealthStatusDashboard";

interface PlantingDiseaseSectionProps {
  language: AppLanguage;
  records: PlantingRecord[];
  weatherReport: LocalWeatherReport | null;
  scanHistory: PlantScanRecord[];
  isOffline: boolean;
  onSelectWeatherHub?: (hubId: string) => void;
}

type DiseaseSubTab = "health_status" | "prevention_calendar";

export function PlantingDiseaseSection({
  language,
  records,
  weatherReport,
  scanHistory,
  isOffline,
  onSelectWeatherHub,
}: PlantingDiseaseSectionProps) {
  const isEn = language === "en";
  const [subTab, setSubTab] = useState<DiseaseSubTab>("health_status");

  const diseaseScans = useMemo(
    () =>
      scanHistory.filter(
        (s) =>
          s.diagnosis.diagnosisKey !== "healthy" &&
          s.diagnosis.diagnosisKey !== "uncertain"
      ),
    [scanHistory]
  );

  const latestDiseaseScan = diseaseScans[0] ?? null;

  return (
    <section
      id="section-disease-prevention"
      aria-labelledby="disease-section-heading"
      className="space-y-5"
    >
      <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <ShieldAlert
              className="h-5 w-5 text-[#15803D] dark:text-[#4ADE80]"
              aria-hidden="true"
            />
            <h2
              id="disease-section-heading"
              className="font-display text-lg font-bold tracking-tight text-[#141A15] dark:text-[#EDF2EE]"
            >
              {isEn
                ? "Disease Prevention & Crop Health"
                : "Pencegahan Penyakit & Kesehatan Tanaman"}
            </h2>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-[#576359] dark:text-[#98A69A] sm:text-sm">
            {isEn
              ? "Color-coded block susceptibility risk from regional weather and Plant Doctor findings, paired with proactive spraying and scouting schedules."
              : "Ringkasan tingkat kerentanan penyakit tiap blok berdasarkan cuaca lokal dan riwayat Dokter Tanaman, dilengkapi jadwal semprot dan patroli preventif."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs tabular-nums text-[#465148] dark:text-[#B8C4BA]">
          <span>
            {weatherReport
              ? weatherReport.locationLabel
              : isEn
              ? "Seasonal weather baseline"
              : "Basis musim lokal"}
          </span>
          <span aria-hidden="true" className="text-[#9BA59C]">
            ·
          </span>
          <span>
            {isEn
              ? `${records.length} plots assessed`
              : `${records.length} blok dipantau`}
          </span>
          <span aria-hidden="true" className="text-[#9BA59C]">
            ·
          </span>
          <span
            className={
              diseaseScans.length > 0
                ? "font-semibold text-[#B45309] dark:text-amber-300"
                : "text-[#15803D] dark:text-[#4ADE80]"
            }
          >
            {latestDiseaseScan
              ? isEn
                ? `${diseaseScans.length} scan alerts (${latestDiseaseScan.diagnosis.diagnosisName})`
                : `${diseaseScans.length} temuan (${latestDiseaseScan.diagnosis.diagnosisName})`
              : isEn
              ? "0 disease scan alerts"
              : "0 temuan penyakit"}
          </span>
        </div>
      </div>

      {/* Disease Prevention Sub-Tabs */}
      <div className="space-y-4">
        <div
          role="tablist"
          aria-label={
            isEn ? "Disease prevention tools" : "Alat pencegahan penyakit"
          }
          className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-[#E2E6DF] bg-[#F2F4F0] p-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden dark:border-[#263228] dark:bg-[#0F1410]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "health_status"}
            onClick={() => setSubTab("health_status")}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              subTab === "health_status"
                ? "bg-white text-[#15803D] shadow-xs dark:bg-[#182019] dark:text-[#4ADE80]"
                : "text-[#576359] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
            }`}
          >
            <Activity className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {isEn ? "Health Risk Status" : "Status Risiko Kesehatan"}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "prevention_calendar"}
            onClick={() => setSubTab("prevention_calendar")}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              subTab === "prevention_calendar"
                ? "bg-white text-[#15803D] shadow-xs dark:bg-[#182019] dark:text-[#4ADE80]"
                : "text-[#576359] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
            }`}
          >
            <CalendarCheck2
              className="h-3.5 w-3.5 shrink-0"
              aria-hidden="true"
            />
            <span>
              {isEn
                ? "Disease Prevention Calendar"
                : "Kalender Pencegahan Penyakit"}
            </span>
          </button>
        </div>

        {subTab === "health_status" ? (
          <HealthStatusDashboard
            language={language}
            records={records}
            weatherReport={weatherReport}
            scanHistory={scanHistory}
            isOffline={isOffline}
            onSelectHub={onSelectWeatherHub}
          />
        ) : (
          <DiseasePreventionCalendar
            language={language}
            records={records}
            weatherReport={weatherReport}
          />
        )}
      </div>
    </section>
  );
}
