import { describe, expect, it } from "vitest";
import { INTERNATIONAL, LICENSE_STATE_OPTIONS, US_STATES } from "./us-states";

describe("license state options", () => {
  it("lists all 50 states, alphabetically, without duplicates", () => {
    expect(US_STATES).toHaveLength(50);
    expect(new Set(US_STATES).size).toBe(50);
    expect([...US_STATES].sort()).toEqual(US_STATES);
    expect(US_STATES).toContain("California");
  });

  it("offers International after the states", () => {
    expect(LICENSE_STATE_OPTIONS).toEqual([...US_STATES, INTERNATIONAL]);
    expect(INTERNATIONAL).toBe("International");
  });
});
