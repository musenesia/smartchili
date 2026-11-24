import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useMemo,
  useCallback,
  useRef,
} from "react";
import { useAuth } from "./AuthContext";
import { useAppConfig } from "./AppConfigContext";
import {
  ensureInitialDemoPlantingSeed,
  loadPlantingRecords,
  loadFertilizerApplications,
  loadHarvestLogs,
  loadNotifOptIn,
  loadRecurringNotifSettings,
  savePlantingRecord,
  updatePlantingRecord,
  deletePlantingRecord,
  saveFertilizerApplication,
  deleteFertilizerApplication,
  deleteFertilizersByRecordId,
  saveHarvestLog,
  deleteHarvestLog,
  deleteHarvestLogsByRecordId,
  saveNotifOptIn,
  saveRecurringNotifSettings,
  mergeDemoPlantingDataset,
  clearPlantingAndYieldData,
} from "../services/localStore";
import {
  createFertilizerAppInFirestore,
  createPlantingRecordInFirestore,
  deleteFertilizerAppInFirestore,
  deletePlantingRecordInFirestore,
  subscribeUserFertilizerApplications,
  subscribeUserPlantingRecords,
  updatePlantingRecordInFirestore,
} from "../services/firestoreSync";
import { hasPermission } from "../services/rbac";
import {
  computeRemindersForRecords,
  formatDueLabel,
  formatLocalIsoDate,
  sendBrowserReminderNotification,
} from "../services/plantingSchedule";
import {
  computeRecurringFertilizerPrompts,
  dispatchRecurringBrowserNotification,
  getFertilizerPresetForMilestone,
} from "../services/fertilizerNotifications";
import { CHILI_VARIETIES } from "../data/chiliData";
import type {
  ChiliVarietyId,
  FertilizerApplication,
  FertilizerPrefillDraft,
  HarvestLogEntry,
  PlantingRecord,
  PlantingReminder,
  RecurringFertilizerPrompt,
  RecurringNotificationSettings,
} from "../types";

export interface PlantingContextValue {
  plantingRecords: PlantingRecord[];
  fertilizerApps: FertilizerApplication[];
  harvestLogs: HarvestLogEntry[];
  reminders: PlantingReminder[];
  notifOptIn: boolean;
  recurringSettings: RecurringNotificationSettings;
  recurringPrompts: RecurringFertilizerPrompt[];
  activeFertPrompt: RecurringFertilizerPrompt | null;
  pendingFertCount: number;
  fertilizerPrefillDraft: FertilizerPrefillDraft | null;
  clearFertilizerPrefillDraft: () => void;
  addPlantingRecord: (record: PlantingRecord) => void;
  updateRecord: (updated: PlantingRecord) => void;
  deleteRecord: (recordId: string) => void;
  toggleMilestone: (recordId: string, milestoneId: string) => void;
  dismissReminder: (recordId: string, milestoneId: string) => void;
  addFertilizerApp: (entry: FertilizerApplication, completedMilestoneId?: string) => void;
  deleteFertilizerApp: (id: string) => void;
  addHarvestLog: (entry: HarvestLogEntry) => void;
  deleteHarvestLog: (id: string) => void;
  addPlantingFromPlan: (
    varietyId: ChiliVarietyId,
    offsetWeeks: number,
    targetLabel: string
  ) => void;
  loadDemoPlantingData: () => {
    addedRecordsCount: number;
    addedFertilizersCount: number;
    addedHarvestLogsCount: number;
  };
  clearPlantingData: () => void;
  toggleNotifOptIn: (val: boolean) => void;
  updateRecurringSettings: (next: RecurringNotificationSettings) => void;
  snoozeFertPrompt: (promptKey: string, hours?: number) => void;
  unsnoozeFertPrompt: (promptKey: string) => void;
  sendCheckNotification: () => Promise<string>;
  quickLogFertilizer: (prompt: RecurringFertilizerPrompt) => void;
  setPlantingRecordsState: React.Dispatch<React.SetStateAction<PlantingRecord[]>>;
  setFertilizerAppsState: React.Dispatch<React.SetStateAction<FertilizerApplication[]>>;
  setHarvestLogsState: React.Dispatch<React.SetStateAction<HarvestLogEntry[]>>;
  setRecurringSettingsState: React.Dispatch<React.SetStateAction<RecurringNotificationSettings>>;
  setNotifOptInState: React.Dispatch<React.SetStateAction<boolean>>;
}

const PlantingContext = createContext<PlantingContextValue | null>(null);

