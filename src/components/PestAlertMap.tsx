import { memo, useEffect, useMemo, useState } from "react";
import {
  APIProvider,
  APILoadingStatus,
  AdvancedMarker,
  Circle,
  ColorScheme,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  type MapMouseEvent,
} from "@vis.gl/react-google-maps";
import { CheckCircle2, Crosshair, MapPin, ShieldAlert, X } from "lucide-react";
import {
  CHILI_SENTRA_REGIONS,
  INDONESIA_OVERVIEW_CENTER,
  PEST_DISEASE_META,
  daysBetweenIsoAndToday,
  getVarietyShortLabel,
} from "../data/pestAlerts";
import type {
  AppLanguage,
  RegionalOutbreakCluster,
  RegionalPestReport,
  ThemeMode,
} from "../types";

interface PestAlertMapProps {
  language: AppLanguage;
  theme: ThemeMode;
  isOffline: boolean;
  mapsApiKey: string | null;
  reports: RegionalPestReport[];
  clusters: RegionalOutbreakCluster[];
  selectedReportId: string | null;
  onSelectReport: (id: string | null) => void;
  focusCenter: { lat: number; lng: number; zoom: number; nonce: number };
  userCoords: { lat: number; lng: number } | null;
  pickLocationMode: boolean;
  pickedCoords: { lat: number; lng: number } | null;
  onMapPickLocation: (coords: { lat: number; lng: number }) => void;
}

function getSeverityLabel(
  severity: RegionalPestReport["severity"],
  language: AppLanguage
): string {
  const isEn = language === "en";
  if (severity === "severe") return isEn ? "Severe" : "Berat";
  if (severity === "moderate") return isEn ? "Moderate" : "Sedang";
  return isEn ? "Low" : "Ringan";
}

function MapCameraController({
  focusCenter,
}: {
  focusCenter: { lat: number; lng: number; zoom: number; nonce: number };
}) {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    map.panTo({ lat: focusCenter.lat, lng: focusCenter.lng });
    map.setZoom(focusCenter.zoom);
  }, [map, focusCenter.lat, focusCenter.lng, focusCenter.zoom, focusCenter.nonce]);

  return null;
}

type AdvancedMarkerEl = ReturnType<typeof useAdvancedMarkerRef>[1];

