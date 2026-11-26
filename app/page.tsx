import type { Metadata } from "next";
import HomeContent from "@/components/HomeContent";
import { buildInsuranceAgencySchema } from "@/lib/structured-data";
import { recordVisit } from "@/lib/visit-tracking";

export const metadata: Metadata = {
  title: "California Auto Insurance Quotes | MAIB Insurance Services",
  description:
    "Get a fast auto insurance quote in California. We help all drivers statewide, including high-risk and new/first-time drivers. CA License #0660396.",
  alternates: { canonical: "/" },
};

export default async function Home() {
  await recordVisit("direct");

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
