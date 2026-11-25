import { describe, expect, it } from "vitest";
import { buildInsuranceAgencySchema } from "./structured-data";
import { COMPANY_CONTACT, COMPANY_LICENSE_NUMBER } from "./company-contact";

describe("buildInsuranceAgencySchema", () => {
  it("identifies as an InsuranceAgency", () => {
    const schema = buildInsuranceAgencySchema();

    expect(schema["@context"]).toBe("https://schema.org");
    expect(schema["@type"]).toBe("InsuranceAgency");
  });

  it("includes the CA license number as an identifier", () => {
    const schema = buildInsuranceAgencySchema();

    expect(schema.identifier).toEqual({
      "@type": "PropertyValue",
      name: "CA Insurance License Number",
      value: COMPANY_LICENSE_NUMBER,
    });
  });

  it("sets areaServed to California statewide, not a city", () => {
    const schema = buildInsuranceAgencySchema();

    expect(schema.areaServed).toEqual({ "@type": "State", name: "California" });
  });

  it("includes the company's phone and email", () => {
    const schema = buildInsuranceAgencySchema();

    expect(schema.telephone).toBe(COMPANY_CONTACT.phone);
    expect(schema.email).toBe(COMPANY_CONTACT.email);
  });
});
