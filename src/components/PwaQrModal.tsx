import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { QrCode, Share2, Smartphone, X } from "lucide-react";
import { generateQrDataUrl } from "../services/qrCodeHelpers";
import { usePortalRoot } from "../hooks/usePortalRoot";
import type { AppLanguage } from "../types";

interface PwaQrModalProps {
  language: AppLanguage;
  onClose: () => void;
}

export function PwaQrModal({ language, onClose }: PwaQrModalProps) {
  const isEn = language === "en";
  const [qrSrc, setQrSrc] = useState<string | null>(null);
  const portalRoot = usePortalRoot();

  const rawOrigin = typeof window !== "undefined" ? window.location.origin : "https://smartchilli.app";
  const isLocal0000 = typeof window !== "undefined" && (window.location.hostname === "0.0.0.0" || window.location.hostname === "127.0.0.1" || window.location.hostname === "localhost");
  const appUrl = `${rawOrigin}/`;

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

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-qr-title"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative my-auto w-full max-w-sm rounded-2xl border border-[#E2E6DF] bg-white p-5 shadow-2xl dark:border-[#263228] dark:bg-[#121813] max-h-[92vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label={isEn ? "Close" : "Tutup"}
          className="absolute right-3.5 top-3.5 rounded-lg p-1.5 text-[#576359] hover:bg-[#F2F4F0] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:bg-[#1B241D] dark:hover:text-[#EDF2EE]"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-2.5 pr-8">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#15803D] text-white">
            <Smartphone className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <div>
            <h3
              id="pwa-qr-title"
              className="font-display text-sm font-bold text-[#141A15] dark:text-[#EDF2EE]"
            >
              {isEn ? "Install SmartChilli on Phone" : "Pasang SmartChilli di Ponsel"}
            </h3>
            <p className="text-[11px] text-[#576359] dark:text-[#98A69A]">
              {isEn
                ? "Scan QR with mobile camera"
                : "Pindai QR dengan kamera ponsel"}
            </p>
          </div>
        </div>

        {/* QR Code Container */}
        <div className="mt-4 flex flex-col items-center justify-center rounded-xl border border-[#E2E6DF] bg-[#F8F9F7] p-3.5 dark:border-[#263228] dark:bg-[#182019]">
          {qrSrc ? (
            <img
              src={qrSrc}
              alt="QR Code for SmartChilli App"
              className="h-40 w-40 rounded-lg bg-white p-2 shadow-sm"
            />
          ) : (
            <div className="flex h-40 w-40 items-center justify-center text-sm text-[#576359]">
              <QrCode className="h-8 w-8 animate-pulse text-[#15803D]" />
            </div>
          )}

          <p className="mt-2.5 max-w-xs break-all text-center font-mono text-[11px] font-medium text-[#15803D] dark:text-[#4ADE80]">
            {appUrl}
          </p>

          {isLocal0000 && (
            <p className="mt-1 text-[10px] text-center text-amber-600 dark:text-amber-400">
              {isEn
                ? "Tip: Replace 0.0.0.0 with your computer's local Wi-Fi IP to open from phone."
                : "Tips: Ganti 0.0.0.0 dengan IP Wi-Fi komputer Anda agar ponsel dapat mengaksesnya."}
            </p>
          )}
        </div>

        {/* Quick Instructions */}
        <div className="mt-4 space-y-2 text-xs text-[#465148] dark:text-[#B8C4BA]">
          <div className="flex items-start gap-2">
            <span className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[#E2E6DF] text-[10px] font-semibold text-[#141A15] dark:bg-[#263228] dark:text-[#EDF2EE]">
              1
            </span>
            <span>
              {isEn
                ? "Point phone camera at the QR code and tap the link."
                : "Arahkan kamera ponsel ke QR dan buka tautannya."}
            </span>
          </div>

          <div className="flex items-start gap-2">
            <span className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[#E2E6DF] text-[10px] font-semibold text-[#141A15] dark:bg-[#263228] dark:text-[#EDF2EE]">
              2
            </span>
            <span>
              {isEn ? (
                <>
                  On <strong>Android</strong>: Tap{" "}
                  <strong>'Add to Home Screen'</strong> or <strong>'Install'</strong>.
                </>
              ) : (
                <>
                  Pada <strong>Android</strong>: Pilih{" "}
                  <strong>'Tambahkan ke Layar Utama'</strong> atau tombol pasang.
                </>
              )}
            </span>
          </div>

          <div className="flex items-start gap-2">
            <span className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[#E2E6DF] text-[10px] font-semibold text-[#141A15] dark:bg-[#263228] dark:text-[#EDF2EE]">
              3
            </span>
            <span>
              {isEn ? (
                <>
                  On <strong>iPhone</strong>: Tap Share{" "}
                  <Share2 className="inline h-3 w-3" /> then{" "}
                  <strong>'Add to Home Screen'</strong>.
                </>
              ) : (
                <>
                  Pada <strong>iPhone</strong>: Tekan Bagikan{" "}
                  <Share2 className="inline h-3 w-3" /> lalu{" "}
                  <strong>'Tambah ke Layar Utama'</strong>.
                </>
              )}
            </span>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-[#E2E6DF] dark:border-[#263228] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#15803D] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#166534] dark:bg-[#149343] dark:hover:bg-[#137337]"
          >
            {isEn ? "Done" : "Selesai"}
          </button>
        </div>
      </div>
    </div>
  );

  if (!portalRoot) return null;
  return createPortal(modalContent, portalRoot);
}

