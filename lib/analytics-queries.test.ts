import { afterEach, describe, expect, it, vi } from "vitest";

const { allMock, prepareMock } = vi.hoisted(() => {
  const allMock = vi.fn();
  const prepareMock = vi.fn(() => ({ all: allMock }));
  return { allMock, prepareMock };
});

vi.mock("cloudflare:workers", () => ({
  env: { DB: { prepare: prepareMock } },
}));

vi.mock("./businesses", () => ({
  getBusinessName: (slug: string) =>
    slug === "joes-auto-repair" ? "Joe's Auto Repair" : null,
}));

import { formatVisitSummary, fetchVisitSummary } from "./analytics-queries";

describe("formatVisitSummary", () => {
  it("groups rows by day, resolves business names, and totals each day", () => {
    const result = formatVisitSummary([
      { day: "2026-11-25", businessId: "direct", count: 3, uniqueDevices: 2 },
      {
        day: "2026-11-25",
        businessId: "joes-auto-repair",
        count: 2,
        uniqueDevices: 2,
      },
      { day: "2026-11-24", businessId: "direct", count: 1, uniqueDevices: 1 },
    ]);

    expect(result).toEqual([
      {
        day: "2026-11-25",
        total: 5,
        totalUniqueDevices: 4,
        sources: [
          {
            businessId: "direct",
            name: "direct",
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
      {
        day: "2026-11-24",
        total: 1,
        totalUniqueDevices: 1,
        sources: [
          { businessId: "direct", name: "direct", count: 1, uniqueDevices: 1 },
        ],
      },
    ]);
  });

  it("falls back to the raw slug when the business name is unknown", () => {
    const result = formatVisitSummary([
      { day: "2026-11-25", businessId: "unknown-slug", count: 1, uniqueDevices: 1 },
    ]);

    expect(result[0].sources[0]).toEqual({
      businessId: "unknown-slug",
      name: "unknown-slug",
      count: 1,
      uniqueDevices: 1,
    });
  });

  it("returns an empty array for no rows", () => {
    expect(formatVisitSummary([])).toEqual([]);
  });
});

describe("fetchVisitSummary", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("queries D1 and formats the results", async () => {
    allMock.mockResolvedValueOnce({
      results: [
        { day: "2026-11-25", businessId: "direct", count: 3, uniqueDevices: 2 },
      ],
    });

    const result = await fetchVisitSummary();

    expect(prepareMock).toHaveBeenCalledWith(expect.stringContaining("site_visits"));
    expect(prepareMock).toHaveBeenCalledWith(
      expect.stringContaining("COUNT(DISTINCT visitor_id)")
    );
    expect(result).toEqual([
      {
        day: "2026-11-25",
        total: 3,
        totalUniqueDevices: 2,
        sources: [
          {
            businessId: "direct",
            name: "direct",
            count: 3,
            uniqueDevices: 2,
          },
        ],
      },
    ]);
  });
});
