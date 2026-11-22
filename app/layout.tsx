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

export const metadata: Metadata = {
  title: "Auto Insurance in California - MAIB Insurance Services",
  description: "Get your auto insurance quote",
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
