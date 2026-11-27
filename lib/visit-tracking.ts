// Next.js's <Link> prefetches routes as soon as they're in the viewport,
// which re-renders the target page's Server Component on the server (side
// effects included) without a real visitor behind it. Prefetch requests
// carry one of these headers depending on the prefetch strategy Next.js
// picks (whole-page vs. per-segment); skip tracking for either.
export function isPrefetchRequest(requestHeaders: Headers): boolean {
  return (
    requestHeaders.get("next-router-prefetch") === "1" ||
    requestHeaders.has("next-router-segment-prefetch")
  );
}

export async function recordVisit(businessId: string): Promise<void> {
  try {
    // Imported dynamically (not at module scope) because "cloudflare:workers"
    // only exists inside the workerd runtime; a static import here would
    // crash every page that imports this module under plain `next dev`/`next
    // build` or in Vitest.
    const { env } = await import("cloudflare:workers");
    await env.DB.prepare(
      "INSERT INTO site_visits (created_at, business_id) VALUES (?, ?)"
    )
      .bind(new Date().toISOString(), businessId)
      .run();
  } catch (error) {
    console.error("Failed to record site visit", error);
  }
}
