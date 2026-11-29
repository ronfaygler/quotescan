import { getBusinessName } from "./businesses";

export interface VisitCountRow {
  day: string;
  businessId: string;
  count: number;
  uniqueDevices: number;
}

export interface DailyVisitSummary {
  day: string;
  total: number;
  totalUniqueDevices: number;
  sources: {
    businessId: string;
    name: string;
    count: number;
    uniqueDevices: number;
  }[];
}

export function formatVisitSummary(rows: VisitCountRow[]): DailyVisitSummary[] {
  const byDay = new Map<string, DailyVisitSummary>();

  for (const row of rows) {
    let summary = byDay.get(row.day);
    if (!summary) {
      summary = { day: row.day, total: 0, totalUniqueDevices: 0, sources: [] };
      byDay.set(row.day, summary);
    }
    summary.total += row.count;
    // A device visiting more than one referral source on the same day is
    // counted once per source here, so this sum can overcount true daily
    // distinct devices across sources - getting an exact cross-source figure
    // would need a second, ungrouped COUNT(DISTINCT visitor_id) query.
    summary.totalUniqueDevices += row.uniqueDevices;
    summary.sources.push({
      businessId: row.businessId,
      name: getBusinessName(row.businessId) ?? row.businessId,
      count: row.count,
      uniqueDevices: row.uniqueDevices,
    });
  }

  return [...byDay.values()].sort((a, b) => (a.day < b.day ? 1 : -1));
}

export async function fetchVisitSummary(): Promise<DailyVisitSummary[]> {
  // Imported dynamically, see lib/visit-tracking.ts for why.
  const { env } = await import("cloudflare:workers");
  const { results } = await env.DB.prepare(
    `SELECT date(created_at) AS day, business_id AS businessId,
            COUNT(*) AS count,
            COUNT(DISTINCT visitor_id) AS uniqueDevices
     FROM site_visits
     GROUP BY day, business_id
     ORDER BY day DESC`
  ).all<VisitCountRow>();

  return formatVisitSummary(results);
}
