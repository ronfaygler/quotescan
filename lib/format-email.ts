import type { SurveyPayload } from "./survey-types";

// Email headers (e.g. the subject line) end at the first CR/LF, so any
// user-controlled value placed in one must have line breaks stripped —
// otherwise a crafted name could inject extra headers (e.g. "Bcc: ...").
export function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]+/g, " ");
}

export function formatSurveyEmail(payload: SurveyPayload, businessName: string): string {
  const { primaryDriver, drivers, vehicles, referralFriendName } = payload;
  const lines: string[] = [];

  lines.push(`New lead referred by: ${businessName}`);
  lines.push(`Submitted: ${new Date().toLocaleString("en-US")}`);
  lines.push("");

  lines.push("--- Contact ---");
  lines.push(`Name: ${primaryDriver.firstName} ${primaryDriver.lastName}`);
  lines.push(`Address: ${primaryDriver.address}`);
  lines.push(`Email: ${primaryDriver.email}`);
  lines.push(`Phone: ${primaryDriver.phone}`);
  lines.push(`Accepted terms of use (v${payload.termsVersion})`);
  if (referralFriendName) lines.push(`Referred by friend: ${referralFriendName}`);
  lines.push("");

  lines.push("--- Drivers ---");
  drivers.forEach((d, i) => {
    const name = i === 0 ? `${primaryDriver.firstName} ${primaryDriver.lastName} (primary)` : d.fullName;
    lines.push(`Driver ${i + 1}: ${name}`);
    if (d.relationship) lines.push(`  Relationship: ${d.relationship}`);
    lines.push(`  Date of birth: ${d.dateOfBirth}`);
    lines.push(`  License state: ${d.licenseState}`);
    lines.push(`  License number: ${d.licenseNumber}`);
    lines.push(`  Years licensed: ${d.yearsLicensed}`);
  });
  lines.push("");

  lines.push("--- Vehicles ---");
  vehicles.forEach((v, i) => {
    lines.push(`Vehicle ${i + 1}: ${v.year} ${v.make} ${v.model}`);
    if (v.vin) lines.push(`  VIN: ${v.vin}`);
    lines.push(`  Coverage: ${v.coverage}`);
  });

  return lines.join("\n");
}
