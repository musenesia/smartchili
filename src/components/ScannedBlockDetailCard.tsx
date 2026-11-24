import {
  CheckCircle2,
  Droplets,
  Plus,
  QrCode,
  Sprout,
  X,
} from "lucide-react";
import { getVarietyLocalized } from "../data/chiliData";
import {
  computeHst,
  formatTargetDate,
  getGrowthStagesForVariety,
  getMilestonesForVariety,
} from "../services/plantingSchedule";
import type {
  AppLanguage,
  FertilizerApplication,
  PlantingRecord,
} from "../types";

interface ScannedBlockDetailCardProps {
  language: AppLanguage;
  record: PlantingRecord;
  isSavedLocally: boolean;
  readOnly?: boolean;
  canPrintQr?: boolean;
  fertilizerApplications: FertilizerApplication[];
  onClose: () => void;
  onSaveToDevice: (record: PlantingRecord) => void;
  onToggleMilestone: (recordId: string, milestoneId: string) => void;
  onOpenQrSign: (recordId: string) => void;
}

export function ScannedBlockDetailCard({
  language,
  record,
  isSavedLocally,
  readOnly = false,
  canPrintQr = true,
  fertilizerApplications,
  onClose,
  onSaveToDevice,
  onToggleMilestone,
  onOpenQrSign,
}: ScannedBlockDetailCardProps) {
  const isEn = language === "en";
  const dayUnit = isEn ? "DAT" : "HST";

  const variety = getVarietyLocalized(record.varietyId, language);
  const hst = computeHst(record.plantedDate);
  const harvestStartHst = record.varietyId === "crm" ? 80 : 75;
  const cycleEndHst = record.varietyId === "crm" ? 115 : 105;
  const stages = getGrowthStagesForVariety(record.varietyId, language);
  const clampedHst = Math.max(0, hst);
  const currentStage =
    stages.find((s) => clampedHst >= s.startHst && clampedHst <= s.endHst) ??
    stages[stages.length - 1] ??
    null;

  const milestones = getMilestonesForVariety(record.varietyId, language);
  const progressPct = Math.max(
    0,
    Math.min(100, Math.round((hst / harvestStartHst) * 100))
  );

  const blockFertilizers = fertilizerApplications
    .filter((f) => f.recordId === record.id)
    .sort((a, b) => b.appliedDate.localeCompare(a.appliedDate));

  return (
    <section
      aria-labelledby="scanned-block-detail-heading"
      className="rounded-xl border-2 border-[#15803D] bg-white p-4 dark:border-[#4ADE80] dark:bg-[#151C16] sm:p-6"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-[#E2E6DF] pb-4 dark:border-[#263228] sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#15803D] dark:text-[#4ADE80]">
            {isEn
              ? "Field QR Record Lookup"
              : "Detail Blok Dari Pemindaian QR"}
          </p>
          <h2
            id="scanned-block-detail-heading"
            className="mt-0.5 font-display text-xl font-bold text-[#141A15] dark:text-[#EDF2EE]"
          >
            {record.blockName}
          </h2>
          <p className="mt-0.5 text-xs text-[#576359] dark:text-[#98A69A]">
            {variety.name} ({variety.shortCode}) · {record.areaNote || "—"} ·{" "}
            {isEn ? `Planted ${record.plantedDate}` : `Tanam ${record.plantedDate}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isSavedLocally && !readOnly && (
            <button
              type="button"
              onClick={() => onSaveToDevice(record)}
              className="inline-flex min-h-[38px] max-w-full items-center gap-1.5 rounded-lg bg-[#15803D] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#166534] sm:whitespace-nowrap dark:bg-[#1FB155] dark:text-[#07140B] dark:hover:bg-[#43C873]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {isEn ? "Save Block to This Device" : "Simpan Blok ke Perangkat Ini"}
              </span>
            </button>
          )}

          {canPrintQr && (
            <button
              type="button"
              onClick={() => onOpenQrSign(record.id)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D7DDD4] bg-[#F8F9F7] px-3 py-1.5 text-xs font-semibold text-[#141A15] hover:border-[#15803D] hover:text-[#15803D] whitespace-nowrap shrink-0 dark:border-[#2E3C30] dark:bg-[#0E120E] dark:text-[#EDF2EE]"
            >
              <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isEn ? "Print QR Sign" : "Cetak Papan QR"}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? "Close block detail" : "Tutup detail blok"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E6DF] text-[#576359] hover:bg-[#F2F4F0] hover:text-[#141A15] dark:border-[#263228] dark:text-[#98A69A] dark:hover:bg-[#1F2920] dark:hover:text-[#EDF2EE]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Key Field Metrics Grid */}
      <div className="grid grid-cols-2 divide-y divide-[#ECEFE9] border-b border-[#ECEFE9] py-2 dark:divide-[#222D24] dark:border-[#222D24] lg:grid-cols-4 lg:divide-x lg:divide-y-0">
        <div className="py-2 pr-4">
          <p className="text-[11px] font-medium text-[#576359] dark:text-[#98A69A]">
            {isEn ? "Crop Age & Stage" : "Usia & Fase Tanaman"}
          </p>
          <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-[#15803D] dark:text-[#4ADE80]">
            {hst >= 0
              ? `${dayUnit} ${hst} / ${cycleEndHst}`
              : isEn
              ? `Starts in ${Math.abs(hst)}d`
              : `Mulai ${Math.abs(hst)}h lagi`}
          </p>
          <p className="mt-0.5 text-xs text-[#465148] dark:text-[#B8C4BA]">
            {currentStage?.label ?? "—"}
          </p>
        </div>

        <div className="py-2 pl-4 lg:px-4">
          <p className="text-[11px] font-medium text-[#576359] dark:text-[#98A69A]">
            {isEn ? "Est. First Harvest" : "Perkiraan Awal Panen"}
          </p>
          <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
            {formatTargetDate(record.plantedDate, harvestStartHst, language)}
          </p>
          <p className="mt-0.5 font-mono text-xs tabular-nums text-[#576359] dark:text-[#98A69A]">
            {progressPct}% {isEn ? "to first pick" : "menuju petik awal"}
          </p>
        </div>

        <div className="py-2 pr-4 lg:px-4">
          <p className="text-[11px] font-medium text-[#576359] dark:text-[#98A69A]">
            {isEn ? "Yield Target / Actual" : "Target / Hasil Panen"}
          </p>
          <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
            {record.actualHarvestKg !== undefined
              ? `${record.actualHarvestKg} kg`
              : record.expectedHarvestKg !== undefined
              ? `${record.expectedHarvestKg} kg`
              : "—"}
          </p>
          <p className="mt-0.5 text-xs text-[#576359] dark:text-[#98A69A]">
            {record.actualHarvestKg !== undefined &&
            record.expectedHarvestKg !== undefined
              ? `${isEn ? "Target" : "Target"} ${record.expectedHarvestKg} kg`
              : record.expectedHarvestKg !== undefined
              ? isEn
                ? "Target estimate"
                : "Estimasi target"
              : isEn
              ? "Not logged yet"
              : "Belum diisi"}
          </p>
        </div>

        <div className="py-2 pl-4">
          <p className="text-[11px] font-medium text-[#576359] dark:text-[#98A69A]">
            {isEn ? "Stage Focus" : "Fokus Perawatan"}
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-[#2D382F] dark:text-[#D5DFD6]">
            {currentStage?.careFocus ?? "—"}
          </p>
        </div>
      </div>

      {/* Milestones + Fertilizer Summary */}
      <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-7">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#576359] dark:text-[#98A69A]">
            <Sprout className="h-3.5 w-3.5 text-[#15803D] dark:text-[#4ADE80]" aria-hidden="true" />
            <span>
              {isEn
                ? "Fertilization & Harvest Checklist"
                : "Daftar Cek Pemupukan & Panen"}
            </span>
          </h3>
          <div className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {milestones.map((ms) => {
              const done = record.completedMilestones.includes(ms.id);
              return (
                <button
                  key={ms.id}
                  type="button"
                  disabled={!isSavedLocally || readOnly}
                  onClick={() => onToggleMilestone(record.id, ms.id)}
                  className={`flex min-h-[36px] items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-left text-xs transition-colors ${
                    done
                      ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#14532D] dark:border-emerald-800/60 dark:bg-[#0D1E17] dark:text-emerald-200"
                      : "border-[#E2E6DF] bg-[#F8F9F7] text-[#2D382F] hover:border-[#9BA59C] dark:border-[#263228] dark:bg-[#0E120E] dark:text-[#D5DFD6]"
                  } disabled:cursor-default disabled:opacity-80`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <CheckCircle2
                      className={`h-3.5 w-3.5 shrink-0 ${
                        done
                          ? "text-[#15803D] dark:text-[#4ADE80]"
                          : "text-[#CBD5C8] dark:text-[#425244]"
                      }`}
                      aria-hidden="true"
                    />
                    <span className={done ? "line-through opacity-75" : ""}>
                      {ms.title}
                    </span>
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-[#576359] dark:text-[#98A69A] shrink-0">
                    {ms.targetHst} {dayUnit}
                  </span>
                </button>
              );
            })}
          </div>
          {!isSavedLocally && (
            <p className="mt-2 text-[11px] text-[#576359] dark:text-[#98A69A]">
              {isEn
                ? "Save this scanned block to your device above to check off tasks in the field."
                : "Simpan blok hasil pindai ini ke perangkat Anda di atas untuk menandai checklist langsung di kebun."}
            </p>
          )}
        </div>

        <div className="min-w-0 lg:col-span-5">
          <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#576359] dark:text-[#98A69A]">
            <Droplets className="h-3.5 w-3.5 text-[#15803D] dark:text-[#4ADE80]" aria-hidden="true" />
            <span>
              {isEn
                ? `Logged Fertilizers (${blockFertilizers.length})`
                : `Riwayat Pemupukan Blok (${blockFertilizers.length})`}
            </span>
          </h3>
          {blockFertilizers.length === 0 ? (
            <p className="mt-2.5 text-xs text-[#576359] dark:text-[#98A69A]">
              {isEn
                ? "No fertilizer applications logged for this block on this device yet."
                : "Belum ada catatan aplikasi pupuk untuk blok ini di perangkat ini."}
            </p>
          ) : (
            <div className="mt-2.5 divide-y divide-[#ECEFE9] dark:divide-[#222D24]">
              {blockFertilizers.slice(0, 4).map((fert) => (
                <div
                  key={fert.id}
                  className="flex items-center justify-between gap-2 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[#141A15] dark:text-[#EDF2EE]">
                      {fert.fertilizerType}
                    </p>
                    {fert.notes && (
                      <p className="truncate text-[11px] text-[#576359] dark:text-[#98A69A]">
                        {fert.notes}
                      </p>
                    )}
                  </div>
                  <div className="text-right font-mono text-[11px] tabular-nums shrink-0">
                    <p className="font-semibold text-[#15803D] dark:text-[#4ADE80]">
                      {fert.quantity} {fert.unit}
                    </p>
                    <p className="text-[#576359] dark:text-[#98A69A]">
                      {fert.appliedDate}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
