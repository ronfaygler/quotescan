import { describe, expect, it } from "vitest";
import {
  INTERNATIONAL_LICENSE_PATTERN,
  LICENSE_NUMBER_PATTERN,
  PERSON_NAME_PATTERN,
  VEHICLE_TEXT_PATTERN,
  isValidVehicleYear,
  isValidVin,
  normalizeLicenseNumber,
} from "./form-validation";

// The browser compiles a `pattern` attribute as ^(?:pattern)$ with the v flag.
function matches(pattern: string, value: string) {
  return new RegExp(`^(?:${pattern})$`, "v").test(value);
}

describe("isValidVin", () => {
  it("accepts VINs with a correct check digit", () => {
    expect(isValidVin("1HGCM82633A004352")).toBe(true);
    expect(isValidVin("1M8GDM9AXKP042788")).toBe(true); // check digit X
  });

  it("rejects a VIN whose check digit doesn't match (a typo)", () => {
    expect(isValidVin("1HGCM82633A004353")).toBe(false);
  });

  it("rejects the wrong length", () => {
    expect(isValidVin("1HGCM82633A00435")).toBe(false);
    expect(isValidVin("1HGCM82633A0043521")).toBe(false);
  });

  it("rejects I, O and Q, which never appear in a VIN", () => {
    expect(isValidVin("1HGCM82633A0O4352")).toBe(false);
    expect(isValidVin("IHGCM82633A004352")).toBe(false);
  });
});

describe("isValidVehicleYear", () => {
  it("accepts 4-digit years from 1900 through next year", () => {
    expect(isValidVehicleYear("1900", 2026)).toBe(true);
    expect(isValidVehicleYear("2020", 2026)).toBe(true);
    expect(isValidVehicleYear("2027", 2026)).toBe(true);
  });

  it("rejects out-of-range and malformed years", () => {
    expect(isValidVehicleYear("356", 2026)).toBe(false);
    expect(isValidVehicleYear("1899", 2026)).toBe(false);
    expect(isValidVehicleYear("2028", 2026)).toBe(false);
    expect(isValidVehicleYear("20a0", 2026)).toBe(false);
  });
});

describe("normalizeLicenseNumber", () => {
  it("uppercases and strips spaces and dashes", () => {
    expect(normalizeLicenseNumber("a123-456 7")).toBe("A1234567");
  });
});

describe("LICENSE_NUMBER_PATTERN", () => {
  it("accepts 4 to 13 letters and digits (every US state's format)", () => {
    expect(matches(LICENSE_NUMBER_PATTERN, "A1234567")).toBe(true);
    expect(matches(LICENSE_NUMBER_PATTERN, "D123")).toBe(true);
    expect(matches(LICENSE_NUMBER_PATTERN, "S1234567890123".slice(0, 13))).toBe(true);
  });

  it("rejects too short, too long, or symbols", () => {
    expect(matches(LICENSE_NUMBER_PATTERN, "D1")).toBe(false);
    expect(matches(LICENSE_NUMBER_PATTERN, "A12345678901234")).toBe(false);
    expect(matches(LICENSE_NUMBER_PATTERN, "A12!4567")).toBe(false);
  });
});

describe("INTERNATIONAL_LICENSE_PATTERN", () => {
  it("accepts 3 to 20 letters and digits", () => {
    expect(matches(INTERNATIONAL_LICENSE_PATTERN, "AB1")).toBe(true);
    expect(matches(INTERNATIONAL_LICENSE_PATTERN, "AB12345678901234")).toBe(true);
  });

  it("rejects too short, too long, or symbols", () => {
    expect(matches(INTERNATIONAL_LICENSE_PATTERN, "A1")).toBe(false);
    expect(matches(INTERNATIONAL_LICENSE_PATTERN, "A".repeat(21))).toBe(false);
    expect(matches(INTERNATIONAL_LICENSE_PATTERN, "AB!123")).toBe(false);
  });
});

describe("PERSON_NAME_PATTERN", () => {
  it("accepts real-world English names", () => {
    for (const name of ["Jane", "O'Brien", "Mary-Jane", "J. R."]) {
      expect(matches(PERSON_NAME_PATTERN, name)).toBe(true);
    }
  });

  it("rejects names with non-English letters", () => {
    for (const name of ["José", "Иван", "Zoë"]) {
      expect(matches(PERSON_NAME_PATTERN, name)).toBe(false);
    }
  });

  it("rejects digits, symbols, and punctuation-only input", () => {
    for (const name of ["J4ne", "!!", "--", "Jane@"]) {
      expect(matches(PERSON_NAME_PATTERN, name)).toBe(false);
    }
  });

  it("rejects a single character", () => {
    expect(matches(PERSON_NAME_PATTERN, "J")).toBe(false);
  });
});

describe("VEHICLE_TEXT_PATTERN", () => {
  it("accepts model names with letters, digits, spaces, - . /", () => {
    for (const model of ["Accord", "F-150", "Model 3", "CR-V", "3.0 CSL", "B/C"]) {
      expect(matches(VEHICLE_TEXT_PATTERN, model)).toBe(true);
    }
  });

  it("rejects symbols and punctuation-only input", () => {
    for (const model of ["!!!", "-", "Accord$"]) {
      expect(matches(VEHICLE_TEXT_PATTERN, model)).toBe(false);
    }
  });
});
