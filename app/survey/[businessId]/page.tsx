import { notFound } from "next/navigation";
import { getBusinessName } from "@/lib/businesses";
import HomeContent from "@/components/HomeContent";

export default async function BusinessLandingPage({
  params,
}: {
  params: Promise<{ businessId: string }>;
}) {
  const { businessId } = await params;
  const businessName = getBusinessName(businessId);

  if (!businessName) notFound();

  return <HomeContent ctaHref={`/survey/${businessId}/quote`} />;
}
