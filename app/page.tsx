import type { Metadata } from "next";
import { headers } from "next/headers";
import HomeContent from "@/components/HomeContent";
import { buildInsuranceAgencySchema } from "@/lib/structured-data";
import { isBotRequest, isPrefetchRequest, recordVisit } from "@/lib/visit-tracking";

export const metadata: Metadata = {
  title: "California Auto Insurance Quotes | MAIB Insurance Services",
  description:
    "Get a fast auto insurance quote in California. We help all drivers statewide, including high-risk and new/first-time drivers. CA License #0660396.",
  alternates: { canonical: "/" },
};

export default async function Home() {
  const requestHeaders = await headers();
  if (!isPrefetchRequest(requestHeaders) && !isBotRequest(requestHeaders)) {
    await recordVisit("direct", requestHeaders.get("x-visitor-id"));
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(buildInsuranceAgencySchema()),
        }}
      />
      <HomeContent ctaHref="/survey/direct/quote" />
    </>
  );
}
