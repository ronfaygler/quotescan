import { Fragment } from "react";
import type { Metadata } from "next";
import { fetchVisitSummary } from "@/lib/analytics-queries";

export const metadata: Metadata = {
  title: "Site Analytics",
  robots: { index: false, follow: false },
};

export default async function AnalyticsPage() {
  const summary = await fetchVisitSummary();

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-2xl font-bold">Site Entrances</h1>

      {summary.length === 0 ? (
        <p className="mt-6 text-gray-600">No visits recorded yet.</p>
      ) : (
        <table className="mt-6 w-full text-left text-sm">
          <thead>
            <tr className="border-b font-semibold">
              <th className="py-2 pr-6">Date</th>
              <th className="py-2 pr-6">Referral</th>
              <th className="py-2 pr-6">Unique devices</th>
              <th className="py-2 pr-6">Total unique devices</th>
              <th className="py-2 pr-6">Page views</th>
              <th className="py-2">Total page views</th>
            </tr>
          </thead>
          <tbody>
            {summary.map((day) => (
              <Fragment key={day.day}>
                {day.sources.map((source, index) => (
                  <tr key={`${day.day}-${source.businessId}`} className="border-b">
                    <td className="py-1 pr-6">{index === 0 ? day.day : ""}</td>
                    <td className="py-1 pr-6">{source.name}</td>
                    <td className="py-1 pr-6">{source.uniqueDevices}</td>
                    <td className="py-1 pr-6">
                      {index === 0 ? day.totalUniqueDevices : ""}
                    </td>
                    <td className="py-1 pr-6">{source.count}</td>
                    <td className="py-1">{index === 0 ? day.total : ""}</td>
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
