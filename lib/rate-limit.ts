export interface RateLimitEntry {
  count: number;
  windowStart: number;
}

export interface RateLimitStore {
  get(key: string): Promise<RateLimitEntry | null> | RateLimitEntry | null;
  set(key: string, entry: RateLimitEntry): Promise<void> | void;
}

export interface RateLimitOptions {
  limit: number;
  windowMs: number;
}

// Fixed-window counter: `now` is a parameter (not read from Date.now()
// internally) so callers can test window rollover deterministically.
export async function checkRateLimit(
  store: RateLimitStore,
  key: string,
  now: number,
  { limit, windowMs }: RateLimitOptions
): Promise<boolean> {
  const existing = await store.get(key);

  if (!existing || now - existing.windowStart >= windowMs) {
    await store.set(key, { count: 1, windowStart: now });
    return true;
  }

  if (existing.count >= limit) {
    return false;
  }

  await store.set(key, { count: existing.count + 1, windowStart: existing.windowStart });
  return true;
}
