import Link from "next/link";

export default function NavBar({ ctaHref }: { ctaHref: string }) {
  return (
    <nav className="fixed inset-x-0 top-0 z-30 flex h-16 items-center justify-end gap-8 border-b border-white/20 bg-gradient-to-r from-white/35 via-white/35 to-indigo-50/25 pl-36 pr-4 backdrop-blur-lg sm:h-20 sm:gap-10 sm:pl-44 sm:pr-10">
      <a
        href="#faq"
        className="text-sm font-semibold uppercase tracking-wide text-zinc-900 transition [text-shadow:0_1px_2px_rgba(255,255,255,0.5)] hover:text-indigo-700"
      >
        FAQ
      </a>
      <a
        href="#contact"
        className="text-sm font-semibold uppercase tracking-wide text-zinc-900 transition [text-shadow:0_1px_2px_rgba(255,255,255,0.5)] hover:text-indigo-700"
      >
        Contact
      </a>
      <Link
        href={ctaHref}
        className="rounded-full bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-indigo-700 hover:shadow-lg"
      >
        Get a Quote
      </Link>
    </nav>
  );
}
