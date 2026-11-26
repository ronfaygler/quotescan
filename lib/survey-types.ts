export const YEARS_LICENSED_OPTIONS = ["<1", "1", "2", "3", "4", "5+"] as const;
export type YearsLicensed = (typeof YEARS_LICENSED_OPTIONS)[number];

export const YEARS_LICENSED_LABELS: Record<YearsLicensed, string> = {
  "<1": "Less than 1",
  "1": "1",
  "2": "2",
  "3": "3",
  "4": "4",
  "5+": "5+",
};

export const RELATIONSHIP_OPTIONS = [
  "Spouse",
  "Child",
  "Parent",
  "Sibling",
  "Other",
] as const;
export type Relationship = (typeof RELATIONSHIP_OPTIONS)[number];

export const COVERAGE_OPTIONS = [
  "Basic",
  "Basic with Vehicle Coverage",
  "High Limits",
] as const;
export type Coverage = (typeof COVERAGE_OPTIONS)[number];

// Display-only labels — the submitted/stored value stays the plain option
// name above, so existing leads and lead-processing code are unaffected.
export const COVERAGE_LABELS: Record<Coverage, string> = {
  Basic: "Basic (Cheapest)",
  "Basic with Vehicle Coverage": "Basic with Vehicle Coverage",
  "High Limits": "High Limits",
};

export const COVERAGE_DESCRIPTIONS: Record<Coverage, string> = {
  Basic:
    "Liability coverage that meets California's legal minimum. It pays for injuries and damage you cause to others, but not for repairs to your own car.",
  "Basic with Vehicle Coverage":
    "Liability coverage plus protection for your own car: collision (accidents) and comprehensive (theft, vandalism, fire, weather).",
  "High Limits":
    "Liability limits well above the state minimum, for stronger protection of your savings and assets if you cause a serious accident.",
};

export interface PrimaryDriverInfo {
  firstName: string;
  lastName: string;
  address: string;
  email: string;
  phone: string;
}

export interface Driver {
  fullName: string;
  relationship: string; // empty for the primary driver
  dateOfBirth: string;
  licenseState: string;
  licenseNumber: string;
  yearsLicensed: YearsLicensed | "";
}

export interface Vehicle {
  vin: string;
  year: string;
  make: string;
  model: string;
  coverage: Coverage | "";
}

export interface SurveyPayload {
  businessId: string;
  primaryDriver: PrimaryDriverInfo;
  acceptedTerms: boolean;
  termsVersion: string;
  drivers: Driver[];
  vehicles: Vehicle[];
  referralFriendName: string;
}
