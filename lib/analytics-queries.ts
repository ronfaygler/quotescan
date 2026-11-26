import { getBusinessName } from "./businesses";

export interface VisitCountRow {
  day: string;
  businessId: string;
  count: number;
}

export interface DailyVisitSummary {
  day: string;
  total: number;
  sources: { businessId: string; name: string; count: number }[];
}

export function formatVisitSummary(rows: VisitCountRow[]): DailyVisitSummary[] {
  const byDay = new Map<string, DailyVisitSummary>();

  for (const row of rows) {
    let summary = byDay.get(row.day);
    if (!summary) {
      summary = { day: row.day, total: 0, sources: [] };
      byDay.set(row.day, summary);
    }
    summary.total += row.count;
    summary.sources.push({
      businessId: row.businessId,
      name: getBusinessName(row.businessId) ?? row.businessId,
      count: row.count,
    });
  }

  return [...byDay.values()].sort((a, b) => (a.day < b.day ? 1 : -1));
}

export async function fetchVisitSummary(): Promise<DailyVisitSummary[]> {
  // Imported dynamically, see lib/visit-tracking.ts for why.
  const { env } = await import("cloudflare:workers");
  const { results } = await env.DB.prepare(
    `SELECT date(created_at) AS day, business_id AS businessId, COUNT(*) AS count
     FROM site_visits
     GROUP BY day, business_id
     ORDER BY day DESC`
  ).all<VisitCountRow>();

  return formatVisitSummary(results);
}
