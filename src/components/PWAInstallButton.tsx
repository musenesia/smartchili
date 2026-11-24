import { Download, QrCode, Share, Smartphone, X } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { usePWAInstall } from "../hooks/usePWAInstall";
import { PwaQrModal } from "./PwaQrModal";
import type { AppLanguage } from "../types";

interface PWAInstallButtonProps {
  language: AppLanguage;
}

export function PWAInstallButton({ language }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const isEn = language === "en";

  useEffect(() => {
    if (!showIOSGuide) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowIOSGuide(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showIOSGuide]);

  // Suppress button when already running in standalone mode
  if (isInstalled) {
    return null;
  }

  // Chromium / Android / Desktop native install prompt
  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          void install();
        }}
        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#15803D] bg-[#F0FDF4] px-2.5 py-1.5 text-xs font-semibold text-[#14532D] transition-colors hover:bg-[#DCFCE7] whitespace-nowrap shrink-0 dark:border-[#4ADE80]/60 dark:bg-[#122217] dark:text-[#BBF7D0] dark:hover:bg-[#182E1F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] sm:min-h-[40px] sm:px-3 sm:py-2"
        title={
          isEn
            ? "Install SmartChilli for offline field access"
            : "Pasang aplikasi SmartChilli untuk akses luring di kebun"
        }
        aria-label={isEn ? "Install App" : "Pasang App"}
      >
        <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">{isEn ? "Install App" : "Pasang App"}</span>
      </button>
    );
  }

  // iOS Safari guided Add to Home Screen flow
  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D7DDD4] bg-[#F8F9F7] px-2.5 py-1.5 text-xs font-semibold text-[#141A15] transition-colors hover:border-[#15803D] hover:text-[#15803D] whitespace-nowrap shrink-0 dark:border-[#2E3C30] dark:bg-[#0E120E] dark:text-[#EDF2EE] dark:hover:border-[#4ADE80] dark:hover:text-[#4ADE80] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] sm:min-h-[40px] sm:px-3 sm:py-2"
          aria-label={isEn ? "Install App" : "Pasang iOS"}
        >
          <Smartphone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">{isEn ? "Install App" : "Pasang iOS"}</span>
        </button>

        {showIOSGuide &&
          typeof document !== "undefined" &&
          createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="ios-install-title"
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
              onClick={(e) => {
                if (e.target === e.currentTarget) setShowIOSGuide(false);
              }}
            >
              <div className="w-full max-w-sm rounded-xl border border-[#E2E6DF] bg-white p-6 shadow-xl dark:border-[#263228] dark:bg-[#121813]">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#15803D] text-white">
                      <Smartphone className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3
                      id="ios-install-title"
                      className="font-display text-base font-bold text-[#141A15] dark:text-[#EDF2EE]"
                    >
                      {isEn
                        ? "Install SmartChilli on iPhone / iPad"
                        : "Pasang SmartChilli di iPhone / iPad"}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowIOSGuide(false)}
                    aria-label={isEn ? "Close" : "Tutup"}
                    className="rounded-lg p-1.5 text-[#576359] hover:bg-[#F2F4F0] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:bg-[#1B241D] dark:hover:text-[#EDF2EE]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <ol className="mt-4 space-y-3 text-sm text-[#465148] dark:text-[#B8C4BA]">
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#F2F4F0] font-mono text-xs font-bold text-[#141A15] dark:bg-[#1E2820] dark:text-[#EDF2EE]">
                      1
                    </span>
                    <span>
                      {isEn ? (
                        <>
                          Tap the{" "}
                          <strong className="inline-flex items-center gap-1 text-[#141A15] dark:text-[#EDF2EE]">
                            <Share className="inline h-3.5 w-3.5" aria-hidden="true" />
                            Share
                          </strong>{" "}
                          button in your Safari toolbar.
                        </>
                      ) : (
                        <>
                          Ketuk tombol{" "}
                          <strong className="inline-flex items-center gap-1 text-[#141A15] dark:text-[#EDF2EE]">
                            <Share className="inline h-3.5 w-3.5" aria-hidden="true" />
                            Bagikan (Share)
                          </strong>{" "}
                          pada bilah alat Safari.
                        </>
                      )}
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#F2F4F0] font-mono text-xs font-bold text-[#141A15] dark:bg-[#1E2820] dark:text-[#EDF2EE]">
                      2
                    </span>
                    <span>
                      {isEn ? (
                        <>
                          Scroll down and tap{" "}
                          <strong className="text-[#141A15] dark:text-[#EDF2EE]">
                            Add to Home Screen
                          </strong>
                          .
                        </>
                      ) : (
                        <>
                          Gulir ke bawah dan ketuk{" "}
                          <strong className="text-[#141A15] dark:text-[#EDF2EE]">
                            Tambah ke Layar Utama (Add to Home Screen)
                          </strong>
                          .
                        </>
                      )}
                    </span>
                  </li>
                </ol>

                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="mt-5 w-full rounded-lg bg-[#15803D] py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#166534] dark:bg-[#149343] dark:hover:bg-[#137337]"
                >
                  {isEn ? "Got it" : "Mengerti"}
                </button>
              </div>
            </div>,
            document.body
          )}
      </>
    );
  }

  // Desktop browser fallback: show QR Code so user can install on their mobile device
  return (
    <>
      <button
        type="button"
        onClick={() => setShowQrModal(true)}
        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D7DDD4] bg-[#F8F9F7] px-2.5 py-1.5 text-xs font-semibold text-[#141A15] transition-colors hover:border-[#15803D] hover:text-[#15803D] whitespace-nowrap shrink-0 dark:border-[#2E3C30] dark:bg-[#0E120E] dark:text-[#EDF2EE] dark:hover:border-[#4ADE80] dark:hover:text-[#4ADE80] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] sm:min-h-[40px] sm:px-3 sm:py-2"
        title={
          isEn
            ? "Scan QR to install on your mobile device"
            : "Pindai QR untuk pasang aplikasi di ponsel"
        }
        aria-label={isEn ? "Install on Phone" : "Pasang di Ponsel"}
      >
        <QrCode className="h-3.5 w-3.5 shrink-0 text-[#15803D] dark:text-[#4ADE80]" aria-hidden="true" />
        <span className="hidden sm:inline">{isEn ? "Open on Phone" : "Buka di Ponsel"}</span>
      </button>

      {showQrModal && (
        <PwaQrModal
          language={language}
          onClose={() => setShowQrModal(false)}
        />
      )}
    </>
  );
}
