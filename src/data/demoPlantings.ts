import { daysAgoIsoDate } from "../services/plantingSchedule";
import type {
  AppLanguage,
  FertilizerApplication,
  HarvestLogEntry,
  PlantingRecord,
} from "../types";

export interface DemoPlantingDataset {
  records: PlantingRecord[];
  fertilizerApplications: FertilizerApplication[];
  harvestLogs: HarvestLogEntry[];
}

export function buildDemoPlantingDataset(
  language: AppLanguage = "id"
): DemoPlantingDataset {
  const isEn = language === "en";
  const createdLabel = new Date().toLocaleDateString(isEn ? "en-US" : "id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const records: PlantingRecord[] = [
    {
      id: "demo-block-north-cmk",
      blockName: isEn
        ? "North Block A — Curly Red Chili"
        : "Blok Utara A — Cabai Merah Keriting",
      varietyId: "cmk",
      plantedDate: daysAgoIsoDate(68),
      areaNote: isEn ? "1,800 plants · 2,400 sqm" : "1.800 batang · 2.400 m²",
      expectedHarvestKg: 1440,
      completedMilestones: ["fert-14", "fert-30", "fert-45", "fert-65"],
      dismissedReminders: [],
      createdAt: createdLabel,
    },
    {
      id: "demo-block-east-crm",
      blockName: isEn
        ? "East Block B — Bird's Eye Chili"
        : "Blok Timur B — Cabai Rawit Merah",
      varietyId: "crm",
      plantedDate: daysAgoIsoDate(86),
      areaNote: isEn ? "1,500 plants · 2,000 sqm" : "1.500 batang · 2.000 m²",
      expectedHarvestKg: 1170,
      actualHarvestKg: 985,
      completedMilestones: [
        "fert-14",
        "fert-30",
        "fert-45",
        "fert-65",
        "harvest-start",
      ],
      dismissedReminders: [],
      createdAt: createdLabel,
    },
    {
      id: "demo-block-south-cmb",
      blockName: isEn
        ? "South Block C — Big Red Chili"
        : "Blok Selatan C — Cabai Merah Besar",
      varietyId: "cmb",
      plantedDate: daysAgoIsoDate(101),
      areaNote: isEn ? "1,280 plants · 1,600 sqm" : "1.280 batang · 1.600 m²",
      expectedHarvestKg: 1280,
      actualHarvestKg: 1215,
      completedMilestones: [
        "fert-14",
        "fert-30",
        "fert-45",
        "fert-65",
        "harvest-start",
        "harvest-peak",
      ],
      dismissedReminders: [],
      createdAt: createdLabel,
    },
    {
      id: "demo-block-valley-crm",
      blockName: isEn
        ? "Valley Block D — Flowering Rawit"
        : "Blok Lembah D — Rawit Fase Berbunga",
      varietyId: "crm",
      plantedDate: daysAgoIsoDate(31),
      areaNote: isEn ? "1,400 plants · 1,800 sqm" : "1.400 batang · 1.800 m²",
      expectedHarvestKg: 1090,
      completedMilestones: ["fert-14"],
      dismissedReminders: [],
      createdAt: createdLabel,
    },
    {
      id: "demo-block-west-cmk",
      blockName: isEn
        ? "West Block E — Young CMK Plot"
        : "Blok Barat E — Bibit Muda CMK",
      varietyId: "cmk",
      plantedDate: daysAgoIsoDate(15),
      areaNote: isEn ? "1,000 plants · 1,350 sqm" : "1.000 batang · 1.350 m²",
      expectedHarvestKg: 800,
      completedMilestones: [],
      dismissedReminders: [],
      createdAt: createdLabel,
    },
  ];

  const fertilizerApplications: FertilizerApplication[] = [
    {
      id: "demo-fert-1",
      recordId: "demo-block-north-cmk",
      fertilizerType: "KNO3 Putih (Kalium Nitrat)",
      quantity: 18,
      unit: "kg",
      appliedDate: daysAgoIsoDate(3),
      notes: isEn
        ? "Pre-harvest potassium boost for firmer fruit skin."
        : "Penguatan kalium menjelang petik pertama agar kulit buah kokoh.",
      createdAt: createdLabel,
    },
    {
      id: "demo-fert-2",
      recordId: "demo-block-north-cmk",
      fertilizerType: "NPK Grower 15-09-20",
      quantity: 22,
      unit: "kg",
      appliedDate: daysAgoIsoDate(23),
      notes: isEn
        ? "Generative root drench during early fruit sizing."
        : "Kocor fase generatif awal saat pembesaran bakal buah.",
      createdAt: createdLabel,
    },
    {
      id: "demo-fert-3",
      recordId: "demo-block-north-cmk",
      fertilizerType: "Kalsium Nitrat + Boron",
      quantity: 8,
      unit: "kg",
      appliedDate: daysAgoIsoDate(38),
      notes: isEn
        ? "Prevented flower drop during rainy afternoon spells."
        : "Mencegah kerontokan bunga saat hujan sore hari.",
      createdAt: createdLabel,
    },
    {
      id: "demo-fert-4",
      recordId: "demo-block-east-crm",
      fertilizerType: "ZK (Kalium Sulfat)",
      quantity: 15,
      unit: "kg",
      appliedDate: daysAgoIsoDate(10),
      notes: isEn
        ? "Maintains picking quality across wave 2–3 harvest."
        : "Menjaga bobot dan mutu buah pada petikan gelombang 2–3.",
      createdAt: createdLabel,
    },
    {
      id: "demo-fert-5",
      recordId: "demo-block-east-crm",
      fertilizerType: "NPK 16-16-16",
      quantity: 20,
      unit: "kg",
      appliedDate: daysAgoIsoDate(56),
      notes: isEn
        ? "Side-dress II at productive branching."
        : "Pupuk susulan II saat pembentukan cabang produktif.",
      createdAt: createdLabel,
    },
    {
      id: "demo-fert-6",
      recordId: "demo-block-south-cmb",
      fertilizerType: "KNO3 Putih + Mikro",
      quantity: 16,
      unit: "kg",
      appliedDate: daysAgoIsoDate(28),
      notes: isEn
        ? "Applied between harvest waves; reduced fruit cracking."
        : "Aplikasi sela gelombang panen; buah lebih padat dan mulus.",
      createdAt: createdLabel,
    },
    {
      id: "demo-fert-7",
      recordId: "demo-block-valley-crm",
      fertilizerType: "NPK 16-16-16",
      quantity: 12,
      unit: "kg",
      appliedDate: daysAgoIsoDate(17),
      notes: isEn
        ? "14 DAT vegetative root drench (200 mL/plant)."
        : "Kocor vegetatif 14 HST dosis ringan (200 mL/tanaman).",
      createdAt: createdLabel,
    },
    {
      id: "demo-fert-8",
      recordId: "demo-block-west-cmk",
      fertilizerType: "Pupuk Organik Cair (POC)",
      quantity: 6,
      unit: "L",
      appliedDate: daysAgoIsoDate(7),
      notes: isEn
        ? "Early root recovery 1 week after transplanting."
        : "Pemulihan perakaran 1 minggu setelah pindah tanam.",
      createdAt: createdLabel,
    },
  ];

  const harvestLogs: HarvestLogEntry[] = [
    {
      id: "demo-harvest-east-1",
      recordId: "demo-block-east-crm",
      harvestDate: daysAgoIsoDate(14),
      amountKg: 145,
      cadence: "weekly",
      notes: isEn
        ? "Week 1 first picking · bright red Grade A"
        : "Panen minggu ke-1 · petikan awal mutu A",
      createdAt: createdLabel,
    },
    {
      id: "demo-harvest-east-2",
      recordId: "demo-block-east-crm",
      harvestDate: daysAgoIsoDate(10),
      amountKg: 190,
      cadence: "weekly",
      notes: isEn
        ? "Week 2 wave · consistent fruit size"
        : "Gelombang minggu ke-2 · ukuran buah seragam",
      createdAt: createdLabel,
    },
    {
      id: "demo-harvest-east-3",
      recordId: "demo-block-east-crm",
      harvestDate: daysAgoIsoDate(7),
      amountKg: 215,
      cadence: "weekly",
      notes: isEn
        ? "Week 3 picking · post-KNO3 boost"
        : "Petikan minggu ke-3 · pasca pemupukan kalium",
      createdAt: createdLabel,
    },
    {
      id: "demo-harvest-east-4",
      recordId: "demo-block-east-crm",
      harvestDate: daysAgoIsoDate(3),
      amountKg: 240,
      cadence: "weekly",
      notes: isEn
        ? "Peak flush wave · sorted at shed"
        : "Puncak petikan · disortir di saung kebun",
      createdAt: createdLabel,
    },
    {
      id: "demo-harvest-east-5",
      recordId: "demo-block-east-crm",
      harvestDate: daysAgoIsoDate(1),
      amountKg: 195,
      cadence: "daily",
      notes: isEn
        ? "Daily selective morning harvest"
        : "Petik selektif harian pagi hari",
      createdAt: createdLabel,
    },
    {
      id: "demo-harvest-south-1",
      recordId: "demo-block-south-cmb",
      harvestDate: daysAgoIsoDate(24),
      amountKg: 185,
      cadence: "weekly",
      notes: isEn
        ? "First big red harvest wave"
        : "Gelombang panen awal cabai besar",
      createdAt: createdLabel,
    },
    {
      id: "demo-harvest-south-2",
      recordId: "demo-block-south-cmb",
      harvestDate: daysAgoIsoDate(17),
      amountKg: 260,
      cadence: "weekly",
      notes: isEn
        ? "Week 2 picking · wholesale market batch"
        : "Petikan minggu ke-2 · kiriman pasar induk",
      createdAt: createdLabel,
    },
    {
      id: "demo-harvest-south-3",
      recordId: "demo-block-south-cmb",
      harvestDate: daysAgoIsoDate(11),
      amountKg: 310,
      cadence: "weekly",
      notes: isEn
        ? "Peak volume picking · thick flesh Grade A"
        : "Volume puncak · daging buah tebal kelas A",
      createdAt: createdLabel,
    },
    {
      id: "demo-harvest-south-4",
      recordId: "demo-block-south-cmb",
      harvestDate: daysAgoIsoDate(5),
      amountKg: 275,
      cadence: "weekly",
      notes: isEn
        ? "Late peak harvest · zero anthracnose"
        : "Panen puncak lanjutan · bebas antraknosa",
      createdAt: createdLabel,
    },
    {
      id: "demo-harvest-south-5",
      recordId: "demo-block-south-cmb",
      harvestDate: daysAgoIsoDate(2),
      amountKg: 185,
      cadence: "daily",
      notes: isEn
        ? "Daily follow-up pick along rows 1–6"
        : "Petikan harian lanjutan baris 1–6",
      createdAt: createdLabel,
    },
  ];

  return { records, fertilizerApplications, harvestLogs };
}
