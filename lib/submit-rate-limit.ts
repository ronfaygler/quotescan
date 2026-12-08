import { checkRateLimit, type RateLimitStore } from "./rate-limit";

const LIMIT = 5;
const WINDOW_MS = 10 * 60 * 1000; // 10 minutes

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function createD1Store(db: any): RateLimitStore {
  return {
    async get(key) {
      const row = await db
        .prepare("SELECT count, window_start FROM rate_limits WHERE key = ?")
        .bind(key)
        .first();
      return row ? { count: row.count, windowStart: row.window_start } : null;
    },
    async set(key, entry) {
      await db
        .prepare(
          "INSERT INTO rate_limits (key, count, window_start) VALUES (?, ?, ?) " +
            "ON CONFLICT(key) DO UPDATE SET count = excluded.count, window_start = excluded.window_start"
        )
        .bind(key, entry.count, entry.windowStart)
        .run();
    },
  };
}

// D1 isn't available under plain `next dev`/Vitest (only inside the
// workerd runtime), so a storage error here is treated the same way
// lib/visit-tracking.ts treats one: log it and allow the request, rather
// than taking down lead submission because analytics/rate-limit storage
// is unreachable.
export async function checkSubmitRateLimit(key: string): Promise<boolean> {
  try {
    const { env } = await import("cloudflare:workers");
    const store = createD1Store(env.DB);
    return await checkRateLimit(store, key, Date.now(), {
      limit: LIMIT,
      windowMs: WINDOW_MS,
    });
  } catch (error) {
    console.error("Rate limit check failed; allowing request", error);
    return true;
  }
}
