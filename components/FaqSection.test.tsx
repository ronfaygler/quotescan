import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import FaqSection from "./FaqSection";
import { FAQ_ITEMS } from "@/lib/faq-data";
import { stripEmphasis } from "@/lib/faq-text";

describe("FaqSection", () => {
  it("has id=faq so the nav bar can link straight to it", () => {
    const { container } = render(<FaqSection />);

    expect(container.querySelector("section#faq")).not.toBeNull();
  });

  it("renders every FAQ question and each line of its answer, with emphasis markup stripped from the visible text", () => {
    const { container } = render(<FaqSection />);

    for (const item of FAQ_ITEMS) {
      expect(screen.getByText(item.question)).toBeInTheDocument();
      for (const line of item.answer.split("\n")) {
        expect(container.textContent).toContain(stripEmphasis(line));
      }
    }
  });

  it("renders emphasized phrases as bold, colored <strong> elements, not raw ** markup", () => {
    const { container } = render(<FaqSection />);

    expect(container.textContent).not.toContain("**");
    const strongEls = container.querySelectorAll("dd strong");
    expect(strongEls.length).toBeGreaterThan(0);
    expect(strongEls[0]).toHaveClass("text-indigo-700");
  });

  it("numbers each question, for a more visually distinct layout", () => {
    render(<FaqSection />);

    expect(screen.getByText("1")).toBeInTheDocument();
    expect(screen.getByText(String(FAQ_ITEMS.length))).toBeInTheDocument();
  });

  it("includes FAQPage structured data, with answer text stripped of ** emphasis markup", () => {
    const { container } = render(<FaqSection />);

    const script = container.querySelector('script[type="application/ld+json"]');
    expect(script).not.toBeNull();
    const json = JSON.parse(script!.textContent ?? "{}");
    expect(json["@type"]).toBe("FAQPage");
    expect(json.mainEntity).toHaveLength(FAQ_ITEMS.length);
    for (const question of json.mainEntity) {
      expect(question.acceptedAnswer.text).not.toContain("**");
    }
  });
});
