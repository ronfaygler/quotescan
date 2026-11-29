import { afterEach, describe, expect, it, vi } from "vitest";

const runMock = vi.fn();
const bindMock = vi.fn(() => ({ run: runMock }));
const prepareMock = vi.fn(() => ({ bind: bindMock }));

vi.mock("cloudflare:workers", () => ({
  env: { DB: { prepare: prepareMock } },
}));

describe("recordVisit", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("inserts a row with the business id, visitor id, and a timestamp", async () => {
    const { recordVisit } = await import("./visit-tracking");

    await recordVisit("joes-auto-repair", "visitor-123");

    expect(prepareMock).toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO site_visits")
    );
    expect(bindMock).toHaveBeenCalledWith(
      expect.any(String),
      "joes-auto-repair",
      "visitor-123"
    );
    expect(runMock).toHaveBeenCalledTimes(1);
  });

  it("stores a null visitor id when none is available", async () => {
    const { recordVisit } = await import("./visit-tracking");

    await recordVisit("direct", null);

    expect(bindMock).toHaveBeenCalledWith(expect.any(String), "direct", null);
  });

  it("does not throw when the database call fails", async () => {
    runMock.mockRejectedValueOnce(new Error("D1 unavailable"));
    const { recordVisit } = await import("./visit-tracking");

    await expect(recordVisit("direct", null)).resolves.toBeUndefined();
  });
});

describe("isPrefetchRequest", () => {
  it("is true when Next.js's Link-prefetch header is set", async () => {
    const { isPrefetchRequest } = await import("./visit-tracking");

    expect(
      isPrefetchRequest(new Headers({ "next-router-prefetch": "1" }))
    ).toBe(true);
  });

  it("is false for a real navigation", async () => {
    const { isPrefetchRequest } = await import("./visit-tracking");

    expect(isPrefetchRequest(new Headers())).toBe(false);
  });

  it("is true for Next.js's segment-prefetch header (used by in-viewport Link prefetching)", async () => {
    const { isPrefetchRequest } = await import("./visit-tracking");

    expect(
      isPrefetchRequest(new Headers({ "next-router-segment-prefetch": "/" }))
    ).toBe(true);
  });

  it("is true for Chrome's Speculation Rules prefetch header", async () => {
    const { isPrefetchRequest } = await import("./visit-tracking");

    expect(
      isPrefetchRequest(new Headers({ "sec-purpose": "prefetch" }))
    ).toBe(true);
  });

  it("is true for Chrome's Speculation Rules prerender header", async () => {
    const { isPrefetchRequest } = await import("./visit-tracking");

    expect(
      isPrefetchRequest(new Headers({ "sec-purpose": "prefetch;prerender" }))
    ).toBe(true);
  });

  it("is true for the legacy Purpose: prefetch header (Firefox link prefetching)", async () => {
    const { isPrefetchRequest } = await import("./visit-tracking");

    expect(isPrefetchRequest(new Headers({ purpose: "prefetch" }))).toBe(
      true
    );
  });
});
