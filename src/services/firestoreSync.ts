import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "./firebase";
import type { FertilizerApplication, PlantingRecord } from "../types";

const PLANTING_COLLECTION = "plantingRecords";
const FERTILIZER_COLLECTION = "fertilizerApplications";

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 128);
  return cleaned || `id-${Date.now()}`;
}

function sanitizeIsoDate(raw: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : "2026-01-01";
}

function sanitizeStringArray(arr: string[]): string[] {
  return arr
    .slice(0, 10)
    .map((item) => String(item).trim().slice(0, 40))
    .filter(Boolean);
}

export function buildPlantingFirestorePayload(
  record: PlantingRecord,
  ownerUid: string,
  isCreate: boolean
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    ownerUid: sanitizeId(ownerUid),
    blockName: record.blockName.trim().slice(0, 80) || "Blok Cabai",
    varietyId:
      record.varietyId === "cmk" ||
      record.varietyId === "crm" ||
      record.varietyId === "cmb"
        ? record.varietyId
        : "cmk",
    plantedDate: sanitizeIsoDate(record.plantedDate),
    areaNote: (record.areaNote || "").trim().slice(0, 100),
    completedMilestones: sanitizeStringArray(record.completedMilestones),
    dismissedReminders: sanitizeStringArray(record.dismissedReminders),
    updatedAt: serverTimestamp(),
  };

  if (
    record.expectedHarvestKg !== undefined &&
    !Number.isNaN(record.expectedHarvestKg) &&
    record.expectedHarvestKg >= 0 &&
    record.expectedHarvestKg <= 1000000
  ) {
    payload.expectedHarvestKg = Number(record.expectedHarvestKg);
  }

  if (
    record.actualHarvestKg !== undefined &&
    !Number.isNaN(record.actualHarvestKg) &&
    record.actualHarvestKg >= 0 &&
    record.actualHarvestKg <= 1000000
  ) {
    payload.actualHarvestKg = Number(record.actualHarvestKg);
  }

  if (isCreate) {
    payload.createdAt = serverTimestamp();
  }

  return payload;
}

export function buildFertilizerFirestorePayload(
  entry: FertilizerApplication,
  ownerUid: string,
  isCreate: boolean
): Record<string, unknown> {
  const qty = Number(entry.quantity);
  const safeQty = !Number.isNaN(qty) && qty > 0 && qty <= 100000 ? qty : 1;

  const payload: Record<string, unknown> = {
    ownerUid: sanitizeId(ownerUid),
    recordId: sanitizeId(entry.recordId),
    fertilizerType: entry.fertilizerType.trim().slice(0, 80) || "NPK",
    quantity: safeQty,
    unit:
      entry.unit === "kg" ||
      entry.unit === "g" ||
      entry.unit === "L" ||
      entry.unit === "mL"
        ? entry.unit
        : "kg",
    appliedDate: sanitizeIsoDate(entry.appliedDate),
    updatedAt: serverTimestamp(),
  };

  const trimmedNotes = (entry.notes || "").trim().slice(0, 200);
  if (trimmedNotes) {
    payload.notes = trimmedNotes;
  }

  if (isCreate) {
    payload.createdAt = serverTimestamp();
  }

  return payload;
}

export function subscribeUserPlantingRecords(
  ownerUid: string,
  isBootstrappedAdmin: boolean,
  onData: (records: PlantingRecord[]) => void
): Unsubscribe {
  const colRef = collection(db, PLANTING_COLLECTION);
  const q = isBootstrappedAdmin
    ? colRef
    : query(colRef, where("ownerUid", "==", ownerUid));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: PlantingRecord[] = snapshot.docs.map((d) => {
        const data = d.data();
        const createdVal =
          data.createdAt && typeof data.createdAt.toDate === "function"
            ? data.createdAt.toDate().toLocaleDateString("id-ID", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              })
            : String(data.plantedDate || "");

        return {
          id: d.id,
          blockName: String(data.blockName || ""),
          varietyId:
            data.varietyId === "crm" || data.varietyId === "cmb"
              ? data.varietyId
              : "cmk",
          plantedDate: String(data.plantedDate || "2026-01-01"),
          areaNote: String(data.areaNote || ""),
          expectedHarvestKg:
            typeof data.expectedHarvestKg === "number"
              ? data.expectedHarvestKg
              : undefined,
          actualHarvestKg:
            typeof data.actualHarvestKg === "number"
              ? data.actualHarvestKg
              : undefined,
          completedMilestones: Array.isArray(data.completedMilestones)
            ? data.completedMilestones.map(String)
            : [],
          dismissedReminders: Array.isArray(data.dismissedReminders)
            ? data.dismissedReminders.map(String)
            : [],
          createdAt: createdVal,
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, PLANTING_COLLECTION);
    }
  );
}

export function subscribeUserFertilizerApplications(
  ownerUid: string,
  isBootstrappedAdmin: boolean,
  onData: (entries: FertilizerApplication[]) => void
): Unsubscribe {
  const colRef = collection(db, FERTILIZER_COLLECTION);
  const q = isBootstrappedAdmin
    ? colRef
    : query(colRef, where("ownerUid", "==", ownerUid));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: FertilizerApplication[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          recordId: String(data.recordId || ""),
          fertilizerType: String(data.fertilizerType || ""),
          quantity: typeof data.quantity === "number" ? data.quantity : 1,
          unit:
            data.unit === "g" || data.unit === "L" || data.unit === "mL"
              ? data.unit
              : "kg",
          appliedDate: String(data.appliedDate || "2026-01-01"),
          notes: typeof data.notes === "string" ? data.notes : undefined,
          createdAt: String(data.appliedDate || ""),
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, FERTILIZER_COLLECTION);
    }
  );
}

export async function createPlantingRecordInFirestore(
  record: PlantingRecord,
  ownerUid: string
): Promise<void> {
  const docId = sanitizeId(record.id);
  const path = `${PLANTING_COLLECTION}/${docId}`;
  try {
    await setDoc(
      doc(db, PLANTING_COLLECTION, docId),
      buildPlantingFirestorePayload(record, ownerUid, true)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePlantingRecordInFirestore(
  record: PlantingRecord,
  ownerUid: string
): Promise<void> {
  const docId = sanitizeId(record.id);
  const path = `${PLANTING_COLLECTION}/${docId}`;
  try {
    const payload = buildPlantingFirestorePayload(record, ownerUid, false);
    delete payload.ownerUid;
    await updateDoc(doc(db, PLANTING_COLLECTION, docId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePlantingRecordInFirestore(
  recordId: string
): Promise<void> {
  const docId = sanitizeId(recordId);
  const path = `${PLANTING_COLLECTION}/${docId}`;
  try {
    await deleteDoc(doc(db, PLANTING_COLLECTION, docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createFertilizerAppInFirestore(
  entry: FertilizerApplication,
  ownerUid: string
): Promise<void> {
  const docId = sanitizeId(entry.id);
  const path = `${FERTILIZER_COLLECTION}/${docId}`;
  try {
    await setDoc(
      doc(db, FERTILIZER_COLLECTION, docId),
      buildFertilizerFirestorePayload(entry, ownerUid, true)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteFertilizerAppInFirestore(
  entryId: string
): Promise<void> {
  const docId = sanitizeId(entryId);
  const path = `${FERTILIZER_COLLECTION}/${docId}`;
  try {
    await deleteDoc(doc(db, FERTILIZER_COLLECTION, docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
