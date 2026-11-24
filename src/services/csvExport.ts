import { getVarietyLocalized } from "../data/chiliData";
import {
  computeHst,
  formatLocalIsoDate,
  parseLocalIsoDate,
} from "./plantingSchedule";
import type {
  AppLanguage,
  BenchmarkRunRow,
  FertilizerApplication,
  HarvestLogEntry,
  MarketQaItem,
  PilotFeedbackEntry,
  PlantingRecord,
  PlantScanRecord,
  RegionalPestReport,
} from "../types";
import type { SmartChilliBackupPayload } from "./localStore";

function sanitizeSpreadsheetFormula(raw: string): string {
  if (/^[=+\-@\t\r]/.test(raw)) {
    return `'${raw}`;
  }
  return raw;
}

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : "";
  }
  const safeText = sanitizeSpreadsheetFormula(String(value));
  if (/[",\n\r]/.test(safeText)) {
    return `"${safeText.replace(/"/g, '""')}"`;
  }
  return safeText;
}

function toCsvRow(cells: Array<string | number | null | undefined>): string {
  return cells.map(escapeCsvCell).join(",");
}

export function buildPlantingReportCsv(
  records: PlantingRecord[],
  fertilizerApplications: FertilizerApplication[],
  language: AppLanguage,
  harvestLogs: HarvestLogEntry[] = []
): string {
  const isEn = language === "en";
  const todayIso = formatLocalIsoDate(new Date());
  const recordById = new Map<string, PlantingRecord>();
  for (const r of records) {
    recordById.set(r.id, r);
  }

  const lines: string[] = [];

  // Report Metadata Header
  lines.push(
    toCsvRow([
      isEn ? "SmartChilli Planting & Fertilizer Report" : "Laporan Catatan Tanam & Pemupukan SmartChilli",
      isEn ? `Exported ${todayIso}` : `Diekspor ${todayIso}`,
    ])
  );
  lines.push("");

  // Section 1: Planting Records
  lines.push(
    toCsvRow([
      isEn ? "SECTION 1: PLANTING RECORDS" : "BAGIAN 1: CATATAN BLOK TANAM",
      isEn ? `${records.length} blocks` : `${records.length} blok`,
    ])
  );
  lines.push(
    toCsvRow(
      isEn
        ? [
            "Block Name",
            "Variety",
            "Planted Date",
            "Current Age (DAT)",
            "Area / Plant Note",
            "Expected Harvest (kg)",
            "Actual Harvest (kg)",
            "Success Rate (%)",
            "Completed Milestones",
            "Fertilizer Applications Logged",
            "Created At",
          ]
        : [
            "Nama Blok",
            "Varietas",
            "Tanggal Tanam",
            "Umur Tanaman (HST)",
            "Catatan Luas / Populasi",
            "Target Panen (kg)",
            "Hasil Panen Aktual (kg)",
            "Tingkat Keberhasilan (%)",
            "Siklus Selesai",
            "Jumlah Aplikasi Pupuk",
            "Tanggal Dicatat",
          ]
    )
  );

  if (records.length === 0) {
    lines.push(
      toCsvRow([
        isEn ? "No planting records saved." : "Belum ada catatan blok tanam tersimpan.",
      ])
    );
  } else {
    for (const rec of records) {
      const variety = getVarietyLocalized(rec.varietyId, language);
      const hst = computeHst(rec.plantedDate);
      const fertCount = fertilizerApplications.filter(
        (app) => app.recordId === rec.id
      ).length;
      const expectedKg = rec.expectedHarvestKg ?? null;
      const actualKg = rec.actualHarvestKg ?? null;
      const successRate =
        expectedKg && expectedKg > 0 && actualKg !== null
          ? Math.round((actualKg / expectedKg) * 100)
          : null;

      lines.push(
        toCsvRow([
          rec.blockName,
          variety.name,
          rec.plantedDate,
          hst,
          rec.areaNote,
          expectedKg,
          actualKg,
          successRate !== null ? `${successRate}%` : "",
          rec.completedMilestones.join("; "),
          fertCount,
          rec.createdAt,
        ])
      );
    }
  }

  lines.push("");

  // Section 2: Fertilizer Application Logs
  const sortedApps = [...fertilizerApplications].sort((a, b) =>
    b.appliedDate.localeCompare(a.appliedDate)
  );

  lines.push(
    toCsvRow([
      isEn ? "SECTION 2: FERTILIZER APPLICATION LOGS" : "BAGIAN 2: RIWAYAT APLIKASI PUPUK",
      isEn ? `${sortedApps.length} entries` : `${sortedApps.length} catatan`,
    ])
  );
  lines.push(
    toCsvRow(
      isEn
        ? [
            "Application Date",
            "Crop Block",
            "Variety",
            "Crop Age at Application (DAT)",
            "Fertilizer Type",
            "Quantity",
            "Unit",
            "Field Notes",
          ]
        : [
            "Tanggal Aplikasi",
            "Blok Tanam",
            "Varietas",
            "Umur Saat Pemupukan (HST)",
            "Jenis Pupuk",
            "Jumlah",
            "Satuan",
            "Catatan Lapangan",
          ]
    )
  );

  if (sortedApps.length === 0) {
    lines.push(
      toCsvRow([
        isEn
          ? "No fertilizer application logs recorded."
          : "Belum ada catatan aplikasi pupuk tersimpan.",
      ])
    );
  } else {
    for (const app of sortedApps) {
      const block = recordById.get(app.recordId);
      const varietyName = block
        ? getVarietyLocalized(block.varietyId, language).name
        : "";
      const ageAtApp = block
        ? computeHst(block.plantedDate, parseLocalIsoDate(app.appliedDate))
        : "";

      lines.push(
        toCsvRow([
          app.appliedDate,
          block ? block.blockName : app.recordId,
          varietyName,
          ageAtApp,
          app.fertilizerType,
          app.quantity,
          app.unit,
          app.notes ?? "",
        ])
      );
    }
  }

  lines.push("");

  // Section 3: Harvest Yield Logs
  const sortedHarvests = [...harvestLogs].sort((a, b) =>
    b.harvestDate.localeCompare(a.harvestDate)
  );

  lines.push(
    toCsvRow([
      isEn ? "SECTION 3: HARVEST & YIELD LOGS" : "BAGIAN 3: CATATAN PANEN & HASIL",
      isEn ? `${sortedHarvests.length} entries` : `${sortedHarvests.length} catatan`,
    ])
  );
  lines.push(
    toCsvRow(
      isEn
        ? [
            "Harvest Date",
            "Crop Block",
            "Variety",
            "Crop Age at Harvest (DAT)",
            "Logging Cadence",
            "Yield (kg)",
            "Picking Notes",
          ]
        : [
            "Tanggal Panen",
            "Blok Tanam",
            "Varietas",
            "Umur Saat Panen (HST)",
            "Frekuensi Catatan",
            "Hasil Panen (kg)",
            "Catatan Petikan",
          ]
    )
  );

  if (sortedHarvests.length === 0) {
    lines.push(
      toCsvRow([
        isEn
          ? "No harvest yield logs recorded."
          : "Belum ada catatan hasil panen tersimpan.",
      ])
    );
  } else {
    for (const item of sortedHarvests) {
      const block = recordById.get(item.recordId);
      const varietyName = block
        ? getVarietyLocalized(block.varietyId, language).name
        : "";
      const ageAtHarvest = block
        ? computeHst(block.plantedDate, parseLocalIsoDate(item.harvestDate))
        : "";
      const cadenceLabel =
        item.cadence === "daily"
          ? isEn
            ? "Daily"
            : "Harian"
          : isEn
          ? "Weekly"
          : "Mingguan";

      lines.push(
        toCsvRow([
          item.harvestDate,
          block ? block.blockName : item.recordId,
          varietyName,
          ageAtHarvest,
          cadenceLabel,
          item.amountKg,
          item.notes ?? "",
        ])
      );
    }
  }

  return lines.join("\r\n");
}

