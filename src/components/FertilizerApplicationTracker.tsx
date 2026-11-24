import { useEffect, useMemo, useRef, useState } from "react";
import { FlaskConical, Lock, Plus, Search, Trash2 } from "lucide-react";
import { getVarietyLocalized } from "../data/chiliData";
import {
  computeHst,
  formatLocalIsoDate,
  parseLocalIsoDate,
} from "../services/plantingSchedule";
import type {
  AppLanguage,
  FertilizerApplication,
  FertilizerPrefillDraft,
  FertilizerUnit,
  PlantingRecord,
} from "../types";

interface FertilizerApplicationTrackerProps {
  language: AppLanguage;
  records: PlantingRecord[];
  applications: FertilizerApplication[];
  readOnly?: boolean;
  prefillDraft?: FertilizerPrefillDraft | null;
  onAddApplication: (entry: FertilizerApplication, completedMilestoneId?: string) => void;
  onDeleteApplication: (id: string) => void;
}

const FERTILIZER_PRESETS: Array<{
  idLabel: string;
  enLabel: string;
  defaultUnit: FertilizerUnit;
}> = [
  { idLabel: "NPK 16-16-16", enLabel: "NPK 16-16-16", defaultUnit: "kg" },
  { idLabel: "Urea", enLabel: "Urea", defaultUnit: "kg" },
  { idLabel: "KNO3 Putih", enLabel: "White KNO3", defaultUnit: "kg" },
  { idLabel: "KCl", enLabel: "KCl (Potash)", defaultUnit: "kg" },
  { idLabel: "Kalsium + Boron", enLabel: "Calcium + Boron", defaultUnit: "g" },
  { idLabel: "Pupuk Kandang", enLabel: "Compost / Manure", defaultUnit: "kg" },
  { idLabel: "POC Daun", enLabel: "Liquid Foliar (POC)", defaultUnit: "L" },
];

