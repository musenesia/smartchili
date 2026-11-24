import { getVarietyLocalized } from "../data/chiliData";
import type {
  AppLanguage,
  ChiliVarietyId,
  PlantingMilestone,
  PlantingRecord,
  PlantingReminder,
  ReminderUrgency,
} from "../types";

export function getMilestonesForVariety(
  varietyId: ChiliVarietyId,
  lang: AppLanguage = "id"
): PlantingMilestone[] {
  const harvestStartHst = varietyId === "crm" ? 80 : 75;
  const harvestPeakHst = varietyId === "crm" ? 95 : 88;

  if (lang === "en") {
    return [
      {
        id: "fert-14",
        type: "fertilization",
        targetHst: 14,
        title: "Side-Dress Fertilizer I (Early Vegetative)",
        actionSummary:
          "Apply light balanced NPK (16-16-16) drench around roots to support early leaf and root growth.",
      },
      {
        id: "fert-30",
        type: "fertilization",
        targetHst: 30,
        title: "Side-Dress Fertilizer II (Branching & Flower Buds)",
        actionSummary:
          "Apply NPK + Calcium/Boron to strengthen stems and reduce flower drop during rainy days.",
      },
      {
        id: "fert-45",
        type: "fertilization",
        targetHst: 45,
        title: "Generative Fertilizer (Fruit Sizing)",
        actionSummary:
          "Use high-potassium fertilizer (white KNO3 or ZK) to improve fruit weight and skin firmness against anthracnose.",
      },
      {
        id: "fert-65",
        type: "fertilization",
        targetHst: 65,
        title: "Pre-Harvest Maintenance Feed",
        actionSummary:
          "Top up potassium and micronutrients so first and second picking waves stay uniform.",
      },
      {
        id: "harvest-start",
        type: "harvest",
        targetHst: harvestStartHst,
        title: `Early Harvest Window Starts (${harvestStartHst} DAT)`,
        actionSummary:
          "Start morning picking once dew dries. Separate any spotted pods early and check latest market price.",
      },
      {
        id: "harvest-peak",
        type: "harvest",
        targetHst: harvestPeakHst,
        title: `Peak Harvest Period (${harvestPeakHst} DAT)`,
        actionSummary:
          "Pick every 3–4 days to keep grade-A quality; monitor market trends in Price Advisor.",
      },
    ];
  }

  return [
    {
      id: "fert-14",
      type: "fertilization",
      targetHst: 14,
      title: "Pupuk Susulan I (Pertumbuhan Awal)",
      actionSummary:
        "Kocor NPK seimbang (16-16-16) dosis ringan di sekitar perakaran untuk mendorong daun dan akar sehat.",
    },
    {
      id: "fert-30",
      type: "fertilization",
      targetHst: 30,
      title: "Pupuk Susulan II (Cabang & Bakal Bunga)",
      actionSummary:
        "Berikan NPK + Kalsium/Boron agar batang kokoh dan bakal bunga tidak mudah rontok saat hujan.",
    },
    {
      id: "fert-45",
      type: "fertilization",
      targetHst: 45,
      title: "Pupuk Generatif (Pembesaran Buah)",
      actionSummary:
        "Gunakan pupuk tinggi kalium (KNO3 putih atau ZK) untuk memperkuat kulit buah dan menambah bobot.",
    },
    {
      id: "fert-65",
      type: "fertilization",
      targetHst: 65,
      title: "Pupuk Pemeliharaan Menjelang Panen",
      actionSummary:
        "Tambahkan kalium dan unsur mikro secukupnya agar petikan gelombang awal dan kedua tetap seragam.",
    },
    {
      id: "harvest-start",
      type: "harvest",
      targetHst: harvestStartHst,
      title: `Masuk Periode Panen Awal (${harvestStartHst} HST)`,
      actionSummary:
        "Mulai petik buah merah pagi hari saat embun kering. Pisahkan segera buah berbintik patek dan cek harga pasar.",
    },
    {
      id: "harvest-peak",
      type: "harvest",
      targetHst: harvestPeakHst,
      title: `Periode Panen Puncak (${harvestPeakHst} HST)`,
      actionSummary:
        "Petik rutin tiap 3–4 hari untuk menjaga mutu grade A; pantau pergerakan harga jual di Penasihat Harga.",
    },
  ];
}

export interface GrowthStage {
  id: "vegetatif" | "berbunga" | "pengisian_buah" | "panen";
  label: string;
  shortLabel: string;
  startHst: number;
  endHst: number;
  colorHex: string;
  textHex: string;
  careFocus: string;
}

