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
    <div className="flex flex-1 flex-col items-center bg-zinc-50 px-4 py-8">
      <div className="w-full max-w-lg">
        <p className="mb-6 text-center text-sm text-zinc-500">
          Referred by <span className="font-medium text-zinc-700">{businessName}</span>
        </p>
        <div className="rounded-xl bg-white p-6 shadow-sm">
          <h1 className="mb-6 text-lg font-semibold text-zinc-900">
            Get your auto insurance quote
          </h1>
          <SurveyForm businessId={businessId} />
        </div>
      </div>
    </div>
  );
}
