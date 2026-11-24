import type {
  AppLanguage,
  FertilizerApplication,
  FertilizerReminderCadence,
  FertilizerUnit,
  PlantingMilestone,
  PlantingRecord,
  RecurringFertilizerPrompt,
  RecurringNotificationSettings,
} from "../types";
import {
  computeHst,
  formatDueLabel,
  formatLocalIsoDate,
  formatTargetDate,
  getMilestonesForVariety,
  parseLocalIsoDate,
} from "./plantingSchedule";

export const CADENCE_MS_MAP: Record<FertilizerReminderCadence, number> = {
  "6h": 6 * 60 * 60 * 1000,
  "12h": 12 * 60 * 60 * 1000,
  "24h": 24 * 60 * 60 * 1000,
};

export interface FertilizerMilestonePreset {
  fertilizerType: string;
  unit: FertilizerUnit;
  quantity: number;
  note: string;
}

export function getFertilizerPresetForMilestone(
  milestoneId: string,
  language: AppLanguage
): FertilizerMilestonePreset {
  const isEn = language === "en";
  switch (milestoneId) {
    case "fert-14":
      return {
        fertilizerType: "NPK 16-16-16",
        unit: "kg",
        quantity: 10,
        note: isEn
          ? "Side-dress I (14 DAT) — root drench around canopy"
          : "Pupuk Susulan I (14 HST) — kocor NPK seimbang di perakaran",
      };
    case "fert-30":
      return {
        fertilizerType: isEn ? "Calcium + Boron" : "Kalsium + Boron",
        unit: "g",
        quantity: 500,
        note: isEn
          ? "Side-dress II (30 DAT) — strengthen stems & flower buds"
          : "Pupuk Susulan II (30 HST) — penguatan batang & bakal bunga",
      };
    case "fert-45":
      return {
        fertilizerType: isEn ? "White KNO3" : "KNO3 Putih",
        unit: "kg",
        quantity: 10,
        note: isEn
          ? "Generative feed (45 DAT) — fruit sizing & firmness"
          : "Pupuk Generatif (45 HST) — pembesaran buah & ketahanan patek",
      };
    case "fert-65":
      return {
        fertilizerType: isEn ? "White KNO3" : "KNO3 Putih",
        unit: "kg",
        quantity: 8,
        note: isEn
          ? "Pre-harvest maintenance feed (65 DAT) — picking wave balance"
          : "Pupuk Pemeliharaan (65 HST) — jaga keseragaman petikan",
      };
    default:
      return {
        fertilizerType: isEn ? "White KNO3" : "KNO3 Putih",
        unit: "kg",
        quantity: 6,
        note: isEn
          ? "Biweekly harvest-phase potassium & micronutrient feed"
          : "Pemupukan pemeliharaan kalium & mikro fase panen (2 mingguan)",
      };
  }
}

function getTargetDateIso(plantedDate: string, targetHst: number): string {
  const target = parseLocalIsoDate(plantedDate);
  target.setDate(target.getDate() + targetHst);
  return formatLocalIsoDate(target);
}

/**
 * Checks whether the farmer already logged a fertilizer application near the target milestone date.
 * Matches applications within [targetDate - 5d, targetDate + 10d], or notes referencing the milestone.
 */
export function hasLoggedFertilizerForMilestone(
  record: PlantingRecord,
  milestoneId: string,
  targetHst: number,
  applications: FertilizerApplication[]
): boolean {
  if (record.completedMilestones.includes(milestoneId)) {
    return true;
  }

  const targetDate = parseLocalIsoDate(record.plantedDate);
  targetDate.setDate(targetDate.getDate() + targetHst);
  const windowStartMs = targetDate.getTime() - 5 * 24 * 60 * 60 * 1000;
  const windowEndMs = targetDate.getTime() + 10 * 24 * 60 * 60 * 1000;

  return applications.some((app) => {
    if (app.recordId !== record.id) return false;
    const notesLower = (app.notes || "").toLowerCase();
    if (
      notesLower.includes(milestoneId.toLowerCase()) ||
      notesLower.includes(`${targetHst} hst`) ||
      notesLower.includes(`${targetHst} dat`)
    ) {
      return true;
    }
    const appDateMs = parseLocalIsoDate(app.appliedDate).getTime();
    return appDateMs >= windowStartMs && appDateMs <= windowEndMs;
  });
}

