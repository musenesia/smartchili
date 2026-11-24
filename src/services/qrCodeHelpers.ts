import QRCode from "qrcode";
import type { ChiliVarietyId, PlantingRecord } from "../types";

export function isValidVarietyId(val: string | null): val is ChiliVarietyId {
  return val === "cmk" || val === "crm" || val === "cmb";
}

export function isValidIsoDate(val: string | null): boolean {
  if (!val) return false;
  return /^\d{4}-\d{2}-\d{2}$/.test(val);
}

export function buildPlantingQrUrl(record: PlantingRecord): string {
  const baseUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${window.location.pathname}`
      : "/";
  const params = new URLSearchParams();
  params.set("tab", "records");
  params.set("block", record.id);
  params.set("n", record.blockName.slice(0, 60));
  params.set("v", record.varietyId);
  params.set("d", record.plantedDate);
  if (record.areaNote) {
    params.set("a", record.areaNote.slice(0, 48));
  }
  if (
    record.expectedHarvestKg !== undefined &&
    !Number.isNaN(record.expectedHarvestKg) &&
    record.expectedHarvestKg > 0
  ) {
    params.set("e", String(record.expectedHarvestKg));
  }
  return `${baseUrl}?${params.toString()}`;
}

export interface ParsedDeepLinkState {
  initialTab: "landing" | "doctor" | "market" | "records" | "pilot" | null;
  blockId: string | null;
  fallbackRecord: PlantingRecord | null;
}

export function parseUrlDeepLink(): ParsedDeepLinkState {
  if (typeof window === "undefined") {
    return { initialTab: null, blockId: null, fallbackRecord: null };
  }
  const params = new URLSearchParams(window.location.search);
  const rawTab = params.get("tab");
  const blockId = params.get("block")?.trim() || null;

  const validTab =
    rawTab === "landing" ||
    rawTab === "doctor" ||
    rawTab === "market" ||
    rawTab === "records" ||
    rawTab === "pilot"
      ? rawTab
      : blockId
      ? "records"
      : null;

  let fallbackRecord: PlantingRecord | null = null;
  if (blockId) {
    const name = params.get("n")?.trim();
    const variety = params.get("v");
    const plantedDate = params.get("d");
    const areaNote = params.get("a")?.trim() || "";
    const expectedRaw = params.get("e");
    const expectedNum = expectedRaw ? Number(expectedRaw) : undefined;

    if (name && isValidVarietyId(variety) && isValidIsoDate(plantedDate)) {
      fallbackRecord = {
        id: blockId,
        blockName: name,
        varietyId: variety,
        plantedDate: plantedDate!,
        areaNote: areaNote || "Blok Kebun",
        expectedHarvestKg:
          expectedNum !== undefined && !Number.isNaN(expectedNum) && expectedNum > 0
            ? expectedNum
            : undefined,
        completedMilestones: [],
        dismissedReminders: [],
        createdAt: plantedDate!,
      };
    }
  }

  return {
    initialTab: validTab,
    blockId,
    fallbackRecord,
  };
}

export function clearBlockQueryParams(): void {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  url.searchParams.delete("block");
  url.searchParams.delete("n");
  url.searchParams.delete("v");
  url.searchParams.delete("d");
  url.searchParams.delete("a");
  url.searchParams.delete("e");
  window.history.replaceState({}, "", url.toString());
}

export async function generateQrDataUrl(targetUrl: string): Promise<string> {
  return QRCode.toDataURL(targetUrl, {
    width: 440,
    margin: 2,
    errorCorrectionLevel: "M",
    color: {
      dark: "#141A15",
      light: "#FFFFFF",
    },
  });
}
