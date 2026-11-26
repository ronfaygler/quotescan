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

  it("inserts a row with the business id and a timestamp", async () => {
    const { recordVisit } = await import("./visit-tracking");

    await recordVisit("joes-auto-repair");

    expect(prepareMock).toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO site_visits")
    );
    expect(bindMock).toHaveBeenCalledWith(
      expect.any(String),
      "joes-auto-repair"
    );
    expect(runMock).toHaveBeenCalledTimes(1);
  });

  it("does not throw when the database call fails", async () => {
    runMock.mockRejectedValueOnce(new Error("D1 unavailable"));
    const { recordVisit } = await import("./visit-tracking");

    await expect(recordVisit("direct")).resolves.toBeUndefined();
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
});
