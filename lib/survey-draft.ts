import type { Driver, PrimaryDriverInfo, Vehicle } from "./survey-types";

export interface SurveyDraft {
  version: 1;
  savedAt: number;
  businessId: string;
  step: number;
  primaryDriver: PrimaryDriverInfo;
  acceptedTerms: boolean;
  drivers: Driver[];
  vehicles: Vehicle[];
}

const DRAFT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function draftKey(businessId: string): string {
  return `quotescan:survey-draft:${businessId}`;
}

export function saveDraft(
  businessId: string,
  draft: Omit<SurveyDraft, "version" | "savedAt" | "businessId">
): void {
  const envelope: SurveyDraft = {
    ...draft,
    version: 1,
    savedAt: Date.now(),
    businessId,
  };
  try {
    localStorage.setItem(draftKey(businessId), JSON.stringify(envelope));
  } catch {
    // Storage disabled/quota exceeded: persistence silently no-ops, the
    // form itself keeps working without it.
  }
}

function isValidDraft(value: unknown, businessId: string): value is SurveyDraft {
  if (typeof value !== "object" || value === null) return false;
  const d = value as Record<string, unknown>;
  return (
    d.version === 1 &&
    d.businessId === businessId &&
    typeof d.savedAt === "number" &&
    typeof d.step === "number" &&
    typeof d.primaryDriver === "object" &&
    d.primaryDriver !== null &&
    typeof d.acceptedTerms === "boolean" &&
    Array.isArray(d.drivers) &&
    Array.isArray(d.vehicles)
  );
}

export function loadDraft(businessId: string, now: number = Date.now()): SurveyDraft | null {
  try {
    const raw = localStorage.getItem(draftKey(businessId));
    if (!raw) return null;

    const parsed = JSON.parse(raw);
    if (!isValidDraft(parsed, businessId)) return null;

    if (now - parsed.savedAt > DRAFT_MAX_AGE_MS) {
      clearDraft(businessId);
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

export function clearDraft(businessId: string): void {
  try {
    localStorage.removeItem(draftKey(businessId));
  } catch {
    // No-op on storage failure.
  }
}
