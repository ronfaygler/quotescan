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
  "left-4 top-4 z-40 block h-20 w-20 cursor-pointer overflow-hidden rounded-full shadow-lg ring-1 ring-black/5 transition hover:scale-105 hover:shadow-xl active:scale-95 sm:left-6 sm:top-6 sm:h-24 sm:w-24";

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
