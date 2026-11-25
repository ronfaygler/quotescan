import Link from "next/link";

import HeroSection from "./HeroSection";
import FeatureCard from "./FeatureCard";
import FaqSection from "./FaqSection";
import ContactSection from "./ContactSection";
import NavBar from "./NavBar";
import { ShieldCheckIcon, BoltIcon, SteeringWheelIcon, MapPinIcon } from "./icons";
import { COMPANY_LICENSE_NUMBER } from "@/lib/company-contact";

const FEATURES = [
  {
    icon: <ShieldCheckIcon />,
    title: "Great Rates",
    description: "Coverage built to fit your budget and driving history.",
  },
  {
    icon: <BoltIcon />,
    title: "Fast & Easy",
    description:
      "Submitting your request takes just minutes — our team makes the rest simple and reliable.",
  },
  {
    icon: <SteeringWheelIcon />,
    title: "High-Risk & New Drivers",
    description:
      "We specialize in coverage for high-risk and first-time drivers other insurers turn away.",
  },
  {
    icon: <MapPinIcon />,
    title: "All of California",
    description: "Full coverage, every county, every driver.",
  },
];

export default function HomeContent({ ctaHref }: { ctaHref: string }) {
  return (
    <div className="flex flex-1 flex-col">
      <NavBar ctaHref={ctaHref} />
      <HeroSection
        headline="Car Insurance Across California"
        subheadline="Great coverage. Great price. Great service."
        ctaLabel="Start My Free Quote"
        ctaHref={ctaHref}
        trustPoints={["Licensed Across California", "High-Risk & New Drivers Welcome"]}
      />

      <section className="bg-white px-4 py-10 sm:py-16">
        <div className="mx-auto grid max-w-5xl grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
          {FEATURES.map((feature) => (
            <FeatureCard
              key={feature.title}
              icon={feature.icon}
              title={feature.title}
              description={feature.description}
            />
          ))}
        </div>
      </section>

      <FaqSection />

      <ContactSection />

      <section className="bg-indigo-700 px-4 py-8 text-center sm:py-10">
        <Link
          href={ctaHref}
          className="inline-block rounded-full bg-white px-6 py-3 text-base font-bold text-indigo-700 shadow-lg transition hover:-translate-y-0.5 hover:bg-indigo-50 hover:shadow-xl sm:px-8 sm:py-4 sm:text-lg"
        >
          Start My Free Quote
        </Link>
      </section>

      <footer className="bg-zinc-900 px-4 py-6 text-center text-sm text-zinc-400">
        <p>Serving drivers across California.</p>
        <p className="mt-1">California Insurance License #{COMPANY_LICENSE_NUMBER}</p>
      </footer>
    </div>
  );
}
