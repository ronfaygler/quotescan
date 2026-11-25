import { describe, expect, it, vi } from "vitest";

vi.mock("next/font/google", () => ({
  Geist: () => ({ variable: "--font-geist-sans" }),
  Geist_Mono: () => ({ variable: "--font-geist-mono" }),
}));

import { metadata } from "./layout";

describe("root layout metadata", () => {
  it("sets the default browser tab title to the business name, not the codebase name", () => {
    expect(metadata.title).toEqual({
      default: "California Auto Insurance Quotes | MAIB Insurance Services",
      template: "%s | MAIB Insurance Services",
    });
  });

  it("sets metadataBase to the production domain so relative OG/canonical URLs resolve", () => {
    expect(metadata.metadataBase?.toString()).toBe("https://maibinsuranceservices.com/");
  });

  it("sets Open Graph and Twitter card metadata for social previews", () => {
    expect(metadata.openGraph?.title).toBeTruthy();
    expect(metadata.twitter).toMatchObject({ card: "summary_large_image" });
  });
});
