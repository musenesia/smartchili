import { useState } from "react";
import { Check, Lock, Users } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  getRoleLabel,
  ROLE_PERMISSIONS,
} from "../services/rbac";
import type { AppLanguage, PermissionKey, UserRole } from "../types";

interface RoleManagementPanelProps {
  language: AppLanguage;
}

const ALL_ROLES: UserRole[] = ["admin", "agronomist", "farmer", "viewer"];

export function RoleManagementPanel({ language }: RoleManagementPanelProps) {
  const isEn = language === "en";
  const { user, managedUsers, updateUserRole, can } = useAuth();
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  if (!user || !can("rbac:manage_roles")) {
    return null;
  }

  const handleRoleChange = async (targetUid: string, nextRole: UserRole) => {
    setUpdatingUid(targetUid);
    setStatusMessage(null);
    try {
      await updateUserRole(targetUid, nextRole);
      setStatusMessage(
        isEn
          ? `Role updated to ${getRoleLabel(nextRole, language)}.`
          : `Peran diperbarui menjadi ${getRoleLabel(nextRole, language)}.`
      );
      setTimeout(() => setStatusMessage(null), 3000);
    } catch (err) {
      setStatusMessage(
        err instanceof Error
          ? err.message
          : isEn
          ? "Failed to update role."
          : "Gagal memperbarui peran."
      );
    } finally {
      setUpdatingUid(null);
    }
  };

  const matrixRows: Array<{
    perm: PermissionKey;
    labelId: string;
    labelEn: string;
  }> = [
    {
      perm: "screen:market",
      labelId: "Layar Penasihat Harga & Tanam",
      labelEn: "Price & Timing Advisor Screen",
    },
    {
      perm: "screen:records",
      labelId: "Layar Catatan Tanam, Pupuk & Panen",
      labelEn: "Planting, Fertilizer & Harvest Screen",
    },
    {
      perm: "screen:alerts",
      labelId: "Layar Peta Peringatan Hama",
      labelEn: "Regional Pest Alert Map Screen",
    },
    {
      perm: "screen:pilot",
      labelId: "Layar Uji Pilot & Evaluasi Akurasi",
      labelEn: "Pilot Study & Benchmark Screen",
    },
    {
      perm: "screen:doctor",
      labelId: "Layar Dokter Tanaman (Diagnosis AI)",
      labelEn: "Plant Doctor Screen (AI Diagnosis)",
    },
    {
      perm: "plantings:write",
      labelId: "Tambah & Ubah Blok Tanam",
      labelEn: "Create & Update Planting Blocks",
    },
    {
      perm: "plantings:delete",
      labelId: "Hapus Blok Tanam",
      labelEn: "Delete Planting Blocks",
    },
    {
      perm: "fertilizer:write",
      labelId: "Catat & Hapus Aplikasi Pupuk",
      labelEn: "Log & Delete Fertilizer Entries",
    },
    {
      perm: "harvest:write",
      labelId: "Catat & Hapus Log Panen Harian/Mingguan",
      labelEn: "Log & Delete Harvest Entries",
    },
    {
      perm: "market:ask_cloud",
      labelId: "Tanya Penasihat Harga AI (Cloud)",
      labelEn: "Ask Price Advisor AI (Cloud Q&A)",
    },
    {
      perm: "alerts:verify",
      labelId: "Verifikasi Laporan Wabah Regional",
      labelEn: "Verify Regional Pest Reports",
    },
    {
      perm: "alerts:delete_any",
      labelId: "Moderasi / Hapus Semua Laporan Hama",
      labelEn: "Moderate / Delete Any Pest Report",
    },
    {
      perm: "settings:notifications",
      labelId: "Kelola Jadwal Notifikasi Pengingat",
      labelEn: "Manage Recurring Reminder Notifications",
    },
    {
      perm: "settings:manage_workspace",
      labelId: "Pulihkan JSON & Reset Penyimpanan Workspace",
      labelEn: "Restore JSON Backup & Reset Workspace Storage",
    },
    {
      perm: "rbac:manage_roles",
      labelId: "Kelola Peran Pengguna (RBAC)",
      labelEn: "Manage User Roles (RBAC)",
    },
  ];

  return (
    <section
      aria-labelledby="rbac-management-heading"
      className="rounded-xl border border-[#E2E6DF] bg-white p-5 dark:border-[#263228] dark:bg-[#151C16] sm:p-6"
    >
      <div className="flex flex-col gap-2 border-b border-[#E2E6DF] pb-4 dark:border-[#263228] sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="rbac-management-heading"
            className="flex items-center gap-2 font-display text-base font-semibold text-[#141A15] dark:text-[#EDF2EE]"
          >
            <Users
              className="h-4 w-4 text-[#15803D] dark:text-[#4ADE80]"
              aria-hidden="true"
            />
            <span>
              {isEn
                ? "Team Members & Role Access Control (Admin)"
                : "Manajemen Peran & Hak Akses Tim (Admin)"}
            </span>
          </h2>
          <p className="mt-1 text-xs text-[#576359] dark:text-[#98A69A]">
            {user.authSource === "demo"
              ? isEn
                ? "Dev Demo Admin preview — changes apply in memory to test role transitions."
                : "Pratinjau Admin Demo Dev — perubahan berlaku di memori untuk menguji perpindahan peran."
              : isEn
              ? "Changes are saved directly to Cloud Firestore and enforced by security rules."
              : "Perubahan peran langsung disimpan di Firestore dan dijaga aturan keamanan server."}
          </p>
        </div>

        {statusMessage && (
          <p className="font-mono text-xs text-[#15803D] dark:text-[#4ADE80]">
            {statusMessage}
          </p>
        )}
      </div>

      {/* Team Members Role Table */}
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[540px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#E2E6DF] text-[11px] font-medium text-[#576359] dark:border-[#263228] dark:text-[#98A69A]">
              <th className="py-2 pr-3">{isEn ? "Member" : "Anggota"}</th>
              <th className="py-2 pr-3">{isEn ? "Email" : "Email"}</th>
              <th className="py-2 pr-3">{isEn ? "Region" : "Wilayah"}</th>
              <th className="py-2 text-right">{isEn ? "Assigned Role" : "Peran"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#ECEFE9] dark:divide-[#222D24]">
            {managedUsers.map((member) => {
              const isBootstrap = member.email === BOOTSTRAPPED_ADMIN_EMAIL;
              return (
                <tr key={member.uid}>
                  <td className="py-2.5 pr-3 font-medium text-[#141A15] dark:text-[#EDF2EE]">
                    {member.displayName}
                    {member.uid === user.uid ? (
                      <span className="ml-1.5 font-mono text-[11px] text-[#15803D] dark:text-[#4ADE80]">
                        ({isEn ? "You" : "Anda"})
                      </span>
                    ) : null}
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-[11px] text-[#576359] dark:text-[#98A69A]">
                    {member.email}
                  </td>
                  <td className="py-2.5 pr-3 text-[#465148] dark:text-[#B8C4BA]">
                    {member.regionNote || "—"}
                  </td>
                  <td className="py-2.5 text-right">
                    {isBootstrap ? (
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#15803D] dark:text-[#4ADE80]">
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        <span>{getRoleLabel("admin", language)}</span>
                      </span>
                    ) : (
                      <select
                        aria-label={
                          isEn
                            ? `Role for ${member.displayName}`
                            : `Peran untuk ${member.displayName}`
                        }
                        disabled={updatingUid === member.uid}
                        value={member.role}
                        onChange={(e) =>
                          void handleRoleChange(member.uid, e.target.value as UserRole)
                        }
                        className="min-h-[34px] rounded-md border border-[#D7DDD4] bg-[#F8F9F7] px-2.5 text-xs font-medium text-[#141A15] focus:border-[#15803D] focus:outline-none dark:border-[#2E3C30] dark:bg-[#0F1410] dark:text-[#EDF2EE]"
                      >
                        {ALL_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {getRoleLabel(r, language)}
                          </option>
                        ))}
                      </select>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* RBAC Permissions Matrix Reference */}
      <div className="mt-6 border-t border-[#E2E6DF] pt-4 dark:border-[#263228]">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#576359] dark:text-[#98A69A]">
          {isEn ? "Role Permission Matrix" : "Matriks Izin Peran"}
        </h3>
        <div className="mt-2.5 overflow-x-auto">
          <table className="w-full min-w-[520px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2E6DF] text-[11px] font-medium text-[#576359] dark:border-[#263228] dark:text-[#98A69A]">
                <th className="py-2 pr-3">{isEn ? "Capability" : "Kemampuan"}</th>
                {ALL_ROLES.map((role) => (
                  <th key={role} className="py-2 text-center">
                    {role === "admin"
                      ? "Admin"
                      : role === "agronomist"
                      ? isEn
                        ? "Agronomist"
                        : "Agronomis"
                      : role === "farmer"
                      ? isEn
                        ? "Farmer"
                        : "Petani"
                      : isEn
                      ? "Viewer"
                      : "Pengamat"}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEFE9] dark:divide-[#222D24]">
              {matrixRows.map((row) => (
                <tr key={row.perm}>
                  <td className="py-2 pr-3 text-[#2D382F] dark:text-[#D5DFD6]">
                    {isEn ? row.labelEn : row.labelId}
                  </td>
                  {ALL_ROLES.map((role) => {
                    const allowed = ROLE_PERMISSIONS[role].includes(row.perm);
                    return (
                      <td key={role} className="py-2 text-center">
                        {allowed ? (
                          <Check
                            className="mx-auto h-3.5 w-3.5 text-[#15803D] dark:text-[#4ADE80]"
                            aria-label={isEn ? "Allowed" : "Diizinkan"}
                          />
                        ) : (
                          <span className="text-[#9BA59C] dark:text-[#576359]">—</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
