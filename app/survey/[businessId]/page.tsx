import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getBusinessName } from "@/lib/businesses";
import { recordVisit } from "@/lib/visit-tracking";
import HomeContent from "@/components/HomeContent";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "Get Your Auto Insurance Quote",
    robots: { index: false, follow: false },
  };
}

export default async function BusinessLandingPage({
  params,
}: {
  params: Promise<{ businessId: string }>;
}) {
  const { businessId } = await params;
  const businessName = getBusinessName(businessId);

  if (!businessName) notFound();

  await recordVisit(businessId);

  return <HomeContent ctaHref={`/survey/${businessId}/quote`} />;
}
