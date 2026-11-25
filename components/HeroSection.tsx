import Image from "next/image";
import Link from "next/link";

export default function HeroSection({
  headline,
  subheadline,
  ctaLabel,
  ctaHref,
  trustPoints,
}: {
  headline: string;
  subheadline: string;
  ctaLabel: string;
  ctaHref: string;
  trustPoints: string[];
}) {
  return (
    <section
      data-testid="hero-section"
      className="relative flex min-h-[85svh] flex-col items-center justify-center overflow-hidden px-4 pb-[10svh] pt-16 text-center sm:min-h-svh sm:pb-[22svh] sm:pt-20"
    >
      <Image
        src="/background.jpg"
        alt=""
        fill
        priority
        sizes="100vw"
        className="object-cover object-[75%_center] sm:object-center"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-indigo-950/80 via-indigo-950/60 to-indigo-950/80" />

      <div className="relative mx-auto w-full max-w-2xl">
        <h1 className="text-3xl font-bold leading-tight tracking-wide text-white sm:text-5xl">
          {headline}
        </h1>
        <p className="mt-3 text-base text-indigo-50 sm:mt-4 sm:text-lg">{subheadline}</p>
        <Link
          href={ctaHref}
          className="mt-8 inline-block rounded-full bg-white px-8 py-3 text-base font-bold text-indigo-700 shadow-xl transition hover:-translate-y-0.5 hover:bg-indigo-50 hover:shadow-2xl sm:mt-12 sm:px-10 sm:py-4 sm:text-lg"
        >
          {ctaLabel}
        </Link>
        <div className="mt-5 flex flex-nowrap items-center justify-center gap-2 sm:mt-6 sm:flex-wrap sm:gap-3">
          {trustPoints.map((point) => (
            <span
              key={point}
              className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white shadow-sm ring-1 ring-white/30 backdrop-blur-sm sm:px-4 sm:py-1.5 sm:text-sm"
            >
              {point}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
