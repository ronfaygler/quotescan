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

export default function SiteLogo() {
  const pathname = usePathname();

  return (
    <Link
      href={homeHref(pathname)}
      className="fixed left-4 top-4 z-40 block h-14 w-14 overflow-hidden rounded-full bg-white shadow-lg ring-1 ring-black/5 transition hover:scale-105 sm:left-6 sm:top-6 sm:h-16 sm:w-16"
    >
      <Image src="/logo.jpg" alt="Home" width={128} height={128} priority />
    </Link>
  );
}
