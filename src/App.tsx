import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Loader2, Lock, UserCheck } from "lucide-react";
import { AuthGateCard } from "./components/AuthGateCard";
import { LandingView } from "./components/LandingView";
import { PestAlertView } from "./components/PestAlertView";
import { PilotImpactView } from "./components/PilotImpactView";
import { PlantDoctorView } from "./components/PlantDoctorView";
import { PlantingRecordsView } from "./components/PlantingRecordsView";
import { PriceAdvisorView } from "./components/PriceAdvisorView";
import { ReminderStrip } from "./components/ReminderStrip";
import { SettingsView } from "./components/SettingsView";
import { TopBar } from "./components/TopBar";
import { WeatherAlertBanner } from "./components/WeatherAlertBanner";
import { WorkspaceToolbar } from "./components/WorkspaceToolbar";
import { useAuth } from "./contexts/AuthContext";
import { CHILI_VARIETIES } from "./data/chiliData";
import { detectDeviceCapability } from "./services/hybridAi";
import {
  computeRecurringFertilizerPrompts,
  dispatchRecurringBrowserNotification,
  getFertilizerPresetForMilestone,
} from "./services/fertilizerNotifications";
import {
  appendInferenceLog,
  clearPlantingAndYieldData,
  clearScanAndMarketHistory,
  deleteFertilizerApplication,
  deleteFertilizersByRecordId,
  deleteHarvestLog,
  deleteHarvestLogsByRecordId,
  deletePestReport,
  deletePlantingRecord,
  ensureInitialDemoPlantingSeed,
  ensureInitialPestReportsSeed,
  loadBenchmarkRows,
  loadFertilizerApplications,
  loadHarvestLogs,
  loadInferenceLogs,
  loadLanguage,
  loadMarketQaHistory,
  loadNotifOptIn,
  loadPestReports,
  loadPilotFeedback,
  loadPlantingRecords,
  loadRecurringNotifSettings,
  loadScanHistory,
  loadSelectedHubId,
  loadSimulateOffline,
  loadThemeMode,
  mergeDemoPlantingDataset,
  restoreDefaultPestReports,
  saveBenchmarkRows,
  saveFertilizerApplication,
  saveHarvestLog,
  saveLanguage,
  saveMarketQaItem,
  saveNotifOptIn,
  savePestReport,
  savePilotFeedback,
  savePlantingRecord,
  saveRecurringNotifSettings,
  saveScanRecord,
  saveSelectedHubId,
  saveSimulateOffline,
  saveThemeMode,
  toggleVerifyPestReport,
  updatePlantingRecord,
  updateScanRecord,
} from "./services/localStore";
import {
  createFertilizerAppInFirestore,
  createPlantingRecordInFirestore,
  deleteFertilizerAppInFirestore,
  deletePlantingRecordInFirestore,
  subscribeUserFertilizerApplications,
  subscribeUserPlantingRecords,
  updatePlantingRecordInFirestore,
} from "./services/firestoreSync";
import {
  createPestReportInFirestore,
  deletePestReportInFirestore,
  subscribeCommunityPestReports,
  verifyPestReportInFirestore,
} from "./services/pestAlertSync";
import {
  canAccessTab,
  getDefaultTabForUser,
  getRoleLabel,
  hasPermission,
} from "./services/rbac";
import {
  computeRemindersForRecords,
  formatDueLabel,
  formatLocalIsoDate,
  sendBrowserReminderNotification,
} from "./services/plantingSchedule";
import {
  clearBlockQueryParams,
  parseUrlDeepLink,
} from "./services/qrCodeHelpers";
import {
  detectBrowserCoordinates,
  fetchLocalWeatherReport,
  loadCachedWeatherSession,
  REGIONAL_CHILI_HUBS,
} from "./services/weatherService";
import type {
  AppLanguage,
  AppTab,
  BenchmarkRunRow,
  ChiliVarietyId,
  FertilizerApplication,
  FertilizerPrefillDraft,
  HarvestLogEntry,
  InferenceLogEntry,
  LocalWeatherReport,
  MarketQaItem,
  PilotFeedbackEntry,
  PlantingRecord,
  PlantScanRecord,
  RecurringFertilizerPrompt,
  RecurringNotificationSettings,
  RegionalPestReport,
  ThemeMode,
} from "./types";

