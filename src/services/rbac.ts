import type {
  AppLanguage,
  AppTab,
  AppUserProfile,
  PermissionKey,
  UserRole,
} from "../types";

// Admin email is loaded from env so it's not exposed in the client bundle.
// Set VITE_ADMIN_EMAIL in .env.local — it is gitignored.
export const BOOTSTRAPPED_ADMIN_EMAIL =
  (import.meta.env as Record<string, string>).VITE_ADMIN_EMAIL ?? "";

export const TAB_PERMISSION_MAP: Partial<Record<AppTab, PermissionKey>> = {
  market: "screen:market",
  records: "screen:records",
  alerts: "screen:alerts",
  pilot: "screen:pilot",
  doctor: "screen:doctor",
  settings: "screen:settings",
};

export const PROTECTED_TAB_ORDER: AppTab[] = [
  "market",
  "records",
  "alerts",
  "pilot",
  "doctor",
  "settings",
];

export const ROLE_PERMISSIONS: Record<UserRole, readonly PermissionKey[]> = {
  admin: [
    "screen:market",
    "screen:records",
    "screen:alerts",
    "screen:pilot",
    "screen:doctor",
    "screen:settings",
    "plantings:write",
    "plantings:delete",
    "fertilizer:write",
    "harvest:write",
    "doctor:diagnose",
    "market:ask_cloud",
    "insights:run",
    "pilot:run_benchmark",
    "pilot:submit_feedback",
    "alerts:report",
    "alerts:verify",
    "alerts:delete_any",
    "settings:notifications",
    "settings:manage_workspace",
    "export:csv",
    "qr:print",
    "rbac:manage_roles",
  ],
  agronomist: [
    "screen:records",
    "screen:alerts",
    "screen:pilot",
    "screen:doctor",
    "screen:settings",
    "plantings:write",
    "fertilizer:write",
    "harvest:write",
    "doctor:diagnose",
    "insights:run",
    "pilot:run_benchmark",
    "pilot:submit_feedback",
    "alerts:report",
    "alerts:verify",
    "settings:notifications",
    "export:csv",
    "qr:print",
  ],
  farmer: [
    "screen:market",
    "screen:records",
    "screen:alerts",
    "screen:doctor",
    "screen:settings",
    "plantings:write",
    "plantings:delete",
    "fertilizer:write",
    "harvest:write",
    "doctor:diagnose",
    "market:ask_cloud",
    "insights:run",
    "alerts:report",
    "settings:notifications",
    "export:csv",
    "qr:print",
  ],
  viewer: [
    "screen:market",
    "screen:records",
    "screen:alerts",
    "screen:settings",
    "export:csv",
    "qr:print",
  ],
};

export interface RoleMeta {
  role: UserRole;
  labelId: string;
  labelEn: string;
  summaryId: string;
  summaryEn: string;
}

export const ROLE_METADATA: Record<UserRole, RoleMeta> = {
  admin: {
    role: "admin",
    labelId: "Admin / Koordinator Poktan",
    labelEn: "Admin / Cooperative Lead",
    summaryId:
      "Akses penuh ke semua 6 layar, manajemen peran RBAC, reset data workspace, verifikasi/hapus laporan hama, uji pilot, dan seluruh fitur AI.",
    summaryEn:
      "Full access to all 6 screens, RBAC role management, workspace data resets, pest report verification/moderation, pilot evaluation, and all AI workflows.",
  },
  agronomist: {
    role: "agronomist",
    labelId: "Agronomis / Penyuluh",
    labelEn: "Agronomist / Field Advisor",
    summaryId:
      "Akses Catatan Tanam, Peringatan Hama (termasuk verifikasi ahli), Uji Pilot & Akurasi, Dokter Tanaman, dan Pengaturan. Tanpa Penasihat Harga, tanpa hapus blok, & tanpa manajemen RBAC.",
    summaryEn:
      "Accesses Planting Log, Regional Pest Map (with expert report verification), Pilot Study, Plant Doctor, and Settings. Excludes Price Advisor, plot deletion, and RBAC/workspace resets.",
  },
  farmer: {
    role: "farmer",
    labelId: "Petani Cabai",
    labelEn: "Chili Grower",
    summaryId:
      "Akses Penasihat Harga, Catatan Tanam (blok, pupuk, panen, wawasan AI), Peringatan Hama, Dokter Tanaman, dan Pengaturan. Tanpa Uji Pilot & tanpa verifikasi ahli/RBAC.",
    summaryEn:
      "Accesses Price Advisor, Planting Log (plots, fertilizer, harvest, AI insights), Regional Pest Map, Plant Doctor, and Settings. Excludes Pilot Study, expert verification, and RBAC.",
  },
  viewer: {
    role: "viewer",
    labelId: "Pengamat (Baca-Saja)",
    labelEn: "Read-Only Observer",
    summaryId:
      "Hanya baca Penasihat Harga, Catatan Tanam, Peringatan Hama, dan Pengaturan dasar + unduh CSV/QR. Tidak dapat mengakses Dokter Tanaman, Uji Pilot, atau mengubah data.",
    summaryEn:
      "Read-only view of Price Advisor, Planting Log, Pest Map, basic Settings, and CSV/QR exports. Cannot access Plant Doctor, Pilot Study, or modify any records.",
  },
};