function getBiweeklyMaintenanceMilestones(
  record: PlantingRecord,
  lang: AppLanguage
): PlantingMilestone[] {
  const cycleEndHst = record.varietyId === "crm" ? 115 : 105;
  const result: PlantingMilestone[] = [];
  for (let hst = 79; hst <= cycleEndHst; hst += 14) {
    result.push({
      id: `fert-maint-${hst}`,
      type: "fertilization",
      targetHst: hst,
      title:
        lang === "en"
          ? `Harvest-Phase Maintenance Feed (${hst} DAT)`
          : `Pupuk Pemeliharaan Fase Panen (${hst} HST)`,
      actionSummary:
        lang === "en"
          ? "Light biweekly potassium & calcium drench after picking to sustain flower flush."
          : "Kocor ringan kalium & kalsium tiap 2 minggu setelah petik untuk menjaga pembungaan lanjutan.",
    });
  }
  return result;
}

export function computeRecurringFertilizerPrompts(
  records: PlantingRecord[],
  applications: FertilizerApplication[],
  settings: RecurringNotificationSettings,
  language: AppLanguage,
  referenceDate = new Date()
): RecurringFertilizerPrompt[] {
  const nowMs = referenceDate.getTime();
  const cadenceMs = CADENCE_MS_MAP[settings.cadence] ?? CADENCE_MS_MAP["24h"];
  const prompts: RecurringFertilizerPrompt[] = [];

  for (const record of records) {
    const currentHst = computeHst(record.plantedDate, referenceDate);
    const cycleEndHst = record.varietyId === "crm" ? 115 : 105;
    // Do not continue prompting for completed historical plots past cycle end + 14 days
    if (currentHst > cycleEndHst + 14) continue;

    const baseFertMilestones = getMilestonesForVariety(
      record.varietyId,
      language
    ).filter((ms) => ms.type === "fertilization");

    const maintenanceMilestones = settings.includeBiweeklyHarvestFeed
      ? getBiweeklyMaintenanceMilestones(record, language)
      : [];

    const allMilestones = [...baseFertMilestones, ...maintenanceMilestones];

    for (const ms of allMilestones) {
      if (record.dismissedReminders.includes(ms.id)) continue;

      const alreadyLogged = hasLoggedFertilizerForMilestone(
        record,
        ms.id,
        ms.targetHst,
        applications
      );
      if (alreadyLogged) continue;

      const dueInDays = ms.targetHst - currentHst;
      // Prompt for upcoming within 2 days, due today, or overdue unlogged milestones
      if (dueInDays > 2) continue;

      const promptKey = `${record.id}:${ms.id}`;
      const snoozedUntilIso = settings.snoozedUntilByKey[promptKey];
      const snoozedUntilMs = snoozedUntilIso ? Date.parse(snoozedUntilIso) : 0;
      const isSnoozed = Boolean(snoozedUntilIso && snoozedUntilMs > nowMs);

      const lastNotifiedIso = settings.lastNotifiedByKey[promptKey];
      const lastNotifiedMs = lastNotifiedIso ? Date.parse(lastNotifiedIso) : 0;
      const cadenceElapsed =
        !lastNotifiedIso || Number.isNaN(lastNotifiedMs) || nowMs - lastNotifiedMs >= cadenceMs;

      const isReadyToNotifyNow = settings.enabled && !isSnoozed && cadenceElapsed;
      const preset = getFertilizerPresetForMilestone(ms.id, language);

      prompts.push({
        promptKey,
        recordId: record.id,
        blockName: record.blockName,
        varietyId: record.varietyId,
        milestoneId: ms.id,
        milestoneTitle: ms.title,
        targetHst: ms.targetHst,
        currentHst,
        dueInDays,
        targetDateIso: getTargetDateIso(record.plantedDate, ms.targetHst),
        targetDateFormatted: formatTargetDate(record.plantedDate, ms.targetHst, language),
        suggestedFertilizer: preset.fertilizerType,
        suggestedUnit: preset.unit,
        suggestedQuantity: preset.quantity,
        actionSummary: ms.actionSummary,
        isSnoozed,
        snoozedUntilIso: isSnoozed ? snoozedUntilIso : undefined,
        lastNotifiedIso,
        isReadyToNotifyNow,
        isRecurringMaintenance: ms.id.startsWith("fert-maint-"),
      });
    }
  }

  return prompts.sort((a, b) => {
    if (a.isSnoozed !== b.isSnoozed) return a.isSnoozed ? 1 : -1;
    return a.dueInDays - b.dueInDays;
  });
}

