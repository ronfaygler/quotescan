import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

const REAL_BROWSER_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

const { recordVisitMock, headersMock } = vi.hoisted(() => ({
  recordVisitMock: vi.fn(),
  headersMock: vi.fn(
    async () =>
      new Headers({
        "user-agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      })
  ),
}));
vi.mock("@/lib/visit-tracking", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/visit-tracking")>()),
  recordVisit: recordVisitMock,
}));
vi.mock("next/headers", () => ({
  headers: headersMock,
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

    expect(recordVisitMock).toHaveBeenCalledWith("test-business", null);
  });

  it("passes the x-visitor-id header through to recordVisit", async () => {
    recordVisitMock.mockClear();
    headersMock.mockResolvedValueOnce(
      new Headers({
        "x-visitor-id": "visitor-abc",
        "user-agent": REAL_BROWSER_USER_AGENT,
      })
    );

    await BusinessLandingPage({
      params: Promise.resolve({ businessId: "test-business" }),
    });

    expect(recordVisitMock).toHaveBeenCalledWith("test-business", "visitor-abc");
  });

  it("calls notFound for an unknown business slug and does not record a visit", async () => {
    recordVisitMock.mockClear();
    await expect(
      BusinessLandingPage({ params: Promise.resolve({ businessId: "nope" }) })
    ).rejects.toThrow("NEXT_NOT_FOUND");
    expect(notFound).toHaveBeenCalled();
    expect(recordVisitMock).not.toHaveBeenCalled();
  });

  it("does not record a visit for a Next.js Link prefetch request", async () => {
    recordVisitMock.mockClear();
    headersMock.mockResolvedValueOnce(
      new Headers({ "next-router-prefetch": "1" })
    );

    await BusinessLandingPage({
      params: Promise.resolve({ businessId: "test-business" }),
    });

    expect(recordVisitMock).not.toHaveBeenCalled();
  });

  it("does not record a visit for a known crawler/bot User-Agent", async () => {
    recordVisitMock.mockClear();
    headersMock.mockResolvedValueOnce(
      new Headers({
        "user-agent":
          "Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)",
      })
    );

    await BusinessLandingPage({
      params: Promise.resolve({ businessId: "test-business" }),
    });

    expect(recordVisitMock).not.toHaveBeenCalled();
  });
});
