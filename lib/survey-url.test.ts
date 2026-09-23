import { describe, expect, it } from "vitest";
import { buildSurveyUrl } from "./survey-url";

describe("buildSurveyUrl", () => {
  it("builds the production survey URL for a business slug", () => {
    expect(buildSurveyUrl("joes-auto-repair")).toBe(
      "https://pointerinsuranceagents.com/survey/joes-auto-repair"
    );
  });

  it("throws on an empty slug", () => {
    expect(() => buildSurveyUrl("")).toThrow();
  });
});
