import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getBusinessName } from "@/lib/businesses";
import SurveyForm from "@/components/SurveyForm";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "Your Quote",
    robots: { index: false, follow: false },
  };
}

export default async function SurveyPage({
  params,
}: {
  params: Promise<{ businessId: string }>;
}) {
  const { businessId } = await params;
  const businessName = getBusinessName(businessId);

  if (!businessName) notFound();

  return (
    <div className="flex flex-1 flex-col items-center bg-gradient-to-b from-indigo-50 via-white to-white px-4 pb-8 pt-24 sm:pt-32">
      <div className="w-full max-w-lg">
        <div className="rounded-xl bg-white shadow-md ring-1 ring-zinc-100">
          <div className="h-1.5 rounded-t-xl bg-indigo-600" />
          <div className="p-6">
            <h1 className="mb-6 text-lg font-semibold text-zinc-900">
              Get your auto insurance quote
            </h1>
            <SurveyForm businessId={businessId} />
          </div>
        </div>
      </div>
    </div>
  );
}
