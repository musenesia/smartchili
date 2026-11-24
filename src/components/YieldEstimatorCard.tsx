import { useMemo, useState } from "react";
import { Calculator, Check, Lock } from "lucide-react";
import { getVarietyLocalized } from "../data/chiliData";
import type { AppLanguage, ChiliVarietyId, PlantingRecord } from "../types";

interface YieldEstimatorCardProps {
  language: AppLanguage;
  records: PlantingRecord[];
  readOnly?: boolean;
  onApplyToNewRecord: (
    varietyId: ChiliVarietyId,
    areaNote: string,
    estimatedKg: number
  ) => void;
  onUpdateBlockTarget: (record: PlantingRecord) => void;
}

type AreaUnit = "sqm" | "are" | "ha";
type CareCondition = "conservative" | "standard" | "optimal";

interface VarietyYieldBenchmark {
  plantsPerSqm: number;
  kgPerSqm: Record<CareCondition, number>;
  rangeMinKgPerSqm: number;
  rangeMaxKgPerSqm: number;
}

const YIELD_BENCHMARKS: Record<ChiliVarietyId, VarietyYieldBenchmark> = {
  cmk: {
    plantsPerSqm: 1.8,
    kgPerSqm: {
      conservative: 1.15,
      standard: 1.45,
      optimal: 1.8,
    },
    rangeMinKgPerSqm: 1.15,
    rangeMaxKgPerSqm: 1.8,
  },
  crm: {
    plantsPerSqm: 1.6,
    kgPerSqm: {
      conservative: 0.95,
      standard: 1.25,
      optimal: 1.55,
    },
    rangeMinKgPerSqm: 0.95,
    rangeMaxKgPerSqm: 1.55,
  },
  cmb: {
    plantsPerSqm: 1.8,
    kgPerSqm: {
      conservative: 1.4,
      standard: 1.8,
      optimal: 2.2,
    },
    rangeMinKgPerSqm: 1.4,
    rangeMaxKgPerSqm: 2.2,
  },
};

function parseSqmFromNote(areaNote: string): number | null {
  const raw = areaNote.toLowerCase();
  const haMatch = raw.match(/(\d+(?:[.,]\d+)?)\s*(?:ha|hektar|hectares?)\b/);
  if (haMatch) {
    const val = Number(haMatch[1].replace(",", "."));
    if (!Number.isNaN(val) && val > 0) return val * 10000;
  }
  const sqmMatch = raw.match(/(\d+(?:[.,]\d{3})*(?:[.,]\d+)?)\s*(?:m²|m2|sqm)\b/);
  if (sqmMatch) {
    const val = Number(sqmMatch[1].replace(/\./g, "").replace(",", "."));
    if (!Number.isNaN(val) && val > 0) return val;
  }
  const plantMatch = raw.match(/(\d+(?:[.,]\d{3})*)\s*(?:batang|pohon|btg|plants?)\b/);
  if (plantMatch) {
    const count = Number(plantMatch[1].replace(/\./g, ""));
    if (!Number.isNaN(count) && count > 0) return Math.round(count * 0.55);
  }
  return null;
}

