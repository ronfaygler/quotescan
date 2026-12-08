import { describe, expect, it } from "vitest";
import { surveySchema } from "./survey-schema";
import { TERMS_VERSION } from "./terms-of-service";
import type { SurveyPayload } from "./survey-types";

const validPayload: SurveyPayload = {
  businessId: "test-business",
  primaryDriver: {
    firstName: "Jane",
    lastName: "Doe",
    address: "123 Main St",
    email: "jane@example.com",
    phone: "(555) 123-4567",
  },
  acceptedTerms: true,
  termsVersion: TERMS_VERSION,
  referralFriendName: "",
  drivers: [
    {
      fullName: "",
      relationship: "",
      dateOfBirth: "1990-01-01",
      licenseNumber: "D123",
      licenseState: "California",
      yearsLicensed: "5+",
    },
  ],
  vehicles: [
    { vin: "1HGCM82633A004352", year: "2003", make: "HONDA", model: "Accord", coverage: "Basic" },
  ],
};

describe("surveySchema", () => {
  it("accepts a valid payload", () => {
    expect(surveySchema.safeParse(validPayload).success).toBe(true);
  });

  it("rejects an invalid email", () => {
    const result = surveySchema.safeParse({
      ...validPayload,
      primaryDriver: { ...validPayload.primaryDriver, email: "not-an-email" },
    });
    expect(result.success).toBe(false);
  });

  it("rejects a VIN with a bad checksum", () => {
    const result = surveySchema.safeParse({
      ...validPayload,
      vehicles: [{ ...validPayload.vehicles[0], vin: "1HGCM82633A004353" }],
    });
    expect(result.success).toBe(false);
  });

  it("accepts an empty VIN", () => {
    const result = surveySchema.safeParse({
      ...validPayload,
      vehicles: [{ ...validPayload.vehicles[0], vin: "" }],
    });
    expect(result.success).toBe(true);
  });

  it("rejects a malformed license number for a US state", () => {
    const result = surveySchema.safeParse({
      ...validPayload,
      drivers: [{ ...validPayload.drivers[0], licenseNumber: "!!" }],
    });
    expect(result.success).toBe(false);
  });

  it("accepts an empty license number (the field is optional in the form)", () => {
    const result = surveySchema.safeParse({
      ...validPayload,
      drivers: [{ ...validPayload.drivers[0], licenseNumber: "" }],
    });
    expect(result.success).toBe(true);
  });

  it("accepts a loosely-formatted license number for an international license", () => {
    const result = surveySchema.safeParse({
      ...validPayload,
      drivers: [
        {
          ...validPayload.drivers[0],
          licenseState: "International",
          licenseNumber: "ABC1234XYZ",
        },
      ],
    });
    expect(result.success).toBe(true);
  });

  it("rejects an overlong name", () => {
    const result = surveySchema.safeParse({
      ...validPayload,
      primaryDriver: { ...validPayload.primaryDriver, firstName: "A".repeat(300) },
    });
    expect(result.success).toBe(false);
  });

  it("rejects an oversized drivers array", () => {
    const result = surveySchema.safeParse({
      ...validPayload,
      drivers: Array.from({ length: 50 }, () => validPayload.drivers[0]),
    });
    expect(result.success).toBe(false);
  });

  it("rejects an oversized vehicles array", () => {
    const result = surveySchema.safeParse({
      ...validPayload,
      vehicles: Array.from({ length: 50 }, () => validPayload.vehicles[0]),
    });
    expect(result.success).toBe(false);
  });

  it("rejects an out-of-range vehicle year", () => {
    const result = surveySchema.safeParse({
      ...validPayload,
      vehicles: [{ ...validPayload.vehicles[0], year: "1899" }],
    });
    expect(result.success).toBe(false);
  });

  it("rejects a malformed vehicle year that isn't 4 digits", () => {
    const result = surveySchema.safeParse({
      ...validPayload,
      vehicles: [{ ...validPayload.vehicles[0], year: "20a3" }],
    });
    expect(result.success).toBe(false);
  });
});
