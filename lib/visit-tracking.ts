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

export async function recordVisit(
  businessId: string,
  visitorId: string | null
): Promise<void> {
  try {
    // Imported dynamically (not at module scope) because "cloudflare:workers"
    // only exists inside the workerd runtime; a static import here would
    // crash every page that imports this module under plain `next dev`/`next
    // build` or in Vitest.
    const { env } = await import("cloudflare:workers");
    await env.DB.prepare(
      "INSERT INTO site_visits (created_at, business_id, visitor_id) VALUES (?, ?, ?)"
    )
      .bind(new Date().toISOString(), businessId, visitorId)
      .run();
  } catch (error) {
    console.error("Failed to record site visit", error);
  }
}
