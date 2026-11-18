import { describe, expect, it } from "vitest";
import { COVERAGE_DESCRIPTIONS, COVERAGE_OPTIONS } from "./survey-types";

describe("COVERAGE_OPTIONS", () => {
  it("labels the mid-tier option 'Basic with Vehicle Coverage'", () => {
    expect(COVERAGE_OPTIONS).toContain("Basic with Vehicle Coverage");
    expect(COVERAGE_OPTIONS).not.toContain("Basic Coverage with Vehicle");
  });

  it("has a description for every coverage option", () => {
    for (const option of COVERAGE_OPTIONS) {
      expect(COVERAGE_DESCRIPTIONS[option]).toBeTruthy();
    }
  });
});
