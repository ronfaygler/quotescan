import { describe, expect, it } from "vitest";
import { getBusinessName } from "./businesses";

describe("getBusinessName", () => {
  it("returns the business name for a known slug", () => {
    expect(getBusinessName("test-business")).toBe("Test Business");
    expect(getBusinessName("joes-auto-repair")).toBe("Joe's Auto Repair");
    expect(getBusinessName("downtown-car-wash")).toBe("Downtown Car Wash");
  });

  it("returns null for an unknown slug", () => {
    expect(getBusinessName("does-not-exist")).toBeNull();
  });

  it("is case-sensitive", () => {
    expect(getBusinessName("Test-Business")).toBeNull();
  });

  it("returns null for an empty string", () => {
    expect(getBusinessName("")).toBeNull();
  });
});
