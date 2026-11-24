import { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  CloudRain,
  Compass,
  Flame,
  Loader2,
  MapPin,
  RefreshCw,
  Sun,
} from "lucide-react";
import { REGIONAL_CHILI_HUBS } from "../services/weatherService";
import type { AppLanguage, LocalWeatherReport } from "../types";

interface WeatherAlertBannerProps {
  language: AppLanguage;
  isOffline: boolean;
  report: LocalWeatherReport | null;
  loading: boolean;
  error: string | null;
  locationSource: "gps" | "hub" | "none";
  selectedHubId: string;
  onRequestGps: () => void;
  onSelectHub: (hubId: string) => void;
  onRefresh: () => void;
  onOpenDoctor?: () => void;
}

export function WeatherAlertBanner({
  language,
  isOffline,
  report,
  loading,
  error,
  locationSource,
  selectedHubId,
  onRequestGps,
  onSelectHub,
  onRefresh,
  onOpenDoctor,
}: WeatherAlertBannerProps) {
  const isEn = language === "en";
  const [expanded, setExpanded] = useState(false);

  const hasWarning = Boolean(report && report.riskType !== "none");
  const isHeatOrBoth = report?.riskType === "extreme_heat" || report?.riskType === "both";
  const isRain = report?.riskType === "heavy_rain";

  const containerStyle = hasWarning
    ? isHeatOrBoth
      ? "border-[#FECACA] bg-[#FEF2F2] dark:border-red-800/60 dark:bg-red-950/35"
      : "border-[#FDE68A] bg-[#FFFBEB] dark:border-amber-800/60 dark:bg-amber-950/35"
    : "border-[#E2E6DF] bg-white dark:border-[#263228] dark:bg-[#151C16]";

  const accentIconColor = isHeatOrBoth
    ? "text-[#B91C1C] dark:text-red-300"
    : isRain
    ? "text-[#B45309] dark:text-amber-300"
    : "text-[#15803D] dark:text-[#4ADE80]";

  const renderRiskIcon = () => {
    if (isHeatOrBoth) {
      return <Flame className={`h-4 w-4 shrink-0 ${accentIconColor}`} aria-hidden="true" />;
    }
    if (isRain) {
      return <CloudRain className={`h-4 w-4 shrink-0 ${accentIconColor}`} aria-hidden="true" />;
    }
    return <Sun className={`h-4 w-4 shrink-0 ${accentIconColor}`} aria-hidden="true" />;
  };

  return (
    <section
      aria-label={isEn ? "Local weather alert" : "Peringatan cuaca lokal"}
      className={`mb-6 rounded-xl border px-4 py-3 transition-colors ${containerStyle}`}
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Left: Status / Alert summary */}
        <div className="flex min-w-0 flex-1 items-start gap-2.5">
          <div className="mt-0.5 shrink-0">
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#15803D] dark:text-[#4ADE80]" aria-hidden="true" />
            ) : (
              renderRiskIcon()
            )}
          </div>

          <div className="min-w-0 flex-1 text-xs">
            {loading && !report ? (
              <p className="font-medium text-[#141A15] dark:text-[#EDF2EE]">
                {isEn
                  ? "Checking local weather forecast for your location..."
                  : "Memeriksa prakiraan cuaca lokal untuk lokasi Anda..."}
              </p>
            ) : report ? (
              <>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="font-display text-xs font-bold text-[#141A15] dark:text-[#EDF2EE]">
                    {isEn ? "Weather Alert" : "Peringatan Cuaca"}
                  </span>
                  <span aria-hidden="true" className="text-[#9BA59C] dark:text-[#576359]">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium text-[#2D382F] dark:text-[#D5DFD6]">
                    <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{report.locationLabel}</span>
                  </span>
                  {report.currentTempC !== null && (
                    <>
                      <span aria-hidden="true" className="text-[#9BA59C] dark:text-[#576359]">
                        ·
                      </span>
                      <span className="font-mono tabular-nums text-[#465148] dark:text-[#B8C4BA]">
                        {report.currentTempC}°C
                        {report.humidityPct !== null ? ` · RH ${report.humidityPct}%` : ""}
                        {report.conditionText ? ` · ${report.conditionText}` : ""}
                      </span>
                    </>
                  )}
                  {isOffline && (
                    <>
                      <span aria-hidden="true" className="text-[#9BA59C] dark:text-[#576359]">
                        ·
                      </span>
                      <span className="font-medium text-[#B45309] dark:text-amber-300">
                        {isEn ? "Cached (Offline)" : "Tersimpan (Luring)"}
                      </span>
                    </>
                  )}
                </div>

                <p
                  className={`mt-1 font-semibold ${
                    hasWarning
                      ? "text-[#141A15] dark:text-[#EDF2EE]"
                      : "text-[#2D382F] dark:text-[#D5DFD6]"
                  }`}
                >
                  {report.alertHeadline}
                </p>

                {hasWarning && (
                  <p className="mt-1 leading-relaxed text-[#465148] dark:text-[#B8C4BA]">
                    {report.diseaseImpactSummary}
                  </p>
                )}

                {report.publicAlerts.length > 0 && (
                  <div className="mt-1.5 space-y-1">
                    {report.publicAlerts.slice(0, 2).map((alert) => (
                      <p
                        key={alert.alertId}
                        className="text-xs font-medium text-[#991B1B] dark:text-red-200"
                      >
                        {alert.title}
                        {alert.areaName ? ` (${alert.areaName})` : ""}
                        {alert.dataSource?.name && (
                          <span className="ml-2 font-normal text-[#465148] dark:text-[#B8C4BA]">
                            {isEn ? "Source:" : "Sumber:"}{" "}
                            {alert.dataSource.authorityUri ? (
                              <a
                                href={alert.dataSource.authorityUri}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="underline hover:text-[#141A15] dark:hover:text-white"
                              >
                                {alert.dataSource.name}
                              </a>
                            ) : (
                              alert.dataSource.name
                            )}
                          </span>
                        )}
                      </p>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div>
                <p className="font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                  {isEn
                    ? "Weather Alert — Check local rain & heat risk for chili diseases"
                    : "Peringatan Cuaca — Pantau risiko hujan lebat & panas ekstrem bagi cabai"}
                </p>
                <p className="mt-0.5 text-[#576359] dark:text-[#98A69A]">
                  {error
                    ? error
                    : isOffline
                    ? isEn
                      ? "Connect to signal to fetch local weather forecast for your farm coordinates."
                      : "Hubungkan sinyal untuk memuat prakiraan cuaca lokal kebun Anda."
                    : isEn
                    ? "Allow device location or choose a chili hub below to inspect 3-day disease weather risks."
                    : "Izinkan lokasi perangkat atau pilih sentra cabai untuk melihat risiko penyakit 3 hari ke depan."}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Right: Location & Forecast Controls */}
        <div className="flex w-full flex-wrap items-center gap-2 lg:w-auto lg:shrink-0">
          <button
            type="button"
            disabled={loading || isOffline}
            onClick={onRequestGps}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D7DDD4] bg-white px-2.5 py-1 text-xs font-medium text-[#141A15] transition-colors hover:bg-[#F2F4F0] disabled:opacity-50 dark:border-[#2E3C30] dark:bg-[#0E120E] dark:text-[#EDF2EE] dark:hover:bg-[#182019] whitespace-nowrap sm:min-h-[34px]"
          >
            <Compass className="h-3.5 w-3.5 text-[#15803D] dark:text-[#4ADE80]" aria-hidden="true" />
            <span>
              {locationSource === "gps"
                ? isEn
                  ? "My GPS"
                  : "GPS Saya"
                : isEn
                ? "Use My Location"
                : "Gunakan Lokasi"}
            </span>
          </button>

          <label htmlFor="weather-hub-select" className="sr-only">
            {isEn ? "Select chili farming region" : "Pilih wilayah sentra cabai"}
          </label>
          <select
            id="weather-hub-select"
            disabled={loading || isOffline}
            value={locationSource === "hub" ? selectedHubId : ""}
            onChange={(e) => {
              if (e.target.value) onSelectHub(e.target.value);
            }}
            className="min-h-[38px] min-w-0 max-w-full flex-1 rounded-lg border border-[#D7DDD4] bg-white px-2.5 py-1 text-xs text-[#141A15] focus:border-[#15803D] focus:outline-none disabled:opacity-50 dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE] sm:min-h-[34px] sm:flex-initial"
          >
            <option value="">
              {isEn ? "Pick region..." : "Pilih wilayah..."}
            </option>
            {REGIONAL_CHILI_HUBS.map((hub) => (
              <option key={hub.id} value={hub.id}>
                {isEn ? hub.labelEn : hub.labelId}
              </option>
            ))}
          </select>

          {report && (
            <>
              <button
                type="button"
                disabled={loading || isOffline}
                onClick={onRefresh}
                aria-label={isEn ? "Refresh weather forecast" : "Muat ulang prakiraan cuaca"}
                className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-lg border border-[#D7DDD4] bg-white text-[#465148] hover:text-[#141A15] disabled:opacity-50 dark:border-[#2E3C30] dark:bg-[#0E120E] dark:text-[#B8C4BA] dark:hover:text-[#EDF2EE] sm:h-[34px] sm:w-[34px]"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                aria-expanded={expanded}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-[#D7DDD4] bg-white px-2.5 py-1 text-xs font-medium text-[#2D382F] hover:text-[#141A15] dark:border-[#2E3C30] dark:bg-[#0E120E] dark:text-[#D5DFD6] dark:hover:text-[#EDF2EE] whitespace-nowrap sm:min-h-[34px]"
              >
                <span>{isEn ? "3-Day Forecast" : "Prakiraan 3 Hari"}</span>
                {expanded ? (
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Expandable 3-day outlook & preventive steps */}
      {expanded && report && (
        <div className="mt-3 border-t border-black/10 pt-3 dark:border-white/10">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {report.dailyForecast.map((day, idx) => (
              <div
                key={day.dateIso || idx}
                className="flex items-center justify-between gap-2 rounded-lg border border-black/10 bg-white/80 px-3 py-2 text-xs dark:border-white/10 dark:bg-[#0F1410]/80"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {day.iconBaseUri && (
                    <img
                      src={`${day.iconBaseUri}.svg`}
                      alt={day.conditionText || day.label}
                      className="h-6 w-6 shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                      {day.label}
                    </p>
                    <p className="truncate text-[11px] text-[#576359] dark:text-[#98A69A]">
                      {day.conditionText || "—"}
                    </p>
                  </div>
                </div>
                <div className="text-right font-mono text-[11px] tabular-nums shrink-0">
                  <p className="font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                    {day.maxTempC !== null ? `${day.maxTempC}°` : "—"} /{" "}
                    {day.minTempC !== null ? `${day.minTempC}°C` : "—"}
                  </p>
                  <p className="text-[#576359] dark:text-[#98A69A]">
                    {day.precipProbPct}% · {day.precipMm} mm
                  </p>
                </div>
              </div>
            ))}
          </div>

          {report.actionChecklist.length > 0 && (
            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <ul className="list-disc space-y-1 pl-4 text-xs text-[#2D382F] dark:text-[#D5DFD6]">
                {report.actionChecklist.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ul>
              {onOpenDoctor && (
                <button
                  type="button"
                  onClick={onOpenDoctor}
                  className="min-h-[34px] shrink-0 rounded-lg bg-[#15803D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#166534] dark:bg-[#149343] dark:hover:bg-[#137337] whitespace-nowrap"
                >
                  {isEn ? "Inspect Leaves / Pods" : "Periksa Daun / Buah"}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
