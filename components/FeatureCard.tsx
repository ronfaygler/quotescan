import type { ReactNode } from "react";

export default function FeatureCard({
  icon,
  title,
  description,
}: {
  icon: ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-xl bg-white p-4 text-center shadow-md ring-1 ring-zinc-100 transition duration-200 hover:-translate-y-1 hover:shadow-lg hover:ring-indigo-200 sm:p-6">
      <div className="mb-3 flex justify-center text-indigo-600 sm:mb-4 [&_svg]:h-6 [&_svg]:w-6 sm:[&_svg]:h-8 sm:[&_svg]:w-8">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-zinc-900 sm:text-lg">{title}</h3>
      <p className="mt-1.5 text-xs text-zinc-500 sm:mt-2 sm:text-sm">{description}</p>
    </div>
  );
}
