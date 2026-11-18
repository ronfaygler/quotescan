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
    <div className="rounded-xl bg-white p-6 text-center shadow-md ring-1 ring-zinc-100 transition duration-200 hover:-translate-y-1 hover:shadow-lg hover:ring-indigo-200">
      <div className="mb-4 flex justify-center text-indigo-600">{icon}</div>
      <h3 className="text-lg font-semibold text-zinc-900">{title}</h3>
      <p className="mt-2 text-sm text-zinc-500">{description}</p>
    </div>
  );
}
