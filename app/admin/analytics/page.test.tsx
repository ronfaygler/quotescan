import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

const { fetchVisitSummaryMock } = vi.hoisted(() => ({
  fetchVisitSummaryMock: vi.fn(),
}));
vi.mock("@/lib/analytics-queries", () => ({
  fetchVisitSummary: fetchVisitSummaryMock,
}));

import AnalyticsPage from "./page";

describe("AnalyticsPage", () => {
  it("renders a table of visits grouped by day and company", async () => {
    fetchVisitSummaryMock.mockResolvedValueOnce([
      {
        day: "2026-11-25",
        total: 5,
        sources: [
          { businessId: "direct", name: "Website (Direct)", count: 3 },
          { businessId: "joes-auto-repair", name: "Joe's Auto Repair", count: 2 },
        ],
      },
    ]);

    render(await AnalyticsPage());

    expect(screen.getByText("2026-11-25")).toBeInTheDocument();
    expect(screen.getByText("Website (Direct)")).toBeInTheDocument();
    expect(screen.getByText("Joe's Auto Repair")).toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();
  });

  it("shows a message when there are no visits yet", async () => {
    fetchVisitSummaryMock.mockResolvedValueOnce([]);

    render(await AnalyticsPage());

    expect(screen.getByText(/no visits recorded yet/i)).toBeInTheDocument();
  });
});
