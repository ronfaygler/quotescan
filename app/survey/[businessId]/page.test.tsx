import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

const { recordVisitMock } = vi.hoisted(() => ({ recordVisitMock: vi.fn() }));
vi.mock("@/lib/visit-tracking", () => ({
  recordVisit: recordVisitMock,
}));

import BusinessLandingPage, { generateMetadata } from "./page";
import { notFound } from "next/navigation";

describe("BusinessLandingPage metadata", () => {
  it("keeps per-partner landing pages out of search results", async () => {
    const metadata = await generateMetadata();

    expect(metadata.robots).toEqual({ index: false, follow: false });
  });
});

describe("BusinessLandingPage", () => {
  it("renders the marketing page for a known slug without a visible referral line", async () => {
    const jsx = await BusinessLandingPage({
      params: Promise.resolve({ businessId: "test-business" }),
    });
    render(jsx);

    expect(screen.queryByText(/referred by/i)).not.toBeInTheDocument();

    const ctaLinks = screen.getAllByRole("link", { name: /start.*quote/i });
    expect(ctaLinks.length).toBeGreaterThanOrEqual(2);
    for (const link of ctaLinks) {
      expect(link).toHaveAttribute("href", "/survey/test-business/quote");
    }
  });

  it("records a visit for a known business slug", async () => {
    recordVisitMock.mockClear();
    await BusinessLandingPage({
      params: Promise.resolve({ businessId: "test-business" }),
    });

    expect(recordVisitMock).toHaveBeenCalledWith("test-business");
  });

  it("calls notFound for an unknown business slug and does not record a visit", async () => {
    recordVisitMock.mockClear();
    await expect(
      BusinessLandingPage({ params: Promise.resolve({ businessId: "nope" }) })
    ).rejects.toThrow("NEXT_NOT_FOUND");
    expect(notFound).toHaveBeenCalled();
    expect(recordVisitMock).not.toHaveBeenCalled();
  });
});