export function getGrowthStagesForVariety(
  varietyId: ChiliVarietyId,
  lang: AppLanguage = "id"
): GrowthStage[] {
  const harvestStartHst = varietyId === "crm" ? 80 : 75;
  const cycleEndHst = varietyId === "crm" ? 115 : 105;

  if (lang === "en") {
    return [
      {
        id: "vegetatif",
        label: "Early Vegetative",
        shortLabel: "Vegetative",
        startHst: 0,
        endHst: 25,
        colorHex: "#BBF7D0",
        textHex: "#14532D",
        careFocus: "Root establishment, early leaf canopy, and side-dress I (14 DAT).",
      },
      {
        id: "berbunga",
        label: "Branching & Flowering",
        shortLabel: "Flowering",
        startHst: 26,
        endHst: 45,
        colorHex: "#4ADE80",
        textHex: "#14532D",
        careFocus: "Productive branching, calcium/boron feed (30 DAT), and thrips scouting.",
      },
      {
        id: "pengisian_buah",
        label: "Fruit Sizing & Fill",
        shortLabel: "Fruit Fill",
        startHst: 46,
        endHst: harvestStartHst - 1,
        colorHex: "#FBBF24",
        textHex: "#78350F",
        careFocus: "High-potassium feed (45 & 65 DAT) and anthracnose prevention in damp weather.",
      },
      {
        id: "panen",
        label: "Active Harvest",
        shortLabel: "Harvest",
        startHst: harvestStartHst,
        endHst: cycleEndHst,
        colorHex: "#EF4444",
        textHex: "#FFFFFF",
        careFocus: "Staggered picking every 3–4 days, pod sorting, and checking market prices.",
      },
    ];
  }

  return [
    {
      id: "vegetatif",
      label: "Vegetatif Awal",
      shortLabel: "Vegetatif",
      startHst: 0,
      endHst: 25,
      colorHex: "#BBF7D0",
      textHex: "#14532D",
      careFocus: "Penguatan akar, daun awal, dan pupuk susulan I (14 HST).",
    },
    {
      id: "berbunga",
      label: "Cabang & Pembungaan",
      shortLabel: "Berbunga",
      startHst: 26,
      endHst: 45,
      colorHex: "#4ADE80",
      textHex: "#14532D",
      careFocus: "Pembentukan cabang produktif, pupuk kalsium/boron (30 HST), dan pantau thrips.",
    },
    {
      id: "pengisian_buah",
      label: "Pembesaran Buah",
      shortLabel: "Isi Buah",
      startHst: 46,
      endHst: harvestStartHst - 1,
      colorHex: "#FBBF24",
      textHex: "#78350F",
      careFocus: "Pupuk kalium tinggi (45 & 65 HST) dan pencegahan patek saat lembap.",
    },
    {
      id: "panen",
      label: "Periode Panen",
      shortLabel: "Panen",
      startHst: harvestStartHst,
      endHst: cycleEndHst,
      colorHex: "#EF4444",
      textHex: "#FFFFFF",
      careFocus: "Petik bertahap tiap 3–4 hari, sortir buah sehat, dan cek harga jual pasar.",
    },
  ];
}

export function parseLocalIsoDate(yyyyMmDd: string): Date {
  const [y, m, d] = yyyyMmDd.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function formatLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function daysAgoIsoDate(daysAgo: number): string {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  now.setDate(now.getDate() - daysAgo);
  return formatLocalIsoDate(now);
}

export function computeHst(plantedDate: string, referenceDate = new Date()): number {
  const planted = parseLocalIsoDate(plantedDate);
  const today = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const diffMs = today.getTime() - planted.getTime();
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

export function formatTargetDate(
  plantedDate: string,
  targetHst: number,
  lang: AppLanguage = "id"
): string {
  const target = parseLocalIsoDate(plantedDate);
  target.setDate(target.getDate() + targetHst);
  return target.toLocaleDateString(lang === "en" ? "en-US" : "id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function computeRemindersForRecords(
  records: PlantingRecord[],
  lang: AppLanguage = "id",
  referenceDate = new Date()
): PlantingReminder[] {
  const reminders: PlantingReminder[] = [];

  for (const rec of records) {
    const currentHst = computeHst(rec.plantedDate, referenceDate);
    const varietyName = getVarietyLocalized(rec.varietyId, lang).name;
    const milestones = getMilestonesForVariety(rec.varietyId, lang);

    for (const ms of milestones) {
      const dueInDays = ms.targetHst - currentHst;
      const isCompleted = rec.completedMilestones.includes(ms.id);
      const isDismissed = rec.dismissedReminders.includes(ms.id);

      let urgency: ReminderUrgency = "scheduled";
      if (dueInDays <= 2) {
        urgency = "due";
      } else if (dueInDays <= 7) {
        urgency = "upcoming";
      }

      reminders.push({
        reminderKey: `${rec.id}:${ms.id}`,
        recordId: rec.id,
        blockName: rec.blockName,
        varietyId: rec.varietyId,
        varietyName,
        milestone: ms,
        currentHst,
        dueInDays,
        targetDateFormatted: formatTargetDate(rec.plantedDate, ms.targetHst, lang),
        urgency,
        isCompleted,
        isDismissed,
      });
    }
  }

  return reminders.sort((a, b) => a.dueInDays - b.dueInDays);
}

export function formatDueLabel(dueInDays: number, lang: AppLanguage = "id"): string {
  if (lang === "en") {
    if (dueInDays < 0) return `${Math.abs(dueInDays)}d overdue`;
    if (dueInDays === 0) return "Today";
    if (dueInDays === 1) return "Tomorrow";
    return `In ${dueInDays} days`;
  }
  if (dueInDays < 0) return `Lewat ${Math.abs(dueInDays)} hari`;
  if (dueInDays === 0) return "Hari ini";
  if (dueInDays === 1) return "Besok";
  return `${dueInDays} hari lagi`;
}

export function sendBrowserReminderNotification(
  title: string,
  body: string
): boolean {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return false;
  }
  if (Notification.permission !== "granted") {
    return false;
  }
  try {
    new Notification(title, {
      body,
      tag: "smartchilli-reminder",
    });
    return true;
  } catch {
    return false;
  }
}
