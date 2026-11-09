import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearDraft, loadDraft, saveDraft } from "./survey-draft";
import type { Driver, PrimaryDriverInfo, Vehicle } from "./survey-types";

const primaryDriver: PrimaryDriverInfo = {
  firstName: "Jane",
  lastName: "Doe",
  address: "123 Main St",
  email: "jane@example.com",
  phone: "(555) 123-4567",
};

const drivers: Driver[] = [
  {
    fullName: "",
    relationship: "",
    dateOfBirth: "1990-01-01",
    licenseState: "California",
    licenseNumber: "A1234567",
    yearsLicensed: "5+",
  },
];

const vehicles: Vehicle[] = [
  { vin: "", year: "2020", make: "Honda", model: "Civic", coverage: "Basic" },
];

function buildDraftInput(step = 2) {
  return { step, primaryDriver, acceptedTerms: true, drivers, vehicles };
}

beforeEach(() => {
  localStorage.clear();
});

describe("saveDraft / loadDraft round-trip", () => {
  it("returns the same data back for a given businessId", () => {
    saveDraft("biz1", buildDraftInput());

    const result = loadDraft("biz1");

    expect(result).not.toBeNull();
    expect(result?.step).toBe(2);
    expect(result?.primaryDriver).toEqual(primaryDriver);
    expect(result?.acceptedTerms).toBe(true);
    expect(result?.drivers).toEqual(drivers);
    expect(result?.vehicles).toEqual(vehicles);
  });

  it("scopes drafts per businessId", () => {
    saveDraft("biz1", buildDraftInput(1));
    saveDraft("biz2", buildDraftInput(3));

    expect(loadDraft("biz1")?.step).toBe(1);
    expect(loadDraft("biz2")?.step).toBe(3);
  });

  it("returns null when no draft has been saved for that businessId", () => {
    expect(loadDraft("nonexistent")).toBeNull();
  });
});

describe("expiry", () => {
  const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

  it("returns the draft when just under 7 days old", () => {
    const now = Date.now();
    saveDraft("biz1", buildDraftInput());

    const result = loadDraft("biz1", now + SEVEN_DAYS_MS - 1000);

    expect(result).not.toBeNull();
  });

  it("returns null when older than 7 days", () => {
    const now = Date.now();
    saveDraft("biz1", buildDraftInput());

    const result = loadDraft("biz1", now + SEVEN_DAYS_MS + 1000);

    expect(result).toBeNull();
  });

  it("clears the stored entry once it is detected as expired", () => {
    const now = Date.now();
    saveDraft("biz1", buildDraftInput());
    loadDraft("biz1", now + SEVEN_DAYS_MS + 1000);

    expect(localStorage.getItem("quotescan:survey-draft:biz1")).toBeNull();
  });
});

describe("malformed data", () => {
  it("returns null for non-JSON garbage without throwing", () => {
    localStorage.setItem("quotescan:survey-draft:biz1", "not-json{{{");

    expect(() => loadDraft("biz1")).not.toThrow();
    expect(loadDraft("biz1")).toBeNull();
  });

  it("returns null when the version doesn't match", () => {
    localStorage.setItem(
      "quotescan:survey-draft:biz1",
      JSON.stringify({ ...buildDraftInput(), version: 2, businessId: "biz1", savedAt: Date.now() })
    );

    expect(loadDraft("biz1")).toBeNull();
  });

  it("returns null when the businessId doesn't match", () => {
    localStorage.setItem(
      "quotescan:survey-draft:biz1",
      JSON.stringify({ ...buildDraftInput(), version: 1, businessId: "other-biz", savedAt: Date.now() })
    );

    expect(loadDraft("biz1")).toBeNull();
  });

  it("returns null when required fields are missing", () => {
    localStorage.setItem(
      "quotescan:survey-draft:biz1",
      JSON.stringify({ version: 1, businessId: "biz1", savedAt: Date.now() })
    );

    expect(loadDraft("biz1")).toBeNull();
  });

  it("saveDraft never throws even when localStorage.setItem throws", () => {
    const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota exceeded");
    });

    expect(() => saveDraft("biz1", buildDraftInput())).not.toThrow();

    spy.mockRestore();
  });

  it("loadDraft never throws even when localStorage.getItem throws", () => {
    const spy = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("storage disabled");
    });

    expect(() => loadDraft("biz1")).not.toThrow();
    expect(loadDraft("biz1")).toBeNull();

    spy.mockRestore();
  });
});

describe("clearDraft", () => {
  it("removes a saved draft so loadDraft returns null afterward", () => {
    saveDraft("biz1", buildDraftInput());
    expect(loadDraft("biz1")).not.toBeNull();

    clearDraft("biz1");

    expect(loadDraft("biz1")).toBeNull();
  });
});
