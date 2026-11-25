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

  it("explicitly allows AI search/answer-engine crawlers, not just the wildcard rule", () => {
    const { rules } = robots();
    const ruleList = Array.isArray(rules) ? rules : [rules];
    const agents = ruleList.map((r) => r.userAgent);

    for (const bot of [
      "OAI-SearchBot",
      "ChatGPT-User",
      "GPTBot",
      "PerplexityBot",
      "ClaudeBot",
    ]) {
      const rule = ruleList.find((r) => r.userAgent === bot);
      expect(rule, `missing explicit rule for ${bot}`).toBeDefined();
      expect(rule!.allow).toBe("/");
      expect(rule!.disallow).toEqual(["/survey/", "/api/"]);
    }

    expect(agents).toContain("*");
  });
});