function formatShortDate(isoDate: string, language: AppLanguage): string {
  const d = parseLocalIsoDate(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString(language === "en" ? "en-US" : "id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatAgeAtDate(
  plantedDate: string,
  appliedDate: string,
  language: AppLanguage
): string {
  const hst = computeHst(plantedDate, parseLocalIsoDate(appliedDate));
  if (language === "en") {
    return hst >= 0 ? `DAT ${hst}` : `${Math.abs(hst)}d pre-plant`;
  }
  return hst >= 0 ? `HST ${hst}` : `${Math.abs(hst)}h pra-tanam`;
}

export function FertilizerApplicationTracker({
  language,
  records,
  applications,
  readOnly = false,
  prefillDraft = null,
  onAddApplication,
  onDeleteApplication,
}: FertilizerApplicationTrackerProps) {
  const isEn = language === "en";
  const locale = isEn ? "en-US" : "id-ID";
  const trackerRef = useRef<HTMLElement | null>(null);

  const [selectedBlockId, setSelectedBlockId] = useState<string>(
    () => records[0]?.id ?? ""
  );
  const [filterBlockId, setFilterBlockId] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [fertilizerType, setFertilizerType] = useState<string>("");
  const [quantity, setQuantity] = useState<string>("");
  const [unit, setUnit] = useState<FertilizerUnit>("kg");
  const [appliedDate, setAppliedDate] = useState<string>(() =>
    formatLocalIsoDate(new Date())
  );
  const [notes, setNotes] = useState<string>("");
  const [pendingMilestone, setPendingMilestone] = useState<{
    recordId: string;
    milestoneId: string;
  } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Sync incoming quick-log prefill drafts from recurring fertilizer reminders
  useEffect(() => {
    if (!prefillDraft) return;
    if (records.some((r) => r.id === prefillDraft.recordId)) {
      setSelectedBlockId(prefillDraft.recordId);
    }
    setFertilizerType(prefillDraft.fertilizerType);
    if (prefillDraft.quantity !== undefined) {
      setQuantity(String(prefillDraft.quantity));
    }
    setUnit(prefillDraft.unit);
    setAppliedDate(prefillDraft.appliedDate || formatLocalIsoDate(new Date()));
    setNotes(prefillDraft.note);
    setPendingMilestone(
      prefillDraft.milestoneId
        ? { recordId: prefillDraft.recordId, milestoneId: prefillDraft.milestoneId }
        : null
    );
    setFormError(null);
    setTimeout(() => {
      trackerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  }, [prefillDraft, records]);

  // Keep selectedBlockId synced if records are added or removed
  useEffect(() => {
    if (records.length === 0) {
      if (selectedBlockId !== "") setSelectedBlockId("");
      if (filterBlockId !== "all") setFilterBlockId("all");
      return;
    }
    const stillExists = records.some((r) => r.id === selectedBlockId);
    if (!stillExists) {
      setSelectedBlockId(records[0].id);
    }
    if (filterBlockId !== "all" && !records.some((r) => r.id === filterBlockId)) {
      setFilterBlockId("all");
    }
  }, [records, selectedBlockId, filterBlockId]);

  const recordById = useMemo(() => {
    const map = new Map<string, PlantingRecord>();
    for (const r of records) map.set(r.id, r);
    return map;
  }, [records]);

  const activeFormBlock = selectedBlockId ? recordById.get(selectedBlockId) : undefined;

  // Filtered and sorted applications (most recent appliedDate first)
  const visibleApplications = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return applications
      .filter((app) => {
        if (!recordById.has(app.recordId)) return false;
        if (filterBlockId !== "all" && app.recordId !== filterBlockId) return false;
        if (!q) return true;
        const block = recordById.get(app.recordId);
        return (
          app.fertilizerType.toLowerCase().includes(q) ||
          (app.notes || "").toLowerCase().includes(q) ||
          (block?.blockName || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.appliedDate.localeCompare(a.appliedDate));
  }, [applications, filterBlockId, recordById, searchQuery]);

  // Totals for the currently filtered block scope (ignoring text search so totals reflect the block/all-blocks)
  const scopeApplications = useMemo(() => {
    return applications
      .filter((app) => {
        if (!recordById.has(app.recordId)) return false;
        if (filterBlockId !== "all" && app.recordId !== filterBlockId) return false;
        return true;
      })
      .sort((a, b) => b.appliedDate.localeCompare(a.appliedDate));
  }, [applications, filterBlockId, recordById]);

  const totals = useMemo(() => {
    let solidKg = 0;
    let liquidL = 0;
    for (const app of scopeApplications) {
      if (app.unit === "kg") solidKg += app.quantity;
      else if (app.unit === "g") solidKg += app.quantity / 1000;
      else if (app.unit === "L") liquidL += app.quantity;
      else if (app.unit === "mL") liquidL += app.quantity / 1000;
    }
    const latest = scopeApplications[0] ?? null;
    return {
      count: scopeApplications.length,
      solidKg,
      liquidL,
      latest,
    };
  }, [scopeApplications]);

  const handleFilterChange = (nextFilter: string) => {
    setFilterBlockId(nextFilter);
    if (nextFilter !== "all" && recordById.has(nextFilter)) {
      setSelectedBlockId(nextFilter);
    }
  };

  const handleSelectPreset = (label: string, defaultUnit: FertilizerUnit) => {
    setFertilizerType(label);
    setUnit(defaultUnit);
    setFormError(null);
  };

  const handleFillSample = () => {
    if (records.length === 0) return;
    const targetBlock =
      (filterBlockId !== "all" && recordById.get(filterBlockId)) || records[0];
    setSelectedBlockId(targetBlock.id);
    setFertilizerType("NPK 16-16-16");
    setQuantity("12");
    setUnit("kg");
    setAppliedDate(formatLocalIsoDate(new Date()));
    setNotes(
      isEn ? "Root drench 200 mL/plant" : "Kocor pangkal batang 200 mL/tanaman"
    );
    setFormError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    if (!selectedBlockId || !recordById.has(selectedBlockId)) {
      setFormError(
        isEn
          ? "Please select a crop block first."
          : "Pilih blok tanam terlebih dahulu."
      );
      return;
    }
    const trimmedType = fertilizerType.trim();
    if (!trimmedType) {
      setFormError(
        isEn
          ? "Enter a fertilizer type (e.g., NPK 16-16-16 or Urea)."
          : "Masukkan jenis pupuk (misal: NPK 16-16-16 atau Urea)."
      );
      return;
    }
    const parsedQty = Number(quantity);
    if (Number.isNaN(parsedQty) || parsedQty <= 0) {
      setFormError(
        isEn
          ? "Enter a valid quantity greater than zero."
          : "Masukkan jumlah takaran yang valid lebih dari 0."
      );
      return;
    }
    if (!appliedDate) {
      setFormError(
        isEn ? "Select the application date." : "Pilih tanggal aplikasi pemupukan."
      );
      return;
    }

    const entry: FertilizerApplication = {
      id: `fert-app-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      recordId: selectedBlockId,
      fertilizerType: trimmedType,
      quantity: parsedQty,
      unit,
      appliedDate,
      notes: notes.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    const matchedMilestoneId =
      pendingMilestone && pendingMilestone.recordId === selectedBlockId
        ? pendingMilestone.milestoneId
        : undefined;

    onAddApplication(entry, matchedMilestoneId);
    setFertilizerType("");
    setQuantity("");
    setNotes("");
    setPendingMilestone(null);
    setFormError(null);
  };

  const previewAgeLabel =
    activeFormBlock && appliedDate
      ? formatAgeAtDate(activeFormBlock.plantedDate, appliedDate, language)
      : null;

  return (
    <section
      ref={trackerRef}
      aria-labelledby="fertilizer-tracker-heading"
      className="rounded-xl border border-[#E2E6DF] bg-white p-4 dark:border-[#263228] dark:bg-[#151C16] sm:p-6"
    >
      {/* Header Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2
            id="fertilizer-tracker-heading"
            className="flex items-center gap-2 font-display text-lg font-semibold text-[#141A15] dark:text-[#EDF2EE]"
          >
            <FlaskConical
              className="h-4.5 w-4.5 text-[#15803D] dark:text-[#4ADE80]"
              aria-hidden="true"
            />
            <span>
              {isEn
                ? "Fertilizer Application Log per Block"
                : "Catatan Aplikasi Pupuk per Blok"}
            </span>
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#576359] dark:text-[#98A69A] sm:text-sm">
            {isEn
              ? "Record exact fertilizer types, quantities, and application dates for each crop block to audit nutrient inputs offline."
              : "Catat jenis pupuk, takaran jumlah, dan tanggal pemupukan untuk tiap blok kebun agar riwayat nutrisi tersimpan rapi di ponsel."}
          </p>
        </div>

        <div className="font-mono text-xs tabular-nums text-[#576359] dark:text-[#98A69A]">
          {filterBlockId === "all"
            ? isEn
              ? `${totals.count} logged applications · All blocks`
              : `${totals.count} catatan aplikasi · Semua blok`
            : isEn
            ? `${totals.count} applications · ${recordById.get(filterBlockId)?.blockName ?? ""}`
            : `${totals.count} aplikasi · ${recordById.get(filterBlockId)?.blockName ?? ""}`}
        </div>
      </div>

      {/* Inline Metric Summary Strip (hairline dividers, no nested cards) */}
      <div className="mt-5 grid grid-cols-2 gap-4 border-y border-[#ECEFE9] py-4 dark:border-[#222D24] sm:grid-cols-4">
        <div>
          <p className="text-xs text-[#576359] dark:text-[#98A69A]">
            {isEn ? "Total Applications" : "Total Pemupukan"}
          </p>
          <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
            {totals.count}
          </p>
        </div>
        <div>
          <p className="text-xs text-[#576359] dark:text-[#98A69A]">
            {isEn ? "Dry Fertilizer Total" : "Total Pupuk Padat"}
          </p>
          <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#15803D] dark:text-[#4ADE80]">
            {totals.solidKg.toLocaleString(locale, { maximumFractionDigits: 2 })} kg
          </p>
        </div>
        <div>
          <p className="text-xs text-[#576359] dark:text-[#98A69A]">
            {isEn ? "Liquid Fertilizer Total" : "Total Pupuk Cair"}
          </p>
          <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#B45309] dark:text-amber-300">
            {totals.liquidL.toLocaleString(locale, { maximumFractionDigits: 2 })} L
          </p>
        </div>
        <div>
          <p className="text-xs text-[#576359] dark:text-[#98A69A]">
            {isEn ? "Last Application" : "Aplikasi Terakhir"}
          </p>
          <p className="mt-1 truncate font-mono text-sm font-semibold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
            {totals.latest
              ? formatShortDate(totals.latest.appliedDate, language)
              : "—"}
          </p>
          {totals.latest && (
            <p className="truncate text-[11px] text-[#576359] dark:text-[#98A69A]">
              {totals.latest.fertilizerType} ·{" "}
              {totals.latest.quantity.toLocaleString(locale, {
                maximumFractionDigits: 2,
              })}{" "}
              {totals.latest.unit}
            </p>
          )}
        </div>
      </div>

      {records.length === 0 ? (
        <div className="mt-6 flex flex-col items-center justify-center rounded-lg border border-dashed border-[#D7DDD4] bg-[#F8F9F7] px-4 py-10 text-center dark:border-[#2E3C30] dark:bg-[#1B241C]">
          <FlaskConical
            className="h-7 w-7 text-[#9BA59C] dark:text-[#6C7A6E]"
            aria-hidden="true"
          />
          <p className="mt-2 text-sm font-medium text-[#141A15] dark:text-[#EDF2EE]">
            {isEn
              ? "Add a crop block first to track fertilizer applications"
              : "Tambahkan blok tanam terlebih dahulu untuk mencatat pupuk"}
          </p>
          <p className="mt-1 max-w-md text-xs text-[#576359] dark:text-[#98A69A]">
            {isEn
              ? "Once a planting block exists above, you can log NPK, Urea, KCl, or foliar applications per plot with exact quantities and dates."
              : "Setelah ada minimal satu blok tanam di atas, Anda dapat mencatat jenis pupuk, takaran, dan tanggal aplikasi untuk masing-masing blok."}
          </p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left: Log Fertilizer Application Form or Read-only Notice */}
          {readOnly ? (
            <div className="min-w-0 lg:col-span-5 lg:border-r lg:border-[#ECEFE9] lg:pr-6 dark:lg:border-[#222D24]">
              <div className="rounded-lg border border-dashed border-[#D7DDD4] bg-[#F8F9F7] p-4 text-xs text-[#465148] dark:border-[#2E3C30] dark:bg-[#1B241C] dark:text-[#B8C4BA]">
                <div className="flex items-start gap-2.5">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#576359] dark:text-[#98A69A]" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                      {isEn ? "Read-only fertilizer ledger" : "Riwayat pemupukan hanya-baca"}
                    </p>
                    <p className="mt-1 leading-relaxed">
                      {isEn
                        ? "Your current role can inspect nutrient totals and filter applications, while Farmers, Agronomists, or Admins log and edit entries."
                        : "Peran Anda dapat memeriksa total nutrisi dan menyaring riwayat aplikasi, sedangkan pencatatan dan perubahan hanya untuk Petani, Agronomis, atau Admin."}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
          <form
            onSubmit={handleSubmit}
            className="min-w-0 space-y-4 lg:col-span-5 lg:border-r lg:border-[#ECEFE9] lg:pr-6 dark:lg:border-[#222D24]"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                {isEn ? "Log Fertilizer Application" : "Catat Aplikasi Pupuk Baru"}
              </h3>
              <button
                type="button"
                onClick={handleFillSample}
                className="text-xs font-medium text-[#15803D] hover:underline whitespace-nowrap shrink-0 dark:text-[#4ADE80]"
              >
                {isEn ? "Fill sample" : "Isi contoh"}
              </button>
            </div>

            <div>
              <label
                htmlFor="fert-block-select"
                className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
              >
                {isEn ? "Crop Block" : "Blok Tanam"}
              </label>
              <select
                id="fert-block-select"
                value={selectedBlockId}
                onChange={(e) => {
                  setSelectedBlockId(e.target.value);
                  setFormError(null);
                }}
                className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 text-xs font-medium text-[#141A15] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
              >
                {records.map((rec) => {
                  const variety = getVarietyLocalized(rec.varietyId, language);
                  return (
                    <option key={rec.id} value={rec.id}>
                      {rec.blockName} ({variety.shortCode})
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label
                htmlFor="fert-type-input"
                className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
              >
                {isEn ? "Fertilizer Type" : "Jenis Pupuk"}
              </label>
              <input
                id="fert-type-input"
                type="text"
                required
                value={fertilizerType}
                onChange={(e) => {
                  setFertilizerType(e.target.value);
                  setFormError(null);
                }}
                placeholder={
                  isEn
                    ? "e.g., NPK 16-16-16, White KNO3, Urea"
                    : "Misal: NPK 16-16-16, KNO3 Putih, Urea"
                }
                className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 text-sm text-[#141A15] placeholder:text-[#8A958B] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE] dark:placeholder:text-[#6C7A6E]"
              />

              <div
                className="mt-2 flex flex-wrap gap-1.5"
                role="group"
                aria-label={isEn ? "Common fertilizer presets" : "Pilihan pupuk umum"}
              >
                {FERTILIZER_PRESETS.map((preset) => {
                  const label = isEn ? preset.enLabel : preset.idLabel;
                  const active =
                    fertilizerType.trim().toLowerCase() === label.toLowerCase();
                  return (
                    <button
                      key={preset.idLabel}
                      type="button"
                      onClick={() => handleSelectPreset(label, preset.defaultUnit)}
                      className={`min-h-[30px] rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? "border-[#15803D] bg-[#F0FDF4] text-[#15803D] dark:border-[#4ADE80] dark:bg-[#0C1D16] dark:text-[#4ADE80]"
                          : "border-[#D7DDD4] bg-[#F8F9F7] text-[#465148] hover:border-[#9BA59C] hover:text-[#141A15] dark:border-[#2E3C30] dark:bg-[#182019] dark:text-[#B8C4BA] dark:hover:text-[#EDF2EE]"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <div className="sm:col-span-4">
                <label
                  htmlFor="fert-qty-input"
                  className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
                >
                  {isEn ? "Quantity" : "Jumlah"}
                </label>
                <input
                  id="fert-qty-input"
                  type="number"
                  min="0.01"
                  step="any"
                  required
                  value={quantity}
                  onChange={(e) => {
                    setQuantity(e.target.value);
                    setFormError(null);
                  }}
                  placeholder="10"
                  className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 font-mono text-sm tabular-nums text-[#141A15] placeholder:text-[#8A958B] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE] dark:placeholder:text-[#6C7A6E]"
                />
              </div>

              <div className="sm:col-span-3">
                <label
                  htmlFor="fert-unit-select"
                  className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
                >
                  {isEn ? "Unit" : "Satuan"}
                </label>
                <select
                  id="fert-unit-select"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value as FertilizerUnit)}
                  className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-2.5 font-mono text-xs font-medium text-[#141A15] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
                >
                  <option value="kg">kg</option>
                  <option value="g">g</option>
                  <option value="L">L</option>
                  <option value="mL">mL</option>
                </select>
              </div>

              <div className="sm:col-span-5">
                <label
                  htmlFor="fert-date-input"
                  className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
                >
                  {isEn ? "Application Date" : "Tanggal Aplikasi"}
                </label>
                <input
                  id="fert-date-input"
                  type="date"
                  required
                  value={appliedDate}
                  onChange={(e) => {
                    setAppliedDate(e.target.value);
                    setFormError(null);
                  }}
                  className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 font-mono text-xs text-[#141A15] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
                />
              </div>
            </div>

            {previewAgeLabel && activeFormBlock && (
              <p className="font-mono text-[11px] tabular-nums text-[#576359] dark:text-[#98A69A]">
                {activeFormBlock.blockName} · {previewAgeLabel}
              </p>
            )}

            <div>
              <label
                htmlFor="fert-notes-input"
                className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
              >
                {isEn
                  ? "Method / Field Note (optional)"
                  : "Cara Aplikasi / Catatan (opsional)"}
              </label>
              <input
                id="fert-notes-input"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={
                  isEn
                    ? "e.g., Drench 200 mL/plant after rain"
                    : "Misal: Kocor 200 mL/batang setelah hujan"
                }
                className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 text-sm text-[#141A15] placeholder:text-[#8A958B] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE] dark:placeholder:text-[#6C7A6E]"
              />
            </div>

            {formError && (
              <p className="text-xs font-medium text-[#B91C1C] dark:text-red-300" role="alert">
                {formError}
              </p>
            )}

            <button
              type="submit"
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#15803D] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#166534] whitespace-nowrap dark:bg-[#149343] dark:hover:bg-[#137337]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{isEn ? "Save Fertilizer Entry" : "Simpan Catatan Pupuk"}</span>
            </button>
          </form>
          )}

          {/* Right: Filter Controls + Application Ledger Table */}
          <div className="min-w-0 space-y-4 lg:col-span-7">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-1 flex-col items-stretch gap-2 sm:flex-row sm:items-center">
                <label htmlFor="fert-filter-block" className="sr-only">
                  {isEn ? "Filter by crop block" : "Filter blok tanam"}
                </label>
                <select
                  id="fert-filter-block"
                  value={filterBlockId}
                  onChange={(e) => handleFilterChange(e.target.value)}
                  className="min-h-[38px] w-full rounded-lg border border-[#D7DDD4] bg-[#F8F9F7] px-3 text-xs font-medium text-[#141A15] focus:border-[#15803D] focus:outline-none sm:w-auto dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
                >
                  <option value="all">
                    {isEn ? "All Crop Blocks" : "Semua Blok Tanam"}
                  </option>
                  {records.map((rec) => (
                    <option key={rec.id} value={rec.id}>
                      {rec.blockName}
                    </option>
                  ))}
                </select>

                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#8A958B]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    aria-label={
                      isEn ? "Search fertilizer type or notes" : "Cari jenis pupuk atau catatan"
                    }
                    placeholder={
                      isEn ? "Search type or note..." : "Cari jenis pupuk atau catatan..."
                    }
                    className="min-h-[38px] w-full rounded-lg border border-[#D7DDD4] bg-[#F8F9F7] pr-3 pl-8 text-xs text-[#141A15] placeholder:text-[#8A958B] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE] dark:placeholder:text-[#6C7A6E]"
                  />
                </div>
              </div>
            </div>

            {scopeApplications.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#D7DDD4] bg-[#F8F9F7] px-4 py-10 text-center dark:border-[#2E3C30] dark:bg-[#1B241C]">
                <FlaskConical
                  className="h-6 w-6 text-[#9BA59C] dark:text-[#6C7A6E]"
                  aria-hidden="true"
                />
                <p className="mt-2 text-sm font-medium text-[#141A15] dark:text-[#EDF2EE]">
                  {filterBlockId === "all"
                    ? isEn
                      ? "No fertilizer applications recorded yet"
                      : "Belum ada catatan pemupukan tersimpan"
                    : isEn
                    ? "No applications logged for this block yet"
                    : "Belum ada catatan pupuk untuk blok ini"}
                </p>
                <p className="mt-1 max-w-sm text-xs text-[#576359] dark:text-[#98A69A]">
                  {isEn
                    ? "Log your NPK, Urea, potassium, or foliar feeds on the left to build a complete application ledger per block."
                    : "Catat pemupukan NPK, Urea, kalium, atau pupuk daun di samping untuk melacak riwayat nutrisi tiap blok."}
                </p>
                {!readOnly && (
                  <button
                    type="button"
                    onClick={handleFillSample}
                    className="mt-4 min-h-[36px] rounded-lg border border-[#D7DDD4] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#15803D] hover:bg-[#F0FDF4] whitespace-nowrap dark:border-[#2E3C30] dark:bg-[#0E120E] dark:text-[#4ADE80] dark:hover:bg-[#1B291E]"
                  >
                    {isEn ? "Pre-fill First Sample Entry" : "Isi Contoh Aplikasi Pertama"}
                  </button>
                )}
              </div>
            ) : visibleApplications.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#D7DDD4] bg-[#F8F9F7] px-4 py-8 text-center dark:border-[#2E3C30] dark:bg-[#1B241C]">
                <p className="text-sm font-medium text-[#141A15] dark:text-[#EDF2EE]">
                  {isEn
                    ? "No matching fertilizer records found"
                    : "Tidak ada catatan pupuk yang cocok"}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setFilterBlockId("all");
                  }}
                  className="mt-3 min-h-[34px] rounded-md border border-[#D7DDD4] bg-white px-3 py-1 text-xs font-medium text-[#465148] hover:text-[#141A15] dark:border-[#2E3C30] dark:bg-[#0E120E] dark:text-[#B8C4BA] dark:hover:text-[#EDF2EE]"
                >
                  {isEn ? "Reset Filter" : "Reset Filter"}
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E6DF] text-[11px] font-medium text-[#576359] dark:border-[#263228] dark:text-[#98A69A]">
                      <th className="py-2.5 pr-3">{isEn ? "Date & Age" : "Tanggal & Umur"}</th>
                      <th className="py-2.5 pr-3">{isEn ? "Crop Block" : "Blok Tanam"}</th>
                      <th className="py-2.5 pr-3">{isEn ? "Fertilizer" : "Jenis Pupuk"}</th>
                      <th className="py-2.5 pr-3 text-right">
                        {isEn ? "Quantity" : "Jumlah"}
                      </th>
                      {!readOnly && (
                        <th className="py-2.5 text-right">
                          <span className="sr-only">{isEn ? "Actions" : "Aksi"}</span>
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECEFE9] dark:divide-[#222D24]">
                    {visibleApplications.map((app) => {
                      const block = recordById.get(app.recordId);
                      if (!block) return null;
                      const variety = getVarietyLocalized(block.varietyId, language);
                      const ageLabel = formatAgeAtDate(
                        block.plantedDate,
                        app.appliedDate,
                        language
                      );

                      return (
                        <tr
                          key={app.id}
                          className="transition-colors hover:bg-[#F8F9F7] dark:hover:bg-[#1B241C]"
                        >
                          <td className="py-3 pr-3 align-top whitespace-nowrap">
                            <div className="font-mono font-medium tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                              {formatShortDate(app.appliedDate, language)}
                            </div>
                            <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[#576359] dark:text-[#98A69A]">
                              {ageLabel}
                            </div>
                          </td>

                          <td className="py-3 pr-3 align-top">
                            <div className="font-medium text-[#141A15] dark:text-[#EDF2EE]">
                              {block.blockName}
                            </div>
                            <div className="mt-0.5 text-[11px] text-[#576359] dark:text-[#98A69A]">
                              {variety.shortCode}
                            </div>
                          </td>

                          <td className="py-3 pr-3 align-top">
                            <div className="font-semibold text-[#141A15] dark:text-[#EDF2EE]">
                              {app.fertilizerType}
                            </div>
                            {app.notes && (
                              <div className="mt-0.5 text-[11px] leading-snug text-[#576359] dark:text-[#98A69A]">
                                {app.notes}
                              </div>
                            )}
                          </td>

                          <td className="py-3 pr-3 text-right align-top font-mono font-semibold tabular-nums whitespace-nowrap text-[#15803D] dark:text-[#4ADE80]">
                            {app.quantity.toLocaleString(locale, {
                              maximumFractionDigits: 2,
                            })}{" "}
                            {app.unit}
                          </td>

                          {!readOnly && (
                            <td className="py-2.5 text-right align-top">
                              <button
                                type="button"
                                onClick={() => onDeleteApplication(app.id)}
                                aria-label={
                                  isEn
                                    ? `Delete ${app.fertilizerType} log for ${block.blockName}`
                                    : `Hapus catatan ${app.fertilizerType} untuk ${block.blockName}`
                                }
                                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#576359] transition-colors hover:bg-[#FEF2F2] hover:text-[#B91C1C] dark:text-[#98A69A] dark:hover:bg-[#3B0A0A]/50 dark:hover:text-red-300"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
