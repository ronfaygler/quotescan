import { describe, expect, it } from "vitest";
import { FAQ_ITEMS, buildFaqPageSchema } from "./faq-data";
import { COVERAGE_LABELS } from "./survey-types";
import { stripEmphasis } from "./faq-text";

describe("FAQ_ITEMS", () => {
  it("answers whether high-risk drivers (DUI, accident, lapse) can be covered, emphasizing only 'Yes'", () => {
    const item = FAQ_ITEMS.find((f) => /DUI/i.test(f.question));
    expect(item).toBeDefined();
    expect(item!.answer).toMatch(/high-risk/i);
    expect(item!.answer.startsWith("**Yes**")).toBe(true);
    // Nothing else in the answer should be emphasized.
    expect(item!.answer.slice("**Yes**".length)).not.toContain("**");
  });

  it("answers what's needed to get a quote, without mentioning the driver's license at all", () => {
    const item = FAQ_ITEMS.find((f) => /what do i need/i.test(f.question));
    expect(item).toBeDefined();
    expect(item!.answer).not.toMatch(/license/i);
    expect(item!.answer).not.toMatch(/optional/i);
    expect(item!.answer).toMatch(/VIN/i);
  });

  it("emphasizes the contact-info-through-VIN span in the quote-requirements answer, and nothing else", () => {
    const item = FAQ_ITEMS.find((f) => /what do i need/i.test(f.question));
    expect(item).toBeDefined();
    expect(item!.answer).toContain(
      "**your contact info and address, and your vehicle's year, make, and model - or its VIN**"
    );
    expect(item!.answer.split("**")).toHaveLength(3);
  });

  it("answers how fast coverage can happen", () => {
    const item = FAQ_ITEMS.find((f) => /how fast/i.test(f.question));
    expect(item).toBeDefined();
  });

  it("answers what coverage options are available, using the real coverage catalog, one per line", () => {
    const item = FAQ_ITEMS.find((f) => /coverage options/i.test(f.question));
    expect(item).toBeDefined();
    const lines = item!.answer.split("\n");
    expect(lines).toHaveLength(3);
    expect(lines[0]).toContain(COVERAGE_LABELS.Basic);
    expect(lines[1]).toContain(COVERAGE_LABELS["Basic with Vehicle Coverage"]);
    expect(lines[2]).toContain(COVERAGE_LABELS["High Limits"]);
  });

  it("answers what happens after submitting the quote form", () => {
    const item = FAQ_ITEMS.find((f) => /after (submitting|you submit|i submit)/i.test(f.question));
    expect(item).toBeDefined();
    expect(item!.answer).toMatch(/call/i);
    expect(item!.answer).toMatch(/email/i);
  });

  it("uses short hyphens instead of em dashes", () => {
    for (const item of FAQ_ITEMS) {
      expect(item.question).not.toContain("—");
      expect(item.answer).not.toContain("—");
    }
  });

  it("highlights at least one key phrase per answer using ** emphasis markup", () => {
    for (const item of FAQ_ITEMS) {
      expect(item.answer).toContain("**");
    }
  });
});

describe("buildFaqPageSchema", () => {
  it("builds a schema.org FAQPage with one Question per FAQ item, with emphasis markup stripped from the answer text", () => {
    const schema = buildFaqPageSchema();

    expect(schema["@type"]).toBe("FAQPage");
    expect(schema.mainEntity).toHaveLength(FAQ_ITEMS.length);
    expect(schema.mainEntity[0]).toEqual({
      "@type": "Question",
      name: FAQ_ITEMS[0].question,
      acceptedAnswer: {
        "@type": "Answer",
        text: stripEmphasis(FAQ_ITEMS[0].answer),
      },
    });
    for (const question of schema.mainEntity) {
      expect(question.acceptedAnswer.text).not.toContain("**");
    }
  });
});
