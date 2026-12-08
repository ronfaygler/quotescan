import { afterEach, describe, expect, it, vi } from "vitest";

const firstMock = vi.fn();
const runMock = vi.fn();
const bindMock = vi.fn(() => ({ first: firstMock, run: runMock }));
const prepareMock = vi.fn(() => ({ bind: bindMock }));

vi.mock("cloudflare:workers", () => ({
  env: { DB: { prepare: prepareMock } },
}));

describe("checkSubmitRateLimit", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("allows the request when no prior entry exists for the key", async () => {
    firstMock.mockResolvedValueOnce(null);
    const { checkSubmitRateLimit } = await import("./submit-rate-limit");

    await expect(checkSubmitRateLimit("1.2.3.4")).resolves.toBe(true);
    expect(runMock).toHaveBeenCalledTimes(1);
  });

  it("blocks the request once the stored count has reached the limit within the window", async () => {
    firstMock.mockResolvedValueOnce({ count: 5, window_start: Date.now() });
    const { checkSubmitRateLimit } = await import("./submit-rate-limit");

    await expect(checkSubmitRateLimit("1.2.3.4")).resolves.toBe(false);
  });

  it("allows the request and logs when the D1 query itself fails", async () => {
    firstMock.mockRejectedValueOnce(new Error("D1 unavailable"));
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { checkSubmitRateLimit } = await import("./submit-rate-limit");

    await expect(checkSubmitRateLimit("1.2.3.4")).resolves.toBe(true);
    expect(consoleErrorSpy).toHaveBeenCalled();

    consoleErrorSpy.mockRestore();
  });

  it("allows the request without logging when cloudflare:workers itself isn't available (plain `next dev`/`next build`/Vitest)", async () => {
    vi.resetModules();
    vi.doMock("cloudflare:workers", () => {
      throw new Error("Cannot find module 'cloudflare:workers'");
    });
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    try {
      const { checkSubmitRateLimit } = await import("./submit-rate-limit");

      await expect(checkSubmitRateLimit("1.2.3.4")).resolves.toBe(true);
      expect(consoleErrorSpy).not.toHaveBeenCalled();
    } finally {
      vi.doUnmock("cloudflare:workers");
      vi.resetModules();
      consoleErrorSpy.mockRestore();
    }
  });
});
