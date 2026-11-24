import { HardDrive, Moon, Settings, Sun, Wifi, WifiOff } from "lucide-react";
import type { AppLanguage, ThemeMode } from "../types";

interface WorkspaceToolbarProps {
  language: AppLanguage;
  onChangeLanguage: (lang: AppLanguage) => void;
  theme: ThemeMode;
  onChangeTheme: (theme: ThemeMode) => void;
  browserOnline: boolean;
  simulateOffline: boolean;
  onToggleSimulateOffline: (val: boolean) => void;
  nanoStatusLabel: string;
  onDeviceSharePercent: number | null;
  totalQueries: number;
  onOpenSettings?: () => void;
}

export function WorkspaceToolbar({
  language,
  onChangeLanguage,
  theme,
  onChangeTheme,
  browserOnline,
  simulateOffline,
  onToggleSimulateOffline,
  nanoStatusLabel,
  onDeviceSharePercent,
  totalQueries,
  onOpenSettings,
}: WorkspaceToolbarProps) {
  const isEn = language === "en";
  const effectiveOffline = !browserOnline || simulateOffline;

  return (
    <div className="border-b border-[#ECEFE9] bg-[#F2F4F0]/70 dark:border-[#222D24] dark:bg-[#161E17]">
      <div className="mx-auto flex max-w-[1280px] flex-col gap-2.5 px-4 py-3 sm:px-6 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between lg:gap-4 lg:py-3.5">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[#465148] dark:text-[#B8C4BA]">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#141A15] dark:text-[#EDF2EE]">
            {effectiveOffline ? (
              <WifiOff className="h-3.5 w-3.5 text-[#B45309] dark:text-amber-400" aria-hidden="true" />
            ) : (
              <Wifi className="h-3.5 w-3.5 text-[#15803D] dark:text-[#4ADE80]" aria-hidden="true" />
            )}
            <span>
              {effectiveOffline
                ? isEn
                  ? "Offline Mode (On-Device Only)"
                  : "Mode Tanpa Sinyal (Luring Penuh)"
                : isEn
                ? "Signal Available (Hybrid On-Device + Cloud)"
                : "Sinyal Tersedia (Hibrida Perangkat + Awan)"}
            </span>
          </span>
          <span aria-hidden="true" className="text-[#9BA59C] dark:text-[#576359]">
            ·
          </span>
          <span>{nanoStatusLabel}</span>
          <span aria-hidden="true" className="hidden sm:inline text-[#9BA59C] dark:text-[#576359]">
            ·
          </span>
          <span className="hidden sm:inline-flex items-center gap-1">
            <HardDrive className="h-3.5 w-3.5 text-[#576359] dark:text-[#98A69A]" aria-hidden="true" />
            <span>
              {isEn ? "Farm data stays on phone" : "Data kebun tersimpan di ponsel"}
            </span>
          </span>
          {totalQueries > 0 && onDeviceSharePercent !== null && (
            <>
              <span aria-hidden="true" className="hidden md:inline text-[#9BA59C] dark:text-[#576359]">
                ·
              </span>
              <span className="hidden md:inline font-mono tabular-nums text-[#2D382F] dark:text-[#D5DFD6]">
                {isEn
                  ? `On-device ${onDeviceSharePercent}% (${totalQueries} queries)`
                  : `Lokal ${onDeviceSharePercent}% (${totalQueries} kueri)`}
              </span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Language Switch */}
          <div
            role="group"
            aria-label={isEn ? "Select language" : "Pilih bahasa"}
            className="inline-flex items-center gap-0.5 rounded-lg border border-[#D7DDD4] bg-white p-0.5 dark:border-[#2E3C30] dark:bg-[#0F1410]"
          >
            <button
              type="button"
              onClick={() => onChangeLanguage("id")}
              className={`min-h-[30px] rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                language === "id"
                  ? "bg-[#15803D] text-white dark:bg-[#149343]"
                  : "text-[#465148] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
              }`}
            >
              ID
            </button>
            <button
              type="button"
              onClick={() => onChangeLanguage("en")}
              className={`min-h-[30px] rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                language === "en"
                  ? "bg-[#15803D] text-white dark:bg-[#149343]"
                  : "text-[#465148] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
              }`}
            >
              EN
            </button>
          </div>

          {/* Light / Dark Theme Switch */}
          <div
            role="group"
            aria-label={isEn ? "Select display theme" : "Pilih tema tampilan"}
            className="inline-flex items-center gap-0.5 rounded-lg border border-[#D7DDD4] bg-white p-0.5 dark:border-[#2E3C30] dark:bg-[#0F1410]"
          >
            <button
              type="button"
              onClick={() => onChangeTheme("light")}
              aria-label={isEn ? "Light mode" : "Mode terang"}
              className={`inline-flex min-h-[30px] items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                theme === "light"
                  ? "bg-[#141A15] text-white"
                  : "text-[#465148] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
              }`}
            >
              <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{isEn ? "Light" : "Terang"}</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeTheme("dark")}
              aria-label={isEn ? "Dark mode" : "Mode gelap"}
              className={`inline-flex min-h-[30px] items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                theme === "dark"
                  ? "bg-[#222D24] text-[#EDF2EE]"
                  : "text-[#465148] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
              }`}
            >
              <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{isEn ? "Dark" : "Gelap"}</span>
            </button>
          </div>

          {/* Signal Mode Simulation Switch */}
          <div
            role="group"
            aria-label={isEn ? "Field signal simulation" : "Simulasi kondisi sinyal lapangan"}
            className="inline-flex items-center gap-0.5 rounded-lg border border-[#D7DDD4] bg-white p-0.5 dark:border-[#2E3C30] dark:bg-[#0F1410]"
          >
            <button
              type="button"
              onClick={() => onToggleSimulateOffline(false)}
              disabled={!browserOnline}
              className={`min-h-[30px] rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                !simulateOffline && browserOnline
                  ? "bg-[#15803D] text-white dark:bg-[#149343]"
                  : "text-[#465148] hover:text-[#141A15] disabled:opacity-50 dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
              }`}
            >
              {isEn ? "Online" : "Ada Sinyal"}
            </button>
            <button
              type="button"
              onClick={() => onToggleSimulateOffline(true)}
              className={`min-h-[30px] rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                simulateOffline || !browserOnline
                  ? "bg-[#B45309] text-white dark:bg-[#A24B08]"
                  : "text-[#465148] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
              }`}
            >
              {isEn ? "Simulate Offline" : "Simulasi Tanpa Sinyal"}
            </button>
          </div>

          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#D7DDD4] bg-white px-3 py-1 text-xs font-semibold text-[#141A15] transition-colors hover:border-[#15803D] hover:text-[#15803D] whitespace-nowrap shrink-0 dark:border-[#2E3C30] dark:bg-[#0E120E] dark:text-[#EDF2EE] dark:hover:border-[#4ADE80] dark:hover:text-[#4ADE80]"
            >
              <Settings className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isEn ? "Settings & Export" : "Pengaturan & Ekspor"}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
