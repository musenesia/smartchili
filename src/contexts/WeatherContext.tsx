import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo,
} from "react";
import { useAppConfig } from "./AppConfigContext";
import {
  detectBrowserCoordinates,
  fetchLocalWeatherReport,
  loadCachedWeatherSession,
  REGIONAL_CHILI_HUBS,
} from "../services/weatherService";
import { loadSelectedHubId, saveSelectedHubId } from "../services/localStore";
import type { AppLanguage, LocalWeatherReport } from "../types";

export interface WeatherContextValue {
  weatherReport: LocalWeatherReport | null;
  weatherLoading: boolean;
  weatherError: string | null;
  weatherCoords: {
    lat: number;
    lng: number;
    labelOverride?: string;
  } | null;
  locationSource: "gps" | "hub" | "none";
  selectedHubId: string;
  setSelectedHubId: (id: string) => void;
  requestGpsWeather: () => Promise<void>;
  selectWeatherHub: (hubId: string) => void;
  refreshWeather: () => void;
}

const WeatherContext = createContext<WeatherContextValue | null>(null);

export function WeatherProvider({ children }: { children: React.ReactNode }) {
  const { language, effectiveOffline } = useAppConfig();

  const [weatherReport, setWeatherReport] = useState<LocalWeatherReport | null>(
    () => loadCachedWeatherSession()
  );
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [weatherCoords, setWeatherCoords] = useState<{
    lat: number;
    lng: number;
    labelOverride?: string;
  } | null>(null);
  const [locationSource, setLocationSource] = useState<"gps" | "hub" | "none">(
    () => (loadSelectedHubId() ? "hub" : "none")
  );
  const [selectedHubId, setSelectedHubIdState] = useState<string>(() =>
    loadSelectedHubId()
  );

  const setSelectedHubId = useCallback((hubId: string) => {
    setSelectedHubIdState(hubId);
    saveSelectedHubId(hubId);
  }, []);

  const loadWeatherForCoords = useCallback(
    async (
      lat: number,
      lng: number,
      lang: AppLanguage,
      labelOverride?: string
    ) => {
      setWeatherLoading(true);
      setWeatherError(null);
      try {
        const nextReport = await fetchLocalWeatherReport({
          lat,
          lng,
          language: lang,
          locationLabelOverride: labelOverride,
        });
        setWeatherReport(nextReport);
      } catch (err) {
        setWeatherError(
          err instanceof Error
            ? err.message
            : lang === "en"
            ? "Unable to fetch local weather forecast."
            : "Tidak dapat memuat prakiraan cuaca lokal."
        );
      } finally {
        setWeatherLoading(false);
      }
    },
    []
  );

  // Attempt automatic geolocation on initial mount when online; fall back to saved regional hub
  useEffect(() => {
    if (effectiveOffline) return;
    let cancelled = false;
    detectBrowserCoordinates()
      .then((coords) => {
        if (cancelled) return;
        setWeatherCoords({ lat: coords.lat, lng: coords.lng });
        setLocationSource("gps");
        setSelectedHubIdState("");
        loadWeatherForCoords(coords.lat, coords.lng, language);
      })
      .catch(() => {
        if (cancelled || !selectedHubId) return;
        const savedHub = REGIONAL_CHILI_HUBS.find((h) => h.id === selectedHubId);
        if (savedHub) {
          const labelOverride =
            language === "en" ? savedHub.labelEn : savedHub.labelId;
          setLocationSource("hub");
          setWeatherCoords({
            lat: savedHub.lat,
            lng: savedHub.lng,
            labelOverride,
          });
        }
      });
    return () => {
      cancelled = true;
    };
    // Run only once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-fetch weather when language changes if coordinates are already selected and online
  useEffect(() => {
    if (!weatherCoords || effectiveOffline) return;
    const hub = selectedHubId
      ? REGIONAL_CHILI_HUBS.find((h) => h.id === selectedHubId)
      : undefined;
    const labelOverride = hub
      ? language === "en"
        ? hub.labelEn
        : hub.labelId
      : weatherCoords.labelOverride;
    loadWeatherForCoords(
      weatherCoords.lat,
      weatherCoords.lng,
      language,
      labelOverride
    );
  }, [language, weatherCoords, selectedHubId, effectiveOffline, loadWeatherForCoords]);

  const requestGpsWeather = useCallback(async () => {
    if (effectiveOffline) return;
    setWeatherLoading(true);
    setWeatherError(null);
    try {
      const coords = await detectBrowserCoordinates();
      setLocationSource("gps");
      setSelectedHubIdState("");
      setWeatherCoords({ lat: coords.lat, lng: coords.lng });
    } catch (err) {
      setWeatherLoading(false);
      const code = err instanceof Error ? err.message : "unavailable";
      if (code === "denied") {
        setWeatherError(
          language === "en"
            ? "Location permission was denied. Allow browser location or select a chili region."
            : "Izin lokasi ditolak. Aktifkan izin lokasi peramban atau pilih wilayah cabai."
        );
      } else if (code === "timeout") {
        setWeatherError(
          language === "en"
            ? "Location lookup timed out. Please retry or select a region."
            : "Waktu deteksi lokasi habis. Coba lagi atau pilih wilayah."
        );
      } else {
        setWeatherError(
          language === "en"
            ? "Device GPS is unavailable here. Choose a chili region from the list."
            : "GPS perangkat tidak tersedia di sini. Pilih wilayah cabai dari daftar."
        );
      }
    }
  }, [effectiveOffline, language]);

  const selectWeatherHub = useCallback(
    (hubId: string) => {
      const hub = REGIONAL_CHILI_HUBS.find((h) => h.id === hubId);
      if (!hub) return;
      setSelectedHubIdState(hub.id);
      saveSelectedHubId(hub.id);
      setLocationSource("hub");
      if (effectiveOffline) return;
      const labelOverride = language === "en" ? hub.labelEn : hub.labelId;
      setWeatherCoords({ lat: hub.lat, lng: hub.lng, labelOverride });
    },
    [effectiveOffline, language]
  );

  const refreshWeather = useCallback(() => {
    if (!weatherCoords || effectiveOffline) return;
    const hub = selectedHubId
      ? REGIONAL_CHILI_HUBS.find((h) => h.id === selectedHubId)
      : undefined;
    const labelOverride = hub
      ? language === "en"
        ? hub.labelEn
        : hub.labelId
      : weatherCoords.labelOverride;
    loadWeatherForCoords(
      weatherCoords.lat,
      weatherCoords.lng,
      language,
      labelOverride
    );
  }, [weatherCoords, effectiveOffline, selectedHubId, language, loadWeatherForCoords]);

  const value = useMemo<WeatherContextValue>(
    () => ({
      weatherReport,
      weatherLoading,
      weatherError,
      weatherCoords,
      locationSource,
      selectedHubId,
      setSelectedHubId,
      requestGpsWeather,
      selectWeatherHub,
      refreshWeather,
    }),
    [
      weatherReport,
      weatherLoading,
      weatherError,
      weatherCoords,
      locationSource,
      selectedHubId,
      setSelectedHubId,
      requestGpsWeather,
      selectWeatherHub,
      refreshWeather,
    ]
  );

  return (
    <WeatherContext.Provider value={value}>{children}</WeatherContext.Provider>
  );
}

export function useWeather(): WeatherContextValue {
  const ctx = useContext(WeatherContext);
  if (!ctx) {
    throw new Error("useWeather must be used within WeatherProvider");
  }
  return ctx;
}

