import { describe, expect, it } from "vitest";
import { checkRateLimit, type RateLimitEntry, type RateLimitStore } from "./rate-limit";

class InMemoryStore implements RateLimitStore {
  private entries = new Map<string, RateLimitEntry>();

  get(key: string): RateLimitEntry | null {
    return this.entries.get(key) ?? null;
  }

  set(key: string, entry: RateLimitEntry): void {
    this.entries.set(key, entry);
  }
}

const OPTIONS = { limit: 3, windowMs: 1000 };

describe("checkRateLimit", () => {
  it("allows requests up to the limit within the window", async () => {
    const store = new InMemoryStore();

    expect(await checkRateLimit(store, "ip-1", 0, OPTIONS)).toBe(true);
    expect(await checkRateLimit(store, "ip-1", 100, OPTIONS)).toBe(true);
    expect(await checkRateLimit(store, "ip-1", 200, OPTIONS)).toBe(true);
  });

  it("rejects the request after the limit is exceeded within the window", async () => {
    const store = new InMemoryStore();
    await checkRateLimit(store, "ip-1", 0, OPTIONS);
    await checkRateLimit(store, "ip-1", 100, OPTIONS);
    await checkRateLimit(store, "ip-1", 200, OPTIONS);

    expect(await checkRateLimit(store, "ip-1", 300, OPTIONS)).toBe(false);
  });

  it("allows requests again once the window has elapsed", async () => {
    const store = new InMemoryStore();
    await checkRateLimit(store, "ip-1", 0, OPTIONS);
    await checkRateLimit(store, "ip-1", 100, OPTIONS);
    await checkRateLimit(store, "ip-1", 200, OPTIONS);
    expect(await checkRateLimit(store, "ip-1", 300, OPTIONS)).toBe(false);

    expect(await checkRateLimit(store, "ip-1", 1001, OPTIONS)).toBe(true);
  });

  it("tracks separate keys independently", async () => {
    const store = new InMemoryStore();
    await checkRateLimit(store, "ip-1", 0, OPTIONS);
    await checkRateLimit(store, "ip-1", 0, OPTIONS);
    await checkRateLimit(store, "ip-1", 0, OPTIONS);
    expect(await checkRateLimit(store, "ip-1", 0, OPTIONS)).toBe(false);

    expect(await checkRateLimit(store, "ip-2", 0, OPTIONS)).toBe(true);
  });
});
