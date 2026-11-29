import { Fragment } from "react";
import type { Metadata } from "next";
import {
  fetchVisitSummary,
  type DailyVisitSummary,
} from "@/lib/analytics-queries";

export const metadata: Metadata = {
  title: "Site Analytics",
  robots: { index: false, follow: false },
};

function VisitTable({
  summary,
  metricLabel,
  totalLabel,
  metric,
  total,
}: {
  summary: DailyVisitSummary[];
  metricLabel: string;
  totalLabel: string;
  metric: (source: DailyVisitSummary["sources"][number]) => number;
  total: (day: DailyVisitSummary) => number;
}) {
  return (
    // table-fixed with matching Date/Referral widths on both tables keeps
    // their row heights in sync side by side - otherwise each table would
    // size those columns off its own (differently worded) header text.
    <table className="w-full table-fixed text-left text-sm">
      <thead>
        <tr className="border-b font-semibold">
          <th className="w-28 py-2 pr-6">Date</th>
          <th className="w-40 py-2 pr-6">Referral</th>
          <th className="py-2 pr-6">{metricLabel}</th>
          <th className="py-2">{totalLabel}</th>
        </tr>
      </thead>
      <tbody>
        {summary.map((day) => (
          <Fragment key={day.day}>
            {day.sources.map((source, index) => (
              <tr key={`${day.day}-${source.businessId}`} className="border-b">
                <td className="py-1 pr-6">{index === 0 ? day.day : ""}</td>
                <td className="py-1 pr-6">{source.name}</td>
                <td className="py-1 pr-6">{metric(source)}</td>
                <td className="py-1">{index === 0 ? total(day) : ""}</td>
              </tr>
            ))}
          </Fragment>
        ))}
      </tbody>
    </table>
  );
}

export default async function AnalyticsPage() {
  const summary = await fetchVisitSummary();

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-2xl font-bold">Site Entrances</h1>

      {summary.length === 0 ? (
        <p className="mt-6 text-gray-600">No visits recorded yet.</p>
      ) : (
        <div className="mt-6 flex flex-wrap gap-8">
          <div className="min-w-[280px] flex-1">
            <VisitTable
              summary={summary}
              metricLabel="Unique devices"
              totalLabel="Total unique devices"
              metric={(source) => source.uniqueDevices}
              total={(day) => day.totalUniqueDevices}
            />
          </div>
          <div className="min-w-[280px] flex-1">
            <VisitTable
              summary={summary}
              metricLabel="Page views"
              totalLabel="Total page views"
              metric={(source) => source.count}
              total={(day) => day.total}
            />
          </div>
        </div>
      )}
    </main>
  );
}
