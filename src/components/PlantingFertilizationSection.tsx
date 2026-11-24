import { useMemo, useState } from "react";
import {
  BellOff,
  BellRing,
  Calendar,
  Check,
  Clock,
  Droplets,
  FlaskConical,
  RefreshCw,
} from "lucide-react";
import {
  formatCadenceLabel,
  formatRelativeTimestamp,
} from "../services/fertilizerNotifications";
import { formatDueLabel } from "../services/plantingSchedule";
import type {
  AppLanguage,
  FertilizerApplication,
  FertilizerPrefillDraft,
  FertilizerReminderCadence,
  PlantingRecord,
  PlantingReminder,
  RecurringFertilizerPrompt,
  RecurringNotificationSettings,
} from "../types";
import { FertilizerApplicationTracker } from "./FertilizerApplicationTracker";

interface PlantingFertilizationSectionProps {
  language: AppLanguage;
  records: PlantingRecord[];
  applications: FertilizerApplication[];
  fertilizationReminders: PlantingReminder[];
  recurringPrompts: RecurringFertilizerPrompt[];
  recurringSettings: RecurringNotificationSettings;
  browserPermission: NotificationPermission | "unsupported";
  canWriteFertilizer?: boolean;
  canWritePlantings?: boolean;
  canManageNotifications?: boolean;
  prefillDraft?: FertilizerPrefillDraft | null;
  onUpdateRecurringSettings: (next: RecurringNotificationSettings) => void;
  onEnableBrowserNotif: () => Promise<void>;
  onSendCheckNotification: () => Promise<string>;
  onQuickLogPrompt: (prompt: RecurringFertilizerPrompt) => void;
  onSnoozePrompt: (promptKey: string, hours?: number) => void;
  onUnsnoozePrompt: (promptKey: string) => void;
  onAddApplication: (
    entry: FertilizerApplication,
    completedMilestoneId?: string
  ) => void;
  onDeleteApplication: (id: string) => void;
  onToggleMilestone: (recordId: string, milestoneId: string) => void;
  onDismissReminder: (recordId: string, milestoneId: string) => void;
}

const CADENCE_OPTIONS: FertilizerReminderCadence[] = ["6h", "12h", "24h"];