export async function dispatchRecurringBrowserNotification(
  prompt: RecurringFertilizerPrompt,
  language: AppLanguage,
  onClickFocus?: () => void
): Promise<{ delivered: boolean; channel: "browser" | "sw" | "in-app" }> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return { delivered: false, channel: "in-app" };
  }
  if (Notification.permission !== "granted") {
    return { delivered: false, channel: "in-app" };
  }

  const isEn = language === "en";
  const title = isEn
    ? `Log Fertilizer · ${prompt.blockName}`
    : `Catat Pupuk · ${prompt.blockName}`;
  const dueText = formatDueLabel(prompt.dueInDays, language);
  const body = isEn
    ? `${prompt.milestoneTitle} (${dueText}). Suggested: ${prompt.suggestedFertilizer} (${prompt.suggestedQuantity} ${prompt.suggestedUnit}). Tap to log.`
    : `${prompt.milestoneTitle} (${dueText}). Saran: ${prompt.suggestedFertilizer} (${prompt.suggestedQuantity} ${prompt.suggestedUnit}). Ketuk untuk catat.`;

  // Try Service Worker notification first if active (better PWA background/desktop behavior)
  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === "function") {
        await reg.showNotification(title, {
          body,
          tag: `smartchilli-fert-${prompt.promptKey}`,
          renotify: true,
          data: { promptKey: prompt.promptKey, recordId: prompt.recordId },
        } as NotificationOptions);
        return { delivered: true, channel: "sw" };
      }
    }
  } catch {
    // Fall through to standard Notification constructor
  }

  try {
    const notification = new Notification(title, {
      body,
      tag: `smartchilli-fert-${prompt.promptKey}`,
    });
    notification.onclick = () => {
      try {
        window.focus();
      } catch {
        // Ignore focus errors in sandboxed iframes
      }
      onClickFocus?.();
      notification.close();
    };
    return { delivered: true, channel: "browser" };
  } catch {
    return { delivered: false, channel: "in-app" };
  }
}

export function formatCadenceLabel(
  cadence: FertilizerReminderCadence,
  language: AppLanguage
): string {
  const isEn = language === "en";
  if (cadence === "6h") return isEn ? "Every 6 hours" : "Tiap 6 jam";
  if (cadence === "12h") return isEn ? "Every 12 hours" : "Tiap 12 jam";
  return isEn ? "Daily (24 hours)" : "Harian (24 jam)";
}

export function formatRelativeTimestamp(
  iso: string | undefined,
  language: AppLanguage
): string {
  if (!iso) return language === "en" ? "Never sent" : "Belum pernah";
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return "—";
  const diffMin = Math.max(0, Math.round((Date.now() - ts) / 60000));
  if (diffMin < 1) return language === "en" ? "Just now" : "Baru saja";
  if (diffMin < 60) {
    return language === "en" ? `${diffMin}m ago` : `${diffMin} mnt lalu`;
  }
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) {
    return language === "en" ? `${diffHr}h ago` : `${diffHr} jam lalu`;
  }
  const diffDay = Math.round(diffHr / 24);
  return language === "en" ? `${diffDay}d ago` : `${diffDay} hari lalu`;
}
