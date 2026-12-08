// Next.js's <Link> prefetches routes as soon as they're in the viewport,
// which re-renders the target page's Server Component on the server (side
// effects included) without a real visitor behind it. Prefetch requests
// carry one of these headers depending on the prefetch strategy Next.js
// picks (whole-page vs. per-segment); skip tracking for either.
//
// Separately, the *browser itself* can speculatively load a page before the
// visitor actually lands on it: Chrome's Speculation Rules API (prefetch and
// prerender) and Firefox's `<link rel="prefetch">` both mark these requests
// with a `Sec-Purpose`/`Purpose: prefetch` header. Without this check, every
// such speculative load renders the Server Component - and records a visit -
// for a page the visitor may never actually view, inflating counts with no
// corresponding real entrance.
export function isPrefetchRequest(requestHeaders: Headers): boolean {
  return (
    requestHeaders.get("next-router-prefetch") === "1" ||
    requestHeaders.has("next-router-segment-prefetch") ||
    (requestHeaders.get("sec-purpose") ?? "").startsWith("prefetch") ||
    requestHeaders.get("purpose") === "prefetch"
  );
}

// Search-engine crawlers, backlink/SEO bots, uptime/monitoring services, and
// scripted HTTP clients don't persist cookies across requests the way a real
// browser does, so the middleware mints a brand-new visitor_id for nearly
// every hit. Left unfiltered, this traffic inflates both page views and
// "unique devices" far beyond actual visitors - this is what was producing
// ~50-150 recorded visits/day on days with little or no real traffic.
const BOT_USER_AGENT_PATTERN =
  /bot|crawl|spider|slurp|monitor|uptime|pingdom|facebookexternalhit|python-requests|curl\/|wget|go-http-client|headlesschrome|phantomjs|libwww-perl/i;

export function isBotRequest(requestHeaders: Headers): boolean {
  const userAgent = requestHeaders.get("user-agent");
  return !userAgent || BOT_USER_AGENT_PATTERN.test(userAgent);
}

export async function recordVisit(
  businessId: string,
  visitorId: string | null
): Promise<void> {
  // Imported dynamically (not at module scope) because "cloudflare:workers"
  // only exists inside the workerd runtime; a static import here would
  // crash every page that imports this module under plain `next dev`/`next
  // build` or in Vitest. That failure is expected there (not a real
  // problem), so it's swallowed silently instead of logged — logging it
  // made Next.js's dev overlay show a scary-looking error on every page
  // load even though the request itself still succeeded.
  let env;
  try {
    ({ env } = await import("cloudflare:workers"));
  } catch {
    return;
  }

  try {
    await env.DB.prepare(
      "INSERT INTO site_visits (created_at, business_id, visitor_id) VALUES (?, ?, ?)"
    )
      .bind(new Date().toISOString(), businessId, visitorId)
      .run();
  } catch (error) {
    console.error("Failed to record site visit", error);
  }
}
