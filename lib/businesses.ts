// Temporary in-code list until the real businesses.csv is provided (step 3 of the plan).
// Format: slug -> business display name.
const BUSINESSES: Record<string, string> = {
  direct: "Website (Direct)",
  "test-business": "Test Business",
  "joes-auto-repair": "Joe's Auto Repair",
  "downtown-car-wash": "Downtown Car Wash",
};

export function getBusinessName(slug: string): string | null {
  return BUSINESSES[slug] ?? null;
}
