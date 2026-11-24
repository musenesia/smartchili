import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Printer,
  QrCode,
  X,
} from "lucide-react";
import { getVarietyLocalized } from "../data/chiliData";
import { computeHst, formatTargetDate } from "../services/plantingSchedule";
import {
  buildPlantingQrUrl,
  generateQrDataUrl,
} from "../services/qrCodeHelpers";
import type { AppLanguage, PlantingRecord } from "../types";

interface QrFieldSignModalProps {
  isOpen: boolean;
  language: AppLanguage;
  records: PlantingRecord[];
  initialRecordId: string | null;
  initialBatchMode?: boolean;
  onClose: () => void;
  onPreviewScan: (record: PlantingRecord) => void;
}

export function QrFieldSignModal({
  isOpen,
  language,
  records,
  initialRecordId,
  initialBatchMode = false,
  onClose,
  onPreviewScan,
}: QrFieldSignModalProps) {
  const isEn = language === "en";
  const dayUnit = isEn ? "DAT" : "HST";

  const activeRecords = useMemo(() => {
    return records.filter((rec) => {
      const hst = computeHst(rec.plantedDate);
      const cycleEnd = rec.varietyId === "crm" ? 115 : 105;
      return hst >= 0 && hst <= cycleEnd + 7;
    });
  }, [records]);

  const [mode, setMode] = useState<"single" | "batch">(
    initialBatchMode && activeRecords.length > 0 ? "batch" : "single"
  );
  const [selectedId, setSelectedId] = useState<string>(
    initialRecordId || activeRecords[0]?.id || records[0]?.id || ""
  );
  const [qrImages, setQrImages] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setMode(initialBatchMode && activeRecords.length > 0 ? "batch" : "single");
    if (initialRecordId && records.some((r) => r.id === initialRecordId)) {
      setSelectedId(initialRecordId);
    } else {
      setSelectedId(activeRecords[0]?.id || records[0]?.id || "");
    }
  }, [isOpen, initialRecordId, initialBatchMode, activeRecords, records]);

  useEffect(() => {
    if (!isOpen) return;
    document.body.classList.add("qr-print-active");
    return () => {
      document.body.classList.remove("qr-print-active");
    };
  }, [isOpen]);

  const targetRecords = useMemo(() => {
    if (mode === "batch") {
      return activeRecords.length > 0 ? activeRecords : records;
    }
    const found = records.find((r) => r.id === selectedId);
    return found ? [found] : records.slice(0, 1);
  }, [mode, activeRecords, records, selectedId]);

  useEffect(() => {
    if (!isOpen || targetRecords.length === 0) return;
    let cancelled = false;

    Promise.all(
      targetRecords.map(async (rec) => {
        const url = buildPlantingQrUrl(rec);
        const dataUrl = await generateQrDataUrl(url);
        return [rec.id, dataUrl] as const;
      })
    )
      .then((entries) => {
        if (cancelled) return;
        setQrImages((prev) => {
          const next = { ...prev };
          for (const [id, dataUrl] of entries) {
            next[id] = dataUrl;
          }
          return next;
        });
      })
      .catch(() => {
        // Ignore unexpected canvas generation failure cleanly
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, targetRecords]);

  if (!isOpen) return null;

  const singleRecord = targetRecords[0] ?? null;

  const handleCopyUrl = async (rec: PlantingRecord) => {
    try {
      const url = buildPlantingQrUrl(rec);
      await navigator.clipboard.writeText(url);
      setCopiedId(rec.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Clipboard unavailable in constrained context
    }
  };

  const renderFieldSignCard = (rec: PlantingRecord, forPrint = false) => {
    const variety = getVarietyLocalized(rec.varietyId, language);
    const hst = computeHst(rec.plantedDate);
    const harvestHst = rec.varietyId === "crm" ? 80 : 75;
    const estHarvest = formatTargetDate(rec.plantedDate, harvestHst, language);
    const qrSrc = qrImages[rec.id];

    return (
      <div
        key={`${forPrint ? "print" : "screen"}-${rec.id}`}
        className={`qr-sign-card flex flex-col justify-between rounded-xl border-2 bg-white p-5 text-[#141A15] ${
          forPrint
            ? "border-[#141A15]"
            : "border-[#D7DDD4] dark:border-[#2E3C30]"
        }`}
      >
        {/* Sign Header */}
        <div className="flex items-start justify-between gap-2 border-b border-[#E2E6DF] pb-3">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#15803D]">
              SmartChilli · {isEn ? "Field Block Tag" : "Papan Blok Kebun"}
            </p>
            <h3 className="mt-0.5 font-display text-lg font-bold leading-tight text-[#141A15]">
              {rec.blockName}
            </h3>
          </div>
          <span className="font-mono text-xs font-bold text-[#141A15]">
            {variety.shortCode}
          </span>
        </div>

        {/* Center QR + Key Specs */}
        <div className="my-4 flex flex-col items-center gap-4 sm:flex-row">
          <div className="flex h-[156px] w-[156px] shrink-0 items-center justify-center rounded-lg border border-[#E2E6DF] bg-white p-2">
            {qrSrc ? (
              <img
                src={qrSrc}
                alt={
                  isEn
                    ? `QR code for ${rec.blockName}`
                    : `Kode QR untuk ${rec.blockName}`
                }
                className="h-full w-full object-contain"
              />
            ) : (
              <QrCode className="h-10 w-10 text-[#9BA59C]" aria-hidden="true" />
            )}
          </div>

          <div className="w-full space-y-1.5 text-xs">
            <div>
              <span className="text-[11px] text-[#576359]">
                {isEn ? "Variety" : "Varietas"}
              </span>
              <p className="font-semibold text-[#141A15]">{variety.name}</p>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <div>
                <span className="text-[11px] text-[#576359]">
                  {isEn ? "Planted Date" : "Tanggal Tanam"}
                </span>
                <p className="font-mono font-semibold tabular-nums text-[#141A15]">
                  {rec.plantedDate}
                </p>
              </div>
              <div>
                <span className="text-[11px] text-[#576359]">
                  {isEn ? "First Harvest" : "Mulai Panen"}
                </span>
                <p className="font-mono font-semibold tabular-nums text-[#15803D]">
                  {estHarvest}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <div>
                <span className="text-[11px] text-[#576359]">
                  {isEn ? "Plot Size / Note" : "Luas / Populasi"}
                </span>
                <p className="font-medium text-[#141A15]">
                  {rec.areaNote || "—"}
                </p>
              </div>
              <div>
                <span className="text-[11px] text-[#576359]">
                  {isEn ? "Printed At" : "Usia Saat Cetak"}
                </span>
                <p className="font-mono font-semibold tabular-nums text-[#141A15]">
                  {hst >= 0 ? `${dayUnit} ${hst}` : `${Math.abs(hst)}d pre`}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Scan Instruction Footer */}
        <div className="border-t border-dashed border-[#D7DDD4] pt-2.5 text-[11px] text-[#465148]">
          {isEn
            ? "Scan QR code with your phone camera to open fertilization schedule, disease alerts, and harvest log."
            : "Pindai kode QR dengan kamera ponsel untuk membuka jadwal pupuk, status penyakit & catatan panen blok ini."}
        </div>
      </div>
    );
  };

  const printPortal =
    typeof document !== "undefined"
      ? createPortal(
          <div id="qr-print-portal" className="hidden bg-white text-[#141A15]">
            <div className="mb-4 flex items-baseline justify-between border-b border-[#D7DDD4] pb-2">
              <h1 className="font-display text-lg font-bold">
                {isEn
                  ? "SmartChilli Field Block QR Signs"
                  : "SmartChilli — Papan Kode QR Blok Tanam"}
              </h1>
              <span className="font-mono text-xs text-[#576359]">
                {targetRecords.length}{" "}
                {isEn ? "sign(s)" : "papan blok"}
              </span>
            </div>
            <div
              className={`grid gap-4 ${
                targetRecords.length === 1
                  ? "mx-auto max-w-md grid-cols-1"
                  : "grid-cols-2"
              }`}
            >
              {targetRecords.map((rec) => renderFieldSignCard(rec, true))}
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="qr-modal-heading"
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[1px]"
      >
        <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-[#E2E6DF] bg-white shadow-xl dark:border-[#263228] dark:bg-[#151C16]">
          {/* Modal Header */}
          <div className="flex items-start justify-between gap-4 border-b border-[#E2E6DF] px-5 py-4 dark:border-[#263228]">
            <div>
              <h2
                id="qr-modal-heading"
                className="flex items-center gap-2 font-display text-base font-bold text-[#141A15] dark:text-[#EDF2EE]"
              >
                <QrCode
                  className="h-4.5 w-4.5 text-[#15803D] dark:text-[#4ADE80]"
                  aria-hidden="true"
                />
                <span>
                  {isEn
                    ? "Printable Field QR Sign"
                    : "Cetak Kode QR Papan Blok Kebun"}
                </span>
              </h2>
              <p className="mt-0.5 text-xs text-[#576359] dark:text-[#98A69A]">
                {isEn
                  ? "Print and laminate these signs on stakes in the field. Scanning opens this block's live log and reminders."
                  : "Cetak dan pasang di patok bedengan. Saat dipindai kamera ponsel, aplikasi langsung membuka detail blok & jadwal perawatan ini."}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={isEn ? "Close QR dialog" : "Tutup jendela QR"}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#576359] hover:bg-[#F2F4F0] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:bg-[#1F2920] dark:hover:text-[#EDF2EE]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Controls Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECEFE9] bg-[#F8F9F7] px-5 py-3 dark:border-[#222D24] dark:bg-[#0F1410]">
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label={isEn ? "Print scope" : "Pilihan cetak"}
                className="inline-flex items-center gap-0.5 rounded-lg border border-[#D7DDD4] bg-white p-0.5 dark:border-[#2E3C30] dark:bg-[#151C16]"
              >
                <button
                  type="button"
                  onClick={() => setMode("single")}
                  className={`min-h-[32px] rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    mode === "single"
                      ? "bg-[#15803D] text-white dark:bg-[#1FB155] dark:text-[#07140B]"
                      : "text-[#576359] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
                  }`}
                >
                  {isEn ? "Single Block" : "Satu Blok"}
                </button>
                <button
                  type="button"
                  onClick={() => setMode("batch")}
                  disabled={activeRecords.length === 0 && records.length === 0}
                  className={`min-h-[32px] rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    mode === "batch"
                      ? "bg-[#15803D] text-white dark:bg-[#1FB155] dark:text-[#07140B]"
                      : "text-[#576359] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:text-[#EDF2EE]"
                  }`}
                >
                  {isEn
                    ? `All Active (${activeRecords.length || records.length})`
                    : `Semua Blok Aktif (${activeRecords.length || records.length})`}
                </button>
              </div>

              {mode === "single" && records.length > 1 && (
                <select
                  aria-label={isEn ? "Choose block" : "Pilih blok"}
                  value={selectedId}
                  onChange={(e) => setSelectedId(e.target.value)}
                  className="min-h-[34px] rounded-lg border border-[#D7DDD4] bg-white px-2.5 text-xs font-medium text-[#141A15] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#151C16] dark:text-[#EDF2EE]"
                >
                  {records.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.blockName} ({r.plantedDate})
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {mode === "single" && singleRecord && (
                <>
                  <button
                    type="button"
                    onClick={() => handleCopyUrl(singleRecord)}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#D7DDD4] bg-white px-3 py-1 text-xs font-medium text-[#141A15] hover:border-[#15803D] hover:text-[#15803D] whitespace-nowrap shrink-0 dark:border-[#2E3C30] dark:bg-[#131914] dark:text-[#EDF2EE]"
                  >
                    {copiedId === singleRecord.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
                        <span>{isEn ? "Copied" : "Tersalin"}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isEn ? "Copy Link" : "Salin Tautan"}</span>
                      </>
                    )}
                  </button>

                  {qrImages[singleRecord.id] && (
                    <a
                      href={qrImages[singleRecord.id]}
                      download={`smartchilli-qr-${singleRecord.blockName
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, "-")}.png`}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#D7DDD4] bg-white px-3 py-1 text-xs font-medium text-[#141A15] hover:border-[#15803D] hover:text-[#15803D] whitespace-nowrap shrink-0 dark:border-[#2E3C30] dark:bg-[#151C16] dark:text-[#EDF2EE]"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isEn ? "Download PNG" : "Unduh PNG"}</span>
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      onPreviewScan(singleRecord);
                      onClose();
                    }}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#D7DDD4] bg-white px-3 py-1 text-xs font-medium text-[#141A15] hover:border-[#15803D] hover:text-[#15803D] whitespace-nowrap shrink-0 dark:border-[#2E3C30] dark:bg-[#131914] dark:text-[#EDF2EE]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isEn ? "Test Scan View" : "Uji Tampilan Pindai"}</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#15803D] px-3.5 py-1 text-xs font-semibold text-white hover:bg-[#166534] whitespace-nowrap shrink-0 dark:bg-[#1FB155] dark:text-[#07140B] dark:hover:bg-[#43C873]"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {mode === "batch"
                    ? isEn
                      ? `Print ${targetRecords.length} Signs`
                      : `Cetak ${targetRecords.length} Papan`
                    : isEn
                    ? "Print Sign"
                    : "Cetak Papan"}
                </span>
              </button>
            </div>
          </div>

          {/* Scrollable Preview Area */}
          <div className="overflow-y-auto bg-[#F8F9F7] p-5 dark:bg-[#0D120E]">
            {targetRecords.length === 0 ? (
              <p className="text-center text-xs text-[#576359] dark:text-[#98A69A]">
                {isEn
                  ? "No planting records available to generate QR signs."
                  : "Belum ada catatan blok tanam untuk dibuatkan kode QR."}
              </p>
            ) : (
              <div
                className={`grid gap-4 ${
                  targetRecords.length === 1
                    ? "mx-auto max-w-lg grid-cols-1"
                    : "grid-cols-1 md:grid-cols-2"
                }`}
              >
                {targetRecords.map((rec) => renderFieldSignCard(rec, false))}
              </div>
            )}
          </div>
        </div>
      </div>

      {printPortal}
    </>
  );
}
