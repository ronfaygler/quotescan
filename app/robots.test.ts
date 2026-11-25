import { describe, expect, it } from "vitest";
import robots from "./robots";

describe("robots", () => {
  it("allows crawling the homepage", () => {
    const { rules } = robots();
    const rule = Array.isArray(rules) ? rules[0] : rules;

    expect(rule.allow).toBe("/");
  });

  it("disallows the private per-partner survey funnels and the API", () => {
    const { rules } = robots();
    const rule = Array.isArray(rules) ? rules[0] : rules;

    expect(rule.disallow).toEqual(["/survey/", "/api/"]);
  });

  it("points to the sitemap", () => {
    expect(robots().sitemap).toBe(
      "https://maibinsuranceservices.com/sitemap.xml"
    );
  });
});
