import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, Lock, QrCode, Share2, Smartphone } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { CHILI_VARIETIES } from "../data/chiliData";
import { canAccessTab, getDefaultTabForUser, getRoleLabel } from "../services/rbac";
import { generateQrDataUrl } from "../services/qrCodeHelpers";
import { PwaQrModal } from "./PwaQrModal";
import type { AppLanguage, AppTab } from "../types";

interface LandingViewProps {
  language: AppLanguage;
  isAuthenticated?: boolean;
  onOpenAuth?: () => void;
  onSelectTab: (tab: AppTab) => void;
  onStartPlantInspection: () => void;
}

const HERO_IMAGE_PATH = "/src/assets/images/hero_chili_field_1795307686689.jpg";
const FARMER_IMAGE_PATH = "/src/assets/images/farmer_field_inspection_1795307686946.jpg";
const ANTHRACNOSE_IMAGE_PATH = "/src/assets/images/chili_anthracnose_fruit_1795304480942.jpg";

export function LandingView({
  language,
  isAuthenticated = false,
  onOpenAuth,
  onSelectTab,
  onStartPlantInspection,
}: LandingViewProps) {
  const isEn = language === "en";
  const { user, can } = useAuth();

  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [farmerImgFailed, setFarmerImgFailed] = useState(false);
  const [anthracnoseImgFailed, setAnthracnoseImgFailed] = useState(false);

  const [groupName, setGroupName] = useState("");
  const [region, setRegion] = useState("");
  const [contactInfo, setContactInfo] = useState("");
  const [focusArea, setFocusArea] = useState<AppTab>("market");
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedGroup, setSubmittedGroup] = useState<string | null>(null);
  const [showQrInstallModal, setShowQrInstallModal] = useState(false);
  const [inlineQrSrc, setInlineQrSrc] = useState<string | null>(null);

  const rawOrigin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://smartchilli.app";
  const isLocal0000 =
    typeof window !== "undefined" &&
    (window.location.hostname === "0.0.0.0" ||
      window.location.hostname === "127.0.0.1" ||
      window.location.hostname === "localhost");
  const appUrl = `${rawOrigin}/`;

  useEffect(() => {
    let active = true;
    generateQrDataUrl(appUrl).then((url) => {
      if (active) setInlineQrSrc(url);
    });
    return () => {
      active = false;
    };
  }, [appUrl]);

  const allowMarket = !user || canAccessTab(user, "market");
  const allowRecords = !user || canAccessTab(user, "records");
  const allowAlerts = !user || canAccessTab(user, "alerts");
  const allowDoctor = !user || (canAccessTab(user, "doctor") && can("doctor:diagnose"));
  const allowPilot = !user || canAccessTab(user, "pilot");

  useEffect(() => {
    if (user && !canAccessTab(user, focusArea)) {
      const fallback = getDefaultTabForUser(user);
      if (fallback !== "landing") {
        setFocusArea(fallback);
      }
    }
  }, [user, focusArea]);

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedGroup = groupName.trim();
    const trimmedRegion = region.trim();
    const trimmedContact = contactInfo.trim();

    if (!trimmedGroup || !trimmedRegion) {
      setFormError(
        isEn
          ? "Please enter both your farmer group name and growing region."
          : "Mohon isi nama kelompok tani dan wilayah sentra tanam."
      );
      return;
    }

    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedContact);
    const phoneDigits = trimmedContact.replace(/[^0-9]/g, "");
    const phoneOk = phoneDigits.length >= 9 && phoneDigits.length <= 15;

    if (!emailOk && !phoneOk) {
      setFormError(
        isEn
          ? "Enter a valid WhatsApp/phone number (9–15 digits) or email address."
          : "Masukkan nomor WhatsApp/telepon (9–15 digit) atau alamat email yang valid."
      );
      return;
    }

    setFormError(null);
    setSubmittedGroup(trimmedGroup);
    setGroupName("");
    setRegion("");
    setContactInfo("");
  };

  const formatRpShort = (rp: number) =>
    isEn ? `Rp ${(rp / 1000).toFixed(0)}k` : `Rp ${(rp / 1000).toFixed(0)} rb`;

  const cmk2027 = CHILI_VARIETIES.cmk.annualBands.find((b) => b.year === "2027");
  const crm2027 = CHILI_VARIETIES.crm.annualBands.find((b) => b.year === "2027");
  const cmb2027 = CHILI_VARIETIES.cmb.annualBands.find((b) => b.year === "2027");

  return (
    <div className="space-y-14 pb-6">
      {/* 1. Hero Section: Proposition + Dominant 16:9 Visual */}
      <section
        aria-labelledby="landing-hero-heading"
        className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12"
      >
        <div className="flex min-w-0 flex-col justify-between gap-6 lg:col-span-6 lg:py-2">
          <div className="space-y-4">
            <p className="text-xs font-medium text-[#576359] dark:text-[#98A69A]">
              {isEn
                ? "SmartChilli · Chili Field Decision Support"
                : "SmartChilli · Asisten Lapangan Petani Cabai"}
            </p>

            <h1
              id="landing-hero-heading"
              className="font-display font-extrabold tracking-tight text-[#141A15] dark:text-[#EDF2EE]"
              style={{
                fontSize: "clamp(2.15rem, 3.6vw, 3.35rem)",
                lineHeight: 1.08,
                textWrap: "balance",
              }}
            >
              {isEn
                ? "Detect chili diseases early and time planting before market gluts."
                : "Deteksi penyakit cabai lebih awal dan atur tanam sebelum pasar jenuh."}
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-[#465148] dark:text-[#B8C4BA]">
              {isEn
                ? "Built for smallholder chili growers across Indonesia. Triage leaf and pod photos offline without cell signal, inspect 2023–2027 price forecast bands, and track block fertilizer and harvest performance on one device."
                : "Dirancang untuk petani cabai di kebun Indonesia. Periksa foto daun atau buah secara luring tanpa sinyal, tinjau rentang harga 2023–2027, dan catat pemupukan hingga panen tiap blok dari satu ponsel."}
            </p>
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3.5 sm:gap-5">
              {allowDoctor && (
                <button
                  type="button"
                  onClick={onStartPlantInspection}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-[#15803D] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#166534] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803D] dark:bg-[#149343] dark:hover:bg-[#137337]"
                >
                  <span>{isEn ? "Open Plant Doctor" : "Buka Dokter Tanaman"}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              )}

              {allowMarket && (
                <button
                  type="button"
                  onClick={() => onSelectTab("market")}
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[#141A15] underline-offset-4 hover:text-[#15803D] hover:underline whitespace-nowrap shrink-0 dark:text-[#EDF2EE] dark:hover:text-[#4ADE80]"
                >
                  <span>
                    {isEn ? "Check Price & Timing Advisor" : "Buka Penasihat Harga & Tanam"}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              )}

              {allowAlerts && (
                <button
                  type="button"
                  onClick={() => onSelectTab("alerts")}
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[#B45309] underline-offset-4 hover:underline whitespace-nowrap shrink-0 dark:text-amber-300"
                >
                  <span>
                    {isEn ? "Regional Pest Alert Map" : "Peta Peringatan Hama"}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              )}

              {user && !allowDoctor && (
                <button
                  type="button"
                  onClick={() => onSelectTab(getDefaultTabForUser(user))}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#D7DDD4] bg-[#F8F9F7] px-4 py-2 text-xs font-semibold text-[#141A15] hover:border-[#15803D] hover:text-[#15803D] whitespace-nowrap shrink-0 dark:border-[#2E3C30] dark:bg-[#0E120E] dark:text-[#EDF2EE] dark:hover:border-[#4ADE80] dark:hover:text-[#4ADE80]"
                >
                  <span>{isEn ? "Open Workspace" : "Buka Ruang Kerja"}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowQrInstallModal(true)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#D7DDD4] bg-white px-3.5 py-2 text-xs font-semibold text-[#141A15] transition-colors hover:border-[#15803D] hover:text-[#15803D] whitespace-nowrap shrink-0 dark:border-[#2E3C30] dark:bg-[#151C16] dark:text-[#EDF2EE] dark:hover:border-[#4ADE80] dark:hover:text-[#4ADE80]"
                title={isEn ? "Install on Mobile via QR" : "Pasang di Ponsel via QR"}
              >
                <QrCode className="h-4 w-4 text-[#15803D] dark:text-[#4ADE80]" aria-hidden="true" />
                <span>{isEn ? "Open on Phone" : "Buka di Ponsel"}</span>
              </button>
            </div>

            <p className="text-xs text-[#576359] dark:text-[#98A69A]">
              {isEn
                ? "Covers Cabai Merah Keriting · Cabai Rawit Merah · Cabai Merah Besar"
                : "Mencakup Cabai Merah Keriting · Cabai Rawit Merah · Cabai Merah Besar"}
            </p>

            {user ? (
              <p className="text-xs text-[#465148] dark:text-[#B8C4BA]">
                {isEn
                  ? `Signed in as ${user.displayName} (${getRoleLabel(user.role, language)}). Navigation and tools reflect your role permissions.`
                  : `Masuk sebagai ${user.displayName} (${getRoleLabel(user.role, language)}). Menu dan fitur disesuaikan dengan hak akses peran Anda.`}
              </p>
            ) : (
              onOpenAuth && (
                <p className="text-xs text-[#465148] dark:text-[#B8C4BA]">
                  {isEn
                    ? "Workspace tools (Plant Doctor, Price Advisor, Planting Log, Pest Alert & Settings) require login. "
                    : "Alat ruang kerja (Dokter Tanaman, Penasihat Harga, Catatan Tanam, Peringatan Hama & Pengaturan) memerlukan akun. "}
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="font-semibold text-[#15803D] underline underline-offset-4 hover:text-[#166534] dark:text-[#4ADE80] dark:hover:text-[#BBF7D0]"
                  >
                    {isEn ? "Sign in with Google or Dev Demo" : "Masuk dengan Google atau Akun Demo"}
                  </button>
                </p>
              )
            )}
          </div>
        </div>

        <div className="relative min-h-[260px] overflow-hidden rounded-xl border border-[#E2E6DF] bg-[#ECEFE9] dark:border-[#263228] dark:bg-[#1B241C] lg:col-span-6 lg:min-h-[380px]">
          {!heroImgFailed ? (
            <img
              src={HERO_IMAGE_PATH}
              alt={
                isEn
                  ? "Terraced Indonesian highland chili farm rows at morning daylight"
                  : "Lahan kebun cabai terasering dataran tinggi Indonesia di pagi hari"
              }
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="h-full w-full object-cover lg:h-full"
            />
          ) : (
            <div className="flex h-full min-h-[280px] items-center justify-center bg-gradient-to-br from-[#ECFDF5] to-[#F8F9F7] p-6 text-center dark:from-[#162419] dark:to-[#121813]">
              <p className="font-display text-sm font-semibold text-[#14532D] dark:text-[#BBF7D0]">
                {isEn
                  ? "Indonesian Highland Chili Cultivation"
                  : "Sentra Budidaya Cabai Dataran Tinggi Indonesia"}
              </p>
            </div>
          )}

          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/80 via-black/40 to-transparent"
          />
          <div className="absolute right-4 bottom-3.5 left-4 flex flex-wrap items-center justify-between gap-2 text-xs text-white">
            <span className="font-medium">
              {isEn
                ? "Highland & Lowland Production Centers"
                : "Sentra Produksi Dataran Tinggi & Rendah"}
            </span>
            <span className="font-mono tabular-nums text-white/85">
              {isEn ? "Offline Triage + Cloud Fallback" : "Luring Perangkat + Awan"}
            </span>
          </div>
        </div>
      </section>

      {/* 2. Core Capabilities: Asymmetric Bento Grid with Editorial Numbering */}
      <section aria-labelledby="landing-capabilities-heading" className="space-y-6">
        <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <h2
              id="landing-capabilities-heading"
              className="font-display text-2xl font-bold tracking-tight text-[#141A15] dark:text-[#EDF2EE]"
              style={{ textWrap: "balance" }}
            >
              {isEn
                ? "Four field tools designed for farm-gate decisions"
                : "Empat perangkat lapangan untuk keputusan kebun harian"}
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-[#465148] dark:text-[#B8C4BA]">
              {isEn
                ? "Each tool runs on saved local data in dead zones and syncs deeper multi-month analysis when signal returns."
                : "Setiap fitur tetap berjalan memakai data lokal saat kebun tanpa sinyal dan beralih ke analisis lanjutan saat sinyal kembali."}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* 01. Price & Timing Advisor (Wide Bento Anchor) */}
          <article className="flex min-w-0 flex-col justify-between rounded-xl border border-[#E2E6DF] bg-white p-5 dark:border-[#263228] dark:bg-[#151C16] sm:p-6 lg:col-span-7">
            <div>
              <p className="text-xs font-medium text-[#576359] dark:text-[#98A69A]">
                01. {isEn ? "Price & Timing Advisor" : "Penasihat Harga & Waktu Tanam"}
              </p>
              <h3 className="mt-2 font-display text-xl font-bold text-[#141A15] dark:text-[#EDF2EE]">
                {isEn
                  ? "Stagger planting windows using 12-month & 2023–2027 price bands"
                  : "Atur jadwal tanam bertahap dengan pola 12 bulan & rentang 2023–2027"}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#465148] dark:text-[#B8C4BA]">
                {isEn
                  ? "Compare seasonal harvest floors, peaks, and oversupply-risk signals across all three chili types—framed as discussion support for your farmer group rather than rigid commands."
                  : "Bandingkan batas bawah, puncak harga, dan risiko kelebihan pasokan di tiga jenis cabai sebagai bahan diskusi kelompok tani, bukan perintah mutlak."}
              </p>
            </div>

            <div className="mt-6 border-t border-[#ECEFE9] pt-4 dark:border-[#222D24]">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {[
                  { label: "CMK (Keriting)", band: cmk2027 },
                  { label: "CRM (Rawit Merah)", band: crm2027 },
                  { label: "CMB (Merah Besar)", band: cmb2027 },
                ].map((item) => (
                  <div key={item.label}>
                    <p className="text-xs text-[#576359] dark:text-[#98A69A]">{item.label}</p>
                    <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
                      {item.band
                        ? `${formatRpShort(item.band.lowRp)} – ${formatRpShort(item.band.highRp)}`
                        : "—"}
                    </p>
                    <p className="text-[11px] text-[#576359] dark:text-[#98A69A]">
                      {isEn ? "2027 forecast band / kg" : "Rentang 2027 / kg"}
                    </p>
                  </div>
                ))}
              </div>

              {allowMarket ? (
                <button
                  type="button"
                  onClick={() => onSelectTab("market")}
                  className="mt-4 inline-flex min-h-[38px] items-center gap-1.5 text-xs font-semibold text-[#15803D] hover:underline whitespace-nowrap dark:text-[#4ADE80]"
                >
                  <span>{isEn ? "Open Price & Timing Advisor" : "Buka Penasihat Harga"}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : (
                <p className="mt-4 inline-flex min-h-[38px] items-center gap-1.5 text-xs font-medium text-[#7B867D] dark:text-[#7D8B7F]">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {isEn
                      ? "Restricted for your current role"
                      : "Terbatas untuk peran Anda saat ini"}
                  </span>
                </p>
              )}
            </div>
          </article>

          {/* 02. Plant Doctor */}
          <article className="flex min-w-0 flex-col justify-between overflow-hidden rounded-xl border border-[#E2E6DF] bg-white dark:border-[#263228] dark:bg-[#151C16] lg:col-span-5">
            <div className="p-6">
              <p className="text-xs font-medium text-[#576359] dark:text-[#98A69A]">
                02. {isEn ? "Plant Doctor" : "Dokter Tanaman"}
              </p>
              <h3 className="mt-2 font-display text-lg font-bold text-[#141A15] dark:text-[#EDF2EE]">
                {isEn
                  ? "Differentiate anthracnose from leaf spot, curl virus, and wilt"
                  : "Bedakan patek (antraknosa) dari bercak daun, virus kuning, dan layu"}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#465148] dark:text-[#B8C4BA]">
                {isEn
                  ? "Get severity guidance and targeted spraying next steps in plain language so growers avoid wasteful blind spraying."
                  : "Dapatkan panduan tingkat keparahan dan langkah penyemprotan terarah dalam bahasa sederhana agar petani tidak menyemprot membabi buta."}
              </p>
              {allowDoctor ? (
                <button
                  type="button"
                  onClick={() => onSelectTab("doctor")}
                  className="mt-4 inline-flex min-h-[38px] items-center gap-1.5 text-xs font-semibold text-[#15803D] hover:underline whitespace-nowrap dark:text-[#4ADE80]"
                >
                  <span>{isEn ? "Inspect Leaf or Pod Photo" : "Periksa Foto Daun / Buah"}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : (
                <p className="mt-4 inline-flex min-h-[38px] items-center gap-1.5 text-xs font-medium text-[#7B867D] dark:text-[#7D8B7F]">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {isEn
                      ? "Plant Doctor restricted for Viewer role"
                      : "Dokter Tanaman dibatasi untuk peran Pengamat"}
                  </span>
                </p>
              )}
            </div>

            <div className="h-44 w-full border-t border-[#ECEFE9] bg-[#ECEFE9] dark:border-[#222D24] dark:bg-[#1B241C]">
              {!anthracnoseImgFailed ? (
                <img
                  src={ANTHRACNOSE_IMAGE_PATH}
                  alt={
                    isEn
                      ? "Close-up of chili fruit anthracnose symptoms for field triage"
                      : "Contoh gejala antraknosa (patek) pada buah cabai merah"
                  }
                  referrerPolicy="no-referrer"
                  onError={() => setAnthracnoseImgFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center p-4 text-xs text-[#576359] dark:text-[#98A69A]">
                  {isEn ? "Diagnostic Sample Reference" : "Referensi Sampel Diagnosis"}
                </div>
              )}
            </div>
          </article>

          {/* 03. Planting Log, Gantt & Fertilizer Ledger */}
          <article className="flex min-w-0 flex-col justify-between rounded-xl border border-[#E2E6DF] bg-white p-5 dark:border-[#263228] dark:bg-[#151C16] sm:p-6 lg:col-span-5">
            <div>
              <p className="text-xs font-medium text-[#576359] dark:text-[#98A69A]">
                03. {isEn ? "Planting Log & Yield Tracking" : "Catatan Tanam & Hasil Panen"}
              </p>
              <h3 className="mt-2 font-display text-lg font-bold text-[#141A15] dark:text-[#EDF2EE]">
                {isEn
                  ? "Growth timelines, fertilizer logs, and expected vs. actual yields"
                  : "Linimasa tanam, catatan pupuk, dan target vs. hasil panen"}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#465148] dark:text-[#B8C4BA]">
                {isEn
                  ? "Track planted area, active harvest windows via Gantt chart, fertilizer quantities per block, and automatic 14/30/45/65 DAT schedule alerts."
                  : "Pantau total luas tanam, grafik Gantt fase tumbuh, dosis pupuk tiap blok, grafik target panen, dan pengingat 14/30/45/65 HST secara otomatis."}
              </p>
            </div>

            <div className="mt-6 border-t border-[#ECEFE9] pt-4 dark:border-[#222D24]">
              <button
                type="button"
                onClick={() => onSelectTab("records")}
                className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-semibold text-[#15803D] hover:underline whitespace-nowrap dark:text-[#4ADE80]"
              >
                <span>{isEn ? "Open Planting Log" : "Buka Catatan Tanam"}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </article>

          {/* 04. Hybrid Offline-First + Pilot Validation */}
          <article className="grid min-w-0 grid-cols-1 overflow-hidden rounded-xl border border-[#E2E6DF] bg-white dark:border-[#263228] dark:bg-[#151C16] sm:grid-cols-12 lg:col-span-7">
            <div className="flex min-w-0 flex-col justify-between p-5 sm:col-span-7 sm:p-6">
              <div>
                <p className="text-xs font-medium text-[#576359] dark:text-[#98A69A]">
                  04. {isEn ? "Hybrid AI & Farmer Pilot" : "AI Hibrida & Uji Coba Kelompok"}
                </p>
                <h3 className="mt-2 font-display text-lg font-bold text-[#141A15] dark:text-[#EDF2EE]">
                  {isEn
                    ? "On-device triage in dead zones, automatic cloud analysis in town"
                    : "Periksa di kebun tanpa sinyal, lanjut ke awan saat terhubung"}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#465148] dark:text-[#B8C4BA]">
                  {isEn
                    ? "Measures diagnostic accuracy on held-out chili photos, tracks local on-device query share, and captures structured feedback from farmer-group pilots."
                    : "Mengukur akurasi diagnosis pada set foto uji terpisah, porsi kueri yang selesai di perangkat, serta umpan balik langsung dari kelompok tani."}
                </p>
              </div>

              {allowPilot ? (
                <button
                  type="button"
                  onClick={() => onSelectTab("pilot")}
                  className="mt-5 inline-flex min-h-[38px] items-center gap-1.5 self-start text-xs font-semibold text-[#15803D] hover:underline whitespace-nowrap dark:text-[#4ADE80]"
                >
                  <span>{isEn ? "Inspect Pilot & Accuracy Evaluation" : "Lihat Uji Pilot & Akurasi"}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : (
                <p className="mt-5 inline-flex min-h-[38px] items-center gap-1.5 self-start text-xs font-medium text-[#7B867D] dark:text-[#7D8B7F]">
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {isEn
                      ? "Available for Agronomist & Admin roles"
                      : "Khusus peran Agronomis & Admin"}
                  </span>
                </p>
              )}
            </div>

            <div className="min-h-[210px] border-t border-[#ECEFE9] bg-[#ECEFE9] dark:border-[#222D24] dark:bg-[#1B241C] sm:col-span-5 sm:border-t-0 sm:border-l">
              {!farmerImgFailed ? (
                <img
                  src={FARMER_IMAGE_PATH}
                  alt={
                    isEn
                      ? "Smallholder chili farmer checking ripe pods during morning field round"
                      : "Petani cabai memeriksa buah matang di kebun pada pagi hari"
                  }
                  referrerPolicy="no-referrer"
                  onError={() => setFarmerImgFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center p-4 text-xs text-[#576359] dark:text-[#98A69A]">
                  {isEn ? "Field Trial Round" : "Pengamatan Kebun"}
                </div>
              )}
            </div>
          </article>
        </div>
      </section>

      {/* 3. Proof & Impact Strip (Claim-to-Proof Adjacency) */}
      <section
        aria-labelledby="landing-proof-heading"
        className="rounded-xl border border-[#E2E6DF] bg-white p-6 dark:border-[#263228] dark:bg-[#151C16] sm:p-8"
      >
        <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <h2
              id="landing-proof-heading"
              className="font-display text-xl font-bold text-[#141A15] dark:text-[#EDF2EE]"
            >
              {isEn
                ? "How field outcomes are measured"
                : "Cara dampak lapangan diukur bersama petani"}
            </h2>
            <p className="mt-1 text-sm text-[#465148] dark:text-[#B8C4BA]">
              {isEn
                ? "Built around three verifiable indicators rather than opaque promises."
                : "Dievaluasi dengan tiga indikator nyata yang dapat diaudit langsung di tab Uji Pilot."}
            </p>
          </div>
          {allowPilot && (
            <button
              type="button"
              onClick={() => onSelectTab("pilot")}
              className="self-start text-xs font-semibold text-[#15803D] hover:underline whitespace-nowrap dark:text-[#4ADE80]"
            >
              {isEn ? "Run Held-Out Benchmark →" : "Jalankan Uji Set Terpisah →"}
            </button>
          )}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 border-t border-[#ECEFE9] pt-6 dark:border-[#222D24] md:grid-cols-3">
          <div>
            <p className="font-mono text-2xl font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
              {isEn ? "Held-Out Set" : "Set Uji Terpisah"}
            </p>
            <p className="mt-1 text-sm font-semibold text-[#15803D] dark:text-[#4ADE80]">
              {isEn ? "Verified Chili Photo Accuracy" : "Akurasi Diagnosis Foto Cabai"}
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-[#576359] dark:text-[#98A69A]">
              {isEn
                ? "Evaluated across anthracnose, cercospora leaf spot, leaf curl virus, and healthy fruit/leaf cases."
                : "Diuji terhadap foto antraknosa (patek), bercak daun serkospora, virus kuning keriting, dan tanaman sehat."}
            </p>
          </div>

          <div>
            <p className="font-mono text-2xl font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
              {isEn ? "Zero-Signal Share" : "Porsi Luring Penuh"}
            </p>
            <p className="mt-1 text-sm font-semibold text-[#15803D] dark:text-[#4ADE80]">
              {isEn ? "Queries Served On-Device" : "Kueri Selesai di Ponsel Petani"}
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-[#576359] dark:text-[#98A69A]">
              {isEn
                ? "Photo triage and cached price Q&A run locally with farm plot records staying on the phone."
                : "Triase foto dan tanya-jawab harga tersimpan berjalan lokal di ponsel tanpa mengirim catatan kebun keluar."}
            </p>
          </div>

          <div>
            <p className="font-mono text-2xl font-bold tabular-nums text-[#141A15] dark:text-[#EDF2EE]">
              {isEn ? "Group Pilot" : "Uji Kelompok Tani"}
            </p>
            <p className="mt-1 text-sm font-semibold text-[#15803D] dark:text-[#4ADE80]">
              {isEn ? "Spray & Timing Feedback" : "Umpan Balik Semprot & Tanam"}
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-[#576359] dark:text-[#98A69A]">
              {isEn
                ? "Records spray-frequency reduction, planting stagger shifts, and Bahasa clarity ratings from farmer groups."
                : "Mencatat pengurangan semprotan tidak perlu, penyesuaian jadwal tanam, dan kejelasan Bahasa dari kelompok tani."}
            </p>
          </div>
        </div>
      </section>

      {/* 4. Interactive Farmer Group Pilot Registration / Onboarding */}
      <section
        aria-labelledby="landing-join-heading"
        className="grid grid-cols-1 gap-8 rounded-xl border border-[#E2E6DF] bg-white p-6 dark:border-[#263228] dark:bg-[#151C16] sm:p-8 lg:grid-cols-12"
      >
        <div className="min-w-0 space-y-3 lg:col-span-5">
          <h2
            id="landing-join-heading"
            className="font-display text-xl font-bold text-[#141A15] dark:text-[#EDF2EE]"
            style={{ textWrap: "balance" }}
          >
            {isEn
              ? "Coordinate a farmer-group field trial"
              : "Daftarkan kelompok tani untuk pendampingan uji lapangan"}
          </h2>
          <p className="text-sm leading-relaxed text-[#465148] dark:text-[#B8C4BA]">
            {isEn
              ? "Share your farmer group region and primary chili variety to organize a structured 1-season planting & disease triage pilot."
              : "Bagikan wilayah sentra dan fokus komoditas kelompok tani Anda untuk memulai uji coba pencatatan tanam dan deteksi penyakit satu musim."}
          </p>
          <p className="text-xs text-[#576359] dark:text-[#98A69A]">
            {isEn
              ? "Ready to open your workspace? Sign in with Google or choose a Dev Demo role (Admin, Agronomist, Farmer, or Viewer) to access role-appropriate screens."
              : "Siap membuka ruang kerja? Masuk dengan Google atau pilih akun Demo Dev (Admin, Agronomis, Petani, atau Pengamat) sesuai hak akses peran."}
          </p>
        </div>

        <div className="min-w-0 lg:col-span-7">
          {submittedGroup ? (
            <div className="rounded-lg border border-[#BBF7D0] bg-[#F0FDF4] p-5 dark:border-emerald-800/60 dark:bg-emerald-950/35">
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-[#15803D] dark:text-[#4ADE80]"
                  aria-hidden="true"
                />
                <div className="space-y-2">
                  <h3 className="font-display text-sm font-bold text-[#14532D] dark:text-emerald-200">
                    {isEn
                      ? `Pilot request noted for ${submittedGroup}`
                      : `Permintaan uji coba dicatat untuk ${submittedGroup}`}
                  </h3>
                  <p className="text-xs leading-relaxed text-[#166534] dark:text-emerald-300">
                    {isEn
                      ? "Your group details are saved. Continue straight into your selected workspace tool below."
                      : "Rincian kelompok Anda sudah dicatat. Silakan lanjutkan langsung ke fitur pilihan di bawah ini."}
                  </p>
                  <div className="flex flex-wrap gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => onSelectTab(focusArea)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#15803D] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#166534] whitespace-nowrap dark:bg-[#149343]"
                    >
                      <span>{isEn ? "Open Selected Tool" : "Buka Fitur Pilihan"}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSubmittedGroup(null)}
                      className="min-h-[38px] px-2 text-xs font-medium text-[#14532D] hover:underline dark:text-emerald-200"
                    >
                      {isEn ? "Register another group" : "Catat kelompok lain"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleJoinSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="pilot-lead-group"
                  className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
                >
                  {isEn ? "Farmer Group Name" : "Nama Kelompok Tani"}
                </label>
                <input
                  id="pilot-lead-group"
                  type="text"
                  required
                  value={groupName}
                  onChange={(e) => {
                    setGroupName(e.target.value);
                    setFormError(null);
                  }}
                  placeholder={
                    isEn ? "e.g., Kelompok Tani Subur Jaya" : "Misal: Poktan Subur Jaya"
                  }
                  className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 text-sm text-[#141A15] placeholder:text-[#8A958B] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE] dark:placeholder:text-[#6C7A6E]"
                />
              </div>

              <div>
                <label
                  htmlFor="pilot-lead-region"
                  className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
                >
                  {isEn ? "District / Production Area" : "Kabupaten / Sentra Tanam"}
                </label>
                <input
                  id="pilot-lead-region"
                  type="text"
                  required
                  value={region}
                  onChange={(e) => {
                    setRegion(e.target.value);
                    setFormError(null);
                  }}
                  placeholder={isEn ? "e.g., Garut, West Java" : "Misal: Garut, Jawa Barat"}
                  className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 text-sm text-[#141A15] placeholder:text-[#8A958B] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE] dark:placeholder:text-[#6C7A6E]"
                />
              </div>

              <div>
                <label
                  htmlFor="pilot-lead-contact"
                  className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
                >
                  {isEn ? "WhatsApp Number or Email" : "Nomor WhatsApp atau Email"}
                </label>
                <input
                  id="pilot-lead-contact"
                  type="text"
                  required
                  value={contactInfo}
                  onChange={(e) => {
                    setContactInfo(e.target.value);
                    setFormError(null);
                  }}
                  placeholder={isEn ? "0812xxxx or name@domain.com" : "0812xxxx atau email"}
                  className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 text-sm text-[#141A15] placeholder:text-[#8A958B] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE] dark:placeholder:text-[#6C7A6E]"
                />
              </div>

              <div>
                <label
                  htmlFor="pilot-lead-focus"
                  className="block text-xs font-medium text-[#465148] dark:text-[#B8C4BA]"
                >
                  {isEn ? "Starting Priority" : "Fokus Mulai Uji Coba"}
                </label>
                <select
                  id="pilot-lead-focus"
                  value={focusArea}
                  onChange={(e) => setFocusArea(e.target.value as AppTab)}
                  className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D7DDD4] bg-white px-3 text-xs font-medium text-[#141A15] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
                >
                  {allowMarket && (
                    <option value="market">
                      {isEn ? "Price & Planting Timing" : "Harga & Waktu Tanam"}
                    </option>
                  )}
                  {allowRecords && (
                    <option value="records">
                      {isEn ? "Planting & Fertilizer Log" : "Catatan Tanam & Pupuk"}
                    </option>
                  )}
                  {allowAlerts && (
                    <option value="alerts">
                      {isEn ? "Regional Pest Alert Map" : "Peta Peringatan Hama"}
                    </option>
                  )}
                  {allowDoctor && (
                    <option value="doctor">
                      {isEn ? "Plant Disease Triage" : "Dokter Tanaman"}
                    </option>
                  )}
                  {allowPilot && (
                    <option value="pilot">
                      {isEn ? "Pilot Benchmark Review" : "Uji Pilot & Akurasi"}
                    </option>
                  )}
                </select>
              </div>

              {formError && (
                <p
                  className="text-xs font-medium text-[#B91C1C] dark:text-red-300 sm:col-span-2"
                  role="alert"
                >
                  {formError}
                </p>
              )}

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#15803D] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#166534] whitespace-nowrap dark:bg-[#149343] dark:hover:bg-[#137337]"
                >
                  <span>
                    {isEn ? "Register Group Trial" : "Catat Pendaftaran Uji Coba"}
                  </span>
                </button>
              </div>
            </form>
          )}
        </div>
      </section>

      {/* 5. Mobile PWA Direct Install & QR Code Banner */}
      <section
        aria-labelledby="pwa-install-heading"
        className="rounded-2xl border border-[#E2E6DF] bg-gradient-to-br from-white via-[#F8FDF9] to-[#F0FDF4] p-6 shadow-sm dark:border-[#263228] dark:from-[#121813] dark:via-[#131E15] dark:to-[#0F1C12] sm:p-8"
      >
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          {/* QR Code Presentation Box */}
          <div className="flex flex-col items-center justify-center lg:col-span-4">
            <div className="relative rounded-2xl border border-[#D7DDD4] bg-white p-4 shadow-md dark:border-[#2E3C30] dark:bg-[#182019]">
              {inlineQrSrc ? (
                <img
                  src={inlineQrSrc}
                  alt="QR Code for SmartChilli App"
                  className="h-44 w-44 rounded-xl bg-white p-1"
                />
              ) : (
                <div className="flex h-44 w-44 items-center justify-center text-sm text-[#576359]">
                  <QrCode className="h-10 w-10 animate-pulse text-[#15803D]" />
                </div>
              )}
            </div>

            <p className="mt-3 max-w-xs break-all text-center font-mono text-xs font-semibold text-[#15803D] dark:text-[#4ADE80]">
              {appUrl}
            </p>

            {isLocal0000 && (
              <p className="mt-1 max-w-xs text-center text-[10px] text-amber-600 dark:text-amber-400">
                {isEn
                  ? "Tip: Access via your Wi-Fi LAN IP to scan and test on real phones locally."
                  : "Tips: Buka via IP Wi-Fi komputer Anda agar ponsel di jaringan yang sama dapat membukanya."}
              </p>
            )}
          </div>

          {/* Description & Step-by-Step Instructions */}
          <div className="space-y-5 lg:col-span-8">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-1 text-xs font-semibold text-[#14532D] dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                <Smartphone className="h-3.5 w-3.5" />
                <span>
                  {isEn ? "PWA · Instant Mobile Access" : "PWA · Pasang di Ponsel Tanpa App Store"}
                </span>
              </div>
              <h2
                id="pwa-install-heading"
                className="font-display text-xl font-bold tracking-tight text-[#141A15] dark:text-[#EDF2EE] sm:text-2xl"
              >
                {isEn
                  ? "Scan and install directly on your phone"
                  : "Pindai dan pasang langsung di ponsel Anda"}
              </h2>
              <p className="max-w-2xl text-sm leading-relaxed text-[#465148] dark:text-[#B8C4BA]">
                {isEn
                  ? "Use SmartChilli directly in your garden without downloading from app stores. It caches offline diagnostic tools, reminders, and price forecasts directly onto your device."
                  : "Gunakan SmartChilli langsung di kebun tanpa perlu mengunduh dari app store. Aplikasi otomatis menyimpan diagnosis luring, pengingat pupuk, dan prakiraan harga di perangkat Anda."}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-[#E2E6DF] bg-white/80 p-4 backdrop-blur-xs dark:border-[#263228] dark:bg-[#151C16]">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E2E6DF] text-xs font-bold text-[#141A15] dark:bg-[#263228] dark:text-[#EDF2EE]">
                  1
                </div>
                <h3 className="mt-2.5 font-display text-xs font-bold text-[#141A15] dark:text-[#EDF2EE]">
                  {isEn ? "Scan QR Code" : "Pindai Kode QR"}
                </h3>
                <p className="mt-1 text-[11px] leading-relaxed text-[#576359] dark:text-[#98A69A]">
                  {isEn
                    ? "Open your phone camera, point it at the QR code, and tap the link."
                    : "Buka kamera ponsel Anda, arahkan ke QR, lalu ketuk tautan yang muncul."}
                </p>
              </div>

              <div className="rounded-xl border border-[#E2E6DF] bg-white/80 p-4 backdrop-blur-xs dark:border-[#263228] dark:bg-[#151C16]">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E2E6DF] text-xs font-bold text-[#141A15] dark:bg-[#263228] dark:text-[#EDF2EE]">
                  2
                </div>
                <h3 className="mt-2.5 font-display text-xs font-bold text-[#141A15] dark:text-[#EDF2EE]">
                  {isEn ? "Android (Chrome)" : "Android (Chrome)"}
                </h3>
                <p className="mt-1 text-[11px] leading-relaxed text-[#576359] dark:text-[#98A69A]">
                  {isEn ? (
                    <>
                      Tap the banner or menu and select{" "}
                      <strong>'Add to Home Screen'</strong> or <strong>'Install'</strong>.
                    </>
                  ) : (
                    <>
                      Pilih tombol{" "}
                      <strong>'Tambahkan ke Layar Utama'</strong> atau tombol pasang.
                    </>
                  )}
                </p>
              </div>

              <div className="rounded-xl border border-[#E2E6DF] bg-white/80 p-4 backdrop-blur-xs dark:border-[#263228] dark:bg-[#151C16]">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E2E6DF] text-xs font-bold text-[#141A15] dark:bg-[#263228] dark:text-[#EDF2EE]">
                  3
                </div>
                <h3 className="mt-2.5 font-display text-xs font-bold text-[#141A15] dark:text-[#EDF2EE]">
                  {isEn ? "iPhone (Safari)" : "iPhone (Safari)"}
                </h3>
                <p className="mt-1 text-[11px] leading-relaxed text-[#576359] dark:text-[#98A69A]">
                  {isEn ? (
                    <>
                      Tap Share{" "}
                      <Share2 className="inline h-3 w-3" /> and select{" "}
                      <strong>'Add to Home Screen'</strong>.
                    </>
                  ) : (
                    <>
                      Tekan tombol Bagikan{" "}
                      <Share2 className="inline h-3 w-3" /> lalu pilih{" "}
                      <strong>'Tambah ke Layar Utama'</strong>.
                    </>
                  )}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {showQrInstallModal && (
        <PwaQrModal
          language={language}
          onClose={() => setShowQrInstallModal(false)}
        />
      )}
    </div>
  );
}
