import { describe, expect, it, vi } from "vitest";

vi.mock("next/font/google", () => ({
  Geist: () => ({ variable: "--font-geist-sans" }),
  Geist_Mono: () => ({ variable: "--font-geist-mono" }),
}));

import { metadata } from "./layout";

describe("root layout metadata", () => {
  it("sets the browser tab title to the business name, not the codebase name", () => {
    expect(metadata.title).toBe("Auto Insurance in California - MAIB Insurance Services");
  });
});
