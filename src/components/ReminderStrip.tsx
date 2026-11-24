import { Bell, BellRing, Check, ChevronRight, Clock, Droplets, Sprout, X } from "lucide-react";
import { formatDueLabel } from "../services/plantingSchedule";
import type {
  AppLanguage,
  PlantingReminder,
  RecurringFertilizerPrompt,
} from "../types";

interface ReminderStripProps {
  language: AppLanguage;
  reminders: PlantingReminder[];
  activeFertPrompt?: RecurringFertilizerPrompt | null;
  pendingFertCount?: number;
  canWriteFertilizer?: boolean;
  canCompleteMilestone?: boolean;
  onCompleteReminder: (recordId: string, milestoneId: string) => void;
  onDismissReminder: (recordId: string, milestoneId: string) => void;
  onOpenSchedule: () => void;
  onLogFertilizerPrompt?: (prompt: RecurringFertilizerPrompt) => void;
  onSnoozeFertPrompt?: (promptKey: string) => void;
}

export function ReminderStrip({
  language,
  reminders,
  activeFertPrompt = null,
  pendingFertCount = 0,
  canWriteFertilizer = true,
  canCompleteMilestone = true,
  onCompleteReminder,
  onDismissReminder,
  onOpenSchedule,
  onLogFertilizerPrompt,
  onSnoozeFertPrompt,
}: ReminderStripProps) {
  const isEn = language === "en";

  if (activeFertPrompt) {
    const isOverdueOrToday = activeFertPrompt.dueInDays <= 0;
    return (
      <div
        role="status"
        aria-live="polite"
        className={`border-b ${
          isOverdueOrToday
            ? "border-[#FDE68A] bg-[#FFFBEB] dark:border-amber-800/60 dark:bg-amber-950/35"
            : "border-[#BBF7D0] bg-[#F0FDF4] dark:border-emerald-800/60 dark:bg-emerald-950/35"
        }`}
      >
        <div className="mx-auto flex max-w-[1280px] flex-col gap-2.5 px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
          <div className="flex w-full min-w-0 items-start gap-2.5 text-xs sm:text-[13px] lg:w-auto lg:flex-1 lg:items-center">
            <BellRing
              className={`mt-0.5 h-4 w-4 shrink-0 lg:mt-0 ${
                isOverdueOrToday
                  ? "text-[#B45309] dark:text-amber-300"
                  : "text-[#15803D] dark:text-emerald-400"
              }`}
              aria-hidden="true"
            />

            <div className="min-w-0 flex-1 break-words leading-relaxed text-[#141A15] dark:text-[#EDF2EE]">
              <span className="font-semibold">
                {isEn ? "Fertilizer Log Prompt:" : "Pengingat Catat Pupuk:"}
              </span>{" "}
              <span className="font-medium">{activeFertPrompt.blockName}</span>
              <span aria-hidden="true" className="mx-1.5 text-[#576359] dark:text-[#98A69A]">
                ·
              </span>
              <span>{activeFertPrompt.milestoneTitle}</span>
              <span aria-hidden="true" className="mx-1.5 text-[#576359] dark:text-[#98A69A]">
                ·
              </span>
              <span className="font-mono tabular-nums text-[#465148] dark:text-[#B8C4BA]">
                {formatDueLabel(activeFertPrompt.dueInDays, language)} ({activeFertPrompt.targetDateFormatted})
              </span>
              <span aria-hidden="true" className="mx-1.5 text-[#576359] dark:text-[#98A69A]">
                ·
              </span>
              <span className="font-medium text-[#15803D] dark:text-[#4ADE80]">
                {activeFertPrompt.suggestedFertilizer} ({activeFertPrompt.suggestedQuantity}{" "}
                {activeFertPrompt.suggestedUnit})
              </span>
              {pendingFertCount > 1 && (
                <span className="ml-2 font-mono tabular-nums text-[#576359] dark:text-[#98A69A]">
                  {isEn
                    ? `(+${pendingFertCount - 1} more unlogged)`
                    : `(+${pendingFertCount - 1} belum dicatat)`}
                </span>
              )}
            </div>
          </div>

          <div className="flex w-full flex-wrap items-center gap-2 lg:w-auto lg:shrink-0">
            {canWriteFertilizer && onLogFertilizerPrompt && (
              <button
                type="button"
                onClick={() => onLogFertilizerPrompt(activeFertPrompt)}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md bg-[#15803D] px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-[#166534] dark:bg-[#149343] dark:hover:bg-[#137337] whitespace-nowrap"
              >
                <Droplets className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isEn ? "Log Fertilizer" : "Catat Pupuk"}</span>
              </button>
            )}

            {canWriteFertilizer && onSnoozeFertPrompt && (
              <button
                type="button"
                onClick={() => onSnoozeFertPrompt(activeFertPrompt.promptKey)}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-[#D7DDD4] bg-white px-2.5 py-1 text-xs font-medium text-[#465148] transition-colors hover:text-[#141A15] dark:border-[#2E3C30] dark:bg-[#131914] dark:text-[#B8C4BA] dark:hover:text-[#EDF2EE] whitespace-nowrap"
              >
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isEn ? "Remind Later" : "Tunda 24j"}</span>
              </button>
            )}

            {canCompleteMilestone && (
              <button
                type="button"
                onClick={() =>
                  onCompleteReminder(
                    activeFertPrompt.recordId,
                    activeFertPrompt.milestoneId
                  )
                }
                className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-[#D7DDD4] bg-white px-2.5 py-1 text-xs font-semibold text-[#15803D] transition-colors hover:bg-[#F0FDF4] dark:border-[#2E3C30] dark:bg-[#131914] dark:text-[#4ADE80] dark:hover:bg-[#1B261D] whitespace-nowrap"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isEn ? "Mark Done" : "Selesai"}</span>
              </button>
            )}

            {!canWriteFertilizer && !canCompleteMilestone && (
              <button
                type="button"
                onClick={onOpenSchedule}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-md bg-[#141A15] px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-[#2D382F] dark:bg-[#D5DAD6] dark:text-[#141A15] dark:hover:bg-[#C0C9C1] whitespace-nowrap"
              >
                <span>{isEn ? "View Schedule" : "Lihat Jadwal"}</span>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const activeAlerts = reminders.filter(
    (r) => !r.isCompleted && !r.isDismissed && (r.urgency === "due" || r.urgency === "upcoming")
  );

  if (activeAlerts.length === 0) return null;

  const top = activeAlerts[0];
  const isDue = top.urgency === "due";
  const isHarvest = top.milestone.type === "harvest";

  return (
    <div
      role="status"
      aria-live="polite"
      className={`border-b ${
        isDue
          ? "border-[#FDE68A] bg-[#FFFBEB] dark:border-amber-800/60 dark:bg-amber-950/35"
          : "border-[#BBF7D0] bg-[#F0FDF4] dark:border-emerald-800/60 dark:bg-emerald-950/35"
      }`}
    >
      <div className="mx-auto flex max-w-[1280px] flex-col gap-2.5 px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
        <div className="flex w-full min-w-0 items-start gap-2.5 text-xs sm:text-[13px] lg:w-auto lg:flex-1 lg:items-center">
          {isHarvest ? (
            <Sprout
              className={`mt-0.5 h-4 w-4 shrink-0 lg:mt-0 ${
                isDue ? "text-[#B45309] dark:text-amber-300" : "text-[#15803D] dark:text-emerald-400"
              }`}
              aria-hidden="true"
            />
          ) : (
            <Bell
              className={`mt-0.5 h-4 w-4 shrink-0 lg:mt-0 ${
                isDue ? "text-[#B45309] dark:text-amber-300" : "text-[#15803D] dark:text-emerald-400"
              }`}
              aria-hidden="true"
            />
          )}

          <div className="min-w-0 flex-1 break-words leading-relaxed text-[#141A15] dark:text-[#EDF2EE]">
            <span className="font-semibold">
              {isDue
                ? isEn
                  ? "Due Reminder:"
                  : "Pengingat Hari Ini:"
                : isEn
                ? "Upcoming Schedule:"
                : "Jadwal Mendatang:"}
            </span>{" "}
            <span className="font-medium">{top.blockName}</span>
            <span aria-hidden="true" className="mx-1.5 text-[#576359] dark:text-[#98A69A]">
              ·
            </span>
            <span>{top.milestone.title}</span>
            <span aria-hidden="true" className="mx-1.5 text-[#576359] dark:text-[#98A69A]">
              ·
            </span>
            <span className="font-mono tabular-nums text-[#465148] dark:text-[#B8C4BA]">
              {formatDueLabel(top.dueInDays, language)} ({top.targetDateFormatted})
            </span>
            {activeAlerts.length > 1 && (
              <span className="ml-2 font-mono tabular-nums text-[#576359] dark:text-[#98A69A]">
                {isEn
                  ? `(+${activeAlerts.length - 1} more)`
                  : `(+${activeAlerts.length - 1} pengingat lain)`}
              </span>
            )}
          </div>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 lg:w-auto lg:shrink-0">
          {canCompleteMilestone && (
            <button
              type="button"
              onClick={() => onCompleteReminder(top.recordId, top.milestone.id)}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-[#D7DDD4] bg-white px-2.5 py-1 text-xs font-semibold text-[#15803D] transition-colors hover:bg-[#F0FDF4] dark:border-[#2E3C30] dark:bg-[#131914] dark:text-[#4ADE80] dark:hover:bg-[#1B261D] whitespace-nowrap"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isEn ? "Mark Done" : "Tandai Selesai"}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSchedule}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-md bg-[#141A15] px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-[#2D382F] dark:bg-[#D5DAD6] dark:text-[#141A15] dark:hover:bg-[#C0C9C1] whitespace-nowrap"
          >
            <span>{isEn ? "View Schedule" : "Lihat Jadwal"}</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          {canCompleteMilestone && (
            <button
              type="button"
              aria-label={isEn ? "Dismiss this reminder" : "Tutup pengingat ini"}
              onClick={() => onDismissReminder(top.recordId, top.milestone.id)}
              className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-md text-[#576359] hover:bg-black/5 hover:text-[#141A15] dark:text-[#98A69A] dark:hover:bg-white/5 dark:hover:text-[#EDF2EE]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
