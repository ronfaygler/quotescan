import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { verifyTurnstileToken } from "./turnstile";

describe("verifyTurnstileToken", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns true when Cloudflare reports success", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ success: true }),
    });

    const result = await verifyTurnstileToken("good-token", "secret");

    expect(result).toBe(true);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://challenges.cloudflare.com/turnstile/v0/siteverify");
    expect(init.method).toBe("POST");
    const body = new URLSearchParams(init.body);
    expect(body.get("secret")).toBe("secret");
    expect(body.get("response")).toBe("good-token");
  });

  it("returns false when Cloudflare reports failure", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ success: false, "error-codes": ["invalid-input-response"] }),
    });

    const result = await verifyTurnstileToken("bad-token", "secret");

    expect(result).toBe(false);
  });

  it("returns false when the siteverify request itself fails", async () => {
    fetchMock.mockRejectedValue(new Error("network error"));

    const result = await verifyTurnstileToken("some-token", "secret");

    expect(result).toBe(false);
  });

  it("returns false when the response is not ok", async () => {
    fetchMock.mockResolvedValue({ ok: false, json: async () => ({}) });

    const result = await verifyTurnstileToken("some-token", "secret");

    expect(result).toBe(false);
  });
});