export default function App() {
  const [initialDeepLink] = useState(() => parseUrlDeepLink());
  const [activeTab, setActiveTab] = useState<AppTab>(
    () => initialDeepLink.initialTab ?? "landing"
  );
  const [focusedBlockId, setFocusedBlockId] = useState<string | null>(
    () => initialDeepLink.blockId
  );
  const [scannedFallbackRecord, setScannedFallbackRecord] =
    useState<PlantingRecord | null>(() => initialDeepLink.fallbackRecord);
  const [language, setLanguage] = useState<AppLanguage>(() => loadLanguage());
  const [theme, setTheme] = useState<ThemeMode>(() => loadThemeMode());
  const [browserOnline, setBrowserOnline] = useState<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [simulateOffline, setSimulateOffline] = useState<boolean>(() =>
    loadSimulateOffline()
  );
  const [nanoStatusLabel, setNanoStatusLabel] = useState<string>(() =>
    loadLanguage() === "en"
      ? "Checking on-device AI capability..."
      : "Memeriksa kemampuan AI perangkat..."
  );

  const [scanHistory, setScanHistory] = useState<PlantScanRecord[]>(() =>
    loadScanHistory()
  );
  const [qaHistory, setQaHistory] = useState<MarketQaItem[]>(() =>
    loadMarketQaHistory()
  );
  const [inferenceLogs, setInferenceLogs] = useState<InferenceLogEntry[]>(() =>
    loadInferenceLogs()
  );
  const [benchmarkRows, setBenchmarkRows] = useState<BenchmarkRunRow[]>(() =>
    loadBenchmarkRows()
  );
  const [pilotFeedback, setPilotFeedback] = useState<PilotFeedbackEntry[]>(() =>
    loadPilotFeedback()
  );
  const [plantingRecords, setPlantingRecords] = useState<PlantingRecord[]>(() => {
    ensureInitialDemoPlantingSeed();
    return loadPlantingRecords();
  });
  const [fertilizerApps, setFertilizerApps] = useState<FertilizerApplication[]>(() => {
    ensureInitialDemoPlantingSeed();
    return loadFertilizerApplications();
  });
  const [harvestLogs, setHarvestLogs] = useState<HarvestLogEntry[]>(() => {
    ensureInitialDemoPlantingSeed();
    return loadHarvestLogs();
  });
  const { user, authLoading, isBootstrappedAdmin, can } = useAuth();
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [cloudPlantingRecords, setCloudPlantingRecords] = useState<PlantingRecord[]>([]);
  const [cloudFertilizerApps, setCloudFertilizerApps] = useState<FertilizerApplication[]>([]);
  const [pestReports, setPestReports] = useState<RegionalPestReport[]>(() => {
    ensureInitialPestReportsSeed();
    return loadPestReports();
  });
  const [cloudPestReports, setCloudPestReports] = useState<RegionalPestReport[]>([]);
  const [notifOptIn, setNotifOptIn] = useState<boolean>(() => loadNotifOptIn());
  const [recurringNotifSettings, setRecurringNotifSettings] =
    useState<RecurringNotificationSettings>(() => loadRecurringNotifSettings());
  const [fertilizerPrefillDraft, setFertilizerPrefillDraft] =
    useState<FertilizerPrefillDraft | null>(null);
  const [notifTickMs, setNotifTickMs] = useState<number>(() => Date.now());

  // Weather & Google Maps Platform quota state
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);
  const [weatherReport, setWeatherReport] = useState<LocalWeatherReport | null>(() =>
    loadCachedWeatherSession()
  );
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [weatherCoords, setWeatherCoords] = useState<{
    lat: number;
    lng: number;
    labelOverride?: string;
  } | null>(null);
  const [locationSource, setLocationSource] = useState<"gps" | "hub" | "none">(() =>
    loadSelectedHubId() ? "hub" : "none"
  );
  const [selectedHubId, setSelectedHubId] = useState<string>(() =>
    loadSelectedHubId()
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const notifiedKeysRef = useRef<Set<string>>(new Set());
  const wasSignedInRef = useRef<boolean>(Boolean(user));

  useEffect(() => {
    const isNowSignedIn = Boolean(user);
    if (!wasSignedInRef.current && isNowSignedIn && showAuthModal) {
      setShowAuthModal(false);
    }
    wasSignedInRef.current = isNowSignedIn;
  }, [user, showAuthModal]);

  const effectiveOffline = !browserOnline || simulateOffline;

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.style.colorScheme = theme;
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = language;
    let active = true;
    detectDeviceCapability(language).then((info) => {
      if (active) setNanoStatusLabel(info.nanoStatusLabel);
    });
    return () => {
      active = false;
    };
  }, [language]);

  useEffect(() => {
    const handleOnline = () => setBrowserOnline(true);
    const handleOffline = () => setBrowserOnline(false);
    const handleQuotaExceeded = () => setGmpQuotaExceeded(true);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("gmp-quota-exceeded", handleQuotaExceeded);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("gmp-quota-exceeded", handleQuotaExceeded);
    };
  }, []);

  useEffect(() => {
    if (!showAuthModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowAuthModal(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showAuthModal]);

  useEffect(() => {
    if (!user || user.authSource !== "firebase") {
      setCloudPestReports([]);
      setCloudPlantingRecords([]);
      setCloudFertilizerApps([]);
      return;
    }
    const unsubPest = subscribeCommunityPestReports((remoteItems) => {
      setCloudPestReports(remoteItems);
    });
    const unsubPlantings = subscribeUserPlantingRecords(
      user.uid,
      isBootstrappedAdmin,
      (remoteItems) => {
        setCloudPlantingRecords(remoteItems);
      }
    );
    const unsubFertilizers = subscribeUserFertilizerApplications(
      user.uid,
      isBootstrappedAdmin,
      (remoteItems) => {
        setCloudFertilizerApps(remoteItems);
      }
    );
    return () => {
      unsubPest();
      unsubPlantings();
      unsubFertilizers();
    };
  }, [user, isBootstrappedAdmin]);

  const cloudPlantingIds = useMemo(
    () => new Set(cloudPlantingRecords.map((r) => r.id)),
    [cloudPlantingRecords]
  );

  const cloudFertilizerIds = useMemo(
    () => new Set(cloudFertilizerApps.map((f) => f.id)),
    [cloudFertilizerApps]
  );

  const mergedPlantingRecords = useMemo(() => {
    if (!user || user.authSource !== "firebase" || cloudPlantingRecords.length === 0) {
      return plantingRecords;
    }
    const byId = new Map<string, PlantingRecord>();
    for (const item of plantingRecords) byId.set(item.id, item);
    for (const item of cloudPlantingRecords) byId.set(item.id, item);
    return Array.from(byId.values());
  }, [user, plantingRecords, cloudPlantingRecords]);

  const mergedFertilizerApps = useMemo(() => {
    if (!user || user.authSource !== "firebase" || cloudFertilizerApps.length === 0) {
      return fertilizerApps;
    }
    const byId = new Map<string, FertilizerApplication>();
    for (const item of fertilizerApps) byId.set(item.id, item);
    for (const item of cloudFertilizerApps) byId.set(item.id, item);
    return Array.from(byId.values());
  }, [user, fertilizerApps, cloudFertilizerApps]);

  const mergedPestReports = useMemo(() => {
    if (cloudPestReports.length === 0) return pestReports;
    const byId = new Map<string, RegionalPestReport>();
    for (const item of pestReports) byId.set(item.id, item);
    for (const item of cloudPestReports) byId.set(item.id, item);
    return Array.from(byId.values());
  }, [pestReports, cloudPestReports]);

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
        setSelectedHubId("");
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
    loadWeatherForCoords(weatherCoords.lat, weatherCoords.lng, language, labelOverride);
  }, [language, weatherCoords, selectedHubId, effectiveOffline, loadWeatherForCoords]);

  const handleRequestGpsWeather = async () => {
    if (effectiveOffline) return;
    setWeatherLoading(true);
    setWeatherError(null);
    try {
      const coords = await detectBrowserCoordinates();
      setLocationSource("gps");
      setSelectedHubId("");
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
  };

  const handleSelectWeatherHub = (hubId: string) => {
    const hub = REGIONAL_CHILI_HUBS.find((h) => h.id === hubId);
    if (!hub) return;
    setSelectedHubId(hub.id);
    saveSelectedHubId(hub.id);
    setLocationSource("hub");
    if (effectiveOffline) return;
    const labelOverride = language === "en" ? hub.labelEn : hub.labelId;
    setWeatherCoords({ lat: hub.lat, lng: hub.lng, labelOverride });
  };

  const handleRefreshWeather = () => {
    if (!weatherCoords || effectiveOffline) return;
    const hub = selectedHubId
      ? REGIONAL_CHILI_HUBS.find((h) => h.id === selectedHubId)
      : undefined;
    const labelOverride = hub
      ? language === "en"
        ? hub.labelEn
        : hub.labelId
      : weatherCoords.labelOverride;
    loadWeatherForCoords(weatherCoords.lat, weatherCoords.lng, language, labelOverride);
  };

  // Recurring 60-second check ticker to re-evaluate snooze expiry and notification intervals
  useEffect(() => {
    const id = window.setInterval(() => {
      setNotifTickMs(Date.now());
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  const reminders = useMemo(
    () => computeRemindersForRecords(mergedPlantingRecords, language),
    [mergedPlantingRecords, language]
  );

  const recurringPrompts = useMemo(
    () =>
      computeRecurringFertilizerPrompts(
        mergedPlantingRecords,
        mergedFertilizerApps,
        recurringNotifSettings,
        language,
        new Date(notifTickMs)
      ),
    [mergedPlantingRecords, mergedFertilizerApps, recurringNotifSettings, language, notifTickMs]
  );

  const activeFertPrompt = useMemo(
    () => recurringPrompts.find((p) => !p.isSnoozed) ?? null,
    [recurringPrompts]
  );

  const pendingFertCount = useMemo(
    () => recurringPrompts.filter((p) => !p.isSnoozed).length,
    [recurringPrompts]
  );

  const handleQuickLogFertilizer = useCallback(
    (prompt: RecurringFertilizerPrompt) => {
      if (!hasPermission(user, "fertilizer:write")) return;
      const preset = getFertilizerPresetForMilestone(prompt.milestoneId, language);
      setFertilizerPrefillDraft({
        recordId: prompt.recordId,
        milestoneId: prompt.milestoneId,
        fertilizerType: preset.fertilizerType,
        quantity: preset.quantity,
        unit: preset.unit,
        appliedDate: formatLocalIsoDate(new Date()),
        note: preset.note,
        nonce: Date.now(),
      });
      setActiveTab("records");
    },
    [language, user]
  );

  // Trigger recurring fertilizer notifications & non-fertilizer harvest alerts
  useEffect(() => {
    if (!user || !recurringNotifSettings.enabled) return;

    const readyPrompts = recurringPrompts.filter((p) => p.isReadyToNotifyNow);
    if (readyPrompts.length > 0) {
      const nowIso = new Date().toISOString();
      const nextLastNotified = { ...recurringNotifSettings.lastNotifiedByKey };
      for (const prompt of readyPrompts) {
        nextLastNotified[prompt.promptKey] = nowIso;
      }
      const nextSettings: RecurringNotificationSettings = {
        ...recurringNotifSettings,
        lastNotifiedByKey: nextLastNotified,
      };
      setRecurringNotifSettings(nextSettings);
      saveRecurringNotifSettings(nextSettings);

      const topPrompt = readyPrompts[0];
      void dispatchRecurringBrowserNotification(topPrompt, language, () => {
        handleQuickLogFertilizer(topPrompt);
      });
    }
  }, [
    user,
    recurringPrompts,
    recurringNotifSettings,
    language,
    handleQuickLogFertilizer,
  ]);

  useEffect(() => {
    if (!user || !notifOptIn) return;
    const dueHarvest = reminders.find(
      (r) =>
        r.milestone.type === "harvest" &&
        !r.isCompleted &&
        !r.isDismissed &&
        r.urgency === "due" &&
        !notifiedKeysRef.current.has(r.reminderKey)
    );
    if (dueHarvest) {
      const sent = sendBrowserReminderNotification(
        `SmartChilli · ${dueHarvest.blockName}`,
        `${dueHarvest.milestone.title} (${formatDueLabel(dueHarvest.dueInDays, language)})`
      );
      if (sent) {
        notifiedKeysRef.current.add(dueHarvest.reminderKey);
      }
    }
  }, [user, notifOptIn, reminders, language]);

  const handleChangeLanguage = (lang: AppLanguage) => {
    setLanguage(lang);
    saveLanguage(lang);
  };

  const handleChangeTheme = (nextTheme: ThemeMode) => {
    setTheme(nextTheme);
    saveThemeMode(nextTheme);
  };

  const handleToggleSimulateOffline = (val: boolean) => {
    setSimulateOffline(val);
    saveSimulateOffline(val);
  };

  const handleSaveScan = (record: PlantScanRecord) => {
    if (!hasPermission(user, "doctor:diagnose")) return;
    setScanHistory(saveScanRecord(record));
  };

  const handleUpdateScan = (record: PlantScanRecord) => {
    if (!hasPermission(user, "doctor:diagnose")) return;
    setScanHistory(updateScanRecord(record));
  };

  const handleSaveQa = (item: MarketQaItem) => {
    if (!hasPermission(user, "market:ask_cloud")) return;
    setQaHistory(saveMarketQaItem(item));
  };

  const handleLogInference = (entry: InferenceLogEntry) => {
    if (
      !hasPermission(user, "doctor:diagnose") &&
      !hasPermission(user, "market:ask_cloud") &&
      !hasPermission(user, "insights:run") &&
      !hasPermission(user, "pilot:run_benchmark")
    ) {
      return;
    }
    setInferenceLogs(appendInferenceLog(entry));
  };

  const handleSaveBenchmark = (rows: BenchmarkRunRow[]) => {
    if (!hasPermission(user, "pilot:run_benchmark")) return;
    setBenchmarkRows(rows);
    saveBenchmarkRows(rows);
  };

  const handleSaveFeedback = (entry: PilotFeedbackEntry) => {
    if (!hasPermission(user, "pilot:submit_feedback")) return;
    setPilotFeedback(savePilotFeedback(entry));
  };

  const syncPlantingRecordToCloud = (record: PlantingRecord) => {
    if (!user || user.authSource !== "firebase" || effectiveOffline) return;
    if (cloudPlantingIds.has(record.id)) {
      updatePlantingRecordInFirestore(record, user.uid).catch(() => {
        // Offline-first fallback keeps local copy safe
      });
    } else {
      createPlantingRecordInFirestore(record, user.uid).catch(() => {
        // Offline-first fallback keeps local copy safe
      });
    }
  };

  const handleAddPlantingRecord = (record: PlantingRecord) => {
    if (!hasPermission(user, "plantings:write")) return;
    setPlantingRecords(savePlantingRecord(record));
    if (user && user.authSource === "firebase" && !effectiveOffline) {
      createPlantingRecordInFirestore(record, user.uid).catch(() => {
        // Offline-first fallback keeps local copy safe
      });
    }
  };

  const handleToggleMilestone = (recordId: string, milestoneId: string) => {
    if (!hasPermission(user, "plantings:write")) return;
    const target = mergedPlantingRecords.find((r) => r.id === recordId);
    if (!target) return;
    const exists = target.completedMilestones.includes(milestoneId);
    const updated: PlantingRecord = {
      ...target,
      completedMilestones: exists
        ? target.completedMilestones.filter((m) => m !== milestoneId)
        : [...target.completedMilestones, milestoneId],
    };
    setPlantingRecords(updatePlantingRecord(updated));
    syncPlantingRecordToCloud(updated);
  };

  const handleDismissReminder = (recordId: string, milestoneId: string) => {
    if (!hasPermission(user, "plantings:write")) return;
    const target = mergedPlantingRecords.find((r) => r.id === recordId);
    if (!target) return;
    if (target.dismissedReminders.includes(milestoneId)) return;
    const updated: PlantingRecord = {
      ...target,
      dismissedReminders: [...target.dismissedReminders, milestoneId],
    };
    setPlantingRecords(updatePlantingRecord(updated));
    syncPlantingRecordToCloud(updated);
  };

  const handleDeletePlantingRecord = (recordId: string) => {
    if (!hasPermission(user, "plantings:delete")) return;
    const linkedFertIds = mergedFertilizerApps
      .filter((f) => f.recordId === recordId)
      .map((f) => f.id);
    setPlantingRecords(deletePlantingRecord(recordId));
    setFertilizerApps(deleteFertilizersByRecordId(recordId));
    setHarvestLogs(deleteHarvestLogsByRecordId(recordId));

    if (user && user.authSource === "firebase" && !effectiveOffline) {
      if (cloudPlantingIds.has(recordId)) {
        deletePlantingRecordInFirestore(recordId).catch(() => {
          // Ignored if deleted offline or not present
        });
      }
      for (const fertId of linkedFertIds) {
        if (cloudFertilizerIds.has(fertId)) {
          deleteFertilizerAppInFirestore(fertId).catch(() => {
            // Ignored safely
          });
        }
      }
    }
  };

  const handleUpdatePlantingRecord = (updated: PlantingRecord) => {
    if (!hasPermission(user, "plantings:write")) return;
    setPlantingRecords(updatePlantingRecord(updated));
    syncPlantingRecordToCloud(updated);
  };

  const handleAddFertilizerApp = (
    entry: FertilizerApplication,
    completedMilestoneId?: string
  ) => {
    if (!hasPermission(user, "fertilizer:write")) return;
    setFertilizerApps(saveFertilizerApplication(entry));
    const parentRecord = mergedPlantingRecords.find((r) => r.id === entry.recordId);
    let updatedParent = parentRecord;

    if (
      completedMilestoneId &&
      parentRecord &&
      !parentRecord.completedMilestones.includes(completedMilestoneId)
    ) {
      updatedParent = {
        ...parentRecord,
        completedMilestones: [
          ...parentRecord.completedMilestones,
          completedMilestoneId,
        ],
      };
      setPlantingRecords(updatePlantingRecord(updatedParent));
    }

    if (user && user.authSource === "firebase" && !effectiveOffline) {
      const writeFertilizer = async () => {
        if (updatedParent) {
          if (!cloudPlantingIds.has(updatedParent.id)) {
            await createPlantingRecordInFirestore(updatedParent, user.uid);
          } else if (completedMilestoneId) {
            await updatePlantingRecordInFirestore(updatedParent, user.uid);
          }
        }
        await createFertilizerAppInFirestore(entry, user.uid);
      };
      writeFertilizer().catch(() => {
        // Offline-first fallback keeps local copy safe
      });
    }
  };

  const handleDeleteFertilizerApp = (id: string) => {
    if (!hasPermission(user, "fertilizer:write")) return;
    setFertilizerApps(deleteFertilizerApplication(id));
    if (
      user &&
      user.authSource === "firebase" &&
      !effectiveOffline &&
      cloudFertilizerIds.has(id)
    ) {
      deleteFertilizerAppInFirestore(id).catch(() => {
        // Ignored safely
      });
    }
  };

  const syncRecordActualHarvestKg = (
    recordId: string,
    nextLogs: HarvestLogEntry[]
  ) => {
    const target = mergedPlantingRecords.find((r) => r.id === recordId);
    if (!target) return;
    const plotLogs = nextLogs.filter((l) => l.recordId === recordId);
    const totalKg =
      plotLogs.length > 0
        ? Math.round(plotLogs.reduce((acc, item) => acc + item.amountKg, 0) * 10) /
          10
        : undefined;
    if (target.actualHarvestKg !== totalKg) {
      const updated = { ...target, actualHarvestKg: totalKg };
      setPlantingRecords(updatePlantingRecord(updated));
      syncPlantingRecordToCloud(updated);
    }
  };

  const handleAddHarvestLog = (entry: HarvestLogEntry) => {
    if (!hasPermission(user, "harvest:write")) return;
    const nextLogs = saveHarvestLog(entry);
    setHarvestLogs(nextLogs);
    syncRecordActualHarvestKg(entry.recordId, nextLogs);
  };

  const handleDeleteHarvestLog = (id: string) => {
    if (!hasPermission(user, "harvest:write")) return;
    const removed = harvestLogs.find((item) => item.id === id);
    const nextLogs = deleteHarvestLog(id);
    setHarvestLogs(nextLogs);
    if (removed) {
      syncRecordActualHarvestKg(removed.recordId, nextLogs);
    }
  };

  const handleLoadDemoPlantingData = () => {
    if (!hasPermission(user, "plantings:write")) {
      return {
        addedRecordsCount: 0,
        addedFertilizersCount: 0,
        addedHarvestLogsCount: 0,
      };
    }
    const result = mergeDemoPlantingDataset(language);
    setPlantingRecords(result.records);
    setFertilizerApps(result.fertilizerApplications);
    setHarvestLogs(result.harvestLogs);
    return {
      addedRecordsCount: result.addedRecordsCount,
      addedFertilizersCount: result.addedFertilizersCount,
      addedHarvestLogsCount: result.addedHarvestLogsCount,
    };
  };

  const handleToggleNotifOptIn = (val: boolean) => {
    if (!hasPermission(user, "settings:notifications")) return;
    setNotifOptIn(val);
    saveNotifOptIn(val);
  };

  const handleUpdateRecurringSettings = (next: RecurringNotificationSettings) => {
    if (!hasPermission(user, "settings:notifications")) return;
    setRecurringNotifSettings(next);
    saveRecurringNotifSettings(next);
  };

  const handleSnoozeFertPrompt = (promptKey: string, hours = 24) => {
    if (
      !hasPermission(user, "fertilizer:write") &&
      !hasPermission(user, "settings:notifications")
    ) {
      return;
    }
    const snoozeUntilIso = new Date(
      Date.now() + hours * 60 * 60 * 1000
    ).toISOString();
    const next: RecurringNotificationSettings = {
      ...recurringNotifSettings,
      snoozedUntilByKey: {
        ...recurringNotifSettings.snoozedUntilByKey,
        [promptKey]: snoozeUntilIso,
      },
    };
    setRecurringNotifSettings(next);
    saveRecurringNotifSettings(next);
  };

  const handleUnsnoozeFertPrompt = (promptKey: string) => {
    if (
      !hasPermission(user, "fertilizer:write") &&
      !hasPermission(user, "settings:notifications")
    ) {
      return;
    }
    const nextSnoozed = { ...recurringNotifSettings.snoozedUntilByKey };
    delete nextSnoozed[promptKey];
    const next: RecurringNotificationSettings = {
      ...recurringNotifSettings,
      snoozedUntilByKey: nextSnoozed,
    };
    setRecurringNotifSettings(next);
    saveRecurringNotifSettings(next);
  };

  const handleSendCheckNotification = async (): Promise<string> => {
    if (!hasPermission(user, "settings:notifications")) {
      return language === "en"
        ? "Notification settings are restricted for your role."
        : "Pengaturan notifikasi dibatasi untuk peran Anda.";
    }
    setNotifTickMs(Date.now());
    const target = activeFertPrompt ?? recurringPrompts[0] ?? null;
    if (!target) {
      return language === "en"
        ? "All due fertilization milestones currently have logged applications."
        : "Semua jadwal pemupukan yang jatuh tempo sudah tercatat aplikasinya.";
    }

    const nowIso = new Date().toISOString();
    const nextSettings: RecurringNotificationSettings = {
      ...recurringNotifSettings,
      lastNotifiedByKey: {
        ...recurringNotifSettings.lastNotifiedByKey,
        [target.promptKey]: nowIso,
      },
    };
    setRecurringNotifSettings(nextSettings);
    saveRecurringNotifSettings(nextSettings);

    const res = await dispatchRecurringBrowserNotification(target, language, () => {
      handleQuickLogFertilizer(target);
    });
    if (res.delivered) {
      return language === "en"
        ? `Sent notification for ${target.blockName} (${target.milestoneTitle}).`
        : `Notifikasi dikirim untuk ${target.blockName} (${target.milestoneTitle}).`;
    }
    return language === "en"
      ? `In-app prompt refreshed for ${target.blockName}. Enable OS alerts to also receive desktop/mobile notifications.`
      : `Pengingat aplikasi diperbarui untuk ${target.blockName}. Aktifkan izin notifikasi browser agar muncul juga di perangkat.`;
  };

  const handleSyncAllFromLocalStore = () => {
    if (!hasPermission(user, "settings:manage_workspace")) return;
    setLanguage(loadLanguage());
    setTheme(loadThemeMode());
    setSimulateOffline(loadSimulateOffline());
    setNotifOptIn(loadNotifOptIn());
    setSelectedHubId(loadSelectedHubId());
    setRecurringNotifSettings(loadRecurringNotifSettings());
    setPlantingRecords(loadPlantingRecords());
    setFertilizerApps(loadFertilizerApplications());
    setHarvestLogs(loadHarvestLogs());
    setScanHistory(loadScanHistory());
    setPestReports(loadPestReports());
    setQaHistory(loadMarketQaHistory());
    setPilotFeedback(loadPilotFeedback());
    setBenchmarkRows(loadBenchmarkRows());
    setInferenceLogs(loadInferenceLogs());
  };

  const handleRestoreDefaultPestReports = (): number => {
    if (!hasPermission(user, "settings:manage_workspace")) return 0;
    const next = restoreDefaultPestReports(language);
    setPestReports(next);
    return next.length;
  };

  const handleClearPlantingData = () => {
    if (!hasPermission(user, "settings:manage_workspace")) return;
    clearPlantingAndYieldData();
    setPlantingRecords([]);
    setFertilizerApps([]);
    setHarvestLogs([]);
  };

  const handleClearScanAndQaData = () => {
    if (!hasPermission(user, "settings:manage_workspace")) return;
    clearScanAndMarketHistory();
    setScanHistory([]);
    setQaHistory([]);
    setInferenceLogs([]);
  };

  const handleAddPestReport = (report: RegionalPestReport) => {
    if (!hasPermission(user, "alerts:report")) return;
    setPestReports(savePestReport(report));
    if (user && user.authSource === "firebase" && !effectiveOffline) {
      createPestReportInFirestore(report, user.uid).catch(() => {
        // Error already forwarded by handleFirestoreError or kept locally offline-first
      });
    }
  };

  const handleDeletePestReport = (id: string) => {
    const existing = mergedPestReports.find((r) => r.id === id);
    const canDeleteOwn =
      hasPermission(user, "plantings:delete") &&
      (!existing?.ownerUid || existing.ownerUid === user?.uid);
    if (!hasPermission(user, "alerts:delete_any") && !canDeleteOwn) return;

    setPestReports(deletePestReport(id));
    if (user && user.authSource === "firebase" && !effectiveOffline) {
      deletePestReportInFirestore(id).catch(() => {
        // Ignored safely if offline or local-only seed report
      });
    }
  };

  const handleToggleVerifyPestReport = (id: string, verified: boolean) => {
    if (!hasPermission(user, "alerts:verify")) return;
    setPestReports(toggleVerifyPestReport(id, verified));
    if (user && user.authSource === "firebase" && !effectiveOffline) {
      verifyPestReportInFirestore(id, verified).catch(() => {
        // Ignored safely if offline or local-only seed report
      });
    }
  };

  const handleAddPlantingFromPlan = (
    varietyId: ChiliVarietyId,
    offsetWeeks: number,
    targetLabel: string
  ) => {
    if (!hasPermission(user, "plantings:write")) return;
    const isEn = language === "en";
    const d = new Date();
    d.setDate(d.getDate() + offsetWeeks * 7);
    const shortCode = CHILI_VARIETIES[varietyId].shortCode;
    const record: PlantingRecord = {
      id: `plant-plan-${Date.now()}`,
      blockName: isEn
        ? `${shortCode} Plan (Target Harvest ${targetLabel})`
        : `Rencana ${shortCode} (Target Panen ${targetLabel})`,
      varietyId,
      plantedDate: formatLocalIsoDate(d),
      areaNote: isEn ? "From Price Advisor" : "Dari Penasihat Harga",
      completedMilestones: [],
      dismissedReminders: [],
      createdAt: new Date().toLocaleDateString(isEn ? "en-US" : "id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
    };
    handleAddPlantingRecord(record);
  };

  const handlePrimaryAction = () => {
    if (!user) {
      setActiveTab("doctor");
      return;
    }
    if (!canAccessTab(user, "doctor")) {
      setActiveTab(getDefaultTabForUser(user));
      return;
    }
    setActiveTab("doctor");
    if (!hasPermission(user, "doctor:diagnose")) return;
    setTimeout(() => {
      fileInputRef.current?.click();
    }, 60);
  };

  const getProtectedScreenName = (tab: AppTab): string => {
    const isEn = language === "en";
    switch (tab) {
      case "market":
        return isEn ? "Price & Timing Advisor" : "Penasihat Harga & Tanam";
      case "records":
        return isEn ? "Planting Log" : "Catatan Tanam";
      case "alerts":
        return isEn ? "Regional Pest Alert" : "Peringatan Hama";
      case "pilot":
        return isEn ? "Pilot Study" : "Uji Pilot";
      case "doctor":
        return isEn ? "Plant Doctor" : "Dokter Tanaman";
      case "settings":
        return isEn ? "Settings & Data Export" : "Pengaturan & Ekspor Data";
      default:
        return "SmartChilli";
    }
  };

  const isProtectedRoute = activeTab !== "landing";
  const canAccessProtectedRoute = Boolean(user);
  const hasScreenAccess = !isProtectedRoute || canAccessTab(user, activeTab);
  const defaultPermittedTab = getDefaultTabForUser(user);

  const totalQueries = inferenceLogs.length;
  const onDeviceQueries = inferenceLogs.filter((l) => l.servedOnDevice).length;
  const onDeviceSharePercent =
    totalQueries > 0 ? Math.round((onDeviceQueries / totalQueries) * 100) : null;

  return (
    <div className="min-h-screen overflow-x-clip bg-[#F8F9F7] text-[#141A15] transition-colors dark:bg-[#0D120E] dark:text-[#EDF2EE]">
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm dark:bg-amber-950/90 dark:border-amber-800 dark:text-amber-100">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{" "}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800 dark:text-amber-200 dark:hover:text-white"
            >
              maps developer site
            </a>{" "}
            for instructions to update your account.
          </span>
        </div>
      )}

      <TopBar
        activeTab={activeTab}
        language={language}
        onSelectTab={setActiveTab}
        onPrimaryAction={handlePrimaryAction}
        onOpenAuth={() => setShowAuthModal(true)}
      />

      {isProtectedRoute && canAccessProtectedRoute && hasScreenAccess && (
        <ReminderStrip
          language={language}
          reminders={reminders}
          activeFertPrompt={activeFertPrompt}
          pendingFertCount={pendingFertCount}
          canWriteFertilizer={can("fertilizer:write")}
          canCompleteMilestone={can("plantings:write")}
          onCompleteReminder={handleToggleMilestone}
          onDismissReminder={handleDismissReminder}
          onOpenSchedule={() => setActiveTab("records")}
          onLogFertilizerPrompt={handleQuickLogFertilizer}
          onSnoozeFertPrompt={(key) => handleSnoozeFertPrompt(key, 24)}
        />
      )}

      <main className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 sm:py-8">
        {isProtectedRoute && !canAccessProtectedRoute ? (
          authLoading ? (
            <div className="mx-auto flex max-w-md flex-col items-center justify-center rounded-xl border border-[#E2E6DF] bg-white px-6 py-12 text-center dark:border-[#263228] dark:bg-[#151C16]">
              <Loader2
                className="h-7 w-7 animate-spin text-[#15803D] dark:text-[#4ADE80]"
                aria-hidden="true"
              />
              <p className="mt-3 text-sm font-medium text-[#141A15] dark:text-[#EDF2EE]">
                {language === "en"
                  ? "Checking your session..."
                  : "Memeriksa sesi masuk Anda..."}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setActiveTab("landing")}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D7DDD4] bg-white px-3 py-1.5 text-xs font-semibold text-[#141A15] transition-colors hover:border-[#15803D] hover:text-[#15803D] dark:border-[#2E3C30] dark:bg-[#131914] dark:text-[#EDF2EE] dark:hover:border-[#4ADE80] dark:hover:text-[#4ADE80]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {language === "en"
                      ? "Back to Public Home"
                      : "Kembali ke Beranda Publik"}
                  </span>
                </button>
              </div>

              <AuthGateCard
                language={language}
                titleOverride={
                  language === "en"
                    ? `Sign in required for ${getProtectedScreenName(activeTab)}`
                    : `Masuk diperlukan untuk ${getProtectedScreenName(activeTab)}`
                }
              />
            </div>
          )
        ) : isProtectedRoute && canAccessProtectedRoute && !hasScreenAccess && user ? (
          <div className="mx-auto max-w-2xl rounded-xl border border-[#E2E6DF] bg-white p-6 dark:border-[#263228] dark:bg-[#151C16] sm:p-8">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#FDE68A] bg-[#FFFBEB] text-[#B45309] dark:border-amber-800/60 dark:bg-amber-950/35 dark:text-amber-300">
                <Lock className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#B45309] dark:text-amber-300">
                  {language === "en"
                    ? `Role Restricted · ${getRoleLabel(user.role, language)}`
                    : `Akses Dibatasi Peran · ${getRoleLabel(user.role, language)}`}
                </p>
                <h1 className="mt-1 font-display text-xl font-bold tracking-tight text-[#141A15] dark:text-[#EDF2EE]">
                  {language === "en"
                    ? `${getProtectedScreenName(activeTab)} is not available for ${getRoleLabel(user.role, language)}`
                    : `${getProtectedScreenName(activeTab)} tidak tersedia untuk peran ${getRoleLabel(user.role, language)}`}
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-[#465148] dark:text-[#B8C4BA]">
                  {language === "en"
                    ? `Your account (${user.email || user.displayName}) is assigned the ${getRoleLabel(user.role, language)} role. Access to ${getProtectedScreenName(activeTab)} requires a different role.`
                    : `Akun Anda (${user.email || user.displayName}) memiliki peran ${getRoleLabel(user.role, language)}. Halaman ${getProtectedScreenName(activeTab)} hanya dapat dibuka oleh peran yang diizinkan.`}
                </p>

                <div className="mt-5 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setActiveTab(defaultPermittedTab)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#15803D] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#166534] dark:bg-[#1FB155] dark:text-[#07140B] dark:hover:bg-[#43C873]"
                  >
                    <span>
                      {language === "en"
                        ? `Open ${getProtectedScreenName(defaultPermittedTab)}`
                        : `Buka ${getProtectedScreenName(defaultPermittedTab)}`}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowAuthModal(true)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D7DDD4] bg-[#F8F9F7] px-3.5 py-2 text-xs font-semibold text-[#141A15] transition-colors hover:border-[#15803D] hover:text-[#15803D] dark:border-[#2E3C30] dark:bg-[#0E120E] dark:text-[#EDF2EE] dark:hover:border-[#4ADE80] dark:hover:text-[#4ADE80]"
                  >
                    <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {language === "en"
                        ? "Switch Account / Role"
                        : "Ganti Akun / Peran"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab("landing")}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-[#576359] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {language === "en" ? "Back to Public Home" : "Beranda Publik"}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <>
            {isProtectedRoute && (
              <WeatherAlertBanner
                language={language}
                isOffline={effectiveOffline}
                report={weatherReport}
                loading={weatherLoading}
                error={weatherError}
                locationSource={locationSource}
                selectedHubId={selectedHubId}
                onRequestGps={handleRequestGpsWeather}
                onSelectHub={handleSelectWeatherHub}
                onRefresh={handleRefreshWeather}
                onOpenDoctor={
                  canAccessTab(user, "doctor")
                    ? () => setActiveTab("doctor")
                    : undefined
                }
              />
            )}

            {activeTab === "landing" && (
              <LandingView
                language={language}
                isAuthenticated={canAccessProtectedRoute}
                onOpenAuth={() => setShowAuthModal(true)}
                onSelectTab={setActiveTab}
                onStartPlantInspection={() =>
                  setActiveTab(
                    user && !canAccessTab(user, "doctor")
                      ? defaultPermittedTab
                      : "doctor"
                  )
                }
              />
            )}

        {activeTab === "doctor" && (
          <PlantDoctorView
            language={language}
            isOffline={effectiveOffline}
            scanHistory={scanHistory}
            onSaveScan={handleSaveScan}
            onUpdateScan={handleUpdateScan}
            onLogInference={handleLogInference}
            fileInputTriggerRef={fileInputRef}
          />
        )}

        {activeTab === "market" && (
          <PriceAdvisorView
            language={language}
            theme={theme}
            isOffline={effectiveOffline}
            selectedHubId={selectedHubId}
            weatherCoords={
              weatherCoords
                ? { lat: weatherCoords.lat, lng: weatherCoords.lng }
                : null
            }
            onSelectHub={handleSelectWeatherHub}
            qaHistory={qaHistory}
            onSaveQa={handleSaveQa}
            onLogInference={handleLogInference}
            onAddPlantingFromPlan={handleAddPlantingFromPlan}
          />
        )}

        {activeTab === "records" && (
          <PlantingRecordsView
            language={language}
            records={mergedPlantingRecords}
            reminders={reminders}
            fertilizerApplications={mergedFertilizerApps}
            harvestLogs={harvestLogs}
            scanHistory={scanHistory}
            weatherReport={weatherReport}
            isOffline={effectiveOffline}
            notifOptIn={notifOptIn}
            onToggleNotifOptIn={handleToggleNotifOptIn}
            recurringPrompts={recurringPrompts}
            recurringSettings={recurringNotifSettings}
            fertilizerPrefillDraft={fertilizerPrefillDraft}
            onUpdateRecurringSettings={handleUpdateRecurringSettings}
            onSendCheckNotification={handleSendCheckNotification}
            onQuickLogPrompt={handleQuickLogFertilizer}
            onSnoozePrompt={handleSnoozeFertPrompt}
            onUnsnoozePrompt={handleUnsnoozeFertPrompt}
            onAddRecord={handleAddPlantingRecord}
            onUpdateRecord={handleUpdatePlantingRecord}
            onToggleMilestone={handleToggleMilestone}
            onDismissReminder={handleDismissReminder}
            onDeleteRecord={handleDeletePlantingRecord}
            onAddFertilizerApplication={handleAddFertilizerApp}
            onDeleteFertilizerApplication={handleDeleteFertilizerApp}
            onAddHarvestLog={handleAddHarvestLog}
            onDeleteHarvestLog={handleDeleteHarvestLog}
            onLoadDemoData={handleLoadDemoPlantingData}
            onLogInference={handleLogInference}
            onSelectWeatherHub={handleSelectWeatherHub}
            focusedBlockId={focusedBlockId}
            scannedFallbackRecord={scannedFallbackRecord}
            onClearFocusedBlock={() => {
              setFocusedBlockId(null);
              setScannedFallbackRecord(null);
              clearBlockQueryParams();
            }}
          />
        )}

        {activeTab === "alerts" && (
          <PestAlertView
            language={language}
            theme={theme}
            isOffline={effectiveOffline}
            reports={mergedPestReports}
            weatherReport={weatherReport}
            initialCoords={
              weatherCoords
                ? { lat: weatherCoords.lat, lng: weatherCoords.lng }
                : null
            }
            onAddReport={handleAddPestReport}
            onDeleteReport={handleDeletePestReport}
            onToggleVerifyReport={handleToggleVerifyPestReport}
            onOpenDoctor={
              canAccessTab(user, "doctor")
                ? () => setActiveTab("doctor")
                : undefined
            }
          />
        )}

        {activeTab === "pilot" && (
          <PilotImpactView
            language={language}
            isOffline={effectiveOffline}
            inferenceLogs={inferenceLogs}
            benchmarkRows={benchmarkRows}
            onSaveBenchmarkRows={handleSaveBenchmark}
            onLogInference={handleLogInference}
            pilotFeedback={pilotFeedback}
            onSavePilotFeedback={handleSaveFeedback}
          />
        )}

        {activeTab === "settings" && (
          <SettingsView
            language={language}
            theme={theme}
            browserOnline={browserOnline}
            simulateOffline={simulateOffline}
            nanoStatusLabel={nanoStatusLabel}
            selectedHubId={selectedHubId}
            locationSource={locationSource}
            weatherReport={weatherReport}
            weatherLoading={weatherLoading}
            notifOptIn={notifOptIn}
            recurringSettings={recurringNotifSettings}
            recurringPrompts={recurringPrompts}
            plantingRecords={mergedPlantingRecords}
            fertilizerApps={mergedFertilizerApps}
            harvestLogs={harvestLogs}
            scanHistory={scanHistory}
            pestReports={mergedPestReports}
            qaHistory={qaHistory}
            pilotFeedback={pilotFeedback}
            benchmarkRows={benchmarkRows}
            inferenceLogs={inferenceLogs}
            onChangeLanguage={handleChangeLanguage}
            onChangeTheme={handleChangeTheme}
            onToggleSimulateOffline={handleToggleSimulateOffline}
            onSelectWeatherHub={handleSelectWeatherHub}
            onRequestGpsWeather={handleRequestGpsWeather}
            onRefreshWeather={handleRefreshWeather}
            onToggleNotifOptIn={handleToggleNotifOptIn}
            onUpdateRecurringSettings={handleUpdateRecurringSettings}
            onSendCheckNotification={handleSendCheckNotification}
            onLoadDemoData={handleLoadDemoPlantingData}
            onRestoreDefaultPestReports={handleRestoreDefaultPestReports}
            onClearPlantingData={handleClearPlantingData}
            onClearScanAndQaData={handleClearScanAndQaData}
            onSyncAllFromLocalStore={handleSyncAllFromLocalStore}
            onNavigateTab={setActiveTab}
          />
        )}
          </>
        )}
      </main>

      <footer className="border-t border-[#E2E6DF] bg-white dark:border-[#263228] dark:bg-[#121813]">
        <WorkspaceToolbar
          language={language}
          onChangeLanguage={handleChangeLanguage}
          theme={theme}
          onChangeTheme={handleChangeTheme}
          browserOnline={browserOnline}
          simulateOffline={simulateOffline}
          onToggleSimulateOffline={handleToggleSimulateOffline}
          nanoStatusLabel={nanoStatusLabel}
          onDeviceSharePercent={canAccessProtectedRoute ? onDeviceSharePercent : null}
          totalQueries={canAccessProtectedRoute ? totalQueries : 0}
          onOpenSettings={
            canAccessProtectedRoute && canAccessTab(user, "settings")
              ? () => setActiveTab("settings")
              : undefined
          }
        />
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-4 py-5 text-xs text-[#576359] dark:text-[#98A69A] sm:px-6">
          <span>
            {language === "en"
              ? "SmartChilli — Chili Plant Doctor & Planting Timing Decision Assistant"
              : "SmartChilli — Asisten Dokter Tanaman & Penasihat Jadwal Tanam Cabai Indonesia"}
          </span>
          <span>
            {language === "en"
              ? "Field observations and schedule reminders are stored locally on your device."
              : "Data pengamatan kebun & jadwal pengingat disimpan secara lokal di perangkat Anda."}
          </span>
        </div>
      </footer>
      {showAuthModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            language === "en"
              ? "Sign in and account switcher"
              : "Masuk dan pengelola akun"
          }
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/55 p-3 pt-10 backdrop-blur-xs sm:items-center sm:p-6"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowAuthModal(false);
          }}
        >
          <div className="w-full max-w-3xl">
            <AuthGateCard
              language={language}
              onClose={() => setShowAuthModal(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
