// Makes sold in the US, current and recently discontinued. Anything missing can
// still be entered through the form's "Other" option.
export const VEHICLE_MAKES = [
  "Acura", "Alfa Romeo", "Aston Martin", "Audi", "Bentley", "BMW", "Bugatti",
  "Buick", "Cadillac", "Chevrolet", "Chrysler", "Daewoo", "Dodge", "Eagle",
  "Ferrari", "FIAT", "Fisker", "Ford", "Genesis", "Geo", "GMC", "Honda",
  "Hummer", "Hyundai", "INEOS", "Infiniti", "Isuzu", "Jaguar", "Jeep", "Karma",
  "Kia", "Lamborghini", "Land Rover", "Lexus", "Lincoln", "Lotus", "Lucid",
  "Maserati", "Maybach", "Mazda", "McLaren", "Mercedes-Benz", "Mercury", "MINI",
  "Mitsubishi", "Nissan", "Oldsmobile", "Plymouth", "Polestar", "Pontiac",
  "Porsche", "Ram", "Rivian", "Rolls-Royce", "Saab", "Saturn", "Scion", "smart",
  "Subaru", "Suzuki", "Tesla", "Toyota", "VinFast", "Volkswagen", "Volvo",
];

const ALIASES: Record<string, string> = {
  chevy: "Chevrolet",
  vw: "Volkswagen",
  mercedes: "Mercedes-Benz",
};

const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const BY_KEY = new Map(VEHICLE_MAKES.map((m) => [key(m), m]));

export function findMake(name: string): string | null {
  const k = key(name);
  return BY_KEY.get(k) ?? ALIASES[k] ?? null;
}

export function filterMakes(query: string): string[] {
  const q = query.trim().toLowerCase();
  if (!q) return VEHICLE_MAKES;
  const hits = VEHICLE_MAKES.filter((m) => m.toLowerCase().includes(q));
  return [
    ...hits.filter((m) => m.toLowerCase().startsWith(q)),
    ...hits.filter((m) => !m.toLowerCase().startsWith(q)),
  ];
}