export interface DevDemoAccount {
  id: string;
  profile: AppUserProfile;
  badgeTextId: string;
  badgeTextEn: string;
}

export const DEV_DEMO_ACCOUNTS: DevDemoAccount[] = [
  {
    id: "demo-admin",
    profile: {
      uid: "demo-admin-01",
      displayName: "Hendra Wijaya",
      email: "admin@demo.smartchilli.local",
      role: "admin",
      authSource: "demo",
      regionNote: "Cikajang, Garut",
    },
    badgeTextId: "Semua 6 layar + RBAC & reset workspace",
    badgeTextEn: "All 6 screens + RBAC & workspace admin",
  },
  {
    id: "demo-agronomist",
    profile: {
      uid: "demo-agronomist-02",
      displayName: "Dr. Sari Kusuma",
      email: "agronomist@demo.smartchilli.local",
      role: "agronomist",
      authSource: "demo",
      regionNote: "Pare, Kediri",
    },
    badgeTextId: "Dokter + Uji Pilot + Verifikasi Hama (tanpa Harga)",
    badgeTextEn: "Doctor + Pilot + Verify Alerts (no Price Advisor)",
  },
  {
    id: "demo-farmer",
    profile: {
      uid: "demo-farmer-03",
      displayName: "Pak Budi Santoso",
      email: "farmer@demo.smartchilli.local",
      role: "farmer",
      authSource: "demo",
      regionNote: "Brebes, Jawa Tengah",
    },
    badgeTextId: "Harga + Tanam/Pupuk/Panen + Dokter (tanpa Uji Pilot)",
    badgeTextEn: "Price + Planting/Harvest + Doctor (no Pilot Study)",
  },
  {
    id: "demo-viewer",
    profile: {
      uid: "demo-viewer-04",
      displayName: "Dina Lestari",
      email: "observer@demo.smartchilli.local",
      role: "viewer",
      authSource: "demo",
      regionNote: "Berastagi, Karo",
    },
    badgeTextId: "Baca-saja Harga/Tanam/Hama (tanpa Dokter & Pilot)",
    badgeTextEn: "Read-only Market/Logs/Alerts (no Doctor or Pilot)",
  },
];

export function hasPermission(
  user: AppUserProfile | null,
  permission: PermissionKey
): boolean {
  if (!user) return false;
  return ROLE_PERMISSIONS[user.role].includes(permission);
}

export function canAccessTab(
  user: AppUserProfile | null,
  tab: AppTab
): boolean {
  if (tab === "landing") return true;
  if (!user) return false;
  const required = TAB_PERMISSION_MAP[tab];
  if (!required) return true;
  return hasPermission(user, required);
}

export function getDefaultTabForUser(user: AppUserProfile | null): AppTab {
  if (!user) return "landing";
  for (const tab of PROTECTED_TAB_ORDER) {
    if (canAccessTab(user, tab)) {
      return tab;
    }
  }
  return "landing";
}

export function getRoleLabel(role: UserRole, lang: AppLanguage): string {
  return lang === "en" ? ROLE_METADATA[role].labelEn : ROLE_METADATA[role].labelId;
}

export function getRoleSummary(role: UserRole, lang: AppLanguage): string {
  return lang === "en" ? ROLE_METADATA[role].summaryEn : ROLE_METADATA[role].summaryId;
}
