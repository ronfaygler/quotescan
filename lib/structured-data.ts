import { COMPANY_CONTACT, COMPANY_LICENSE_NUMBER } from "./company-contact";

export function buildInsuranceAgencySchema() {
  return {
    "@context": "https://schema.org",
    "@type": "InsuranceAgency",
    name: "MAIB Insurance Services",
    url: "https://maibinsuranceservices.com",
    telephone: COMPANY_CONTACT.phone,
    email: COMPANY_CONTACT.email,
    areaServed: { "@type": "State", name: "California" },
    identifier: {
      "@type": "PropertyValue",
      name: "CA Insurance License Number",
      value: COMPANY_LICENSE_NUMBER,
    },
  };
}
