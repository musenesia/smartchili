import { memo, useEffect, useMemo, useState } from "react";
import { BarChart3, Check, Lock } from "lucide-react";
import { getVarietyLocalized } from "../data/chiliData";
import { parseLocalIsoDate } from "../services/plantingSchedule";
import type { AppLanguage, PlantingRecord } from "../types";

interface HarvestPerformanceChartProps {
  language: AppLanguage;
  records: PlantingRecord[];
  readOnly?: boolean;
  onUpdateRecord: (record: PlantingRecord) => void;
}

function formatPlantedShort(isoDate: string, language: AppLanguage): string {
  const d = parseLocalIsoDate(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString(language === "en" ? "en-US" : "id-ID", {
    day: "2-digit",
    month: "short",
  });
}

function getRateVisual(ratePct: number, isEn: boolean) {
  if (ratePct >= 90) {
    return {
      barFill: "#15803D",
      barDarkFill: "#4ADE80",
      textClass: "text-[#15803D] dark:text-[#4ADE80]",
      statusLabel: isEn ? "On Target" : "Sesuai Target",
    };
  }
  if (ratePct >= 70) {
    return {
      barFill: "#D97706",
      barDarkFill: "#FBBF24",
      textClass: "text-[#B45309] dark:text-amber-300",
      statusLabel: isEn ? "Moderate" : "Cukup",
    };
  }
  return {
    barFill: "#DC2626",
    barDarkFill: "#F87171",
    textClass: "text-[#B91C1C] dark:text-red-300",
    statusLabel: isEn ? "Below Target" : "Di Bawah Target",
  };
}

export const HarvestPerformanceChart = memo(function HarvestPerformanceChart({
  language,
  records,
  readOnly = false,
  onUpdateRecord,
}: HarvestPerformanceChartProps) {
  const isEn = language === "en";
  const locale = isEn ? "en-US" : "id-ID";

  // Sort chronologically (oldest planting first -> newest on right) for evaluating over time
  const sortedRecords = useMemo(
    () => [...records].sort((a, b) => a.plantedDate.localeCompare(b.plantedDate)),
    [records]
  );

  const [selectedId, setSelectedId] = useState<string>(() => sortedRecords[0]?.id ?? "");
  const [expectedInput, setExpectedInput] = useState<string>("");
  const [actualInput, setActualInput] = useState<string>("");
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [savedFeedback, setSavedFeedback] = useState<boolean>(false);

  // Sync selectedId when records list changes
  useEffect(() => {
    if (sortedRecords.length === 0) {
      if (selectedId !== "") setSelectedId("");
      return;
    }
    const current = sortedRecords.find((r) => r.id === selectedId);
    if (!current) {
      setSelectedId(sortedRecords[0].id);
    }
  }, [sortedRecords, selectedId]);

  const selectedRecord = useMemo(
    () => sortedRecords.find((r) => r.id === selectedId) ?? null,
    [sortedRecords, selectedId]
  );

  // Sync inputs whenever selectedRecord changes
  useEffect(() => {
    if (!selectedRecord) {
      setExpectedInput("");
      setActualInput("");
      return;
    }
    setExpectedInput(
      selectedRecord.expectedHarvestKg !== undefined
        ? String(selectedRecord.expectedHarvestKg)
        : ""
    );
    setActualInput(
      selectedRecord.actualHarvestKg !== undefined
        ? String(selectedRecord.actualHarvestKg)
        : ""
    );
  }, [selectedRecord]);

  // Blocks that have user-entered harvest targets or actuals
  const evaluatedBlocks = useMemo(() => {
    return sortedRecords
      .filter(
        (r) =>
          (r.expectedHarvestKg !== undefined && r.expectedHarvestKg > 0) ||
          (r.actualHarvestKg !== undefined && r.actualHarvestKg > 0)
      )
      .map((r) => {
        const expected = r.expectedHarvestKg ?? 0;
        const actual = r.actualHarvestKg ?? 0;
        const ratePct = expected > 0 ? Math.round((actual / expected) * 100) : 0;
        return {
          record: r,
          expected,
          actual,
          ratePct,
          shortDate: formatPlantedShort(r.plantedDate, language),
          varietyCode: getVarietyLocalized(r.varietyId, language).shortCode,
        };
      });
  }, [sortedRecords, language]);

  const aggregate = useMemo(() => {
    const withTargets = evaluatedBlocks.filter((b) => b.expected > 0);
    const totalExpected = withTargets.reduce((sum, b) => sum + b.expected, 0);
    const totalActual = withTargets.reduce((sum, b) => sum + b.actual, 0);
    const overallRatePct =
      totalExpected > 0 ? Math.round((totalActual / totalExpected) * 100) : null;
    return {
      totalExpected,
      totalActual,
      overallRatePct,
      evaluatedCount: evaluatedBlocks.length,
    };
  }, [evaluatedBlocks]);

  const handleSaveYield = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly || !selectedRecord) return;
    const expVal = expectedInput.trim() === "" ? undefined : Number(expectedInput);
    const actVal = actualInput.trim() === "" ? undefined : Number(actualInput);

    if (expVal !== undefined && (Number.isNaN(expVal) || expVal < 0)) return;
    if (actVal !== undefined && (Number.isNaN(actVal) || actVal < 0)) return;

    onUpdateRecord({
      ...selectedRecord,
      expectedHarvestKg: expVal,
      actualHarvestKg: actVal,
    });

    setSavedFeedback(true);
    setTimeout(() => setSavedFeedback(false), 1800);
  };

  const handlePrefillSample = () => {
    if (sortedRecords.length === 0) return;
    sortedRecords.slice(0, 4).forEach((rec, idx) => {
      const sampleExpected = 450 + idx * 75;
      const sampleRatios = [0.84, 0.96, 1.05, 0.91];
      const sampleActual = Math.round(sampleExpected * sampleRatios[idx % sampleRatios.length]);
      onUpdateRecord({
        ...rec,
        expectedHarvestKg: sampleExpected,
        actualHarvestKg: sampleActual,
      });
    });
  };

  // Preview rate while user types
  const draftExp = Number(expectedInput);
  const draftAct = Number(actualInput);
  const draftRate =
    !Number.isNaN(draftExp) && draftExp > 0 && !Number.isNaN(draftAct) && actualInput !== ""
      ? Math.round((draftAct / draftExp) * 100)
      : null;

  // SVG Chart Geometry
  const chartW = 440;
  const chartH = 196;
  const padL = 38;
  const padR = 14;
  const padT = 18;
  const padB = 38;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const maxKg = Math.max(
    100,
    ...evaluatedBlocks.map((b) => Math.max(b.expected, b.actual))
  );
  const yTicks = [0, 0.5, 1].map((ratio) => ({
    val: Math.round(ratio * maxKg),
    y: padT + plotH - ratio * plotH,
  }));

  const inspectedBlock =
    evaluatedBlocks.find((b) => b.record.id === (hoveredId || selectedId)) ??
    evaluatedBlocks[evaluatedBlocks.length - 1] ??
    null;

  const overallVisual =
    aggregate.overallRatePct !== null
      ? getRateVisual(aggregate.overallRatePct, isEn)
      : null;

  return (
    <div className="min-w-0 rounded-xl border border-[#E2E6DF] bg-white p-4 dark:border-[#263228] dark:bg-[#151C16] sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 font-display text-base font-semibold text-[#141A15] dark:text-[#EDF2EE]">
            <BarChart3
              className="h-4 w-4 text-[#15803D] dark:text-[#4ADE80]"
              aria-hidden="true"
            />
            <span>
              {isEn
                ? "Expected vs. Actual Harvest"
                : "Target vs. Hasil Panen Aktual"}
            </span>
          </h2>
          <p className="mt-1 text-xs text-[#576359] dark:text-[#98A69A]">
            {isEn
              ? "Evaluate planting yield success rate over time across your crop blocks."
              : "Evaluasi tingkat keberhasilan panen dari waktu ke waktu per blok tanam."}
          </p>
        </div>

        {aggregate.overallRatePct !== null && overallVisual && (
          <div className="text-right">
            <p className={`font-mono text-lg font-bold tabular-nums ${overallVisual.textClass}`}>
              {aggregate.overallRatePct}%
            </p>
            <p className="text-[11px] font-medium text-[#576359] dark:text-[#98A69A]">
              {overallVisual.statusLabel}
            </p>
          </div>
        )}
      </div>

      {/* Compact hairline totals strip */}
      <div className="mt-4 grid grid-cols-2 gap-3 border-y border-[#ECEFE9] py-3 text-xs dark:border-[#222D24] sm:grid-cols-3">
        <div>
          <p className="text-[11px] text-[#576359] dark:text-[#98A69A]">
            {isEn ? "Total Expected" : "Total Target"}
          </p>
          <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
            {aggregate.totalExpected.toLocaleString(locale)} kg
          </p>
        </div>
        <div>
          <p className="text-[11px] text-[#576359] dark:text-[#98A69A]">
            {isEn ? "Total Actual" : "Total Aktual"}
          </p>
          <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#15803D] dark:text-[#4ADE80]">
            {aggregate.totalActual.toLocaleString(locale)} kg
          </p>
        </div>
        <div>
          <p className="text-[11px] text-[#576359] dark:text-[#98A69A]">
            {isEn ? "Blocks Logged" : "Blok Terdata"}
          </p>
          <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
            {aggregate.evaluatedCount}/{records.length}
          </p>
        </div>
      </div>

      {records.length === 0 ? (
        <div className="mt-4 rounded-lg border border-dashed border-[#D7DDD4] bg-[#F8F9F7] px-4 py-6 text-center text-xs text-[#576359] dark:border-[#2E3C30] dark:bg-[#1B241C] dark:text-[#98A69A]">
          {isEn
            ? "Add a planting block above to begin tracking expected and actual harvest yields."
            : "Tambahkan blok tanam di atas untuk mulai memantau target dan hasil panen aktual."}
        </div>
      ) : (
        <>
          {/* Small Chart Area */}
          {evaluatedBlocks.length === 0 ? (
            <div className="mt-4 rounded-lg border border-dashed border-[#D7DDD4] bg-[#F8F9F7] px-4 py-6 text-center dark:border-[#2E3C30] dark:bg-[#1B241C]">
              <p className="text-xs font-medium text-[#141A15] dark:text-[#EDF2EE]">
                {isEn
                  ? "No harvest weights logged yet"
                  : "Belum ada angka target atau hasil panen"}
              </p>
              <p className="mt-1 text-[11px] text-[#576359] dark:text-[#98A69A]">
                {isEn
                  ? "Enter expected and actual harvest kg below to visualize block success rates over time."
                  : "Masukkan target dan hasil panen aktual (kg) di bawah untuk menampilkan grafik keberhasilan."}
              </p>
              {!readOnly && (
                <button
                  type="button"
                  onClick={handlePrefillSample}
                  className="mt-3 min-h-[32px] rounded-md border border-[#D7DDD4] bg-white px-3 py-1 text-[11px] font-semibold text-[#15803D] hover:bg-[#F0FDF4] whitespace-nowrap dark:border-[#2E3C30] dark:bg-[#0E120E] dark:text-[#4ADE80] dark:hover:bg-[#1B291E]"
                >
                  {isEn ? "Pre-fill Sample Yields" : "Isi Contoh Hasil Panen"}
                </button>
              )}
            </div>
          ) : (
            <div className="mt-4">
              {/* Compact legend */}
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#576359] dark:text-[#98A69A]">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-xs bg-[#CBD5C8] dark:bg-[#3A4A3E]"
                      aria-hidden="true"
                    />
                    <span>{isEn ? "Expected (kg)" : "Target (kg)"}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-xs bg-[#15803D] dark:bg-[#4ADE80]"
                      aria-hidden="true"
                    />
                    <span>{isEn ? "Actual (kg)" : "Aktual (kg)"}</span>
                  </span>
                </div>
                <span className="font-mono tabular-nums">
                  {isEn ? "% = Success Rate" : "% = Tingkat Berhasil"}
                </span>
              </div>

              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                role="img"
                aria-label={
                  isEn
                    ? "Expected harvest versus actual harvest bar chart over time"
                    : "Grafik batang target panen versus hasil panen aktual dari waktu ke waktu"
                }
                className="h-auto w-full overflow-visible"
              >
                {/* Gridlines */}
                {yTicks.map((t) => (
                  <g key={t.val}>
                    <line
                      x1={padL}
                      y1={t.y}
                      x2={chartW - padR}
                      y2={t.y}
                      stroke="currentColor"
                      className="text-[#ECEFE9] dark:text-[#222D24]"
                      strokeDasharray="2 2"
                    />
                    <text
                      x={padL - 5}
                      y={t.y + 3}
                      textAnchor="end"
                      className="fill-[#576359] font-mono text-[9px] tabular-nums dark:fill-[#98A69A]"
                    >
                      {t.val}
                    </text>
                  </g>
                ))}

                {/* Grouped bars per block chronologically */}
                {evaluatedBlocks.map((item, idx) => {
                  const slotW = plotW / evaluatedBlocks.length;
                  const centerX = padL + slotW * idx + slotW / 2;
                  const barW = Math.min(18, Math.max(10, slotW * 0.26));
                  const gap = 3;

                  const expH = (item.expected / maxKg) * plotH;
                  const actH = (item.actual / maxKg) * plotH;
                  const expY = padT + plotH - expH;
                  const actY = padT + plotH - actH;

                  const rateTone = getRateVisual(item.ratePct, isEn);
                  const isFocused = item.record.id === (hoveredId || selectedId);

                  return (
                    <g
                      key={item.record.id}
                      onMouseEnter={() => setHoveredId(item.record.id)}
                      onMouseLeave={() => setHoveredId(null)}
                      onClick={() => setSelectedId(item.record.id)}
                      className="cursor-pointer"
                    >
                      {isFocused && (
                        <rect
                          x={padL + slotW * idx + 2}
                          y={padT - 4}
                          width={Math.max(4, slotW - 4)}
                          height={plotH + 8}
                          rx={4}
                          className="fill-[#F2F4F0] dark:fill-[#1D271F]"
                        />
                      )}

                      {/* Expected bar */}
                      <rect
                        x={centerX - barW - gap / 2}
                        y={expY}
                        width={barW}
                        height={Math.max(2, expH)}
                        rx={2}
                        className="fill-[#CBD5C8] dark:fill-[#3A4A3E]"
                      />

                      {/* Actual bar */}
                      <rect
                        x={centerX + gap / 2}
                        y={actY}
                        width={barW}
                        height={Math.max(2, actH)}
                        rx={2}
                        fill={rateTone.barFill}
                        className="transition-opacity"
                      />

                      {/* Success rate % label above higher bar */}
                      {item.expected > 0 && (
                        <text
                          x={centerX}
                          y={Math.min(expY, actY) - 5}
                          textAnchor="middle"
                          className="fill-[#141A15] font-mono text-[9.5px] font-bold tabular-nums dark:fill-[#EDF2EE]"
                        >
                          {item.ratePct}%
                        </text>
                      )}

                      {/* X-axis chronological label (short block name + planted date) */}
                      <text
                        x={centerX}
                        y={padT + plotH + 13}
                        textAnchor="middle"
                        className="fill-[#141A15] text-[9px] font-medium dark:fill-[#EDF2EE]"
                      >
                        {item.record.blockName.length > 11
                          ? `${item.record.blockName.slice(0, 10)}…`
                          : item.record.blockName}
                      </text>
                      <text
                        x={centerX}
                        y={padT + plotH + 24}
                        textAnchor="middle"
                        className="fill-[#576359] font-mono text-[8.5px] tabular-nums dark:fill-[#98A69A]"
                      >
                        {item.shortDate}
                      </text>
                    </g>
                  );
                })}
              </svg>

              {/* Inspected bar readout */}
              {inspectedBlock && (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md bg-[#F8F9F7] px-3 py-2 text-[11px] dark:bg-[#1B241C]">
                  <span className="font-medium text-[#141A15] dark:text-[#EDF2EE]">
                    {inspectedBlock.record.blockName} · {inspectedBlock.varietyCode}
                  </span>
                  <span className="font-mono tabular-nums text-[#465148] dark:text-[#B8C4BA]">
                    {inspectedBlock.actual.toLocaleString(locale)} /{" "}
                    {inspectedBlock.expected.toLocaleString(locale)} kg (
                    <strong className={getRateVisual(inspectedBlock.ratePct, isEn).textClass}>
                      {inspectedBlock.ratePct}%
                    </strong>
                    )
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Compact User Input to Update Expected & Actual Harvest per Block */}
          {readOnly ? (
            <div className="mt-4 flex items-center gap-2 border-t border-[#ECEFE9] pt-4 text-xs text-[#576359] dark:border-[#222D24] dark:text-[#98A69A]">
              <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {isEn
                  ? "Editing harvest targets and actuals requires Farmer, Agronomist, or Admin access."
                  : "Perubahan target dan hasil panen memerlukan akses Petani, Agronomis, atau Admin."}
              </span>
            </div>
          ) : (
          <form
            onSubmit={handleSaveYield}
            className="mt-4 space-y-2.5 border-t border-[#ECEFE9] pt-4 dark:border-[#222D24]"
          >
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="yield-block-select"
                className="text-xs font-semibold text-[#141A15] dark:text-[#EDF2EE]"
              >
                {isEn ? "Update Block Harvest Yield" : "Perbarui Target & Hasil Panen"}
              </label>
              {draftRate !== null && (
                <span
                  className={`font-mono text-xs font-semibold tabular-nums ${
                    getRateVisual(draftRate, isEn).textClass
                  }`}
                >
                  {draftRate}% {isEn ? "success" : "tercapai"}
                </span>
              )}
            </div>

            <select
              id="yield-block-select"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="min-h-[38px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 text-xs font-medium text-[#141A15] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
            >
              {sortedRecords.map((rec) => (
                <option key={rec.id} value={rec.id}>
                  {rec.blockName} ({formatPlantedShort(rec.plantedDate, language)})
                </option>
              ))}
            </select>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="yield-expected-input"
                  className="block text-[11px] font-medium text-[#465148] dark:text-[#B8C4BA]"
                >
                  {isEn ? "Expected (kg)" : "Target Panen (kg)"}
                </label>
                <input
                  id="yield-expected-input"
                  type="number"
                  min="0"
                  step="any"
                  value={expectedInput}
                  onChange={(e) => setExpectedInput(e.target.value)}
                  placeholder="500"
                  className="mt-1 min-h-[38px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 font-mono text-xs tabular-nums text-[#141A15] placeholder:text-[#8A958B] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE] dark:placeholder:text-[#6C7A6E]"
                />
              </div>
              <div>
                <label
                  htmlFor="yield-actual-input"
                  className="block text-[11px] font-medium text-[#465148] dark:text-[#B8C4BA]"
                >
                  {isEn ? "Actual (kg)" : "Hasil Aktual (kg)"}
                </label>
                <input
                  id="yield-actual-input"
                  type="number"
                  min="0"
                  step="any"
                  value={actualInput}
                  onChange={(e) => setActualInput(e.target.value)}
                  placeholder="460"
                  className="mt-1 min-h-[38px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 font-mono text-xs tabular-nums text-[#141A15] placeholder:text-[#8A958B] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE] dark:placeholder:text-[#6C7A6E]"
                />
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg border border-[#D7DDD4] bg-[#F8F9F7] px-3.5 py-1.5 text-xs font-semibold text-[#141A15] transition-colors hover:border-[#15803D] hover:bg-[#F0FDF4] hover:text-[#15803D] whitespace-nowrap dark:border-[#2E3C30] dark:bg-[#182019] dark:text-[#EDF2EE] dark:hover:border-[#4ADE80] dark:hover:bg-[#1B291E] dark:hover:text-[#4ADE80]"
            >
              {savedFeedback ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isEn ? "Harvest Yield Saved" : "Data Panen Tersimpan"}</span>
                </>
              ) : (
                <span>
                  {isEn ? "Save Harvest Data" : "Simpan Target & Hasil Panen"}
                </span>
              )}
            </button>
          </form>
          )}
        </>
      )}
    </div>
  );
});
