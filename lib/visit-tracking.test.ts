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

  it("does not log an error when cloudflare:workers itself isn't available (plain `next dev`/`next build`/Vitest)", async () => {
    vi.resetModules();
    vi.doMock("cloudflare:workers", () => {
      throw new Error("Cannot find module 'cloudflare:workers'");
    });
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    try {
      const { recordVisit } = await import("./visit-tracking");

      await expect(recordVisit("direct", null)).resolves.toBeUndefined();
      expect(consoleErrorSpy).not.toHaveBeenCalled();
    } finally {
      vi.doUnmock("cloudflare:workers");
      vi.resetModules();
      consoleErrorSpy.mockRestore();
    }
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

describe("isBotRequest", () => {
  it("is false for a real browser's User-Agent", async () => {
    const { isBotRequest } = await import("./visit-tracking");

    expect(
      isBotRequest(
        new Headers({
          "user-agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        })
      )
    ).toBe(false);
  });

  it("is true when there is no User-Agent header at all", async () => {
    const { isBotRequest } = await import("./visit-tracking");

    expect(isBotRequest(new Headers())).toBe(true);
  });

  it.each([
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
    "Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)",
    "Mozilla/5.0 (compatible; SemrushBot/7~bl; +http://www.semrush.com/bot.html)",
    "Mozilla/5.0 (compatible; MJ12bot/v1.4.8; http://mj12bot.com/)",
    "Mozilla/5.0 (compatible; DotBot/1.2; +https://opensiteexplorer.org/dotbot)",
    "Mozilla/5.0+(compatible; UptimeRobot/2.0; http://www.uptimerobot.com/)",
    "Pingdom.com_bot_version_1.4_(http://www.pingdom.com)",
    "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
    "python-requests/2.31.0",
    "curl/8.4.0",
    "Go-http-client/1.1",
  ])("is true for a known bot/crawler/monitor User-Agent: %s", async (ua) => {
    const { isBotRequest } = await import("./visit-tracking");

    expect(isBotRequest(new Headers({ "user-agent": ua }))).toBe(true);
  });
});
