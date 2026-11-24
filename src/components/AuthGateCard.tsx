import {
  AlertCircle,
  Loader2,
  LogIn,
  LogOut,
  Shield,
  UserCheck,
  X,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { DEV_DEMO_ACCOUNTS, getRoleLabel, getRoleSummary } from "../services/rbac";
import type { AppLanguage } from "../types";

interface AuthGateCardProps {
  language: AppLanguage;
  onClose?: () => void;
  titleOverride?: string;
}

export function AuthGateCard({
  language,
  onClose,
  titleOverride,
}: AuthGateCardProps) {
  const isEn = language === "en";
  const {
    user,
    authLoading,
    authError,
    isDevDemoEnabled,
    signInWithGoogle,
    signInDemoAccount,
    signOut,
    clearAuthError,
  } = useAuth();

  return (
    <section
      aria-labelledby="auth-access-heading"
      className="mx-auto max-w-3xl rounded-xl border border-[#E2E6DF] bg-white p-4 dark:border-[#263228] dark:bg-[#151C16] sm:p-7"
    >
      <div className="flex items-start justify-between gap-3 border-b border-[#E2E6DF] pb-4 dark:border-[#263228]">
        <div className="min-w-0">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#15803D] dark:text-[#4ADE80]">
            {isEn ? "Authentication & Role Access" : "Masuk & Kontrol Akses Peran"}
          </p>
          <h2
            id="auth-access-heading"
            className="mt-1 font-display text-xl font-bold text-[#141A15] dark:text-[#EDF2EE]"
          >
            {titleOverride ||
              (user
                ? isEn
                  ? "Account & Role Switcher"
                  : "Akun & Peran Pengguna"
                : isEn
                ? "Sign In to SmartChilli Workspace"
                : "Masuk ke Ruang Kerja SmartChilli")}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#576359] dark:text-[#98A69A] sm:text-sm">
            {isEn
              ? "Sign in with Google for cloud-synced field records and verified RBAC roles, or select a development demo persona below to test role permissions."
              : "Masuk dengan akun Google untuk sinkronisasi awan & peran terverifikasi, atau pilih akun demo pengembangan di bawah untuk menguji izin tiap peran."}
          </p>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? "Close account panel" : "Tutup panel akun"}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#576359] hover:bg-[#F2F4F0] hover:text-[#141A15] dark:text-[#98A69A] dark:hover:bg-[#1F2920] dark:hover:text-[#EDF2EE]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Active Session Readout if already signed in */}
      {user && (
        <div className="mt-5 flex flex-col justify-between gap-3 border-b border-[#ECEFE9] pb-5 dark:border-[#222D24] sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
              <UserCheck
                className="h-4 w-4 text-[#15803D] dark:text-[#4ADE80]"
                aria-hidden="true"
              />
              <span className="font-display font-bold text-[#141A15] dark:text-[#EDF2EE]">
                {user.displayName}
              </span>
              <span aria-hidden="true" className="text-[#9BA59C]">
                ·
              </span>
              <span className="font-mono text-xs text-[#576359] dark:text-[#98A69A]">
                {user.email}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#465148] dark:text-[#B8C4BA]">
              <span className="font-semibold text-[#15803D] dark:text-[#4ADE80]">
                {getRoleLabel(user.role, language)}
              </span>
              {" · "}
              {user.authSource === "demo"
                ? isEn
                  ? "Dev Demo Session"
                  : "Sesi Demo Pengembangan"
                : isEn
                ? "Verified Firebase Account"
                : "Akun Firebase Terverifikasi"}
            </p>
            <p className="mt-1 text-xs text-[#576359] dark:text-[#98A69A]">
              {getRoleSummary(user.role, language)}
            </p>
          </div>

          <button
            type="button"
            onClick={() => void signOut()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D7DDD4] bg-[#F8F9F7] px-3.5 py-1.5 text-xs font-semibold text-[#B91C1C] hover:border-red-300 hover:bg-[#FEF2F2] whitespace-nowrap shrink-0 dark:border-[#2E3C30] dark:bg-[#0E120E] dark:text-red-400 dark:hover:bg-[#3B0A0A]/40"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isEn ? "Sign Out" : "Keluar"}</span>
          </button>
        </div>
      )}

      {authError && (
        <div
          role="alert"
          className="mt-4 flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{authError}</span>
          </div>
          <button
            type="button"
            onClick={clearAuthError}
            className="text-xs font-semibold underline shrink-0"
          >
            {isEn ? "Dismiss" : "Tutup"}
          </button>
        </div>
      )}

      {/* Primary Google Firebase Auth */}
      <div className="mt-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-[#141A15] dark:text-[#EDF2EE]">
            {isEn ? "Google Account (Firebase Auth)" : "Akun Google (Firebase Auth)"}
          </h3>
          <p className="mt-0.5 text-xs text-[#576359] dark:text-[#98A69A]">
            {isEn
              ? "Persists your plots, fertilizer logs, and assigned role in Cloud Firestore."
              : "Menyimpan catatan tanam, riwayat pupuk, dan peran Anda secara aman di Firestore."}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void signInWithGoogle()}
          disabled={authLoading}
          className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#15803D] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto sm:whitespace-nowrap sm:shrink-0 dark:bg-[#1FB155] dark:text-[#07140B] dark:hover:bg-[#43C873]"
        >
          {authLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <LogIn className="h-4 w-4" aria-hidden="true" />
          )}
          <span>
            {user?.authSource === "firebase"
              ? isEn
                ? "Switch Google Account"
                : "Ganti Akun Google"
              : isEn
              ? "Continue with Google"
              : "Masuk dengan Google"}
          </span>
        </button>
      </div>

      {/* Development-Only Demo Accounts */}
      {isDevDemoEnabled && (
        <div className="mt-6 border-t border-[#E2E6DF] pt-5 dark:border-[#263228]">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#141A15] dark:text-[#EDF2EE]">
              <Shield
                className="h-4 w-4 text-[#15803D] dark:text-[#4ADE80]"
                aria-hidden="true"
              />
              <span>
                {isEn
                  ? "Development Demo Accounts"
                  : "Akun Demo Pengujian (Mode Pengembangan)"}
              </span>
            </h3>
            <span className="font-mono text-[11px] text-[#576359] dark:text-[#98A69A]">
              {isEn ? "Dev-only · 1-click role test" : "Khusus Dev · Uji peran 1 klik"}
            </span>
          </div>

          <div className="mt-3 divide-y divide-[#ECEFE9] border-y border-[#ECEFE9] dark:divide-[#222D24] dark:border-[#222D24]">
            {DEV_DEMO_ACCOUNTS.map((demo) => {
              const isCurrent = user?.uid === demo.profile.uid;
              return (
                <div
                  key={demo.id}
                  className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                      <span className="font-display text-sm font-bold text-[#141A15] dark:text-[#EDF2EE]">
                        {demo.profile.displayName}
                      </span>
                      <span aria-hidden="true" className="text-[#9BA59C]">
                        ·
                      </span>
                      <span className="font-semibold text-[#15803D] dark:text-[#4ADE80]">
                        {getRoleLabel(demo.profile.role, language)}
                      </span>
                    </div>
                    <p className="mt-0.5 font-mono text-[11px] text-[#576359] dark:text-[#98A69A]">
                      {demo.profile.email} · {demo.profile.regionNote}
                    </p>
                    <p className="mt-0.5 text-xs text-[#465148] dark:text-[#B8C4BA]">
                      {isEn ? demo.badgeTextEn : demo.badgeTextId}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      signInDemoAccount(demo.id);
                      onClose?.();
                    }}
                    className={`inline-flex min-h-[38px] w-full items-center justify-center rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors sm:w-auto sm:whitespace-nowrap sm:shrink-0 ${
                      isCurrent
                        ? "border border-[#15803D] bg-[#F0FDF4] text-[#15803D] dark:border-[#4ADE80] dark:bg-[#0D1E17] dark:text-[#4ADE80]"
                        : "border border-[#D7DDD4] bg-[#F8F9F7] text-[#141A15] hover:border-[#15803D] hover:text-[#15803D] dark:border-[#2E3C30] dark:bg-[#0E120E] dark:text-[#EDF2EE] dark:hover:border-[#4ADE80] dark:hover:text-[#4ADE80]"
                    }`}
                  >
                    {isCurrent
                      ? isEn
                        ? "Active Session"
                        : "Sedang Aktif"
                      : isEn
                      ? "Use Demo Account"
                      : "Pakai Akun Demo"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
