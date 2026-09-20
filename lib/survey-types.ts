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
  "Basic Coverage with Vehicle",
  "High Limits",
] as const;
export type Coverage = (typeof COVERAGE_OPTIONS)[number];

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
  drivers: Driver[];
  vehicles: Vehicle[];
}
