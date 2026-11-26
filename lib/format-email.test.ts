import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { formatSurveyEmail } from "./format-email";
import type { SurveyPayload } from "./survey-types";

const basePayload: SurveyPayload = {
  businessId: "test-business",
  primaryDriver: {
    firstName: "Jane",
    lastName: "Doe",
    address: "123 Main St, Springfield, IL, 62704",
    email: "jane@example.com",
    phone: "(555) 123-4567",
  },
  acceptedTerms: true,
  termsVersion: "2026-11-09",
  referralFriendName: "",
  drivers: [
    {
      fullName: "",
      relationship: "",
      dateOfBirth: "1990-01-01",
      licenseState: "California",
      licenseNumber: "D1234567",
      yearsLicensed: "5+",
    },
  ],
  vehicles: [
    {
      vin: "1HGCM82633A004352",
      year: "2003",
      make: "HONDA",
      model: "Accord",
      coverage: "Basic",
    },
  ],
};

describe("formatSurveyEmail", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-15T12:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("includes the referring business name and submission timestamp", () => {
    const email = formatSurveyEmail(basePayload, "Joe's Auto Repair");

    expect(email).toContain("New lead referred by: Joe's Auto Repair");
    expect(email).toContain("Submitted:");
  });

  it("includes the primary driver's contact details", () => {
    const email = formatSurveyEmail(basePayload, "Test Business");

    expect(email).toContain("Name: Jane Doe");
    expect(email).toContain("Address: 123 Main St, Springfield, IL, 62704");
    expect(email).toContain("Email: jane@example.com");
    expect(email).toContain("Phone: (555) 123-4567");
  });

  it("records which terms of use version the lead accepted", () => {
    const email = formatSurveyEmail(basePayload, "Test Business");

    expect(email).toContain("Accepted terms of use (v2026-11-09)");
  });

  it("labels the first driver as the primary driver using the primary driver's name", () => {
    const email = formatSurveyEmail(basePayload, "Test Business");

    expect(email).toContain("Driver 1: Jane Doe (primary)");
    expect(email).toContain("Date of birth: 1990-01-01");
    expect(email).toContain("License number: D1234567");
    expect(email).toContain("Years licensed: 5+");
  });

  it("includes each driver's license state", () => {
    const payload: SurveyPayload = {
      ...basePayload,
      drivers: [
        ...basePayload.drivers,
        {
          fullName: "John Doe",
          relationship: "Spouse",
          dateOfBirth: "1988-05-05",
          licenseState: "International",
          licenseNumber: "X99887766",
          yearsLicensed: "1",
        },
      ],
    };

    const email = formatSurveyEmail(payload, "Test Business");

    expect(email).toContain("License state: California");
    expect(email).toContain("License state: International");
  });

  it("includes who referred the lead when they came from a friend", () => {
    const payload: SurveyPayload = {
      ...basePayload,
      referralFriendName: "Alex Smith",
    };

    const email = formatSurveyEmail(payload, "Test Business");

    expect(email).toContain("Referred by friend: Alex Smith");
  });

  it("omits the friend-referral line when the lead wasn't referred by a friend", () => {
    const email = formatSurveyEmail(basePayload, "Test Business");

    expect(email).not.toContain("Referred by friend:");
  });

  it("omits the relationship line for the primary driver", () => {
    const email = formatSurveyEmail(basePayload, "Test Business");
    const primaryDriverBlock = email.split("Driver 1:")[1].split("\n\n")[0];

    expect(primaryDriverBlock).not.toContain("Relationship:");
  });

  it("includes relationship for additional drivers", () => {
    const payload: SurveyPayload = {
      ...basePayload,
      drivers: [
        ...basePayload.drivers,
        {
          fullName: "John Doe",
          relationship: "Spouse",
          dateOfBirth: "1988-05-05",
          licenseState: "International",
          licenseNumber: "D7654321",
          yearsLicensed: "5+",
        },
      ],
    };

    const email = formatSurveyEmail(payload, "Test Business");

    expect(email).toContain("Driver 2: John Doe");
    expect(email).toContain("Relationship: Spouse");
  });

  it("includes each vehicle's details", () => {
    const payload: SurveyPayload = {
      ...basePayload,
      vehicles: [
        ...basePayload.vehicles,
        {
          vin: "2T1BURHE0JC014906",
          year: "2018",
          make: "TOYOTA",
          model: "Corolla",
          coverage: "High Limits",
        },
      ],
    };

    const email = formatSurveyEmail(payload, "Test Business");

    expect(email).toContain("Vehicle 1: 2003 HONDA Accord");
    expect(email).toContain("VIN: 1HGCM82633A004352");
    expect(email).toContain("Coverage: Basic");
    expect(email).toContain("Vehicle 2: 2018 TOYOTA Corolla");
    expect(email).toContain("VIN: 2T1BURHE0JC014906");
    expect(email).toContain("Coverage: High Limits");
  });

  it("omits the VIN line when a vehicle has no VIN", () => {
    const payload: SurveyPayload = {
      ...basePayload,
      vehicles: [{ ...basePayload.vehicles[0], vin: "" }],
    };

    const email = formatSurveyEmail(payload, "Test Business");

    expect(email).not.toContain("VIN:");
  });

  it("handles multiple drivers and vehicles together", () => {
    const payload: SurveyPayload = {
      ...basePayload,
      drivers: [
        ...basePayload.drivers,
        {
          fullName: "John Doe",
          relationship: "Spouse",
          dateOfBirth: "1988-05-05",
          licenseState: "International",
          licenseNumber: "D7654321",
          yearsLicensed: "5+",
        },
      ],
      vehicles: [
        ...basePayload.vehicles,
        {
          vin: "2T1BURHE0JC014906",
          year: "2018",
          make: "TOYOTA",
          model: "Corolla",
          coverage: "High Limits",
        },
      ],
    };

    const email = formatSurveyEmail(payload, "Test Business");

    expect(email).toContain("Driver 1: Jane Doe (primary)");
    expect(email).toContain("Driver 2: John Doe");
    expect(email).toContain("Vehicle 1: 2003 HONDA Accord");
    expect(email).toContain("Vehicle 2: 2018 TOYOTA Corolla");
  });
});
