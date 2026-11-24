import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Loader2, Lock, Settings, UserCheck } from "lucide-react";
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
import { AppConfigProvider, useAppConfig } from "./contexts/AppConfigContext";
import { WeatherProvider, useWeather } from "./contexts/WeatherContext";
import { CommunityProvider, useCommunity } from "./contexts/CommunityContext";
import { PlantingProvider, usePlanting } from "./contexts/PlantingContext";
import { IntelligenceProvider, useIntelligence } from "./contexts/IntelligenceContext";

import {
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
} from "./services/localStore";
import { canAccessTab, getDefaultTabForUser, getRoleLabel, hasPermission } from "./services/rbac";
import { clearBlockQueryParams, parseUrlDeepLink } from "./services/qrCodeHelpers";
import type { AppTab, PlantingRecord } from "./types";

function AppContent() {
  const { user, authLoading, can } = useAuth();
  const {
    language,
    theme,
    browserOnline,
    simulateOffline,
    effectiveOffline,
    nanoStatusLabel,
    gmpQuotaExceeded,
    setLanguage,
    setTheme,
    setSimulateOffline,
  } = useAppConfig();

  const {
    weatherReport,
    weatherLoading,
    weatherError,
    weatherCoords,
    locationSource,
    selectedHubId,
    requestGpsWeather,
    selectWeatherHub,
    refreshWeather,
    setSelectedHubId,
  } = useWeather();

  const {
    pestReports,
    addPestReport,
    deletePestReport,
    toggleVerifyReport,
    restoreDefaults: restoreDefaultPests,
    setPestReportsState,
  } = useCommunity();

  const {
    plantingRecords,
    fertilizerApps,
    harvestLogs,
    reminders,
    notifOptIn,
    recurringSettings,
    recurringPrompts,
    activeFertPrompt,
    pendingFertCount,
    fertilizerPrefillDraft,
    clearFertilizerPrefillDraft: _clearPrefill,
    addPlantingRecord,
    updateRecord,
    deleteRecord,
    toggleMilestone,
    dismissReminder,
    addFertilizerApp,
    deleteFertilizerApp,
    addHarvestLog,
    deleteHarvestLog,
    addPlantingFromPlan,
    loadDemoPlantingData,
    clearPlantingData,
    toggleNotifOptIn,
    updateRecurringSettings,
    snoozeFertPrompt,
    unsnoozeFertPrompt,
    sendCheckNotification,
    quickLogFertilizer,
    setPlantingRecordsState,
    setFertilizerAppsState,
    setHarvestLogsState,
    setRecurringSettingsState,
    setNotifOptInState,
  } = usePlanting();

  const {
    scanHistory,
    qaHistory,
    inferenceLogs,
    benchmarkRows,
    pilotFeedback,
    saveScan,
    updateScan,
    saveQa,
    logInference,
    saveBenchmark,
    saveFeedback,
    clearScanAndQaData,
    setScanHistoryState,
    setQaHistoryState,
    setInferenceLogsState,
    setBenchmarkRowsState,
    setPilotFeedbackState,
  } = useIntelligence();

  const [initialDeepLink] = useState(() => parseUrlDeepLink());
  const [activeTab, setActiveTab] = useState<AppTab>(
    () => initialDeepLink.initialTab ?? "landing"
  );
  const [focusedBlockId, setFocusedBlockId] = useState<string | null>(
    () => initialDeepLink.blockId
  );
  const [scannedFallbackRecord, setScannedFallbackRecord] =
    useState<PlantingRecord | null>(() => initialDeepLink.fallbackRecord);

  const [showAuthModal, setShowAuthModal] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const wasSignedInRef = useRef<boolean>(Boolean(user));

  useEffect(() => {
    const isNowSignedIn = Boolean(user);
    if (!wasSignedInRef.current && isNowSignedIn && showAuthModal) {
      setShowAuthModal(false);
    }
    wasSignedInRef.current = isNowSignedIn;
  }, [user, showAuthModal]);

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

  const handleSyncAllFromLocalStore = () => {
    if (!hasPermission(user, "settings:manage_workspace")) return;
    setLanguage(loadLanguage());
    setTheme(loadThemeMode());
    setSimulateOffline(loadSimulateOffline());
    setNotifOptInState(loadNotifOptIn());
    setSelectedHubId(loadSelectedHubId());
    setRecurringSettingsState(loadRecurringNotifSettings());
    setPlantingRecordsState(loadPlantingRecords());
    setFertilizerAppsState(loadFertilizerApplications());
    setHarvestLogsState(loadHarvestLogs());
    setScanHistoryState(loadScanHistory());
    setPestReportsState(loadPestReports());
    setQaHistoryState(loadMarketQaHistory());
    setPilotFeedbackState(loadPilotFeedback());
    setBenchmarkRowsState(loadBenchmarkRows());
    setInferenceLogsState(loadInferenceLogs());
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
          onCompleteReminder={toggleMilestone}
          onDismissReminder={dismissReminder}
          onOpenSchedule={() => setActiveTab("records")}
          onLogFertilizerPrompt={quickLogFertilizer}
          onSnoozeFertPrompt={(key) => snoozeFertPrompt(key, 24)}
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
                onRequestGps={requestGpsWeather}
                onSelectHub={selectWeatherHub}
                onRefresh={refreshWeather}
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
                onSaveScan={saveScan}
                onUpdateScan={updateScan}
                onLogInference={logInference}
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
                onSelectHub={selectWeatherHub}
                qaHistory={qaHistory}
                onSaveQa={saveQa}
                onLogInference={logInference}
                onAddPlantingFromPlan={addPlantingFromPlan}
              />
            )}

            {activeTab === "records" && (
              <PlantingRecordsView
                language={language}
                records={plantingRecords}
                reminders={reminders}
                fertilizerApplications={fertilizerApps}
                harvestLogs={harvestLogs}
                scanHistory={scanHistory}
                weatherReport={weatherReport}
                isOffline={effectiveOffline}
                notifOptIn={notifOptIn}
                onToggleNotifOptIn={toggleNotifOptIn}
                recurringPrompts={recurringPrompts}
                recurringSettings={recurringSettings}
                fertilizerPrefillDraft={fertilizerPrefillDraft}
                onUpdateRecurringSettings={updateRecurringSettings}
                onSendCheckNotification={sendCheckNotification}
                onQuickLogPrompt={quickLogFertilizer}
                onSnoozePrompt={snoozeFertPrompt}
                onUnsnoozePrompt={unsnoozeFertPrompt}
                onAddRecord={addPlantingRecord}
                onUpdateRecord={updateRecord}
                onToggleMilestone={toggleMilestone}
                onDismissReminder={dismissReminder}
                onDeleteRecord={deleteRecord}
                onAddFertilizerApplication={addFertilizerApp}
                onDeleteFertilizerApplication={deleteFertilizerApp}
                onAddHarvestLog={addHarvestLog}
                onDeleteHarvestLog={deleteHarvestLog}
                onLoadDemoData={loadDemoPlantingData}
                onLogInference={logInference}
                onSelectWeatherHub={selectWeatherHub}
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
                reports={pestReports}
                weatherReport={weatherReport}
                initialCoords={
                  weatherCoords
                    ? { lat: weatherCoords.lat, lng: weatherCoords.lng }
                    : null
                }
                onAddReport={addPestReport}
                onDeleteReport={deletePestReport}
                onToggleVerifyReport={toggleVerifyReport}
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
                onSaveBenchmarkRows={saveBenchmark}
                onLogInference={logInference}
                pilotFeedback={pilotFeedback}
                onSavePilotFeedback={saveFeedback}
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
                recurringSettings={recurringSettings}
                recurringPrompts={recurringPrompts}
                plantingRecords={plantingRecords}
                fertilizerApps={fertilizerApps}
                harvestLogs={harvestLogs}
                scanHistory={scanHistory}
                pestReports={pestReports}
                qaHistory={qaHistory}
                pilotFeedback={pilotFeedback}
                benchmarkRows={benchmarkRows}
                inferenceLogs={inferenceLogs}
                onChangeLanguage={setLanguage}
                onChangeTheme={setTheme}
                onToggleSimulateOffline={setSimulateOffline}
                onSelectWeatherHub={selectWeatherHub}
                onRequestGpsWeather={requestGpsWeather}
                onRefreshWeather={refreshWeather}
                onToggleNotifOptIn={toggleNotifOptIn}
                onUpdateRecurringSettings={updateRecurringSettings}
                onSendCheckNotification={sendCheckNotification}
                onLoadDemoData={loadDemoPlantingData}
                onRestoreDefaultPestReports={restoreDefaultPests}
                onClearPlantingData={clearPlantingData}
                onClearScanAndQaData={clearScanAndQaData}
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
          onChangeLanguage={setLanguage}
          theme={theme}
          onChangeTheme={setTheme}
          browserOnline={browserOnline}
          simulateOffline={simulateOffline}
          onToggleSimulateOffline={setSimulateOffline}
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
          <div className="flex flex-col gap-1 sm:max-w-xl">
            <span>
              {language === "en"
                ? "SmartChilli — Chili Plant Doctor & Planting Timing Decision Assistant"
                : "SmartChilli — Asisten Dokter Tanaman & Penasihat Jadwal Tanam Cabai Indonesia"}
            </span>
            <span className="text-[11px] text-[#718073] dark:text-[#7D8C7F]">
              {language === "en"
                ? "Field observations and schedule reminders are stored locally on your device."
                : "Data pengamatan kebun & jadwal pengingat disimpan secara lokal di perangkat Anda."}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (!user) {
                  setShowAuthModal(true);
                  return;
                }
                if (!canAccessTab(user, "settings")) {
                  setActiveTab(defaultPermittedTab);
                  return;
                }
                setActiveTab("settings");
              }}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#D7DDD4] bg-[#F8F9F7] px-3.5 py-1.5 text-xs font-semibold text-[#141A15] transition-colors hover:border-[#15803D] hover:text-[#15803D] whitespace-nowrap shrink-0 dark:border-[#2E3C30] dark:bg-[#151C16] dark:text-[#EDF2EE] dark:hover:border-[#4ADE80] dark:hover:text-[#4ADE80]"
              title={language === "en" ? "App Settings & Data Management" : "Pengaturan Aplikasi & Manajemen Data"}
            >
              <Settings className="h-3.5 w-3.5 text-[#15803D] dark:text-[#4ADE80]" aria-hidden="true" />
              <span>Setting</span>
            </button>
          </div>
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

export default function App() {
  return (
    <AppConfigProvider>
      <WeatherProvider>
        <CommunityProvider>
          <PlantingProvider>
            <IntelligenceProvider>
              <AppContent />
            </IntelligenceProvider>
          </PlantingProvider>
        </CommunityProvider>
      </WeatherProvider>
    </AppConfigProvider>
  );
}
