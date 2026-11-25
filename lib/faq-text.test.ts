import { describe, expect, it } from "vitest";
import { splitEmphasis, stripEmphasis } from "./faq-text";

describe("splitEmphasis", () => {
  it("returns a single plain segment when there's no emphasis markup", () => {
    expect(splitEmphasis("plain text")).toEqual([
      { text: "plain text", emphasis: false },
    ]);
  });

  it("marks text wrapped in ** as emphasized", () => {
    expect(splitEmphasis("a **bold** word")).toEqual([
      { text: "a ", emphasis: false },
      { text: "bold", emphasis: true },
      { text: " word", emphasis: false },
    ]);
  });

  it("handles multiple emphasized segments", () => {
    expect(splitEmphasis("**one** and **two**")).toEqual([
      { text: "one", emphasis: true },
      { text: " and ", emphasis: false },
      { text: "two", emphasis: true },
    ]);
  });

  it("drops empty segments (e.g. emphasis at the very start)", () => {
    expect(splitEmphasis("**start** of line")).toEqual([
      { text: "start", emphasis: true },
      { text: " of line", emphasis: false },
    ]);
  });
});

describe("stripEmphasis", () => {
  it("removes ** markers, leaving plain text for machine-readable use (e.g. JSON-LD)", () => {
    expect(stripEmphasis("a **bold** word and **another**")).toBe(
      "a bold word and another"
    );
  });

  it("leaves plain text unchanged", () => {
    expect(stripEmphasis("plain text")).toBe("plain text");
  });
});
