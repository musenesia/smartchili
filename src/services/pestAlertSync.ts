import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "./firebase";
import type {
  ChiliVarietyId,
  OutbreakSeverity,
  PestDiseaseCategory,
  RegionalPestReport,
} from "../types";

const PEST_REPORTS_COLLECTION = "pestReports";

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 128);
  return cleaned || `pest-${Date.now()}`;
}

function sanitizeIsoDate(raw: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : "2026-01-01";
}

function parseDiseaseKey(raw: unknown): PestDiseaseCategory {
  if (
    raw === "anthracnose" ||
    raw === "leaf_curl_virus" ||
    raw === "cercospora" ||
    raw === "bacterial_wilt" ||
    raw === "thrips_mites" ||
    raw === "armyworm"
  ) {
    return raw;
  }
  return "anthracnose";
}

function parseSeverity(raw: unknown): OutbreakSeverity {
  if (raw === "low" || raw === "moderate" || raw === "severe") {
    return raw;
  }
  return "moderate";
}

function parseVariety(raw: unknown): ChiliVarietyId {
  if (raw === "cmk" || raw === "crm" || raw === "cmb") {
    return raw;
  }
  return "cmk";
}

export function subscribeCommunityPestReports(
  onData: (reports: RegionalPestReport[]) => void
): Unsubscribe {
  const colRef = collection(db, PEST_REPORTS_COLLECTION);
  // Limit to last 90 days and cap at 300 docs to control Firestore read costs
  const ninetyDaysAgo = new Date();
  ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
  const cutoffDate = ninetyDaysAgo.toISOString().slice(0, 10); // "YYYY-MM-DD"
  const q = query(
    colRef,
    where("reportedDate", ">=", cutoffDate),
    orderBy("reportedDate", "desc"),
    limit(300)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: RegionalPestReport[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerUid: typeof data.ownerUid === "string" ? data.ownerUid : undefined,
          reporterLabel: String(data.reporterLabel || "Kelompok Tani").slice(0, 80),
          regionId: String(data.regionId || "custom"),
          regionLabel: String(data.regionLabel || "Indonesia"),
          lat: typeof data.lat === "number" ? data.lat : -7.367,
          lng: typeof data.lng === "number" ? data.lng : 107.798,
          diseaseKey: parseDiseaseKey(data.diseaseKey),
          varietyId: parseVariety(data.varietyId),
          severity: parseSeverity(data.severity),
          affectedHectares:
            typeof data.affectedHectares === "number" && data.affectedHectares > 0
              ? data.affectedHectares
              : 0.5,
          reportedDate: String(data.reportedDate || "2026-01-01"),
          verifiedByAgronomist: Boolean(data.verifiedByAgronomist),
          notes: String(data.notes || ""),
          isUserSubmitted: true,
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, PEST_REPORTS_COLLECTION);
    }
  );
}

export async function createPestReportInFirestore(
  report: RegionalPestReport,
  ownerUid: string
): Promise<void> {
  const docId = sanitizeId(report.id);
  const path = `${PEST_REPORTS_COLLECTION}/${docId}`;
  const clampedLat = Math.max(-90, Math.min(90, Number(report.lat) || -7.367));
  const clampedLng = Math.max(-180, Math.min(180, Number(report.lng) || 107.798));
  const safeHa = Math.max(0.05, Math.min(10000, Number(report.affectedHectares) || 0.5));

  try {
    await setDoc(doc(db, PEST_REPORTS_COLLECTION, docId), {
      ownerUid: sanitizeId(ownerUid),
      reporterLabel: report.reporterLabel.trim().slice(0, 80) || "Petani Cabai",
      regionId: sanitizeId(report.regionId || "custom"),
      regionLabel: report.regionLabel.trim().slice(0, 100) || "Indonesia",
      lat: clampedLat,
      lng: clampedLng,
      diseaseKey: parseDiseaseKey(report.diseaseKey),
      varietyId: parseVariety(report.varietyId),
      severity: parseSeverity(report.severity),
      affectedHectares: safeHa,
      reportedDate: sanitizeIsoDate(report.reportedDate),
      verifiedByAgronomist: Boolean(report.verifiedByAgronomist),
      notes: (report.notes || "").trim().slice(0, 300),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deletePestReportInFirestore(reportId: string): Promise<void> {
  const docId = sanitizeId(reportId);
  const path = `${PEST_REPORTS_COLLECTION}/${docId}`;
  try {
    await deleteDoc(doc(db, PEST_REPORTS_COLLECTION, docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function verifyPestReportInFirestore(
  reportId: string,
  verified: boolean
): Promise<void> {
  const docId = sanitizeId(reportId);
  const path = `${PEST_REPORTS_COLLECTION}/${docId}`;
  try {
    await updateDoc(doc(db, PEST_REPORTS_COLLECTION, docId), {
      verifiedByAgronomist: verified,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
