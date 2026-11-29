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
        totalUniqueDevices: 4,
        sources: [
          {
            businessId: "direct",
            name: "Website (Direct)",
            count: 3,
            uniqueDevices: 2,
          },
          {
            businessId: "joes-auto-repair",
            name: "Joe's Auto Repair",
            count: 2,
            uniqueDevices: 2,
          },
        ],
      },
    ]);

    render(await AnalyticsPage());

    expect(screen.getByText("2026-11-25")).toBeInTheDocument();
    expect(screen.getByText("Website (Direct)")).toBeInTheDocument();
    expect(screen.getByText("Joe's Auto Repair")).toBeInTheDocument();
    expect(screen.getByText("Unique devices")).toBeInTheDocument();
    expect(screen.getByText("Total unique devices")).toBeInTheDocument();
    expect(screen.getByText("Page views")).toBeInTheDocument();
    expect(screen.getByText("Total page views")).toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();
    expect(screen.getByText("4")).toBeInTheDocument();
  });

  it("shows a message when there are no visits yet", async () => {
    fetchVisitSummaryMock.mockResolvedValueOnce([]);

    render(await AnalyticsPage());

    expect(screen.getByText(/no visits recorded yet/i)).toBeInTheDocument();
  });
});