function ReportAdvancedMarker({
  report,
  zIndex,
  isSelected,
  language,
  onSelect,
}: {
  report: RegionalPestReport;
  zIndex: number;
  isSelected: boolean;
  language: AppLanguage;
  onSelect: (report: RegionalPestReport, marker: AdvancedMarkerEl) => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const meta = PEST_DISEASE_META[report.diseaseKey];
  const scale =
    isSelected ? 1.24 : report.severity === "severe" ? 1.12 : report.severity === "moderate" ? 1.0 : 0.88;

  return (
    <AdvancedMarker
      ref={markerRef}
      position={{ lat: report.lat, lng: report.lng }}
      zIndex={isSelected ? 999 : zIndex}
      title={`${language === "en" ? meta.labelEn : meta.labelId} — ${report.reporterLabel}`}
      onClick={() => onSelect(report, marker)}
    >
      <Pin
        background={meta.pinBg}
        borderColor={isSelected ? "#141A15" : meta.pinBorder}
        glyphColor={meta.pinGlyph}
        scale={scale}
      >
        <span className="text-[9px] font-extrabold tracking-tight text-white">
          {meta.shortCode}
        </span>
      </Pin>
    </AdvancedMarker>
  );
}

function InteractiveGoogleOutbreakMap({
  language,
  theme,
  reports,
  clusters,
  selectedReportId,
  onSelectReport,
  focusCenter,
  userCoords,
  pickLocationMode,
  pickedCoords,
  onMapPickLocation,
  onFallbackNeeded,
}: Omit<PestAlertMapProps, "isOffline" | "mapsApiKey"> & {
  onFallbackNeeded: () => void;
}) {
  const isEn = language === "en";
  const status = useApiLoadingStatus();
  const [activeMarker, setActiveMarker] = useState<AdvancedMarkerEl>(null);

  useEffect(() => {
    if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
      onFallbackNeeded();
    }
  }, [status, onFallbackNeeded]);

  const sortedReports = useMemo(
    () => [...reports].sort((a, b) => b.lat - a.lat),
    [reports]
  );

  const selectedReport = useMemo(
    () => reports.find((r) => r.id === selectedReportId) || null,
    [reports, selectedReportId]
  );

  const handleMapClick = (e: MapMouseEvent) => {
    const latLng = e.detail?.latLng;
    if (pickLocationMode && latLng) {
      onMapPickLocation({
        lat: Math.round(latLng.lat * 10000) / 10000,
        lng: Math.round(latLng.lng * 10000) / 10000,
      });
      return;
    }
    onSelectReport(null);
    setActiveMarker(null);
  };

  return (
    <div className="relative h-[340px] w-full overflow-hidden rounded-xl border border-[#E2E6DF] bg-[#ECEFE9] dark:border-[#263228] dark:bg-[#0F1410] sm:h-[440px] lg:h-[540px]">
      {pickLocationMode && (
        <div className="pointer-events-none absolute top-3 left-1/2 z-20 max-w-[calc(100%-1.5rem)] -translate-x-1/2 rounded-lg border border-[#15803D] bg-white/95 px-3 py-2 text-center text-xs font-semibold text-[#14532D] shadow-sm dark:border-[#4ADE80] dark:bg-[#121813]/95 dark:text-emerald-200">
          <span className="inline-flex items-center justify-center gap-1.5 sm:whitespace-nowrap">
            <Crosshair className="h-3.5 w-3.5 shrink-0 text-[#15803D] dark:text-[#4ADE80]" aria-hidden="true" />
            <span>
              {isEn
                ? "Click anywhere on the map to place your outbreak pin"
                : "Klik di peta untuk menentukan titik koordinat laporan kebun"}
            </span>
          </span>
        </div>
      )}

      <GoogleMap
        mapId="DEMO_MAP_ID"
        internalUsageAttributionIds={["gmp_mcp_codeassist_v1_aistudio"]}
        colorScheme={theme === "dark" ? ColorScheme.DARK : ColorScheme.LIGHT}
        defaultCenter={INDONESIA_OVERVIEW_CENTER}
        defaultZoom={INDONESIA_OVERVIEW_CENTER.zoom}
        gestureHandling="greedy"
        disableDefaultUI={false}
        streetViewControl={false}
        mapTypeControl={false}
        onClick={handleMapClick}
        className="h-full w-full"
      >
        <MapCameraController focusCenter={focusCenter} />

        {/* Regional outbreak radius overlays */}
        {clusters.map((cluster) => {
          const strokeColor =
            cluster.tier === "critical"
              ? "#DC2626"
              : cluster.tier === "elevated"
              ? "#D97706"
              : "#15803D";
          const fillOpacity =
            cluster.tier === "critical" ? 0.16 : cluster.tier === "elevated" ? 0.12 : 0.06;

          return (
            <Circle
              key={`cluster-${cluster.regionId}`}
              center={{ lat: cluster.lat, lng: cluster.lng }}
              radius={cluster.radiusMeters}
              clickable={false}
              strokeColor={strokeColor}
              strokeOpacity={0.7}
              strokeWeight={cluster.tier === "critical" ? 2 : 1.5}
              fillColor={strokeColor}
              fillOpacity={fillOpacity}
            />
          );
        })}

        {/* User GPS beacon marker */}
        {userCoords && (
          <AdvancedMarker
            position={{ lat: userCoords.lat, lng: userCoords.lng }}
            zIndex={900}
            title={isEn ? "Your Farm GPS Location" : "Lokasi GPS Kebun Anda"}
          >
            <div className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[#15803D] shadow-md">
              <div className="h-2 w-2 rounded-full bg-white" />
            </div>
          </AdvancedMarker>
        )}

        {/* Picked draft marker when creating a new report */}
        {pickedCoords && (
          <AdvancedMarker
            position={{ lat: pickedCoords.lat, lng: pickedCoords.lng }}
            zIndex={950}
            title={isEn ? "Selected Report Location" : "Titik Laporan Dipilih"}
          >
            <Pin background="#15803D" borderColor="#14532D" glyphColor="#FFFFFF" scale={1.15}>
              <MapPin className="h-3.5 w-3.5 text-white" aria-hidden="true" />
            </Pin>
          </AdvancedMarker>
        )}

        {/* Disease outbreak markers sorted north->south */}
        {sortedReports.map((report, idx) => (
          <ReportAdvancedMarker
            key={report.id}
            report={report}
            zIndex={idx + 10}
            isSelected={selectedReportId === report.id}
            language={language}
            onSelect={(rep, markerEl) => {
              onSelectReport(rep.id);
              setActiveMarker(markerEl);
            }}
          />
        ))}

        {/* Interactive InfoWindow for selected marker */}
        {selectedReport && (
          <InfoWindow
            anchor={activeMarker || undefined}
            position={!activeMarker ? { lat: selectedReport.lat, lng: selectedReport.lng } : undefined}
            onCloseClick={() => {
              onSelectReport(null);
              setActiveMarker(null);
            }}
          >
            <div className="max-w-[270px] space-y-2 p-1 text-[#141A15]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-bold leading-snug text-[#141A15]">
                    {isEn
                      ? PEST_DISEASE_META[selectedReport.diseaseKey].labelEn
                      : PEST_DISEASE_META[selectedReport.diseaseKey].labelId}
                  </p>
                  <p className="text-[11px] text-[#576359]">
                    {selectedReport.reporterLabel} · {selectedReport.regionLabel}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-medium text-[#465148]">
                <span
                  className={
                    selectedReport.severity === "severe"
                      ? "font-bold text-[#DC2626]"
                      : selectedReport.severity === "moderate"
                      ? "font-bold text-[#D97706]"
                      : "font-bold text-[#15803D]"
                  }
                >
                  {getSeverityLabel(selectedReport.severity, language)}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {selectedReport.affectedHectares} ha
                </span>
                <span aria-hidden="true">·</span>
                <span>{getVarietyShortLabel(selectedReport.varietyId)}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {daysBetweenIsoAndToday(selectedReport.reportedDate) === 0
                    ? isEn
                      ? "Today"
                      : "Hari ini"
                    : isEn
                    ? `${daysBetweenIsoAndToday(selectedReport.reportedDate)}d ago`
                    : `${daysBetweenIsoAndToday(selectedReport.reportedDate)}h lalu`}
                </span>
              </div>

              {selectedReport.verifiedByAgronomist && (
                <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#15803D]">
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  <span>
                    {isEn ? "Agronomist verified" : "Terverifikasi agronomis"}
                  </span>
                </p>
              )}

              {selectedReport.notes && (
                <p className="text-xs leading-relaxed text-[#334036]">
                  {selectedReport.notes}
                </p>
              )}
            </div>
          </InfoWindow>
        )}
      </GoogleMap>
    </div>
  );
}

/**
 * Offline & quota-resilient interactive Indonesia regional radar fallback.
 * Uses Indonesia archipelago bounding box projection (95°E..120°E, 6°N..11°S)
 * so rural farmers in dead zones can still inspect cluster radii & reports.
 */
function OfflineRegionalMapFallback({
  language,
  reports,
  clusters,
  selectedReportId,
  onSelectReport,
  pickLocationMode,
  pickedCoords,
  onMapPickLocation,
  reasonLabel,
}: {
  language: AppLanguage;
  reports: RegionalPestReport[];
  clusters: RegionalOutbreakCluster[];
  selectedReportId: string | null;
  onSelectReport: (id: string | null) => void;
  pickLocationMode: boolean;
  pickedCoords: { lat: number; lng: number } | null;
  onMapPickLocation: (coords: { lat: number; lng: number }) => void;
  reasonLabel: string;
}) {
  const isEn = language === "en";
  const selectedReport = reports.find((r) => r.id === selectedReportId) || null;

  // Map Indonesia primary chili belt (Sumatra–Java–Bali–Lombok): lng 95..118, lat 5.5..-9.5
  const MIN_LNG = 95.5;
  const MAX_LNG = 116.5;
  const MAX_LAT = 5.5;
  const MIN_LAT = -9.5;
  const WIDTH = 820;
  const HEIGHT = 420;

  const project = (lat: number, lng: number) => {
    const x = ((lng - MIN_LNG) / (MAX_LNG - MIN_LNG)) * (WIDTH - 80) + 40;
    const y = ((MAX_LAT - lat) / (MAX_LAT - MIN_LAT)) * (HEIGHT - 60) + 30;
    return {
      x: Math.max(24, Math.min(WIDTH - 24, x)),
      y: Math.max(24, Math.min(HEIGHT - 24, y)),
    };
  };

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!pickLocationMode) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * WIDTH;
    const py = ((e.clientY - rect.top) / rect.height) * HEIGHT;
    const lng = ((px - 40) / (WIDTH - 80)) * (MAX_LNG - MIN_LNG) + MIN_LNG;
    const lat = MAX_LAT - ((py - 30) / (HEIGHT - 60)) * (MAX_LAT - MIN_LAT);
    onMapPickLocation({
      lat: Math.round(lat * 10000) / 10000,
      lng: Math.round(lng * 10000) / 10000,
    });
  };

  return (
    <div className="relative flex h-[340px] w-full flex-col justify-between overflow-hidden rounded-xl border border-[#E2E6DF] bg-[#F1F5F0] p-3.5 dark:border-[#263228] dark:bg-[#101611] sm:h-[440px] sm:p-4 lg:h-[540px]">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#141A15] dark:text-[#EDF2EE]">
          <ShieldAlert className="h-3.5 w-3.5 text-[#D97706]" aria-hidden="true" />
          {reasonLabel}
        </span>
        <span className="font-mono text-[11px] tabular-nums text-[#576359] dark:text-[#98A69A]">
          {isEn
            ? "Interactive regional coordinates view"
            : "Tampilan koordinat sentra lokal interaktif"}
        </span>
      </div>

      <div className="relative my-2 flex-1 overflow-hidden rounded-lg border border-[#D7DDD4] bg-[#E7EFE6] dark:border-[#263228] dark:bg-[#0D120E]">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          onClick={handleSvgClick}
          className={`h-full w-full ${pickLocationMode ? "cursor-crosshair" : ""}`}
          role="img"
          aria-label={
            isEn
              ? "Regional Indonesia chili pest outbreak coordinates map"
              : "Peta koordinat wabah hama & penyakit cabai regional Indonesia"
          }
        >
          {/* Subtle coordinate grid */}
          {[100, 200, 300].map((y) => (
            <line
              key={`h-${y}`}
              x1={0}
              y1={y}
              x2={WIDTH}
              y2={y}
              stroke="currentColor"
              className="text-[#CBD5C9] dark:text-[#1F2B21]"
              strokeDasharray="4 6"
            />
          ))}
          {[160, 320, 480, 640].map((x) => (
            <line
              key={`v-${x}`}
              x1={x}
              y1={0}
              x2={x}
              y2={HEIGHT}
              stroke="currentColor"
              className="text-[#CBD5C9] dark:text-[#1F2B21]"
              strokeDasharray="4 6"
            />
          ))}

          {/* Stylized Sumatra & Java island silhouettes for spatial orientation */}
          <path
            d="M 85 45 L 195 155 L 255 245 L 230 260 L 145 170 L 65 65 Z"
            fill="currentColor"
            className="text-[#D4E0D1] dark:text-[#1C271E]"
          />
          <path
            d="M 285 280 L 420 292 L 560 315 L 680 326 L 675 348 L 520 335 L 360 314 L 280 302 Z"
            fill="currentColor"
            className="text-[#D4E0D1] dark:text-[#1C271E]"
          />
          <path
            d="M 380 180 L 495 150 L 545 190 L 490 245 L 405 235 Z"
            fill="currentColor"
            className="text-[#D4E0D1] dark:text-[#1C271E]"
          />

          {/* Sentra hub labels */}
          {CHILI_SENTRA_REGIONS.map((hub) => {
            const pt = project(hub.lat, hub.lng);
            return (
              <g key={`hub-${hub.id}`}>
                <text
                  x={pt.x}
                  y={pt.y + 26}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="600"
                  fill="currentColor"
                  className="fill-[#465148] dark:fill-[#98A69A]"
                >
                  {hub.shortName}
                </text>
              </g>
            );
          })}

          {/* Outbreak cluster radius rings */}
          {clusters.map((cluster) => {
            const pt = project(cluster.lat, cluster.lng);
            const r = cluster.tier === "critical" ? 32 : cluster.tier === "elevated" ? 23 : 15;
            const color =
              cluster.tier === "critical"
                ? "#DC2626"
                : cluster.tier === "elevated"
                ? "#D97706"
                : "#15803D";
            return (
              <circle
                key={`svg-cluster-${cluster.regionId}`}
                cx={pt.x}
                cy={pt.y}
                r={r}
                fill={color}
                fillOpacity={0.16}
                stroke={color}
                strokeOpacity={0.7}
                strokeWidth={1.5}
              />
            );
          })}

          {/* Picked custom pin */}
          {pickedCoords && (
            <g>
              {(() => {
                const pt = project(pickedCoords.lat, pickedCoords.lng);
                return (
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={8}
                    fill="#15803D"
                    stroke="#FFFFFF"
                    strokeWidth={2.5}
                  />
                );
              })()}
            </g>
          )}

          {/* Individual report pins */}
          {reports.map((report) => {
            const pt = project(report.lat, report.lng);
            const meta = PEST_DISEASE_META[report.diseaseKey];
            const isSelected = selectedReportId === report.id;
            const radius = isSelected ? 9 : report.severity === "severe" ? 7 : 5.5;
            return (
              <g
                key={`svg-pin-${report.id}`}
                onClick={(ev) => {
                  ev.stopPropagation();
                  onSelectReport(report.id);
                }}
                className="cursor-pointer"
              >
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={radius}
                  fill={meta.pinBg}
                  stroke={isSelected ? "#141A15" : "#FFFFFF"}
                  strokeWidth={isSelected ? 2.5 : 1.5}
                />
              </g>
            );
          })}
        </svg>

        {selectedReport && (
          <div className="absolute right-3 bottom-3 left-3 rounded-lg border border-[#E2E6DF] bg-white/95 p-3 shadow-sm dark:border-[#263228] dark:bg-[#151C16]/95 sm:left-auto sm:w-80">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-[#141A15] dark:text-[#EDF2EE]">
                  {isEn
                    ? PEST_DISEASE_META[selectedReport.diseaseKey].labelEn
                    : PEST_DISEASE_META[selectedReport.diseaseKey].labelId}
                </p>
                <p className="text-[11px] text-[#576359] dark:text-[#98A69A]">
                  {selectedReport.reporterLabel} · {selectedReport.regionLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectReport(null)}
                aria-label={isEn ? "Close report details" : "Tutup detail laporan"}
                className="rounded p-1 text-[#576359] hover:bg-[#ECEFE9] dark:text-[#98A69A] dark:hover:bg-[#1F2920]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            <p className="mt-1.5 text-xs text-[#465148] dark:text-[#B8C4BA]">
              {selectedReport.notes}
            </p>
          </div>
        )}
      </div>

      <p className="text-[11px] text-[#576359] dark:text-[#98A69A]">
        {isEn
          ? "Click any outbreak marker dot to inspect field notes. Full satellite/street basemap activates when online."
          : "Klik titik laporan mana saja untuk membaca detail kebun. Peta jalan & satelit penuh aktif saat terhubung daring."}
      </p>
    </div>
  );
}

export const PestAlertMap = memo(function PestAlertMap(props: PestAlertMapProps) {
  const { isOffline, mapsApiKey, language } = props;
  const isEn = language === "en";
  const [mapsFailed, setMapsFailed] = useState(false);

  if (isOffline || !mapsApiKey || mapsFailed) {
    const reasonLabel = isOffline
      ? isEn
        ? "Offline Field Radar Mode"
        : "Mode Radar Lapangan Luring"
      : mapsFailed
      ? isEn
        ? "Offline Coordinate Radar Fallback"
        : "Cadangan Radar Koordinat"
      : isEn
      ? "Regional Coordinate Radar"
      : "Radar Koordinat Sentra Cabai";

    return (
      <OfflineRegionalMapFallback
        language={props.language}
        reports={props.reports}
        clusters={props.clusters}
        selectedReportId={props.selectedReportId}
        onSelectReport={props.onSelectReport}
        pickLocationMode={props.pickLocationMode}
        pickedCoords={props.pickedCoords}
        onMapPickLocation={props.onMapPickLocation}
        reasonLabel={reasonLabel}
      />
    );
  }

  return (
    <APIProvider
      apiKey={mapsApiKey}
      libraries={["marker"]}
      language={language}
      region="ID"
    >
      <InteractiveGoogleOutbreakMap
        language={props.language}
        theme={props.theme}
        reports={props.reports}
        clusters={props.clusters}
        selectedReportId={props.selectedReportId}
        onSelectReport={props.onSelectReport}
        focusCenter={props.focusCenter}
        userCoords={props.userCoords}
        pickLocationMode={props.pickLocationMode}
        pickedCoords={props.pickedCoords}
        onMapPickLocation={props.onMapPickLocation}
        onFallbackNeeded={() => setMapsFailed(true)}
      />
    </APIProvider>
  );
});
