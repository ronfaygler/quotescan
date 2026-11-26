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
