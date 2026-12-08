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

// "cloudflare:workers" isn't available under plain `next dev`/`next
// build`/Vitest (only inside the workerd runtime) — that's expected, not a
// real problem, so it's swallowed silently rather than logged, the same way
// lib/visit-tracking.ts treats it. A genuine D1 failure once we do have
// `env` (e.g. a real outage in production) still gets logged: allow the
// request either way, rather than taking down lead submission because
// rate-limit storage is unreachable.
export async function checkSubmitRateLimit(key: string): Promise<boolean> {
  let env;
  try {
    ({ env } = await import("cloudflare:workers"));
  } catch {
    return true;
  }

  try {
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
