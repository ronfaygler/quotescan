"use client";

import { useState } from "react";
import Link from "next/link";

const linkClassName =
  "text-sm font-semibold tracking-wide text-zinc-900 transition [text-shadow:0_1px_2px_rgba(255,255,255,0.5)] hover:text-indigo-700";

export default function NavBar({ ctaHref }: { ctaHref: string }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <nav className="fixed inset-x-0 top-0 z-30 flex h-16 items-center justify-end gap-8 border-b border-white/20 bg-gradient-to-r from-white/35 via-white/35 to-indigo-50/25 pl-36 pr-4 backdrop-blur-lg sm:h-20 sm:gap-10 sm:pl-44 sm:pr-10">
      <div
        data-testid="nav-links"
        className={`${open ? "flex" : "hidden"} absolute left-0 top-16 w-full flex-col items-center gap-4 border-b border-white/20 bg-white/90 p-4 backdrop-blur-lg sm:static sm:flex sm:w-auto sm:flex-row sm:items-center sm:gap-10 sm:border-none sm:bg-transparent sm:p-0 sm:backdrop-blur-none`}
      >
        <a href="#faq" className={`${linkClassName} uppercase`} onClick={close}>
          FAQ
        </a>
        <a href="#contact" className={linkClassName} onClick={close}>
          Contact
        </a>
        <Link
          href={ctaHref}
          className="rounded-full bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-indigo-700 hover:shadow-lg"
          onClick={close}
        >
          Get a quote
        </Link>
      </div>

      <button
        type="button"
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="z-10 flex h-9 w-9 items-center justify-center text-zinc-900 sm:hidden"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-6 w-6">
          <line x1="4" y1="7" x2="20" y2="7" />
          <line x1="4" y1="12" x2="20" y2="12" />
          <line x1="4" y1="17" x2="20" y2="17" />
        </svg>
      </button>
    </nav>
  );
}