export function YieldEstimatorCard({
  language,
  records,
  readOnly = false,
  onApplyToNewRecord,
  onUpdateBlockTarget,
}: YieldEstimatorCardProps) {
  const isEn = language === "en";
  const locale = isEn ? "en-US" : "id-ID";

  const [areaValue, setAreaValue] = useState<string>("1000");
  const [areaUnit, setAreaUnit] = useState<AreaUnit>("sqm");
  const [varietyId, setVarietyId] = useState<ChiliVarietyId>("cmk");
  const [condition, setCondition] = useState<CareCondition>("standard");
  const [formError, setFormError] = useState<string | null>(null);
  const [targetBlockId, setTargetBlockId] = useState<string>("");
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const areaSqm = useMemo(() => {
    const num = Number(areaValue);
    if (Number.isNaN(num) || num <= 0) return 0;
    if (areaUnit === "ha") return num * 10000;
    if (areaUnit === "are") return num * 100;
    return num;
  }, [areaValue, areaUnit]);

  const estimate = useMemo(() => {
    const bench = YIELD_BENCHMARKS[varietyId];
    const rateKgPerSqm = bench.kgPerSqm[condition];
    const totalExpectedKg = Math.round(areaSqm * rateKgPerSqm);
    const lowRangeKg = Math.round(areaSqm * bench.rangeMinKgPerSqm);
    const highRangeKg = Math.round(areaSqm * bench.rangeMaxKgPerSqm);
    const estimatedPlants = Math.round(areaSqm * bench.plantsPerSqm);
    return {
      rateKgPerSqm,
      totalExpectedKg,
      lowRangeKg,
      highRangeKg,
      estimatedPlants,
    };
  }, [areaSqm, varietyId, condition]);

  const activeBlockId =
    targetBlockId && records.some((r) => r.id === targetBlockId)
      ? targetBlockId
      : records[0]?.id ?? "";

  const handleLoadFromBlock = (blockId: string) => {
    const rec = records.find((r) => r.id === blockId);
    if (!rec) return;
    setVarietyId(rec.varietyId);
    const parsedSqm = parseSqmFromNote(rec.areaNote);
    if (parsedSqm) {
      if (parsedSqm >= 10000 && parsedSqm % 1000 === 0) {
        setAreaUnit("ha");
        setAreaValue(String(parsedSqm / 10000));
      } else {
        setAreaUnit("sqm");
        setAreaValue(String(Math.round(parsedSqm)));
      }
    }
    setTargetBlockId(rec.id);
    setFormError(null);
    setFeedbackMsg(null);
  };

  const formatAreaLabel = () => {
    const plantsText = `${estimate.estimatedPlants.toLocaleString(locale)} ${
      isEn ? "plants" : "batang"
    }`;
    if (areaUnit === "ha") {
      return `${areaValue} ha / ${plantsText}`;
    }
    if (areaUnit === "are") {
      return `${Math.round(areaSqm).toLocaleString(locale)} m² / ${plantsText}`;
    }
    return `${Math.round(areaSqm).toLocaleString(locale)} m² / ${plantsText}`;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    if (areaSqm <= 0) {
      setFormError(
        isEn
          ? "Enter a valid planting area greater than zero."
          : "Masukkan ukuran luas lahan yang valid lebih dari 0."
      );
      return;
    }
    setFormError(null);
    onApplyToNewRecord(varietyId, formatAreaLabel(), estimate.totalExpectedKg);
    setFeedbackMsg(
      isEn
        ? `Estimated ${estimate.totalExpectedKg.toLocaleString(locale)} kg applied to the New Planting Form.`
        : `Estimasi ${estimate.totalExpectedKg.toLocaleString(locale)} kg dimasukkan ke formulir Catatan Tanam Baru.`
    );
    setTimeout(() => setFeedbackMsg(null), 3200);
  };

  const handleApplyToExistingBlock = () => {
    if (areaSqm <= 0) {
      setFormError(
        isEn
          ? "Enter a valid planting area greater than zero."
          : "Masukkan ukuran luas lahan yang valid lebih dari 0."
      );
      return;
    }
    const block = records.find((r) => r.id === activeBlockId);
    if (!block) return;
    onUpdateBlockTarget({
      ...block,
      expectedHarvestKg: estimate.totalExpectedKg,
    });
    setFeedbackMsg(
      isEn
        ? `Target harvest updated to ${estimate.totalExpectedKg.toLocaleString(locale)} kg for ${block.blockName}.`
        : `Target panen diperbarui menjadi ${estimate.totalExpectedKg.toLocaleString(locale)} kg untuk ${block.blockName}.`
    );
    setTimeout(() => setFeedbackMsg(null), 3200);
  };

  const selectedVariety = getVarietyLocalized(varietyId, language);

  return (
    <div className="min-w-0 rounded-xl border border-[#E2E6DF] bg-white p-4 dark:border-[#263228] dark:bg-[#151C16] sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 font-display text-base font-semibold text-[#141A15] dark:text-[#EDF2EE]">
            <Calculator
              className="h-4 w-4 text-[#15803D] dark:text-[#4ADE80]"
              aria-hidden="true"
            />
            <span>
              {isEn
                ? "Expected Harvest Yield Estimator"
                : "Kalkulator Estimasi Total Panen"}
            </span>
          </h2>
          <p className="mt-1 text-xs text-[#576359] dark:text-[#98A69A]">
            {isEn
              ? "Estimate total fresh chili harvest (kg) from your planting area size and chili variety."
              : "Hitung perkiraan total panen cabai segar (kg) berdasarkan luas lahan dan varietas cabai Anda."}
          </p>
        </div>

        {records.length > 0 && (
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <label htmlFor="est-load-block" className="sr-only">
              {isEn ? "Load from existing block" : "Muat dari blok tersimpan"}
            </label>
            <select
              id="est-load-block"
              value={activeBlockId}
              onChange={(e) => handleLoadFromBlock(e.target.value)}
              className="min-h-[38px] w-full truncate rounded-lg border border-[#D7DDD4] bg-[#F8F9F7] px-2.5 text-xs font-medium text-[#141A15] focus:border-[#15803D] focus:outline-none sm:w-auto sm:max-w-[200px] dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
            >
              {records.map((rec) => (
                <option key={rec.id} value={rec.id}>
                  {isEn ? "Block:" : "Blok:"} {rec.blockName}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          <div className="sm:col-span-4">
            <label
              htmlFor="est-area-value"
              className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
            >
              {isEn ? "Planting Area Size" : "Luas Lahan Tanam"}
            </label>
            <input
              id="est-area-value"
              type="number"
              min="0.01"
              step="any"
              required
              value={areaValue}
              onChange={(e) => {
                setAreaValue(e.target.value);
                setFormError(null);
              }}
              placeholder="1000"
              className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 font-mono text-sm tabular-nums text-[#141A15] placeholder:text-[#8A958B] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
            />
          </div>

          <div className="sm:col-span-3">
            <label
              htmlFor="est-area-unit"
              className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
            >
              {isEn ? "Unit" : "Satuan"}
            </label>
            <select
              id="est-area-unit"
              value={areaUnit}
              onChange={(e) => setAreaUnit(e.target.value as AreaUnit)}
              className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-2.5 text-xs font-medium text-[#141A15] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
            >
              <option value="sqm">m²</option>
              <option value="are">{isEn ? "are (100 m²)" : "are (100 m²)"}</option>
              <option value="ha">{isEn ? "hectare (ha)" : "hektar (ha)"}</option>
            </select>
          </div>

          <div className="sm:col-span-5">
            <label
              htmlFor="est-variety-select"
              className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
            >
              {isEn ? "Chili Variety" : "Varietas Cabai"}
            </label>
            <select
              id="est-variety-select"
              value={varietyId}
              onChange={(e) => setVarietyId(e.target.value as ChiliVarietyId)}
              className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 text-xs font-medium text-[#141A15] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
            >
              <option value="cmk">{getVarietyLocalized("cmk", language).name}</option>
              <option value="crm">{getVarietyLocalized("crm", language).name}</option>
              <option value="cmb">{getVarietyLocalized("cmb", language).name}</option>
            </select>
          </div>
        </div>

        {/* Field care level */}
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <span className="text-xs font-medium text-[#465148] dark:text-[#B8C4BA]">
            {isEn ? "Field Care Assumption" : "Asumsi Kondisi Kebun"}
          </span>
          <div
            role="group"
            aria-label={isEn ? "Field care level" : "Asumsi kondisi kebun"}
            className="flex w-full max-w-full items-center gap-1 overflow-x-auto rounded-lg border border-[#D7DDD4] bg-[#F2F4F0] p-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:inline-flex sm:w-auto dark:border-[#2E3C30] dark:bg-[#0F1410]"
          >
            {(
              [
                {
                  id: "conservative",
                  label: isEn ? "Rainy / Conservative" : "Hujan / Konservatif",
                },
                { id: "standard", label: isEn ? "Standard" : "Standar" },
                { id: "optimal", label: isEn ? "Optimal" : "Optimal" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setCondition(opt.id)}
                className={`min-h-[34px] flex-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 sm:flex-initial ${
                  condition === opt.id
                    ? "bg-white text-[#141A15] shadow-xs dark:bg-[#202B22] dark:text-[#EDF2EE]"
                    : "text-[#576359] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Live Estimation Strip */}
        <div className="grid grid-cols-1 gap-4 border-y border-[#ECEFE9] py-4 dark:border-[#222D24] sm:grid-cols-3">
          <div>
            <p className="text-[11px] text-[#576359] dark:text-[#98A69A]">
              {isEn ? "Estimated Total Yield" : "Estimasi Total Panen"}
            </p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#15803D] dark:text-[#4ADE80]">
              {areaSqm > 0 ? `${estimate.totalExpectedKg.toLocaleString(locale)} kg` : "—"}
            </p>
            <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#576359] dark:text-[#98A69A]">
              {areaSqm > 0
                ? `${estimate.lowRangeKg.toLocaleString(locale)}–${estimate.highRangeKg.toLocaleString(locale)} kg`
                : isEn
                ? "Enter area"
                : "Isi luas"}
            </p>
          </div>

          <div>
            <p className="text-[11px] text-[#576359] dark:text-[#98A69A]">
              {isEn ? "Estimated Plant Population" : "Perkiraan Populasi"}
            </p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
              {areaSqm > 0
                ? `~${estimate.estimatedPlants.toLocaleString(locale)} ${
                    isEn ? "plants" : "btg"
                  }`
                : "—"}
            </p>
            <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#576359] dark:text-[#98A69A]">
              {areaSqm > 0
                ? `${Math.round(areaSqm).toLocaleString(locale)} m²`
                : "0 m²"}
            </p>
          </div>

          <div>
            <p className="text-[11px] text-[#576359] dark:text-[#98A69A]">
              {isEn ? "Variety Productivity" : "Produktivitas Varietas"}
            </p>
            <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
              {estimate.rateKgPerSqm.toLocaleString(locale, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}{" "}
              kg/m²
            </p>
            <p className="mt-0.5 truncate text-[11px] text-[#576359] dark:text-[#98A69A]">
              {selectedVariety.shortCode} · {selectedVariety.cycleDaysLabel}
            </p>
          </div>
        </div>

        {formError && (
          <p className="text-xs font-medium text-[#B91C1C] dark:text-red-300" role="alert">
            {formError}
          </p>
        )}

        {readOnly ? (
          <div className="flex items-center gap-2 rounded-lg border border-dashed border-[#D7DDD4] bg-[#F8F9F7] px-3 py-2 text-xs text-[#576359] dark:border-[#2E3C30] dark:bg-[#1B241C] dark:text-[#98A69A]">
            <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {isEn
                ? "You can calculate estimates freely; saving targets to blocks requires write access."
                : "Anda dapat menghitung simulasi secara bebas; menyimpan target ke blok memerlukan izin tulis."}
            </span>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
            <button
              type="submit"
              className="inline-flex min-h-[40px] w-full max-w-full items-center justify-center gap-1.5 rounded-lg bg-[#15803D] px-4 py-1.5 text-center text-xs font-semibold text-white transition-colors hover:bg-[#166534] sm:w-auto sm:whitespace-nowrap dark:bg-[#149343] dark:hover:bg-[#137337]"
            >
              <span>
                {isEn ? "Use in New Planting Form" : "Pakai di Form Catatan Baru"}
              </span>
            </button>

            {records.length > 0 && (
              <button
                type="button"
                onClick={handleApplyToExistingBlock}
                className="inline-flex min-h-[40px] w-full max-w-full items-center justify-center gap-1.5 rounded-lg border border-[#D7DDD4] bg-[#F8F9F7] px-3.5 py-1.5 text-center text-xs font-semibold text-[#141A15] transition-colors hover:border-[#15803D] hover:bg-[#F0FDF4] hover:text-[#15803D] sm:w-auto sm:whitespace-nowrap dark:border-[#2E3C30] dark:bg-[#182019] dark:text-[#EDF2EE] dark:hover:border-[#4ADE80] dark:hover:bg-[#1B291E] dark:hover:text-[#4ADE80]"
              >
                <span className="truncate">
                  {isEn
                    ? `Set Target for ${
                        records.find((r) => r.id === activeBlockId)?.blockName ?? "Block"
                      }`
                    : `Terapkan Target ke ${
                        records.find((r) => r.id === activeBlockId)?.blockName ?? "Blok"
                      }`}
                </span>
              </button>
            )}
          </div>
        )}

        {feedbackMsg && (
          <p className="flex items-center gap-1.5 text-xs font-medium text-[#15803D] dark:text-[#4ADE80]">
            <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{feedbackMsg}</span>
          </p>
        )}
      </form>
    </div>
  );
}
