export interface DecodedVin {
  year: string;
  make: string;
  model: string;
}

// NHTSA vPIC API — free, no API key required.
export async function decodeVin(vin: string): Promise<DecodedVin | null> {
  if (vin.length !== 17) return null;

  const res = await fetch(
    `https://vpic.nhtsa.dot.gov/api/vehicles/decodevin/${vin}?format=json`
  );
  if (!res.ok) return null;

  const data = await res.json();
  const results: { Variable: string; Value: string | null }[] = data.Results ?? [];
  const get = (variable: string) =>
    results.find((r) => r.Variable === variable)?.Value ?? "";

  const year = get("Model Year");
  const make = get("Make");
  const model = get("Model");

  if (!year && !make && !model) return null;
  return { year, make, model };
}
