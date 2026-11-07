import Link from "next/link";
import { notFound } from "next/navigation";
import { getBusinessName } from "@/lib/businesses";
import SurveyForm from "@/components/SurveyForm";

export default async function SurveyPage({
  params,
}: {
  params: Promise<{ businessId: string }>;
}) {
  const { businessId } = await params;
  const businessName = getBusinessName(businessId);

  if (!businessName) notFound();

  return (
    <div className="flex flex-1 flex-col items-center bg-gradient-to-b from-indigo-50 via-white to-white px-4 pb-8 pt-24 sm:pt-28">
      <div className="w-full max-w-lg">
        <Link
          href={`/survey/${businessId}`}
          className="mb-4 inline-block text-sm font-medium text-indigo-700 hover:text-indigo-900"
        >
          ← Back to Home
        </Link>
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
