import { describe, expect, it } from "vitest";
import { VEHICLE_MAKES, filterMakes, findMake } from "./vehicle-makes";

describe("findMake", () => {
  it("matches case-insensitively and returns the display name", () => {
    expect(findMake("honda")).toBe("Honda");
    expect(findMake("HONDA")).toBe("Honda");
  });

  it("matches NHTSA-style names regardless of spaces and hyphens", () => {
    expect(findMake("MERCEDES-BENZ")).toBe("Mercedes-Benz");
    expect(findMake("mercedes benz")).toBe("Mercedes-Benz");
    expect(findMake("LAND ROVER")).toBe("Land Rover");
  });

  it("returns null for anything not on the list", () => {
    expect(findMake("te")).toBeNull();
    expect(findMake("")).toBeNull();
  });
});

describe("filterMakes", () => {
  it("returns every make for an empty query", () => {
    expect(filterMakes("")).toEqual(VEHICLE_MAKES);
  });

  it("finds makes containing the query, case-insensitively", () => {
    const results = filterMakes("mer");
    expect(results).toContain("Mercedes-Benz");
    expect(results).toContain("Mercury");
    expect(results).not.toContain("Toyota");
  });

  it("lists makes that start with the query first", () => {
    expect(filterMakes("ma")[0]).toBe("Maserati");
  });
});
