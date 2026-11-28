"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { getBusinessName } from "@/lib/businesses";

// Visitors who came in through a partner's QR code go back to that partner's
// landing page, so the referral isn't lost.
function homeHref(pathname: string): string {
  const slug = pathname.match(/^\/survey\/([^/]+)/)?.[1];
  return slug && getBusinessName(slug) ? `/survey/${slug}` : "/";
}

// The root page and every business landing page (joes-auto-repair, direct,
// ...) show the same home content for that visitor, so the logo should
// freeze there too — only a sub-page like the quote form scrolls it away.
function isHomeLikePage(pathname: string): boolean {
  if (pathname === "/") return true;
  const slug = pathname.match(/^\/survey\/([^/]+)$/)?.[1];
  return Boolean(slug && getBusinessName(slug));
}

const circleClassName =
  "left-4 top-3 z-40 block h-10 w-28 cursor-pointer transition active:scale-95 sm:left-6 sm:top-4 sm:h-12 sm:w-32";

const logoImage = (
  <Image
    src="/logo.jpg"
    alt="Home"
    fill
    sizes="96px"
    className="object-contain object-center"
    // The production image loader sets object-fit:cover inline by default;
    // an inline style is the only thing that reliably beats that.
    style={{ objectFit: "contain", objectPosition: "center" }}
    priority
  />
);

export default function SiteLogo() {
  const pathname = usePathname();

  // Admin pages aren't part of the public marketing funnel, so there's no
  // "back to the landing page" link to offer here - and offering one is
  // actively harmful: this logo sits in the viewport on every page load, so
  // Next.js prefetches its target as soon as an admin page (e.g. the
  // analytics dashboard) renders, logging a phantom site visit every time.
  if (pathname.startsWith("/admin")) {
    return null;
  }

  if (isHomeLikePage(pathname)) {
    return (
      <button
        type="button"
        aria-label="Back to top"
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        className={`fixed ${circleClassName}`}
      >
        {logoImage}
      </button>
    );
  }

  return (
    <Link href={homeHref(pathname)} className={`absolute ${circleClassName}`}>
      {logoImage}
    </Link>
  );
}
