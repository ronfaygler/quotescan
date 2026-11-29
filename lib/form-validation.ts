// `pattern` attribute values: the browser anchors them (^...$) and compiles
// them with the v flag. Restricted to the English alphabet - this form is
// English-only end to end, so names must be too.
// Requires at least 2 characters total, so a stray single letter doesn't pass.
export const PERSON_NAME_PATTERN = "(?=.{2,})[A-Za-z' .\\-]*[A-Za-z][A-Za-z' .\\-]*";
export const VEHICLE_TEXT_PATTERN = "[\\p{L}\\p{N} .\\-\\/]*[\\p{L}\\p{N}][\\p{L}\\p{N} .\\-\\/]*";
// Covers every US state's format (CA is 1 letter + 7 digits).
export const LICENSE_NUMBER_PATTERN = "[A-Z0-9]{4,13}";
// Foreign license numbers don't follow US formats, so only basic sanity applies.
export const INTERNATIONAL_LICENSE_PATTERN = "[A-Z0-9]{3,20}";

export function normalizeLicenseNumber(raw: string): string {
  return raw.toUpperCase().replace(/[\s-]/g, "");
}

export function isValidVehicleYear(year: string, currentYear = new Date().getFullYear()): boolean {
  if (!/^\d{4}$/.test(year)) return false;
  const n = Number(year);
  return n >= 1900 && n <= currentYear + 1;
}

const VIN_LETTER_VALUES: Record<string, number> = {
  A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8,
  J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9,
  S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9,
};
const VIN_WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];

// 17 characters, no I/O/Q, and a matching 9th-position check digit, which
// every vehicle built for North America since 1981 carries (49 CFR 565).
export function isValidVin(vin: string): boolean {
  if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) return false;
  const sum = [...vin].reduce(
    (acc, c, i) => acc + (/\d/.test(c) ? Number(c) : VIN_LETTER_VALUES[c]) * VIN_WEIGHTS[i],
    0
  );
  const remainder = sum % 11;
  return vin[8] === (remainder === 10 ? "X" : String(remainder));
}
