import { useEffect, useState } from "react";
import { Download, QrCode, Share2, Smartphone, X } from "lucide-react";
import { generateQrDataUrl } from "../services/qrCodeHelpers";
import type { AppLanguage } from "../types";

interface PwaQrModalProps {
  language: AppLanguage;
  onClose: () => void;
}

export function PwaQrModal({ language, onClose }: PwaQrModalProps) {
  const isEn = language === "en";
  const [qrSrc, setQrSrc] = useState<string | null>(null);

  const appUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/`
      : "https://smartchilli.app/";

  useEffect(() => {
    let active = true;
    generateQrDataUrl(appUrl).then((url) => {
      if (active) setQrSrc(url);
    });
    return () => {
      active = false;
    };
  }, [appUrl]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-qr-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-md rounded-2xl border border-[#E2E6DF] bg-white p-6 shadow-2xl dark:border-[#263228] dark:bg-[#121813]">
        <button
          type="button"
          onClick={onClose}
          aria-label={isEn ? "Close" : "Tutup"}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-[#576359] hover:bg-[#F2F4F0] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:bg-[#1B241D] dark:hover:text-[#EDF2EE]"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#15803D] text-white">
            <Smartphone className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h3
              id="pwa-qr-title"
              className="font-display text-base font-bold text-[#141A15] dark:text-[#EDF2EE]"
            >
              {isEn ? "Install SmartChilli on Phone" : "Pasang SmartChilli di Ponsel"}
            </h3>
            <p className="text-xs text-[#576359] dark:text-[#98A69A]">
              {isEn
                ? "Scan QR with mobile camera"
                : "Pindai kode QR dengan kamera ponsel"}
            </p>
          </div>
        </div>

        {/* QR Code Container */}
        <div className="mt-5 flex flex-col items-center justify-center rounded-xl border border-[#E2E6DF] bg-[#F8F9F7] p-5 dark:border-[#263228] dark:bg-[#182019]">
          {qrSrc ? (
            <img
              src={qrSrc}
              alt="QR Code for SmartChilli App"
              className="h-52 w-52 rounded-lg bg-white p-2 shadow-sm"
            />
          ) : (
            <div className="flex h-52 w-52 items-center justify-center text-sm text-[#576359]">
              <QrCode className="h-8 w-8 animate-pulse text-[#15803D]" />
            </div>
          )}

          <p className="mt-3 max-w-xs break-all text-center font-mono text-[11px] text-[#576359] dark:text-[#98A69A]">
            {appUrl}
          </p>
        </div>

        {/* Quick Instructions */}
        <div className="mt-5 space-y-2.5 text-xs text-[#465148] dark:text-[#B8C4BA]">
          <div className="flex items-start gap-2">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E2E6DF] font-semibold text-[#141A15] dark:bg-[#263228] dark:text-[#EDF2EE]">
              1
            </span>
            <span>
              {isEn
                ? "Point phone camera at the QR code and tap the link."
                : "Arahkan kamera ponsel ke QR dan buka tautan yang muncul."}
            </span>
          </div>

          <div className="flex items-start gap-2">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E2E6DF] font-semibold text-[#141A15] dark:bg-[#263228] dark:text-[#EDF2EE]">
              2
            </span>
            <span>
              {isEn ? (
                <>
                  On <strong>Android Chrome</strong>: Tap{" "}
                  <strong>'Add to Home Screen'</strong> or <strong>'Install'</strong>.
                </>
              ) : (
                <>
                  Pada <strong>Android Chrome</strong>: Tekan banner{" "}
                  <strong>'Tambahkan ke Layar Utama'</strong> atau tombol pasang.
                </>
              )}
            </span>
          </div>

          <div className="flex items-start gap-2">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E2E6DF] font-semibold text-[#141A15] dark:bg-[#263228] dark:text-[#EDF2EE]">
              3
            </span>
            <span>
              {isEn ? (
                <>
                  On <strong>iPhone Safari</strong>: Tap Share{" "}
                  <Share2 className="inline h-3.5 w-3.5" /> then{" "}
                  <strong>'Add to Home Screen'</strong>.
                </>
              ) : (
                <>
                  Pada <strong>iPhone Safari</strong>: Tekan ikon Bagikan{" "}
                  <Share2 className="inline h-3.5 w-3.5" /> lalu pilih{" "}
                  <strong>'Tambah ke Layar Utama'</strong>.
                </>
              )}
            </span>
          </div>
        </div>

        <div className="mt-5 pt-3 border-t border-[#E2E6DF] dark:border-[#263228] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#15803D] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#166534] dark:bg-[#149343] dark:hover:bg-[#137337]"
          >
            {isEn ? "Done" : "Selesai"}
          </button>
        </div>
      </div>
    </div>
  );
}