export function PlantingProvider({
  children,
  onNavigateTab,
}: {
  children: React.ReactNode;
  onNavigateTab?: (tab: "records") => void;
}) {
  const { user, isBootstrappedAdmin } = useAuth();
  const { language, effectiveOffline } = useAppConfig();

  const [plantingRecords, setPlantingRecords] = useState<PlantingRecord[]>(() => {
    ensureInitialDemoPlantingSeed();
    return loadPlantingRecords();
  });
  const [fertilizerApps, setFertilizerApps] = useState<FertilizerApplication[]>(
    () => {
      ensureInitialDemoPlantingSeed();
      return loadFertilizerApplications();
    }
  );
  const [harvestLogs, setHarvestLogs] = useState<HarvestLogEntry[]>(() => {
    ensureInitialDemoPlantingSeed();
    return loadHarvestLogs();
  });

  const [cloudPlantingRecords, setCloudPlantingRecords] = useState<PlantingRecord[]>([]);
  const [cloudFertilizerApps, setCloudFertilizerApps] = useState<FertilizerApplication[]>([]);

  const [notifOptIn, setNotifOptIn] = useState<boolean>(() => loadNotifOptIn());
  const [recurringNotifSettings, setRecurringNotifSettings] =
    useState<RecurringNotificationSettings>(() => loadRecurringNotifSettings());
  const [fertilizerPrefillDraft, setFertilizerPrefillDraft] =
    useState<FertilizerPrefillDraft | null>(null);
  const [notifTickMs, setNotifTickMs] = useState<number>(() => Date.now());

  const notifiedKeysRef = useRef<Set<string>>(new Set());

  // Subscribe to Cloud Firestore when logged into Firebase
  useEffect(() => {
    if (!user || user.authSource !== "firebase") {
      setCloudPlantingRecords([]);
      setCloudFertilizerApps([]);
      return;
    }
    const unsubPlantings = subscribeUserPlantingRecords(
      user.uid,
      isBootstrappedAdmin,
      (remoteItems) => {
        setCloudPlantingRecords(remoteItems);
      }
    );
    const unsubFertilizers = subscribeUserFertilizerApplications(
      user.uid,
      isBootstrappedAdmin,
      (remoteItems) => {
        setCloudFertilizerApps(remoteItems);
      }
    );
    return () => {
      unsubPlantings();
      unsubFertilizers();
    };
  }, [user, isBootstrappedAdmin]);

  const cloudPlantingIds = useMemo(
    () => new Set(cloudPlantingRecords.map((r) => r.id)),
    [cloudPlantingRecords]
  );

  const cloudFertilizerIds = useMemo(
    () => new Set(cloudFertilizerApps.map((f) => f.id)),
    [cloudFertilizerApps]
  );

  const mergedPlantingRecords = useMemo(() => {
    if (!user || user.authSource !== "firebase" || cloudPlantingRecords.length === 0) {
      return plantingRecords;
    }
    const byId = new Map<string, PlantingRecord>();
    for (const item of plantingRecords) byId.set(item.id, item);
    for (const item of cloudPlantingRecords) byId.set(item.id, item);
    return Array.from(byId.values());
  }, [user, plantingRecords, cloudPlantingRecords]);

  const mergedFertilizerApps = useMemo(() => {
    if (!user || user.authSource !== "firebase" || cloudFertilizerApps.length === 0) {
      return fertilizerApps;
    }
    const byId = new Map<string, FertilizerApplication>();
    for (const item of fertilizerApps) byId.set(item.id, item);
    for (const item of cloudFertilizerApps) byId.set(item.id, item);
    return Array.from(byId.values());
  }, [user, fertilizerApps, cloudFertilizerApps]);

  // Recurring 60-second ticker
  useEffect(() => {
    const id = window.setInterval(() => {
      setNotifTickMs(Date.now());
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  const reminders = useMemo(
    () => computeRemindersForRecords(mergedPlantingRecords, language),
    [mergedPlantingRecords, language]
  );

  const recurringPrompts = useMemo(
    () =>
      computeRecurringFertilizerPrompts(
        mergedPlantingRecords,
        mergedFertilizerApps,
        recurringNotifSettings,
        language,
        new Date(notifTickMs)
      ),
    [mergedPlantingRecords, mergedFertilizerApps, recurringNotifSettings, language, notifTickMs]
  );

  const activeFertPrompt = useMemo(
    () => recurringPrompts.find((p) => !p.isSnoozed) ?? null,
    [recurringPrompts]
  );

  const pendingFertCount = useMemo(
    () => recurringPrompts.filter((p) => !p.isSnoozed).length,
    [recurringPrompts]
  );

  const quickLogFertilizer = useCallback(
    (prompt: RecurringFertilizerPrompt) => {
      if (!hasPermission(user, "fertilizer:write")) return;
      const preset = getFertilizerPresetForMilestone(prompt.milestoneId, language);
      setFertilizerPrefillDraft({
        recordId: prompt.recordId,
        milestoneId: prompt.milestoneId,
        fertilizerType: preset.fertilizerType,
        quantity: preset.quantity,
        unit: preset.unit,
        appliedDate: formatLocalIsoDate(new Date()),
        note: preset.note,
        nonce: Date.now(),
      });
      if (onNavigateTab) {
        onNavigateTab("records");
      }
    },
    [language, user, onNavigateTab]
  );

  // Trigger recurring fertilizer notifications & harvest alerts
  useEffect(() => {
    if (!user || !recurringNotifSettings.enabled) return;

    const readyPrompts = recurringPrompts.filter((p) => p.isReadyToNotifyNow);
    if (readyPrompts.length > 0) {
      const nowIso = new Date().toISOString();
      const nextLastNotified = { ...recurringNotifSettings.lastNotifiedByKey };
      for (const prompt of readyPrompts) {
        nextLastNotified[prompt.promptKey] = nowIso;
      }
      const nextSettings: RecurringNotificationSettings = {
        ...recurringNotifSettings,
        lastNotifiedByKey: nextLastNotified,
      };
      setRecurringNotifSettings(nextSettings);
      saveRecurringNotifSettings(nextSettings);

      const topPrompt = readyPrompts[0];
      void dispatchRecurringBrowserNotification(topPrompt, language, () => {
        quickLogFertilizer(topPrompt);
      });
    }
  }, [
    user,
    recurringPrompts,
    recurringNotifSettings,
    language,
    quickLogFertilizer,
  ]);

  useEffect(() => {
    if (!user || !notifOptIn) return;
    const dueHarvest = reminders.find(
      (r) =>
        r.milestone.type === "harvest" &&
        !r.isCompleted &&
        !r.isDismissed &&
        r.urgency === "due" &&
        !notifiedKeysRef.current.has(r.reminderKey)
    );
    if (dueHarvest) {
      const sent = sendBrowserReminderNotification(
        `SmartChili · ${dueHarvest.blockName}`,
        `${dueHarvest.milestone.title} (${formatDueLabel(dueHarvest.dueInDays, language)})`
      );
      if (sent) {
        notifiedKeysRef.current.add(dueHarvest.reminderKey);
      }
    }
  }, [user, notifOptIn, reminders, language]);

  const syncPlantingRecordToCloud = useCallback(
    (record: PlantingRecord) => {
      if (!user || user.authSource !== "firebase" || effectiveOffline) return;
      if (cloudPlantingIds.has(record.id)) {
        updatePlantingRecordInFirestore(record, user.uid).catch(() => {
          // Offline-first fallback
        });
      } else {
        createPlantingRecordInFirestore(record, user.uid).catch(() => {
          // Offline-first fallback
        });
      }
    },
    [user, effectiveOffline, cloudPlantingIds]
  );

  const addPlantingRecord = useCallback(
    (record: PlantingRecord) => {
      if (!hasPermission(user, "plantings:write")) return;
      setPlantingRecords(savePlantingRecord(record));
      if (user && user.authSource === "firebase" && !effectiveOffline) {
        createPlantingRecordInFirestore(record, user.uid).catch(() => {
          // Offline-first fallback
        });
      }
    },
    [user, effectiveOffline]
  );

  const toggleMilestone = useCallback(
    (recordId: string, milestoneId: string) => {
      if (!hasPermission(user, "plantings:write")) return;
      const target = mergedPlantingRecords.find((r) => r.id === recordId);
      if (!target) return;
      const exists = target.completedMilestones.includes(milestoneId);
      const updated: PlantingRecord = {
        ...target,
        completedMilestones: exists
          ? target.completedMilestones.filter((m) => m !== milestoneId)
          : [...target.completedMilestones, milestoneId],
      };
      setPlantingRecords(updatePlantingRecord(updated));
      syncPlantingRecordToCloud(updated);
    },
    [user, mergedPlantingRecords, syncPlantingRecordToCloud]
  );

  const dismissReminder = useCallback(
    (recordId: string, milestoneId: string) => {
      if (!hasPermission(user, "plantings:write")) return;
      const target = mergedPlantingRecords.find((r) => r.id === recordId);
      if (!target) return;
      if (target.dismissedReminders.includes(milestoneId)) return;
      const updated: PlantingRecord = {
        ...target,
        dismissedReminders: [...target.dismissedReminders, milestoneId],
      };
      setPlantingRecords(updatePlantingRecord(updated));
      syncPlantingRecordToCloud(updated);
    },
    [user, mergedPlantingRecords, syncPlantingRecordToCloud]
  );

  const deleteRecord = useCallback(
    (recordId: string) => {
      if (!hasPermission(user, "plantings:delete")) return;
      const linkedFertIds = mergedFertilizerApps
        .filter((f) => f.recordId === recordId)
        .map((f) => f.id);
      setPlantingRecords(deletePlantingRecord(recordId));
      setFertilizerApps(deleteFertilizersByRecordId(recordId));
      setHarvestLogs(deleteHarvestLogsByRecordId(recordId));

      if (user && user.authSource === "firebase" && !effectiveOffline) {
        if (cloudPlantingIds.has(recordId)) {
          deletePlantingRecordInFirestore(recordId).catch(() => { });
        }
        for (const fertId of linkedFertIds) {
          if (cloudFertilizerIds.has(fertId)) {
            deleteFertilizerAppInFirestore(fertId).catch(() => { });
          }
        }
      }
    },
    [
      user,
      mergedFertilizerApps,
      effectiveOffline,
      cloudPlantingIds,
      cloudFertilizerIds,
    ]
  );

  const updateRecord = useCallback(
    (updated: PlantingRecord) => {
      if (!hasPermission(user, "plantings:write")) return;
      setPlantingRecords(updatePlantingRecord(updated));
      syncPlantingRecordToCloud(updated);
    },
    [user, syncPlantingRecordToCloud]
  );

  const addFertilizerApp = useCallback(
    (entry: FertilizerApplication, completedMilestoneId?: string) => {
      if (!hasPermission(user, "fertilizer:write")) return;
      setFertilizerApps(saveFertilizerApplication(entry));
      const parentRecord = mergedPlantingRecords.find(
        (r) => r.id === entry.recordId
      );
      let updatedParent = parentRecord;

      if (
        completedMilestoneId &&
        parentRecord &&
        !parentRecord.completedMilestones.includes(completedMilestoneId)
      ) {
        updatedParent = {
          ...parentRecord,
          completedMilestones: [
            ...parentRecord.completedMilestones,
            completedMilestoneId,
          ],
        };
        setPlantingRecords(updatePlantingRecord(updatedParent));
      }

      if (user && user.authSource === "firebase" && !effectiveOffline) {
        const writeFertilizer = async () => {
          if (updatedParent) {
            if (!cloudPlantingIds.has(updatedParent.id)) {
              await createPlantingRecordInFirestore(updatedParent, user.uid);
            } else if (completedMilestoneId) {
              await updatePlantingRecordInFirestore(updatedParent, user.uid);
            }
          }
          await createFertilizerAppInFirestore(entry, user.uid);
        };
        writeFertilizer().catch(() => { });
      }
    },
    [user, mergedPlantingRecords, effectiveOffline, cloudPlantingIds]
  );

  const deleteFertilizer = useCallback(
    (id: string) => {
      if (!hasPermission(user, "fertilizer:write")) return;
      setFertilizerApps(deleteFertilizerApplication(id));
      if (
        user &&
        user.authSource === "firebase" &&
        !effectiveOffline &&
        cloudFertilizerIds.has(id)
      ) {
        deleteFertilizerAppInFirestore(id).catch(() => { });
      }
    },
    [user, effectiveOffline, cloudFertilizerIds]
  );

  const syncRecordActualHarvestKg = useCallback(
    (recordId: string, nextLogs: HarvestLogEntry[]) => {
      const target = mergedPlantingRecords.find((r) => r.id === recordId);
      if (!target) return;
      const plotLogs = nextLogs.filter((l) => l.recordId === recordId);
      const totalKg =
        plotLogs.length > 0
          ? Math.round(plotLogs.reduce((acc, item) => acc + item.amountKg, 0) * 10) /
          10
          : undefined;
      if (target.actualHarvestKg !== totalKg) {
        const updated = { ...target, actualHarvestKg: totalKg };
        setPlantingRecords(updatePlantingRecord(updated));
        syncPlantingRecordToCloud(updated);
      }
    },
    [mergedPlantingRecords, syncPlantingRecordToCloud]
  );

  const addHarvestLog = useCallback(
    (entry: HarvestLogEntry) => {
      if (!hasPermission(user, "harvest:write")) return;
      const nextLogs = saveHarvestLog(entry);
      setHarvestLogs(nextLogs);
      syncRecordActualHarvestKg(entry.recordId, nextLogs);
    },
    [user, syncRecordActualHarvestKg]
  );

  const deleteHarvest = useCallback(
    (id: string) => {
      if (!hasPermission(user, "harvest:write")) return;
      const removed = harvestLogs.find((item) => item.id === id);
      const nextLogs = deleteHarvestLog(id);
      setHarvestLogs(nextLogs);
      if (removed) {
        syncRecordActualHarvestKg(removed.recordId, nextLogs);
      }
    },
    [user, harvestLogs, syncRecordActualHarvestKg]
  );

  const addPlantingFromPlan = useCallback(
    (varietyId: ChiliVarietyId, offsetWeeks: number, targetLabel: string) => {
      if (!hasPermission(user, "plantings:write")) return;
      const isEn = language === "en";
      const d = new Date();
      d.setDate(d.getDate() + offsetWeeks * 7);
      const shortCode = CHILI_VARIETIES[varietyId].shortCode;
      const record: PlantingRecord = {
        id: `plant-plan-${Date.now()}`,
        blockName: isEn
          ? `${shortCode} Plan (Target Harvest ${targetLabel})`
          : `Rencana ${shortCode} (Target Panen ${targetLabel})`,
        varietyId,
        plantedDate: formatLocalIsoDate(d),
        areaNote: isEn ? "From Price Advisor" : "Dari Penasihat Harga",
        completedMilestones: [],
        dismissedReminders: [],
        createdAt: new Date().toLocaleDateString(isEn ? "en-US" : "id-ID", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }),
      };
      addPlantingRecord(record);
    },
    [user, language, addPlantingRecord]
  );

  const loadDemoPlantingData = useCallback(() => {
    if (!hasPermission(user, "plantings:write")) {
      return {
        addedRecordsCount: 0,
        addedFertilizersCount: 0,
        addedHarvestLogsCount: 0,
      };
    }
    const result = mergeDemoPlantingDataset(language);
    setPlantingRecords(result.records);
    setFertilizerApps(result.fertilizerApplications);
    setHarvestLogs(result.harvestLogs);
    return {
      addedRecordsCount: result.addedRecordsCount,
      addedFertilizersCount: result.addedFertilizersCount,
      addedHarvestLogsCount: result.addedHarvestLogsCount,
    };
  }, [user, language]);

  const clearPlantingData = useCallback(() => {
    if (!hasPermission(user, "settings:manage_workspace")) return;
    clearPlantingAndYieldData();
    setPlantingRecords([]);
    setFertilizerApps([]);
    setHarvestLogs([]);
  }, [user]);

  const toggleNotifOptIn = useCallback(
    (val: boolean) => {
      if (!hasPermission(user, "settings:notifications")) return;
      setNotifOptIn(val);
      saveNotifOptIn(val);
    },
    [user]
  );

  const updateRecurringSettings = useCallback(
    (next: RecurringNotificationSettings) => {
      if (!hasPermission(user, "settings:notifications")) return;
      setRecurringNotifSettings(next);
      saveRecurringNotifSettings(next);
    },
    [user]
  );

  const snoozeFertPrompt = useCallback(
    (promptKey: string, hours = 24) => {
      if (
        !hasPermission(user, "fertilizer:write") &&
        !hasPermission(user, "settings:notifications")
      ) {
        return;
      }
      const snoozeUntilIso = new Date(
        Date.now() + hours * 60 * 60 * 1000
      ).toISOString();
      const next: RecurringNotificationSettings = {
        ...recurringNotifSettings,
        snoozedUntilByKey: {
          ...recurringNotifSettings.snoozedUntilByKey,
          [promptKey]: snoozeUntilIso,
        },
      };
      setRecurringNotifSettings(next);
      saveRecurringNotifSettings(next);
    },
    [user, recurringNotifSettings]
  );

  const unsnoozeFertPrompt = useCallback(
    (promptKey: string) => {
      if (
        !hasPermission(user, "fertilizer:write") &&
        !hasPermission(user, "settings:notifications")
      ) {
        return;
      }
      const nextSnoozed = { ...recurringNotifSettings.snoozedUntilByKey };
      delete nextSnoozed[promptKey];
      const next: RecurringNotificationSettings = {
        ...recurringNotifSettings,
        snoozedUntilByKey: nextSnoozed,
      };
      setRecurringNotifSettings(next);
      saveRecurringNotifSettings(next);
    },
    [user, recurringNotifSettings]
  );

  const sendCheckNotification = useCallback(async (): Promise<string> => {
    if (!hasPermission(user, "settings:notifications")) {
      return language === "en"
        ? "Notification settings are restricted for your role."
        : "Pengaturan notifikasi dibatasi untuk peran Anda.";
    }
    setNotifTickMs(Date.now());
    const target = activeFertPrompt ?? recurringPrompts[0] ?? null;
    if (!target) {
      return language === "en"
        ? "All due fertilization milestones currently have logged applications."
        : "Semua jadwal pemupukan yang jatuh tempo sudah tercatat aplikasinya.";
    }

    const nowIso = new Date().toISOString();
    const nextSettings: RecurringNotificationSettings = {
      ...recurringNotifSettings,
      lastNotifiedByKey: {
        ...recurringNotifSettings.lastNotifiedByKey,
        [target.promptKey]: nowIso,
      },
    };
    setRecurringNotifSettings(nextSettings);
    saveRecurringNotifSettings(nextSettings);

    const res = await dispatchRecurringBrowserNotification(target, language, () => {
      quickLogFertilizer(target);
    });
    if (res.delivered) {
      return language === "en"
        ? `Sent notification for ${target.blockName} (${target.milestoneTitle}).`
        : `Notifikasi dikirim untuk ${target.blockName} (${target.milestoneTitle}).`;
    }
    return language === "en"
      ? `In-app prompt refreshed for ${target.blockName}. Enable OS alerts to also receive desktop/mobile notifications.`
      : `Pengingat aplikasi diperbarui untuk ${target.blockName}. Aktifkan izin notifikasi browser agar muncul juga di perangkat.`;
  }, [
    user,
    language,
    activeFertPrompt,
    recurringPrompts,
    recurringNotifSettings,
    quickLogFertilizer,
  ]);

  const value = useMemo<PlantingContextValue>(
    () => ({
      plantingRecords: mergedPlantingRecords,
      fertilizerApps: mergedFertilizerApps,
      harvestLogs,
      reminders,
      notifOptIn,
      recurringSettings: recurringNotifSettings,
      recurringPrompts,
      activeFertPrompt,
      pendingFertCount,
      fertilizerPrefillDraft,
      clearFertilizerPrefillDraft: () => setFertilizerPrefillDraft(null),
      addPlantingRecord,
      updateRecord,
      deleteRecord,
      toggleMilestone,
      dismissReminder,
      addFertilizerApp,
      deleteFertilizerApp: deleteFertilizer,
      addHarvestLog,
      deleteHarvestLog: deleteHarvest,
      addPlantingFromPlan,
      loadDemoPlantingData,
      clearPlantingData,
      toggleNotifOptIn,
      updateRecurringSettings,
      snoozeFertPrompt,
      unsnoozeFertPrompt,
      sendCheckNotification,
      quickLogFertilizer,
      setPlantingRecordsState: setPlantingRecords,
      setFertilizerAppsState: setFertilizerApps,
      setHarvestLogsState: setHarvestLogs,
      setRecurringSettingsState: setRecurringNotifSettings,
      setNotifOptInState: setNotifOptIn,
    }),
    [
      mergedPlantingRecords,
      mergedFertilizerApps,
      harvestLogs,
      reminders,
      notifOptIn,
      recurringNotifSettings,
      recurringPrompts,
      activeFertPrompt,
      pendingFertCount,
      fertilizerPrefillDraft,
      addPlantingRecord,
      updateRecord,
      deleteRecord,
      toggleMilestone,
      dismissReminder,
      addFertilizerApp,
      deleteFertilizer,
      addHarvestLog,
      deleteHarvest,
      addPlantingFromPlan,
      loadDemoPlantingData,
      clearPlantingData,
      toggleNotifOptIn,
      updateRecurringSettings,
      snoozeFertPrompt,
      unsnoozeFertPrompt,
      sendCheckNotification,
      quickLogFertilizer,
    ]
  );

  return (
    <PlantingContext.Provider value={value}>
      {children}
    </PlantingContext.Provider>
  );
}

export function usePlanting(): PlantingContextValue {
  const ctx = useContext(PlantingContext);
  if (!ctx) {
    throw new Error("usePlanting must be used within PlantingProvider");
  }
  return ctx;
}
