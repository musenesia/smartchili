import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  CloudRain,
  Crosshair,
  LocateFixed,
  MapPin,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  Trash2,
} from "lucide-react";
import {
  CHILI_SENTRA_REGIONS,
  INDONESIA_OVERVIEW_CENTER,
  PEST_DISEASE_META,
  computeEarlyWarningAssessment,
  computeRegionalOutbreakClusters,
  daysBetweenIsoAndToday,
  getVarietyShortLabel,
  haversineDistanceKm,
} from "../data/pestAlerts";
import { useAuth } from "../contexts/AuthContext";
import { canAccessTab } from "../services/rbac";
import { detectBrowserCoordinates } from "../services/weatherService";
import type {
  AppLanguage,
  ChiliVarietyId,
  LocalWeatherReport,
  OutbreakSeverity,
  PestDiseaseCategory,
  RegionalPestReport,
  ThemeMode,
} from "../types";
import { PestAlertMap } from "./PestAlertMap";
import { PestTrendChartCard } from "./PestTrendChartCard";

interface PestAlertViewProps {
  language: AppLanguage;
  theme: ThemeMode;
  isOffline: boolean;
  reports: RegionalPestReport[];
  weatherReport: LocalWeatherReport | null;
  initialCoords: { lat: number; lng: number } | null;
  onAddReport: (report: RegionalPestReport) => void;
  onDeleteReport: (id: string) => void;
  onToggleVerifyReport?: (id: string, nextVerified: boolean) => void;
  onOpenDoctor?: () => void;
}

type TimeframeDays = 7 | 14 | 30;

function todayIsoDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function PestAlertView({
  language,
  theme,
  isOffline,
  reports,
  weatherReport,
  initialCoords,
  onAddReport,
  onDeleteReport,
  onToggleVerifyReport,
  onOpenDoctor,
}: PestAlertViewProps) {
  const isEn = language === "en";
  const { user, can } = useAuth();

  const [mapsApiKey, setMapsApiKey] = useState<string | null>(() => {
    const viteKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
    return typeof viteKey === "string" && viteKey.trim() ? viteKey.trim() : null;
  });

  useEffect(() => {
    if (mapsApiKey || isOffline) return;
    let active = true;
    fetch("/api/maps/config")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.apiKey && typeof data.apiKey === "string") {
          setMapsApiKey(data.apiKey);
        }
      })
      .catch(() => {
        // Offline SVG fallback handles missing/unreachable key cleanly
      });
    return () => {
      active = false;
    };
  }, [mapsApiKey, isOffline]);

  const [focusRegionId, setFocusRegionId] = useState<string>("all");
  const [diseaseFilter, setDiseaseFilter] = useState<PestDiseaseCategory | "all">("all");
  const [severityFilter, setSeverityFilter] = useState<OutbreakSeverity | "all">("all");
  const [timeframeDays, setTimeframeDays] = useState<TimeframeDays>(30);
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);

  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(
    initialCoords
  );
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [focusCenter, setFocusCenter] = useState<{
    lat: number;
    lng: number;
    zoom: number;
    nonce: number;
  }>({
    lat: INDONESIA_OVERVIEW_CENTER.lat,
    lng: INDONESIA_OVERVIEW_CENTER.lng,
    zoom: INDONESIA_OVERVIEW_CENTER.zoom,
    nonce: 0,
  });

  // Submission Form State
  const [showReportForm, setShowReportForm] = useState(false);
  const [pickLocationMode, setPickLocationMode] = useState(false);
  const [reporterLabel, setReporterLabel] = useState(
    () => user?.displayName || (isEn ? "Farmer Group Field Team" : "Tim Lapangan Poktan")
  );
  const [formRegionId, setFormRegionId] = useState<string>("garut");
  const [formDiseaseKey, setFormDiseaseKey] =
    useState<PestDiseaseCategory>("anthracnose");
  const [formVarietyId, setFormVarietyId] = useState<ChiliVarietyId>("cmk");
  const [formSeverity, setFormSeverity] = useState<OutbreakSeverity>("moderate");
  const [formHectares, setFormHectares] = useState<string>("1.2");
  const [formNotes, setFormNotes] = useState<string>("");
  const [pickedCoords, setPickedCoords] = useState<{ lat: number; lng: number } | null>(
    null
  );
  const [submitBanner, setSubmitBanner] = useState<string | null>(null);

  useEffect(() => {
    if (initialCoords && !userCoords) {
      setUserCoords(initialCoords);
    }
  }, [initialCoords, userCoords]);

  const canSubmitReport = can("alerts:report");
  const canVerifyReport = can("alerts:verify");
  const canDeleteAnyAlert = can("alerts:delete_any");
  const canDeleteOwnAlert = can("plantings:delete");
  const canOpenDoctor =
    Boolean(onOpenDoctor) && canAccessTab(user, "doctor") && can("doctor:diagnose");

  const filteredReports = useMemo(() => {
    return reports
      .filter((r) => {
        if (daysBetweenIsoAndToday(r.reportedDate) > timeframeDays) return false;
        if (diseaseFilter !== "all" && r.diseaseKey !== diseaseFilter) return false;
        if (severityFilter !== "all" && r.severity !== severityFilter) return false;
        if (focusRegionId === "gps" && userCoords) {
          return haversineDistanceKm(userCoords.lat, userCoords.lng, r.lat, r.lng) <= 95;
        }
        if (focusRegionId !== "all" && focusRegionId !== "gps") {
          const hub = CHILI_SENTRA_REGIONS.find((h) => h.id === focusRegionId);
          if (hub) {
            return (
              r.regionId === hub.id ||
              haversineDistanceKm(hub.lat, hub.lng, r.lat, r.lng) <= 65
            );
          }
        }
        return true;
      })
      .sort((a, b) => b.reportedDate.localeCompare(a.reportedDate));
  }, [reports, timeframeDays, diseaseFilter, severityFilter, focusRegionId, userCoords]);

  const outbreakClusters = useMemo(
    () => computeRegionalOutbreakClusters(filteredReports),
    [filteredReports]
  );

  // Scope reports by active region/disease/severity across a fixed 30-day horizon for trend tracking
  const trendScopedReports = useMemo(() => {
    return reports.filter((r) => {
      if (daysBetweenIsoAndToday(r.reportedDate) > 30) return false;
      if (diseaseFilter !== "all" && r.diseaseKey !== diseaseFilter) return false;
      if (severityFilter !== "all" && r.severity !== severityFilter) return false;
      if (focusRegionId === "gps" && userCoords) {
        return haversineDistanceKm(userCoords.lat, userCoords.lng, r.lat, r.lng) <= 95;
      }
      if (focusRegionId !== "all" && focusRegionId !== "gps") {
        const hub = CHILI_SENTRA_REGIONS.find((h) => h.id === focusRegionId);
        if (hub) {
          return (
            r.regionId === hub.id ||
            haversineDistanceKm(hub.lat, hub.lng, r.lat, r.lng) <= 65
          );
        }
      }
      return true;
    });
  }, [reports, diseaseFilter, severityFilter, focusRegionId, userCoords]);

  const earlyWarning = useMemo(
    () =>
      computeEarlyWarningAssessment({
        reports,
        focusRegionId,
        userCoords,
        weatherReport,
        language,
      }),
    [reports, focusRegionId, userCoords, weatherReport, language]
  );

  const diseaseBreakdown = useMemo(() => {
    const counts = new Map<
      PestDiseaseCategory,
      { count: number; totalHa: number; severeCount: number }
    >();
    for (const r of filteredReports) {
      const prev = counts.get(r.diseaseKey) || { count: 0, totalHa: 0, severeCount: 0 };
      counts.set(r.diseaseKey, {
        count: prev.count + 1,
        totalHa: prev.totalHa + r.affectedHectares,
        severeCount: prev.severeCount + (r.severity === "severe" ? 1 : 0),
      });
    }
    return Array.from(counts.entries())
      .map(([key, stats]) => ({
        key,
        ...stats,
        totalHa: Math.round(stats.totalHa * 10) / 10,
      }))
      .sort((a, b) => b.count - a.count || b.totalHa - a.totalHa);
  }, [filteredReports]);

  const handleSelectRegionFocus = (nextRegionId: string) => {
    setFocusRegionId(nextRegionId);
    setSelectedReportId(null);
    if (nextRegionId === "all") {
      setFocusCenter((prev) => ({
        lat: INDONESIA_OVERVIEW_CENTER.lat,
        lng: INDONESIA_OVERVIEW_CENTER.lng,
        zoom: INDONESIA_OVERVIEW_CENTER.zoom,
        nonce: prev.nonce + 1,
      }));
      return;
    }
    if (nextRegionId === "gps" && userCoords) {
      setFocusCenter((prev) => ({
        lat: userCoords.lat,
        lng: userCoords.lng,
        zoom: 11,
        nonce: prev.nonce + 1,
      }));
      return;
    }
    const hub = CHILI_SENTRA_REGIONS.find((h) => h.id === nextRegionId);
    if (hub) {
      setFocusCenter((prev) => ({
        lat: hub.lat,
        lng: hub.lng,
        zoom: hub.defaultZoom,
        nonce: prev.nonce + 1,
      }));
    }
  };

  const handleLocateMe = async () => {
    setGpsStatus(isEn ? "Detecting GPS..." : "Mendeteksi GPS...");
    try {
      const coords = await detectBrowserCoordinates();
      setUserCoords(coords);
      setFocusRegionId("gps");
      setFocusCenter((prev) => ({
        lat: coords.lat,
        lng: coords.lng,
        zoom: 11,
        nonce: prev.nonce + 1,
      }));
      setGpsStatus(
        isEn
          ? `GPS centered (${coords.lat.toFixed(3)}, ${coords.lng.toFixed(3)})`
          : `GPS aktif (${coords.lat.toFixed(3)}, ${coords.lng.toFixed(3)})`
      );
      if (showReportForm) {
        setPickedCoords(coords);
        setFormRegionId("custom");
      }
    } catch {
      setGpsStatus(
        isEn
          ? "GPS unavailable — select a chili production region instead."
          : "GPS tidak tersedia — pilih sentra cabai dari daftar wilayah."
      );
    }
  };

  const handleFocusFeedReport = (report: RegionalPestReport) => {
    setSelectedReportId(report.id);
    setFocusCenter((prev) => ({
      lat: report.lat,
      lng: report.lng,
      zoom: 12,
      nonce: prev.nonce + 1,
    }));
  };

  const handleMapPickLocation = (coords: { lat: number; lng: number }) => {
    setPickedCoords(coords);
    setPickLocationMode(false);
    setFormRegionId("custom");
  };

  const handleSubmitOutbreakReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmitReport) return;

    const hub = CHILI_SENTRA_REGIONS.find((h) => h.id === formRegionId);
    // Add slight deterministic offset if using hub center so markers do not stack identically
    const jitterLat = (Math.random() - 0.5) * 0.025;
    const jitterLng = (Math.random() - 0.5) * 0.025;

    const targetCoords = pickedCoords
      ? pickedCoords
      : hub
      ? {
          lat: Math.round((hub.lat + jitterLat) * 10000) / 10000,
          lng: Math.round((hub.lng + jitterLng) * 10000) / 10000,
        }
      : userCoords || { lat: -7.367, lng: 107.798 };

    const parsedHa = Math.max(0.1, Math.min(500, parseFloat(formHectares) || 0.5));
    const regionLabel = hub
      ? isEn
        ? hub.labelEn
        : hub.labelId
      : isEn
      ? `Custom Pin (${targetCoords.lat.toFixed(2)}, ${targetCoords.lng.toFixed(2)})`
      : `Titik Kebun (${targetCoords.lat.toFixed(2)}, ${targetCoords.lng.toFixed(2)})`;

    const newReport: RegionalPestReport = {
      id: `user-alert-${Date.now()}`,
      ownerUid: user?.uid,
      reporterLabel:
        reporterLabel.trim().slice(0, 80) ||
        (isEn ? "Local Chili Farmer" : "Petani Cabai Lokal"),
      regionId: hub ? hub.id : "custom",
      regionLabel,
      lat: targetCoords.lat,
      lng: targetCoords.lng,
      diseaseKey: formDiseaseKey,
      varietyId: formVarietyId,
      severity: formSeverity,
      affectedHectares: Math.round(parsedHa * 10) / 10,
      reportedDate: todayIsoDate(),
      verifiedByAgronomist:
        user?.role === "agronomist" || user?.role === "admin",
      notes:
        formNotes.trim().slice(0, 300) ||
        (isEn
          ? "Field observation submitted from farmer monitoring."
          : "Laporan pengamatan lapangan langsung dari petani."),
      isUserSubmitted: true,
    };

    onAddReport(newReport);
    setSelectedReportId(newReport.id);
    setFocusCenter((prev) => ({
      lat: newReport.lat,
      lng: newReport.lng,
      zoom: 12,
      nonce: prev.nonce + 1,
    }));
    setFormNotes("");
    setPickedCoords(null);
    setPickLocationMode(false);
    setShowReportForm(false);
    setSubmitBanner(
      isEn
        ? "Outbreak report added to regional map and early-warning radar."
        : "Laporan serangan berhasil ditambahkan ke peta dan sistem peringatan dini."
    );
  };

  const warningToneClasses =
    earlyWarning.tier === "critical"
      ? "border-red-200 bg-red-50/90 dark:border-red-900/60 dark:bg-red-950/35"
      : earlyWarning.tier === "elevated"
      ? "border-amber-200 bg-amber-50/90 dark:border-amber-900/60 dark:bg-amber-950/35"
      : "border-emerald-200 bg-emerald-50/80 dark:border-emerald-900/60 dark:bg-emerald-950/30";

  const warningHeadingTone =
    earlyWarning.tier === "critical"
      ? "text-red-900 dark:text-red-200"
      : earlyWarning.tier === "elevated"
      ? "text-amber-950 dark:text-amber-200"
      : "text-[#14532D] dark:text-emerald-200";

  const warningIconColor =
    earlyWarning.tier === "critical"
      ? "text-[#DC2626] dark:text-red-400"
      : earlyWarning.tier === "elevated"
      ? "text-[#D97706] dark:text-amber-400"
      : "text-[#15803D] dark:text-[#4ADE80]";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-[#576359] dark:text-[#98A69A]">
            {isEn
              ? "Regional Outbreak Early Warning System"
              : "Sistem Peringatan Dini Wabah Wilayah"}
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-[#141A15] dark:text-[#EDF2EE] sm:text-3xl">
            {isEn
              ? "Regional Chili Pest & Disease Alert Map"
              : "Peta Peringatan Dini Hama & Penyakit Cabai"}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[#465148] dark:text-[#B8C4BA]">
            {isEn
              ? "Monitor real-time field reports from nearby chili farmers, spot outbreak clusters before spores or vectors reach your block, and log new observations."
              : "Pantau laporan lapangan petani sekitar, deteksi klaster serangan patek atau kutu kebul lebih awal sebelum menular ke blok Anda, dan laporkan temuan baru."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleLocateMe}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D7DDD4] bg-white px-3.5 py-2 text-xs font-semibold text-[#141A15] transition-colors hover:border-[#15803D] hover:text-[#15803D] whitespace-nowrap dark:border-[#2E3C30] dark:bg-[#131914] dark:text-[#EDF2EE] dark:hover:border-[#4ADE80]"
          >
            <LocateFixed className="h-3.5 w-3.5 text-[#15803D] dark:text-[#4ADE80]" aria-hidden="true" />
            <span>{isEn ? "Near My GPS" : "Sekitar GPS Saya"}</span>
          </button>

          {canSubmitReport && (
            <button
              type="button"
              onClick={() => {
                setShowReportForm((v) => !v);
                setPickLocationMode(false);
                setSubmitBanner(null);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#15803D] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#166534] whitespace-nowrap dark:bg-[#149343] dark:hover:bg-[#137337]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isEn ? "Report Local Outbreak" : "Laporkan Serangan"}</span>
            </button>
          )}
        </div>
      </div>

      {gpsStatus && (
        <p className="text-xs font-medium text-[#465148] dark:text-[#B8C4BA]">
          {gpsStatus}
        </p>
      )}

      {submitBanner && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-[#14532D] dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {submitBanner}
          </span>
          <button
            type="button"
            onClick={() => setSubmitBanner(null)}
            className="text-xs font-semibold underline"
          >
            {isEn ? "Dismiss" : "Tutup"}
          </button>
        </div>
      )}

      {/* Early Warning Risk Assessment Panel */}
      <section
        aria-labelledby="early-warning-heading"
        className={`rounded-xl border p-5 transition-colors ${warningToneClasses}`}
      >
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="min-w-0 space-y-2.5 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2.5">
              {earlyWarning.tier === "critical" ? (
                <ShieldAlert className={`h-5 w-5 shrink-0 ${warningIconColor}`} aria-hidden="true" />
              ) : (
                <AlertTriangle className={`h-5 w-5 shrink-0 ${warningIconColor}`} aria-hidden="true" />
              )}
              <h2
                id="early-warning-heading"
                className={`font-display text-base font-bold sm:text-lg ${warningHeadingTone}`}
              >
                {earlyWarning.headline}
              </h2>
            </div>

            <p className="text-xs leading-relaxed text-[#2C362E] dark:text-[#D1DCD3] sm:text-sm">
              {earlyWarning.summary}
            </p>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs font-medium text-[#2C362E] dark:text-[#D1DCD3]">
              <span>
                <strong className="font-mono tabular-nums">
                  {earlyWarning.nearbyReportsCount}
                </strong>{" "}
                {isEn ? "reports (14d)" : "laporan (14 hari)"}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="font-mono tabular-nums">
                  {earlyWarning.severeReportsCount}
                </strong>{" "}
                {isEn ? "severe cases" : "kasus berat"}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <strong className="font-mono tabular-nums">
                  {earlyWarning.totalAffectedHa} ha
                </strong>{" "}
                {isEn ? "reported area" : "luas terdampak"}
              </span>
              {earlyWarning.weatherAmplified && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#B91C1C] dark:text-red-300">
                    <CloudRain className="h-3.5 w-3.5" aria-hidden="true" />
                    {isEn ? "Weather spread risk active" : "Cuaca memicu penularan"}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="min-w-0 flex flex-col justify-between gap-3 border-t border-black/10 pt-4 dark:border-white/10 lg:col-span-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-5">
            <div>
              <p className="text-xs font-bold text-[#141A15] dark:text-[#EDF2EE]">
                {isEn ? "Preventive Field Actions Now" : "Langkah Pencegahan Segera"}
              </p>
              <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-[#2C362E] dark:text-[#D1DCD3]">
                {earlyWarning.immediateActions.map((step, i) => (
                  <li key={i}>
                    <span className="font-mono font-bold">{i + 1}.</span> {step}
                  </li>
                ))}
              </ul>
            </div>

            {canOpenDoctor && onOpenDoctor && (
              <button
                type="button"
                onClick={onOpenDoctor}
                className="inline-flex min-h-[38px] max-w-full items-center gap-1.5 self-start rounded-lg bg-[#141A15] px-3.5 py-1.5 text-left text-xs font-semibold text-white transition-colors hover:bg-[#263228] dark:bg-[#D5DAD6] dark:text-[#141A15] dark:hover:bg-[#E6E6E6] sm:whitespace-nowrap"
              >
                <Stethoscope className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {isEn ? "Verify Leaves in Plant Doctor" : "Cek Foto Daun di Dokter Tanaman"}
                </span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Collapsible New Farmer Outbreak Report Form */}
      {showReportForm && (
        <section
          aria-labelledby="report-outbreak-heading"
          className="rounded-xl border border-[#D7DDD4] bg-white p-5 shadow-sm dark:border-[#263228] dark:bg-[#151C16]"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECEFE9] pb-3 dark:border-[#222D24]">
            <div>
              <h2
                id="report-outbreak-heading"
                className="font-display text-base font-bold text-[#141A15] dark:text-[#EDF2EE]"
              >
                {isEn
                  ? "Submit Regional Pest / Disease Observation"
                  : "Kirim Laporan Serangan Hama / Penyakit Wilayah"}
              </h2>
              <p className="text-xs text-[#576359] dark:text-[#98A69A]">
                {isEn
                  ? "Shared reports alert neighboring farmers on the regional outbreak map."
                  : "Laporan yang dikirim langsung muncul di peta sebagai peringatan dini petani sekitar."}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setPickLocationMode((v) => !v);
              }}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                pickLocationMode
                  ? "border-[#15803D] bg-[#F0FDF4] text-[#15803D] dark:border-[#4ADE80] dark:bg-[#0C1D16] dark:text-[#4ADE80]"
                  : "border-[#D7DDD4] bg-[#F8F9F7] text-[#141A15] hover:border-[#15803D] dark:border-[#2E3C30] dark:bg-[#0E120E] dark:text-[#EDF2EE]"
              }`}
            >
              <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {pickLocationMode
                  ? isEn
                    ? "Click on map below..."
                    : "Klik lokasi di peta..."
                  : isEn
                  ? "Pick Exact Pin on Map"
                  : "Pilih Titik di Peta"}
              </span>
            </button>
          </div>

          <form
            onSubmit={handleSubmitOutbreakReport}
            className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            <div>
              <label
                htmlFor="alert-reporter-label"
                className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
              >
                {isEn ? "Farmer / Group Name (Public)" : "Nama Petani / Kelompok Tani"}
              </label>
              <input
                id="alert-reporter-label"
                type="text"
                required
                value={reporterLabel}
                onChange={(e) => setReporterLabel(e.target.value)}
                placeholder={isEn ? "e.g. Poktan Maju Bersama" : "Misal: Poktan Maju Bersama"}
                className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 text-sm text-[#141A15] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
              />
            </div>

            <div>
              <label
                htmlFor="alert-region-select"
                className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
              >
                {isEn ? "Production District / Coordinates" : "Wilayah Sentra / Koordinat"}
              </label>
              <select
                id="alert-region-select"
                value={formRegionId}
                onChange={(e) => {
                  setFormRegionId(e.target.value);
                  if (e.target.value !== "custom") {
                    setPickedCoords(null);
                  }
                }}
                className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 text-sm text-[#141A15] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
              >
                {CHILI_SENTRA_REGIONS.map((hub) => (
                  <option key={hub.id} value={hub.id}>
                    {isEn ? hub.labelEn : hub.labelId}
                  </option>
                ))}
                <option value="custom">
                  {pickedCoords
                    ? `${isEn ? "Pinned" : "Titik Dipilih"} (${pickedCoords.lat.toFixed(3)}, ${pickedCoords.lng.toFixed(3)})`
                    : isEn
                    ? "Custom Map / GPS Pin"
                    : "Titik Peta / GPS Kustom"}
                </option>
              </select>
            </div>

            <div>
              <label
                htmlFor="alert-disease-select"
                className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
              >
                {isEn ? "Observed Pest / Disease" : "Jenis Penyakit / Hama"}
              </label>
              <select
                id="alert-disease-select"
                value={formDiseaseKey}
                onChange={(e) => setFormDiseaseKey(e.target.value as PestDiseaseCategory)}
                className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 text-sm text-[#141A15] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
              >
                {Object.values(PEST_DISEASE_META).map((meta) => (
                  <option key={meta.key} value={meta.key}>
                    {isEn ? meta.labelEn : meta.labelId}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="alert-severity-select"
                className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
              >
                {isEn ? "Outbreak Severity" : "Tingkat Keparahan"}
              </label>
              <select
                id="alert-severity-select"
                value={formSeverity}
                onChange={(e) => setFormSeverity(e.target.value as OutbreakSeverity)}
                className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 text-sm text-[#141A15] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
              >
                <option value="low">{isEn ? "Low (Early Spots / <10%)" : "Ringan (Awal Gejala / <10%)"}</option>
                <option value="moderate">{isEn ? "Moderate (Spreading / 10–35%)" : "Sedang (Menyebar / 10–35%)"}</option>
                <option value="severe">{isEn ? "Severe (Outbreak / >35%)" : "Berat (Wabah Aktif / >35%)"}</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="alert-variety-select"
                  className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
                >
                  {isEn ? "Chili Variety" : "Varietas Cabai"}
                </label>
                <select
                  id="alert-variety-select"
                  value={formVarietyId}
                  onChange={(e) => setFormVarietyId(e.target.value as ChiliVarietyId)}
                  className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-2.5 text-sm text-[#141A15] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
                >
                  <option value="cmk">CMK</option>
                  <option value="crm">CRM</option>
                  <option value="cmb">CMB</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="alert-hectares-input"
                  className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
                >
                  {isEn ? "Area (ha)" : "Luas (ha)"}
                </label>
                <input
                  id="alert-hectares-input"
                  type="number"
                  step="0.1"
                  min="0.1"
                  max="500"
                  required
                  value={formHectares}
                  onChange={(e) => setFormHectares(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 font-mono text-sm tabular-nums text-[#141A15] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="alert-notes-input"
                className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
              >
                {isEn ? "Field Symptoms & Weather Notes" : "Catatan Gejala & Cuaca Kebun"}
              </label>
              <input
                id="alert-notes-input"
                type="text"
                maxLength={250}
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
                placeholder={
                  isEn
                    ? "e.g. Pod rot appearing after rain on 50-DAT rows"
                    : "Misal: Bercak patek muncul setelah hujan di blok 50 HST"
                }
                className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 text-sm text-[#141A15] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2 lg:col-span-3">
              <span className="text-xs text-[#576359] dark:text-[#98A69A]">
                {pickedCoords
                  ? isEn
                    ? `Pin coordinates ready: ${pickedCoords.lat.toFixed(4)}, ${pickedCoords.lng.toFixed(4)}`
                    : `Koordinat pin siap: ${pickedCoords.lat.toFixed(4)}, ${pickedCoords.lng.toFixed(4)}`
                  : isEn
                  ? "Will place marker within selected production district (or click 'Pick Exact Pin on Map')."
                  : "Titik akan ditempatkan di wilayah terpilih (atau klik 'Pilih Titik di Peta')."}
              </span>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowReportForm(false);
                    setPickLocationMode(false);
                  }}
                  className="min-h-[38px] rounded-lg border border-[#D7DDD4] px-4 py-1.5 text-xs font-semibold text-[#465148] hover:bg-[#F8F9F7] dark:border-[#2E3C30] dark:text-[#B8C4BA] dark:hover:bg-[#182019]"
                >
                  {isEn ? "Cancel" : "Batal"}
                </button>
                <button
                  type="submit"
                  className="min-h-[38px] rounded-lg bg-[#15803D] px-5 py-1.5 text-xs font-semibold text-white hover:bg-[#166534] dark:bg-[#149343]"
                >
                  {isEn ? "Publish Alert Pin" : "Terbitkan Laporan Peta"}
                </button>
              </div>
            </div>
          </form>
        </section>
      )}

      {/* Filter Bar */}
      <section
        aria-label={isEn ? "Map filters" : "Filter peta peringatan"}
        className="grid grid-cols-1 gap-3 rounded-xl border border-[#E2E6DF] bg-white p-4 dark:border-[#263228] dark:bg-[#151C16] sm:grid-cols-2 lg:grid-cols-4"
      >
        <div>
          <label
            htmlFor="filter-region"
            className="block text-[11px] font-semibold uppercase tracking-wide text-[#576359] dark:text-[#98A69A]"
          >
            {isEn ? "Region Focus" : "Fokus Wilayah"}
          </label>
          <select
            id="filter-region"
            value={focusRegionId}
            onChange={(e) => handleSelectRegionFocus(e.target.value)}
            className="mt-1 min-h-[38px] w-full rounded-lg border border-[#D7DDD4] bg-[#F8F9F7] px-3 text-xs font-medium text-[#141A15] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
          >
            <option value="all">
              {isEn ? "All Indonesia Regions" : "Seluruh Sentra Indonesia"}
            </option>
            {userCoords && (
              <option value="gps">
                {isEn ? "Near My GPS (95 km)" : "Sekitar GPS Saya (95 km)"}
              </option>
            )}
            {CHILI_SENTRA_REGIONS.map((hub) => (
              <option key={hub.id} value={hub.id}>
                {isEn ? hub.labelEn : hub.labelId}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="filter-disease"
            className="block text-[11px] font-semibold uppercase tracking-wide text-[#576359] dark:text-[#98A69A]"
          >
            {isEn ? "Disease / Pest" : "Penyakit / Hama"}
          </label>
          <select
            id="filter-disease"
            value={diseaseFilter}
            onChange={(e) =>
              setDiseaseFilter(e.target.value as PestDiseaseCategory | "all")
            }
            className="mt-1 min-h-[38px] w-full rounded-lg border border-[#D7DDD4] bg-[#F8F9F7] px-3 text-xs font-medium text-[#141A15] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
          >
            <option value="all">
              {isEn ? "All Diseases & Pests" : "Semua Penyakit & Hama"}
            </option>
            {Object.values(PEST_DISEASE_META).map((meta) => (
              <option key={meta.key} value={meta.key}>
                {isEn ? meta.labelEn : meta.labelId}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="filter-severity"
            className="block text-[11px] font-semibold uppercase tracking-wide text-[#576359] dark:text-[#98A69A]"
          >
            {isEn ? "Severity Level" : "Tingkat Serangan"}
          </label>
          <select
            id="filter-severity"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as OutbreakSeverity | "all")}
            className="mt-1 min-h-[38px] w-full rounded-lg border border-[#D7DDD4] bg-[#F8F9F7] px-3 text-xs font-medium text-[#141A15] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
          >
            <option value="all">{isEn ? "All Severities" : "Semua Keparahan"}</option>
            <option value="severe">{isEn ? "Severe Only" : "Berat Saja"}</option>
            <option value="moderate">{isEn ? "Moderate" : "Sedang"}</option>
            <option value="low">{isEn ? "Low / Early" : "Ringan / Awal"}</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="filter-timeframe"
            className="block text-[11px] font-semibold uppercase tracking-wide text-[#576359] dark:text-[#98A69A]"
          >
            {isEn ? "Timeframe" : "Rentang Waktu"}
          </label>
          <select
            id="filter-timeframe"
            value={timeframeDays}
            onChange={(e) => setTimeframeDays(Number(e.target.value) as TimeframeDays)}
            className="mt-1 min-h-[38px] w-full rounded-lg border border-[#D7DDD4] bg-[#F8F9F7] px-3 text-xs font-medium text-[#141A15] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
          >
            <option value={7}>{isEn ? "Last 7 Days" : "7 Hari Terakhir"}</option>
            <option value={14}>{isEn ? "Last 14 Days" : "14 Hari Terakhir"}</option>
            <option value={30}>{isEn ? "Last 30 Days" : "30 Hari Terakhir"}</option>
          </select>
        </div>
      </section>

      {/* Main 12-Column Map & Regional Feed Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Map + Legend */}
        <div className="min-w-0 space-y-3 lg:col-span-8">
          <PestAlertMap
            language={language}
            theme={theme}
            isOffline={isOffline}
            mapsApiKey={mapsApiKey}
            reports={filteredReports}
            clusters={outbreakClusters}
            selectedReportId={selectedReportId}
            onSelectReport={setSelectedReportId}
            focusCenter={focusCenter}
            userCoords={userCoords}
            pickLocationMode={pickLocationMode}
            pickedCoords={pickedCoords}
            onMapPickLocation={handleMapPickLocation}
          />

          {/* Compact Disease & Outbreak Zone Legend */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E6DF] bg-white px-4 py-3 text-xs dark:border-[#263228] dark:bg-[#151C16]">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {Object.values(PEST_DISEASE_META).map((meta) => (
                <button
                  key={meta.key}
                  type="button"
                  onClick={() =>
                    setDiseaseFilter((curr) => (curr === meta.key ? "all" : meta.key))
                  }
                  className={`inline-flex items-center gap-1.5 text-xs transition-opacity ${
                    diseaseFilter !== "all" && diseaseFilter !== meta.key
                      ? "opacity-45"
                      : "opacity-100"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 shrink-0 rounded-xs"
                    style={{ backgroundColor: meta.pinBg }}
                  />
                  <span className="font-medium text-[#141A15] dark:text-[#EDF2EE]">
                    {isEn ? meta.labelEn : meta.labelId}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3 text-[11px] text-[#576359] dark:text-[#98A69A]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full border border-[#DC2626] bg-[#DC2626]/20" />
                {isEn ? "Critical zone" : "Zona kritis"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full border border-[#D97706] bg-[#D97706]/20" />
                {isEn ? "Watch zone" : "Zona waspada"}
              </span>
            </div>
          </div>
        </div>

        {/* Right Sidebar: Disease Breakdown + Farmer Reports Feed */}
        <aside className="min-w-0 space-y-5 lg:col-span-4">
          {/* Active Disease Breakdown */}
          <section className="rounded-xl border border-[#E2E6DF] bg-white p-4 dark:border-[#263228] dark:bg-[#151C16]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-[#141A15] dark:text-[#EDF2EE]">
                {isEn ? "Active Outbreak Breakdown" : "Sebaran Penyakit Aktif"}
              </h2>
              <span className="font-mono text-xs tabular-nums text-[#576359] dark:text-[#98A69A]">
                {filteredReports.length} {isEn ? "reports" : "laporan"}
              </span>
            </div>

            {diseaseBreakdown.length === 0 ? (
              <p className="mt-3 text-xs text-[#576359] dark:text-[#98A69A]">
                {isEn
                  ? "No reports match current filters."
                  : "Tidak ada laporan pada filter saat ini."}
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                {diseaseBreakdown.map((row) => {
                  const meta = PEST_DISEASE_META[row.key];
                  const pct = Math.round(
                    (row.count / Math.max(1, filteredReports.length)) * 100
                  );
                  return (
                    <div key={row.key} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-[#141A15] dark:text-[#EDF2EE]">
                          {isEn ? meta.labelEn : meta.labelId}
                        </span>
                        <span className="font-mono text-[11px] tabular-nums text-[#576359] dark:text-[#98A69A]">
                          {row.count} · {row.totalHa} ha
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#ECEFE9] dark:bg-[#222D24]">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${Math.max(8, pct)}%`,
                            backgroundColor: meta.pinBg,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Clickable Farmer Reports Feed */}
          <section className="rounded-xl border border-[#E2E6DF] bg-white p-4 dark:border-[#263228] dark:bg-[#151C16]">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-[#141A15] dark:text-[#EDF2EE]">
                {isEn ? "Farmer Field Feed" : "Laporan Lapangan Petani"}
              </h2>
              <span className="text-[11px] text-[#576359] dark:text-[#98A69A]">
                {isEn ? "Click to focus pin" : "Klik untuk fokus peta"}
              </span>
            </div>

            <div className="max-h-[340px] space-y-2.5 overflow-y-auto pr-1">
              {filteredReports.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#576359] dark:text-[#98A69A]">
                  {isEn
                    ? "Try expanding the timeframe or switching region."
                    : "Perluas rentang hari atau pilih sentra wilayah lain."}
                </p>
              ) : (
                filteredReports.map((report) => {
                  const meta = PEST_DISEASE_META[report.diseaseKey];
                  const isSelected = selectedReportId === report.id;
                  const daysAgo = daysBetweenIsoAndToday(report.reportedDate);
                  const canDeleteThis = Boolean(
                    report.isUserSubmitted &&
                      (canDeleteAnyAlert ||
                        (canDeleteOwnAlert &&
                          (!report.ownerUid || report.ownerUid === user?.uid)))
                  );

                  return (
                    <div
                      key={report.id}
                      onClick={() => handleFocusFeedReport(report)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handleFocusFeedReport(report);
                        }
                      }}
                      className={`w-full cursor-pointer rounded-lg border p-3 text-left transition-colors ${
                        isSelected
                          ? "border-[#15803D] bg-[#F0FDF4]/80 dark:border-[#4ADE80] dark:bg-emerald-950/30"
                          : "border-[#ECEFE9] bg-[#F8F9F7] hover:border-[#CBD5C9] dark:border-[#222D24] dark:bg-[#0F1410] dark:hover:border-[#344437]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            aria-hidden="true"
                            className="h-2.5 w-2.5 shrink-0 rounded-xs"
                            style={{ backgroundColor: meta.pinBg }}
                          />
                          <span className="text-xs font-bold text-[#141A15] dark:text-[#EDF2EE]">
                            {isEn ? meta.labelEn : meta.labelId}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`text-[11px] font-bold ${
                              report.severity === "severe"
                                ? "text-[#DC2626] dark:text-red-400"
                                : report.severity === "moderate"
                                ? "text-[#D97706] dark:text-amber-400"
                                : "text-[#15803D] dark:text-[#4ADE80]"
                            }`}
                          >
                            {report.severity === "severe"
                              ? isEn
                                ? "Severe"
                                : "Berat"
                              : report.severity === "moderate"
                              ? isEn
                                ? "Moderate"
                                : "Sedang"
                              : isEn
                              ? "Low"
                              : "Ringan"}
                          </span>

                          {canVerifyReport && onToggleVerifyReport && (
                            <button
                              type="button"
                              onClick={(ev) => {
                                ev.stopPropagation();
                                onToggleVerifyReport(report.id, !report.verifiedByAgronomist);
                              }}
                              title={
                                report.verifiedByAgronomist
                                  ? isEn
                                    ? "Unverify outbreak report"
                                    : "Batalkan verifikasi laporan"
                                  : isEn
                                  ? "Verify outbreak report as Agronomist/Admin"
                                  : "Verifikasi laporan wabah sebagai Agronomis/Admin"
                              }
                              aria-label={
                                report.verifiedByAgronomist
                                  ? isEn
                                    ? "Verified outbreak report"
                                    : "Laporan terverifikasi"
                                  : isEn
                                  ? "Verify outbreak report"
                                  : "Verifikasi laporan wabah"
                              }
                              className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold transition-colors ${
                                report.verifiedByAgronomist
                                  ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D] dark:border-emerald-800/60 dark:bg-[#0C1D16] dark:text-[#4ADE80]"
                                  : "border-[#D7DDD4] bg-white text-[#465148] hover:border-[#15803D] hover:text-[#15803D] dark:border-[#2E3C30] dark:bg-[#131914] dark:text-[#B8C4BA] dark:hover:border-[#4ADE80]"
                              }`}
                            >
                              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                              <span>
                                {report.verifiedByAgronomist
                                  ? isEn
                                    ? "Verified"
                                    : "Terverifikasi"
                                  : isEn
                                  ? "Verify"
                                  : "Verifikasi"}
                              </span>
                            </button>
                          )}

                          {canDeleteThis && (
                            <button
                              type="button"
                              onClick={(ev) => {
                                ev.stopPropagation();
                                onDeleteReport(report.id);
                                if (selectedReportId === report.id) {
                                  setSelectedReportId(null);
                                }
                              }}
                              aria-label={isEn ? "Delete report" : "Hapus laporan"}
                              className="rounded p-1 text-[#576359] hover:bg-red-50 hover:text-[#DC2626] dark:text-[#98A69A] dark:hover:bg-[#3B0A0A]/50"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>

                      <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[11px] text-[#576359] dark:text-[#98A69A]">
                        <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span className="font-medium text-[#334036] dark:text-[#B8C4BA]">
                          {report.regionLabel}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{report.reporterLabel}</span>
                      </p>

                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#465148] dark:text-[#B8C4BA]">
                        {report.notes}
                      </p>

                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#576359] dark:text-[#98A69A]">
                        <span className="font-mono tabular-nums">
                          {getVarietyShortLabel(report.varietyId)} · {report.affectedHectares} ha
                        </span>
                        <span>
                          {daysAgo === 0
                            ? isEn
                              ? "Today"
                              : "Hari ini"
                            : isEn
                            ? `${daysAgo}d ago`
                            : `${daysAgo} hari lalu`}
                          {report.verifiedByAgronomist
                            ? isEn
                              ? " · Verified"
                              : " · Terverifikasi"
                            : ""}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </aside>
      </div>

      {/* 30-Day Outbreak Frequency Recharts Visualization */}
      <PestTrendChartCard
        language={language}
        theme={theme}
        reports={trendScopedReports}
        scopeLabel={earlyWarning.scopeLabel}
      />
    </div>
  );
}