export function PlantingFertilizationSection({
  language,
  records,
  applications,
  fertilizationReminders,
  recurringPrompts,
  recurringSettings,
  browserPermission,
  canWriteFertilizer = true,
  canWritePlantings = true,
  canManageNotifications = true,
  prefillDraft = null,
  onUpdateRecurringSettings,
  onEnableBrowserNotif,
  onSendCheckNotification,
  onQuickLogPrompt,
  onSnoozePrompt,
  onUnsnoozePrompt,
  onAddApplication,
  onDeleteApplication,
  onToggleMilestone,
  onDismissReminder,
}: PlantingFertilizationSectionProps) {
  const isEn = language === "en";
  const dayUnit = isEn ? "DAT" : "HST";
  const [checkFeedback, setCheckFeedback] = useState<string | null>(null);

  const totals = useMemo(() => {
    let solidKg = 0;
    let liquidL = 0;
    for (const app of applications) {
      if (app.unit === "kg") solidKg += app.quantity;
      else if (app.unit === "g") solidKg += app.quantity / 1000;
      else if (app.unit === "L") liquidL += app.quantity;
      else if (app.unit === "mL") liquidL += app.quantity / 1000;
    }
    const activeUnloggedCount = recurringPrompts.filter((p) => !p.isSnoozed).length;

    return {
      solidKg: Math.round(solidKg * 10) / 10,
      liquidL: Math.round(liquidL * 10) / 10,
      activeUnloggedCount,
    };
  }, [applications, recurringPrompts]);

  const futureScheduledReminders = useMemo(() => {
    const promptKeys = new Set(recurringPrompts.map((p) => p.promptKey));
    return fertilizationReminders.filter((r) => !promptKeys.has(r.reminderKey));
  }, [fertilizationReminders, recurringPrompts]);

  const handleRunManualCheck = async () => {
    const msg = await onSendCheckNotification();
    setCheckFeedback(msg);
    setTimeout(() => setCheckFeedback(null), 5000);
  };

  return (
    <section
      id="section-fertilization"
      aria-labelledby="fertilization-section-heading"
      className="space-y-5"
    >
      <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Droplets
              className="h-5 w-5 text-[#15803D] dark:text-[#4ADE80]"
              aria-hidden="true"
            />
            <h2
              id="fertilization-section-heading"
              className="font-display text-lg font-bold tracking-tight text-[#141A15] dark:text-[#EDF2EE]"
            >
              {isEn
                ? "Fertilization & Crop Nutrition"
                : "Pemupukan & Nutrisi Tanaman"}
            </h2>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-[#576359] dark:text-[#98A69A] sm:text-sm">
            {isEn
              ? "Recurring fertilizer log prompts calculated from planting date and growth milestones (14, 30, 45, 65 DAT), synced with logged applications."
              : "Pengingat berulang untuk mencatat pemupukan berdasarkan tanggal tanam dan linimasa fase (14, 30, 45, 65 HST), otomatis berhenti setelah aplikasi pupuk dicatat."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs tabular-nums text-[#465148] dark:text-[#B8C4BA]">
          <span>
            {isEn
              ? `${applications.length} logs`
              : `${applications.length} catatan pupuk`}
          </span>
          <span aria-hidden="true" className="text-[#9BA59C]">
            ·
          </span>
          <span>
            {totals.solidKg} kg / {totals.liquidL} L
          </span>
          <span aria-hidden="true" className="text-[#9BA59C]">
            ·
          </span>
          <span
            className={
              totals.activeUnloggedCount > 0
                ? "font-semibold text-[#B45309] dark:text-amber-300"
                : "text-[#15803D] dark:text-[#4ADE80]"
            }
          >
            {isEn
              ? `${totals.activeUnloggedCount} prompts pending log`
              : `${totals.activeUnloggedCount} pengingat belum dicatat`}
          </span>
        </div>
      </div>

      {/* Recurring Fertilizer Log Prompts & Schedule Settings */}
      <div className="rounded-xl border border-[#E2E6DF] bg-white p-5 dark:border-[#263228] dark:bg-[#151C16]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {recurringSettings.enabled ? (
                <BellRing
                  className="h-4 w-4 text-[#15803D] dark:text-[#4ADE80]"
                  aria-hidden="true"
                />
              ) : (
                <BellOff
                  className="h-4 w-4 text-[#576359] dark:text-[#98A69A]"
                  aria-hidden="true"
                />
              )}
              <h3 className="font-display text-sm font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                {isEn
                  ? "Recurring Fertilizer Log Reminders"
                  : "Notifikasi Berulang Catatan Pemupukan"}
              </h3>
              <span className="font-mono text-xs tabular-nums text-[#576359] dark:text-[#98A69A]">
                · {recurringSettings.enabled
                  ? formatCadenceLabel(recurringSettings.cadence, language)
                  : isEn
                  ? "Paused"
                  : "Dijeda"}
              </span>
            </div>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#576359] dark:text-[#98A69A]">
              {isEn
                ? "Checks each plot's planting age against milestone feed dates and repeats reminders at your chosen interval until a matching fertilizer application is logged."
                : "Memeriksa usia tanaman tiap blok terhadap jadwal pemupukan dan mengulang pengingat sesuai interval pilihan hingga aplikasi pupuk dicatat."}
            </p>
          </div>

          {/* Cadence & Permission Controls */}
          {canManageNotifications ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onUpdateRecurringSettings({
                    ...recurringSettings,
                    enabled: !recurringSettings.enabled,
                  })
                }
                className={`min-h-[36px] rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  recurringSettings.enabled
                    ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D] dark:border-emerald-800/60 dark:bg-[#0D1E17] dark:text-[#4ADE80]"
                    : "border-[#D7DDD4] bg-[#F8F9F7] text-[#465148] dark:border-[#2E3C30] dark:bg-[#182019] dark:text-[#B8C4BA]"
                }`}
              >
                {recurringSettings.enabled
                  ? isEn
                    ? "Recurring: On"
                    : "Berulang: Aktif"
                  : isEn
                  ? "Recurring: Paused"
                  : "Berulang: Dijeda"}
              </button>

              <div
                role="group"
                aria-label={
                  isEn ? "Reminder repeat interval" : "Interval ulang pengingat"
                }
                className="inline-flex items-center gap-1 rounded-lg border border-[#E2E6DF] bg-[#F2F4F0] p-0.5 dark:border-[#263228] dark:bg-[#0F1410]"
              >
                {CADENCE_OPTIONS.map((cadence) => {
                  const active = recurringSettings.cadence === cadence;
                  return (
                    <button
                      key={cadence}
                      type="button"
                      onClick={() =>
                        onUpdateRecurringSettings({
                          ...recurringSettings,
                          cadence,
                        })
                      }
                      className={`min-h-[30px] rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold tabular-nums transition-colors ${
                        active
                          ? "bg-white text-[#15803D] shadow-xs dark:bg-[#182019] dark:text-[#4ADE80]"
                          : "text-[#576359] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
                      }`}
                    >
                      {cadence === "24h"
                        ? isEn
                          ? "Daily"
                          : "24j"
                        : cadence}
                    </button>
                  );
                })}
              </div>

              {browserPermission !== "granted" &&
                browserPermission !== "unsupported" && (
                  <button
                    type="button"
                    onClick={onEnableBrowserNotif}
                    className="min-h-[36px] rounded-lg border border-[#D7DDD4] bg-white px-3 py-1.5 text-xs font-semibold text-[#141A15] hover:bg-[#F8F9F7] dark:border-[#2E3C30] dark:bg-[#0E120E] dark:text-[#EDF2EE] dark:hover:bg-[#182019]"
                  >
                    {isEn ? "Enable OS Alerts" : "Izin Notifikasi Browser"}
                  </button>
                )}

              <button
                type="button"
                onClick={handleRunManualCheck}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D7DDD4] bg-white px-3 py-1.5 text-xs font-medium text-[#465148] hover:text-[#141A15] dark:border-[#2E3C30] dark:bg-[#0E120E] dark:text-[#B8C4BA] dark:hover:text-[#EDF2EE]"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isEn ? "Check & Prompt Now" : "Periksa & Kirim Sekarang"}</span>
              </button>
            </div>
          ) : (
            <span className="text-xs font-medium text-[#576359] dark:text-[#98A69A]">
              {isEn
                ? "Read-only notification settings"
                : "Pengaturan notifikasi hanya-baca"}
            </span>
          )}
        </div>

        {/* Biweekly Harvest Maintenance Option */}
        {canManageNotifications && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#ECEFE9] pt-3 dark:border-[#222D24]">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#465148] dark:text-[#B8C4BA]">
              <input
                type="checkbox"
                checked={recurringSettings.includeBiweeklyHarvestFeed}
                onChange={(e) =>
                  onUpdateRecurringSettings({
                    ...recurringSettings,
                    includeBiweeklyHarvestFeed: e.target.checked,
                  })
                }
                className="h-4 w-4 rounded border-[#D7DDD4] accent-[#15803D]"
              />
              <span>
                {isEn
                  ? "Include biweekly harvest-phase potassium/calcium maintenance prompts (79+ DAT)"
                  : "Sertakan pengingat pupuk pemeliharaan kalium/kalsium 2 mingguan saat fase panen (79+ HST)"}
              </span>
            </label>

            {checkFeedback && (
              <span className="text-xs font-medium text-[#15803D] dark:text-[#4ADE80]">
                {checkFeedback}
              </span>
            )}
          </div>
        )}

        {/* Active Unlogged Prompts Queue */}
        {recurringPrompts.length === 0 ? (
          <div className="mt-4 rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3 text-xs text-[#15803D] dark:border-emerald-800/60 dark:bg-emerald-950/30 dark:text-[#4ADE80]">
            {records.length === 0
              ? isEn
                ? "Add a planting plot first to activate milestone-based recurring fertilizer prompts."
                : "Tambahkan blok tanam terlebih dahulu untuk mengaktifkan pengingat pupuk otomatis."
              : isEn
              ? "All due fertilization milestones currently have logged fertilizer applications or are marked done."
              : "Seluruh jadwal pemupukan yang jatuh tempo sudah tercatat aplikasinya atau ditandai selesai."}
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {recurringPrompts.map((prompt) => {
              const isOverdueOrToday = prompt.dueInDays <= 0;
              return (
                <div
                  key={prompt.promptKey}
                  className={`rounded-lg border p-3.5 ${
                    prompt.isSnoozed
                      ? "border-[#E2E6DF] bg-[#F8F9F7] opacity-85 dark:border-[#263228] dark:bg-[#1B241C]"
                      : isOverdueOrToday
                      ? "border-[#FDE68A] bg-[#FFFBEB] dark:border-amber-800/60 dark:bg-amber-950/30"
                      : "border-[#BBF7D0] bg-[#F0FDF4] dark:border-emerald-800/60 dark:bg-emerald-950/30"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-xs">
                      <div className="flex flex-wrap items-center gap-1.5 text-[#576359] dark:text-[#98A69A]">
                        <span className="font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                          {prompt.blockName}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {prompt.targetHst} {dayUnit} ({prompt.targetDateFormatted})
                        </span>
                      </div>
                      <p className="mt-1 flex items-center gap-1.5 font-display text-sm font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                        <Calendar
                          className="h-3.5 w-3.5 shrink-0 text-[#B45309] dark:text-amber-300"
                          aria-hidden="true"
                        />
                        <span>{prompt.milestoneTitle}</span>
                      </p>
                    </div>
                    <span
                      className={`font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                        prompt.isSnoozed
                          ? "text-[#576359] dark:text-[#98A69A]"
                          : isOverdueOrToday
                          ? "text-[#B45309] dark:text-amber-300"
                          : "text-[#15803D] dark:text-[#4ADE80]"
                      }`}
                    >
                      {prompt.isSnoozed
                        ? isEn
                          ? "Snoozed"
                          : "Ditunda"
                        : formatDueLabel(prompt.dueInDays, language)}
                    </span>
                  </div>

                  <p className="mt-1 text-xs leading-relaxed text-[#465148] dark:text-[#B8C4BA]">
                    {prompt.actionSummary}
                  </p>

                  <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] tabular-nums text-[#576359] dark:text-[#98A69A]">
                    <span>
                      {isEn ? "Suggested:" : "Saran:"} {prompt.suggestedFertilizer} (
                      {prompt.suggestedQuantity} {prompt.suggestedUnit})
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {isEn ? "Last prompt:" : "Diingatkan:"}{" "}
                      {formatRelativeTimestamp(prompt.lastNotifiedIso, language)}
                    </span>
                  </div>

                  {(canWriteFertilizer || canWritePlantings) && (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {canWriteFertilizer && (
                        <>
                          <button
                            type="button"
                            onClick={() => onQuickLogPrompt(prompt)}
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md bg-[#15803D] px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-[#166534] dark:bg-[#149343] dark:hover:bg-[#137337]"
                          >
                            <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {isEn ? "Log Fertilizer Now" : "Catat Pupuk Sekarang"}
                            </span>
                          </button>

                          {prompt.isSnoozed ? (
                            <button
                              type="button"
                              onClick={() => onUnsnoozePrompt(prompt.promptKey)}
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-[#D7DDD4] bg-white px-2.5 py-1 text-xs font-medium text-[#141A15] hover:bg-[#F8F9F7] dark:border-[#2E3C30] dark:bg-[#0E120E] dark:text-[#EDF2EE]"
                            >
                              <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{isEn ? "Resume Prompt" : "Aktifkan Lagi"}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onSnoozePrompt(prompt.promptKey, 24)}
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-[#D7DDD4] bg-white px-2.5 py-1 text-xs font-medium text-[#465148] hover:text-[#141A15] dark:border-[#2E3C30] dark:bg-[#0E120E] dark:text-[#B8C4BA] dark:hover:text-[#EDF2EE]"
                            >
                              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{isEn ? "Snooze 24h" : "Tunda 24 jam"}</span>
                            </button>
                          )}
                        </>
                      )}

                      {canWritePlantings && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              onToggleMilestone(prompt.recordId, prompt.milestoneId)
                            }
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-[#D7DDD4] bg-white px-2.5 py-1 text-xs font-semibold text-[#15803D] hover:bg-[#F0FDF4] dark:border-[#2E3C30] dark:bg-[#0E120E] dark:text-[#4ADE80] dark:hover:bg-[#1B291E]"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{isEn ? "Mark Completed" : "Tandai Selesai"}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              onDismissReminder(prompt.recordId, prompt.milestoneId)
                            }
                            className="min-h-[34px] rounded-md px-2 py-1 text-xs font-medium text-[#576359] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
                          >
                            {isEn ? "Dismiss" : "Tutup"}
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Upcoming Future Fertilization Schedule (> 2 days ahead) */}
      {futureScheduledReminders.length > 0 && (
        <div className="rounded-xl border border-[#E2E6DF] bg-white p-5 dark:border-[#263228] dark:bg-[#151C16]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-[#141A15] dark:text-[#EDF2EE]">
              {isEn
                ? "Later Scheduled Fertilization Milestones"
                : "Jadwal Pemupukan Tahap Berikutnya"}
            </h3>
            <span className="font-mono text-xs tabular-nums text-[#576359] dark:text-[#98A69A]">
              {isEn
                ? `${futureScheduledReminders.length} scheduled feeds`
                : `${futureScheduledReminders.length} jadwal mendatang`}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            {futureScheduledReminders.slice(0, 4).map((rem) => {
              const isUpcoming = rem.urgency === "upcoming";
              return (
                <div
                  key={rem.reminderKey}
                  className={`rounded-lg border p-3.5 ${
                    isUpcoming
                      ? "border-[#BBF7D0] bg-[#F0FDF4] dark:border-emerald-800/60 dark:bg-emerald-950/30"
                      : "border-[#E2E6DF] bg-[#F8F9F7] dark:border-[#263228] dark:bg-[#1B241C]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-xs">
                      <div className="flex flex-wrap items-center gap-1.5 text-[#576359] dark:text-[#98A69A]">
                        <span className="font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                          {rem.blockName}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {rem.milestone.targetHst} {dayUnit} ({rem.targetDateFormatted})
                        </span>
                      </div>
                      <p className="mt-1 flex items-center gap-1.5 font-display text-sm font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                        <Calendar
                          className="h-3.5 w-3.5 shrink-0 text-[#15803D] dark:text-[#4ADE80]"
                          aria-hidden="true"
                        />
                        <span>{rem.milestone.title}</span>
                      </p>
                    </div>
                    <span
                      className={`font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                        isUpcoming
                          ? "text-[#15803D] dark:text-[#4ADE80]"
                          : "text-[#576359] dark:text-[#98A69A]"
                      }`}
                    >
                      {formatDueLabel(rem.dueInDays, language)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#465148] dark:text-[#B8C4BA]">
                    {rem.milestone.actionSummary}
                  </p>
                  {canWritePlantings && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleMilestone(rem.recordId, rem.milestone.id)}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-[#D7DDD4] bg-white px-3 py-1 text-xs font-semibold text-[#15803D] hover:bg-[#F0FDF4] dark:border-[#2E3C30] dark:bg-[#0E120E] dark:text-[#4ADE80] dark:hover:bg-[#1B291E]"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isEn ? "Mark Completed" : "Tandai Selesai"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDismissReminder(rem.recordId, rem.milestone.id)}
                        className="min-h-[34px] rounded-md px-2.5 py-1 text-xs font-medium text-[#576359] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
                      >
                        {isEn ? "Dismiss" : "Sembunyikan"}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <FertilizerApplicationTracker
        language={language}
        records={records}
        applications={applications}
        readOnly={!canWriteFertilizer}
        prefillDraft={prefillDraft}
        onAddApplication={onAddApplication}
        onDeleteApplication={onDeleteApplication}
      />
    </section>
  );
}