export function downloadPlantingCsvReport(
  records: PlantingRecord[],
  fertilizerApplications: FertilizerApplication[],
  language: AppLanguage,
  harvestLogs: HarvestLogEntry[] = []
): string {
  const csvContent = buildPlantingReportCsv(
    records,
    fertilizerApplications,
    language,
    harvestLogs
  );
  const dateStamp = formatLocalIsoDate(new Date());
  const fileName = `smartchilli-planting-report-${dateStamp}.csv`;

  // Prefix UTF-8 BOM so Excel / Google Sheets renders special characters (e.g., m²) cleanly
  const blob = new Blob([`\uFEFF${csvContent}`], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return fileName;
}

export function buildHarvestYieldCsv(
  records: PlantingRecord[],
  harvestLogs: HarvestLogEntry[],
  language: AppLanguage
): string {
  const isEn = language === "en";
  const todayIso = formatLocalIsoDate(new Date());
  const recordById = new Map<string, PlantingRecord>();
  for (const r of records) {
    recordById.set(r.id, r);
  }

  // Group harvest logs by recordId in chronological order for per-plot totals & running cumulative kg
  const logsAsc = [...harvestLogs].sort((a, b) =>
    a.harvestDate.localeCompare(b.harvestDate)
  );
  const cumulativeByLogId = new Map<string, number>();
  const plotAggregates = new Map<
    string,
    { loggedKg: number; count: number; latestDate: string }
  >();

  for (const entry of logsAsc) {
    const prev = plotAggregates.get(entry.recordId) || {
      loggedKg: 0,
      count: 0,
      latestDate: "",
    };
    const nextLoggedKg = Math.round((prev.loggedKg + entry.amountKg) * 10) / 10;
    cumulativeByLogId.set(entry.id, nextLoggedKg);
    plotAggregates.set(entry.recordId, {
      loggedKg: nextLoggedKg,
      count: prev.count + 1,
      latestDate:
        !prev.latestDate || entry.harvestDate > prev.latestDate
          ? entry.harvestDate
          : prev.latestDate,
    });
  }

  const totalExpectedKg =
    Math.round(
      records.reduce((s, r) => s + (r.expectedHarvestKg || 0), 0) * 10
    ) / 10;
  const totalLoggedKg =
    Math.round(harvestLogs.reduce((s, h) => s + h.amountKg, 0) * 10) / 10;
  const totalActualFieldKg =
    Math.round(
      records.reduce(
        (s, r) =>
          s +
          (plotAggregates.get(r.id)?.loggedKg ?? r.actualHarvestKg ?? 0),
        0
      ) * 10
    ) / 10;
  const overallAttainmentPct =
    totalExpectedKg > 0
      ? Math.round((totalActualFieldKg / totalExpectedKg) * 100)
      : null;

  const lines: string[] = [];

  lines.push(
    toCsvRow([
      isEn
        ? "SmartChilli Harvest & Yield Record"
        : "Laporan Panen & Total Hasil Kebun SmartChilli",
      isEn ? `Exported ${todayIso}` : `Diekspor ${todayIso}`,
    ])
  );
  lines.push("");

  // Section 1: Total Yield Summary
  lines.push(
    toCsvRow([
      isEn ? "SECTION 1: TOTAL YIELD SUMMARY" : "BAGIAN 1: RINGKASAN TOTAL HASIL PANEN",
    ])
  );
  lines.push(
    toCsvRow(
      isEn
        ? ["Metric", "Value"]
        : ["Metrik", "Nilai"]
    )
  );
  lines.push(
    toCsvRow([
      isEn ? "Total Planting Plots" : "Jumlah Blok Tanam",
      records.length,
    ])
  );
  lines.push(
    toCsvRow([
      isEn ? "Total Harvest Logs" : "Jumlah Catatan Petik",
      harvestLogs.length,
    ])
  );
  lines.push(
    toCsvRow([
      isEn ? "Total Expected Yield (kg)" : "Total Target Panen (kg)",
      totalExpectedKg,
    ])
  );
  lines.push(
    toCsvRow([
      isEn ? "Total Logged Yield (kg)" : "Total Hasil Petik Tercatat (kg)",
      totalLoggedKg,
    ])
  );
  lines.push(
    toCsvRow([
      isEn ? "Total Actual Yield Across Plots (kg)" : "Total Realisasi Panen Seluruh Blok (kg)",
      totalActualFieldKg,
    ])
  );
  lines.push(
    toCsvRow([
      isEn ? "Overall Yield Attainment (%)" : "Persentase Capaian Target (%)",
      overallAttainmentPct !== null ? `${overallAttainmentPct}%` : "",
    ])
  );
  lines.push("");

  // Section 2: Planting Plot History & Per-Plot Totals
  lines.push(
    toCsvRow([
      isEn
        ? "SECTION 2: PLANTING PLOT HISTORY & TOTAL YIELD"
        : "BAGIAN 2: RIWAYAT BLOK TANAM & TOTAL HASIL",
      isEn ? `${records.length} plots` : `${records.length} blok`,
    ])
  );
  lines.push(
    toCsvRow(
      isEn
        ? [
            "Block Name",
            "Variety",
            "Planted Date",
            "Current Age (DAT)",
            "Area / Plant Note",
            "Expected Yield (kg)",
            "Logged Harvest Sum (kg)",
            "Recorded Actual Yield (kg)",
            "Yield Attainment (%)",
            "Picking Entries",
            "Latest Harvest Date",
            "Completed Milestones",
            "Created At",
          ]
        : [
            "Nama Blok",
            "Varietas",
            "Tanggal Tanam",
            "Umur Tanaman (HST)",
            "Catatan Luas / Populasi",
            "Target Panen (kg)",
            "Total Petik Tercatat (kg)",
            "Hasil Aktual Blok (kg)",
            "Capaian Target (%)",
            "Jumlah Petikan",
            "Tanggal Panen Terakhir",
            "Tahap Selesai",
            "Tanggal Dicatat",
          ]
    )
  );

  if (records.length === 0) {
    lines.push(
      toCsvRow([
        isEn ? "No planting plots saved." : "Belum ada blok tanam tersimpan.",
      ])
    );
  } else {
    for (const rec of records) {
      const variety = getVarietyLocalized(rec.varietyId, language);
      const hst = computeHst(rec.plantedDate);
      const agg = plotAggregates.get(rec.id);
      const loggedKg = agg ? agg.loggedKg : 0;
      const actualKg = rec.actualHarvestKg ?? (agg ? agg.loggedKg : null);
      const expectedKg = rec.expectedHarvestKg ?? null;
      const attainment =
        expectedKg && expectedKg > 0 && actualKg !== null
          ? `${Math.round((actualKg / expectedKg) * 100)}%`
          : "";

      lines.push(
        toCsvRow([
          rec.blockName,
          variety.name,
          rec.plantedDate,
          hst,
          rec.areaNote,
          expectedKg,
          loggedKg,
          actualKg,
          attainment,
          agg ? agg.count : 0,
          agg ? agg.latestDate : "",
          rec.completedMilestones.join("; "),
          rec.createdAt,
        ])
      );
    }
  }

  lines.push("");

  // Section 3: Harvest Picking Logs
  const logsDesc = [...logsAsc].reverse();
  lines.push(
    toCsvRow([
      isEn ? "SECTION 3: HARVEST LOGS" : "BAGIAN 3: LOG PETIK PANEN HARIAN / MINGGUAN",
      isEn ? `${logsDesc.length} entries` : `${logsDesc.length} catatan`,
    ])
  );
  lines.push(
    toCsvRow(
      isEn
        ? [
            "Harvest Date",
            "Crop Block",
            "Variety",
            "Crop Age at Harvest (DAT)",
            "Cadence",
            "Harvest Amount (kg)",
            "Plot Cumulative Yield (kg)",
            "Notes",
          ]
        : [
            "Tanggal Panen",
            "Blok Tanam",
            "Varietas",
            "Umur Saat Panen (HST)",
            "Frekuensi",
            "Jumlah Panen (kg)",
            "Akumulasi Hasil Blok (kg)",
            "Catatan",
          ]
    )
  );

  if (logsDesc.length === 0) {
    lines.push(
      toCsvRow([
        isEn
          ? "No harvest logs recorded."
          : "Belum ada catatan panen tersimpan.",
      ])
    );
  } else {
    for (const item of logsDesc) {
      const block = recordById.get(item.recordId);
      const varietyName = block
        ? getVarietyLocalized(block.varietyId, language).name
        : "";
      const ageAtHarvest = block
        ? computeHst(block.plantedDate, parseLocalIsoDate(item.harvestDate))
        : "";
      const cadenceLabel =
        item.cadence === "daily"
          ? isEn
            ? "Daily"
            : "Harian"
          : isEn
          ? "Weekly"
          : "Mingguan";

      lines.push(
        toCsvRow([
          item.harvestDate,
          block ? block.blockName : item.recordId,
          varietyName,
          ageAtHarvest,
          cadenceLabel,
          item.amountKg,
          cumulativeByLogId.get(item.id) ?? item.amountKg,
          item.notes ?? "",
        ])
      );
    }
  }

  return lines.join("\r\n");
}

export function downloadHarvestYieldCsv(
  records: PlantingRecord[],
  harvestLogs: HarvestLogEntry[],
  language: AppLanguage
): string {
  const csvContent = buildHarvestYieldCsv(records, harvestLogs, language);
  const dateStamp = formatLocalIsoDate(new Date());
  const fileName = `smartchilli-harvest-yield-${dateStamp}.csv`;

  const blob = new Blob([`\uFEFF${csvContent}`], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return fileName;
}

function triggerTextDownload(
  content: string,
  fileName: string,
  mimeType: string,
  withBom = false
): string {
  const payload = withBom ? `\uFEFF${content}` : content;
  const blob = new Blob([payload], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return fileName;
}

export function downloadFertilizerLogsCsv(
  records: PlantingRecord[],
  fertilizerApplications: FertilizerApplication[],
  language: AppLanguage
): string {
  const isEn = language === "en";
  const recordById = new Map(records.map((r) => [r.id, r]));
  const sorted = [...fertilizerApplications].sort((a, b) =>
    b.appliedDate.localeCompare(a.appliedDate)
  );
  const lines: string[] = [
    toCsvRow(
      isEn
        ? [
            "Application Date",
            "Crop Block",
            "Variety",
            "Age at Application (DAT)",
            "Fertilizer Type",
            "Quantity",
            "Unit",
            "Field Notes",
          ]
        : [
            "Tanggal Aplikasi",
            "Blok Tanam",
            "Varietas",
            "Umur Saat Pemupukan (HST)",
            "Jenis Pupuk",
            "Jumlah",
            "Satuan",
            "Catatan Lapangan",
          ]
    ),
  ];

  for (const app of sorted) {
    const block = recordById.get(app.recordId);
    const varietyName = block
      ? getVarietyLocalized(block.varietyId, language).name
      : "";
    const age = block
      ? computeHst(block.plantedDate, parseLocalIsoDate(app.appliedDate))
      : "";
    lines.push(
      toCsvRow([
        app.appliedDate,
        block ? block.blockName : app.recordId,
        varietyName,
        age,
        app.fertilizerType,
        app.quantity,
        app.unit,
        app.notes ?? "",
      ])
    );
  }

  const fileName = `smartchilli-fertilizer-logs-${formatLocalIsoDate(new Date())}.csv`;
  return triggerTextDownload(lines.join("\r\n"), fileName, "text/csv;charset=utf-8;", true);
}

export function downloadScanHistoryCsv(
  scanHistory: PlantScanRecord[],
  language: AppLanguage
): string {
  const isEn = language === "en";
  const lines: string[] = [
    toCsvRow(
      isEn
        ? [
            "Timestamp",
            "Variety",
            "Plant Organ",
            "Diagnosis",
            "Category",
            "Severity",
            "Confidence (%)",
            "Engine",
            "Offline at Scan",
            "Latency (ms)",
            "Summary",
          ]
        : [
            "Waktu",
            "Varietas",
            "Bagian Tanaman",
            "Diagnosis",
            "Kategori",
            "Tingkat Keparahan",
            "Keyakinan (%)",
            "Mesin AI",
            "Luring Saat Pindai",
            "Latensi (ms)",
            "Ringkasan",
          ]
    ),
  ];

  for (const scan of scanHistory) {
    lines.push(
      toCsvRow([
        scan.timestamp,
        scan.varietyLabel,
        scan.organType,
        scan.diagnosis.diagnosisName,
        scan.diagnosis.category,
        scan.diagnosis.severityLevel,
        scan.diagnosis.confidencePercent,
        scan.engine,
        scan.offlineAtTime ? (isEn ? "Yes" : "Ya") : isEn ? "No" : "Tidak",
        scan.latencyMs,
        scan.diagnosis.summarySimpleBahasa,
      ])
    );
  }

  const fileName = `smartchilli-plant-scans-${formatLocalIsoDate(new Date())}.csv`;
  return triggerTextDownload(lines.join("\r\n"), fileName, "text/csv;charset=utf-8;", true);
}

export function downloadPestReportsCsv(
  pestReports: RegionalPestReport[],
  language: AppLanguage
): string {
  const isEn = language === "en";
  const sorted = [...pestReports].sort((a, b) =>
    b.reportedDate.localeCompare(a.reportedDate)
  );
  const lines: string[] = [
    toCsvRow(
      isEn
        ? [
            "Reported Date",
            "Region",
            "Reporter",
            "Disease / Pest Category",
            "Variety",
            "Severity",
            "Affected Hectares (ha)",
            "Agronomist Verified",
            "Latitude",
            "Longitude",
            "Notes",
          ]
        : [
            "Tanggal Lapor",
            "Wilayah Sentra",
            "Pelapor",
            "Kategori Penyakit / Hama",
            "Varietas",
            "Keparahan",
            "Luas Terdampak (ha)",
            "Terverifikasi Agronomis",
            "Lintang",
            "Bujur",
            "Catatan",
          ]
    ),
  ];

  for (const r of sorted) {
    lines.push(
      toCsvRow([
        r.reportedDate,
        r.regionLabel,
        r.reporterLabel,
        r.diseaseKey,
        getVarietyLocalized(r.varietyId, language).shortCode,
        r.severity,
        r.affectedHectares,
        r.verifiedByAgronomist ? (isEn ? "Yes" : "Ya") : isEn ? "No" : "Tidak",
        r.lat,
        r.lng,
        r.notes,
      ])
    );
  }

  const fileName = `smartchilli-pest-reports-${formatLocalIsoDate(new Date())}.csv`;
  return triggerTextDownload(lines.join("\r\n"), fileName, "text/csv;charset=utf-8;", true);
}

export function downloadPilotAndMarketCsv(
  qaHistory: MarketQaItem[],
  pilotFeedback: PilotFeedbackEntry[],
  benchmarkRows: BenchmarkRunRow[],
  language: AppLanguage
): string {
  const isEn = language === "en";
  const lines: string[] = [];

  lines.push(
    toCsvRow([
      isEn ? "SECTION 1: FARMER GROUP PILOT FEEDBACK" : "BAGIAN 1: UMPAN BALIK UJI PILOT",
      pilotFeedback.length,
    ])
  );
  lines.push(
    toCsvRow(
      isEn
        ? [
            "Date",
            "Farmer Group",
            "Region",
            "Members",
            "Clarity Rating",
            "Timing Rating",
            "Language Rating",
            "Spray Reduction",
            "Planting Shift",
            "Notes",
          ]
        : [
            "Tanggal",
            "Kelompok Tani",
            "Wilayah",
            "Anggota",
            "Skor Kejelasan",
            "Skor Ketepatan Waktu",
            "Skor Bahasa",
            "Pengurangan Semprot",
            "Perubahan Tanam",
            "Catatan",
          ]
    )
  );
  for (const f of pilotFeedback) {
    lines.push(
      toCsvRow([
        f.createdAt,
        f.groupName,
        f.region,
        f.memberCount,
        f.diagnosisClarityRating,
        f.timingUsefulnessRating,
        f.languageEaseRating,
        f.sprayReductionReported,
        f.plantingChangeReported,
        f.notes,
      ])
    );
  }

  lines.push("");
  lines.push(
    toCsvRow([
      isEn ? "SECTION 2: MARKET Q&A LOGS" : "BAGIAN 2: RIWAYAT TANYA JAWAB PASAR",
      qaHistory.length,
    ])
  );
  lines.push(
    toCsvRow(
      isEn
        ? ["Timestamp", "Question", "Engine", "Latency (ms)", "Answer Summary"]
        : ["Waktu", "Pertanyaan", "Mesin AI", "Latensi (ms)", "Ringkasan Jawaban"]
    )
  );
  for (const q of qaHistory) {
    lines.push(
      toCsvRow([
        q.timestamp,
        q.question,
        q.engine,
        q.latencyMs,
        q.response.answerSimpleBahasa,
      ])
    );
  }

  lines.push("");
  lines.push(
    toCsvRow([
      isEn ? "SECTION 3: HELD-OUT DIAGNOSTIC BENCHMARK" : "BAGIAN 3: HASIL UJI SET TERPISAH",
      benchmarkRows.length,
    ])
  );
  lines.push(
    toCsvRow(
      isEn
        ? ["Sample ID", "Title", "Expected", "Predicted", "Confidence (%)", "Matched", "Latency (ms)"]
        : ["ID Sampel", "Judul", "Label Asli", "Prediksi", "Keyakinan (%)", "Cocok", "Latensi (ms)"]
    )
  );
  for (const row of benchmarkRows) {
    lines.push(
      toCsvRow([
        row.sampleId,
        row.title,
        row.expectedLabel,
        row.predictedLabel,
        row.confidencePercent,
        row.matched ? "TRUE" : "FALSE",
        row.latencyMs,
      ])
    );
  }

  const fileName = `smartchilli-pilot-market-${formatLocalIsoDate(new Date())}.csv`;
  return triggerTextDownload(lines.join("\r\n"), fileName, "text/csv;charset=utf-8;", true);
}

export function downloadJsonBackup(payload: SmartChilliBackupPayload): string {
  const fileName = `smartchilli-backup-${formatLocalIsoDate(new Date())}.json`;
  const json = JSON.stringify(payload, null, 2);
  return triggerTextDownload(json, fileName, "application/json;charset=utf-8;", false);
}


