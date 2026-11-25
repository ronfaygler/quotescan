import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import SiteLogo from "@/components/SiteLogo";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const SITE_TITLE = "California Auto Insurance Quotes | MAIB Insurance Services";
const SITE_DESCRIPTION =
  "Fast, affordable auto insurance quotes for drivers across California, including high-risk and first-time/new drivers. Licensed CA agency #0660396.";

export const metadata: Metadata = {
  metadataBase: new URL("https://maibinsuranceservices.com"),
  title: {
    default: SITE_TITLE,
    template: "%s | MAIB Insurance Services",
  },
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: "/",
    siteName: "MAIB Insurance Services",
    images: ["/og-image.png"],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: ["/og-image.png"],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="relative min-h-full flex flex-col">
        <SiteLogo />
        {children}
      </body>
    </html>
  );
}
