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

    // Both tables repeat the date/referral columns, so each appears twice.
    expect(screen.getAllByText("2026-11-25")).toHaveLength(2);
    expect(screen.getAllByText("Website (Direct)")).toHaveLength(2);
    expect(screen.getAllByText("Joe's Auto Repair")).toHaveLength(2);
    expect(screen.getByText("Unique devices")).toBeInTheDocument();
    expect(screen.getByText("Total unique devices")).toBeInTheDocument();
    expect(screen.getByText("Page views")).toBeInTheDocument();
    expect(screen.getByText("Total page views")).toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();
    expect(screen.getByText("4")).toBeInTheDocument();
  });

  it("renders the unique-devices and page-views tables as separate tables", async () => {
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
        ],
      },
    ]);

    render(await AnalyticsPage());

    const tables = screen.getAllByRole("table");
    expect(tables).toHaveLength(2);
    expect(tables[0]).toHaveTextContent("Unique devices");
    expect(tables[0]).not.toHaveTextContent("Page views");
    expect(tables[1]).toHaveTextContent("Page views");
    expect(tables[1]).not.toHaveTextContent("Unique devices");
  });

  it("shows a message when there are no visits yet", async () => {
    fetchVisitSummaryMock.mockResolvedValueOnce([]);

    render(await AnalyticsPage());

    expect(screen.getByText(/no visits recorded yet/i)).toBeInTheDocument();
  });
});
