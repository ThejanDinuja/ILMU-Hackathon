import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { BottomNav } from "@/components/BottomNav";

export const metadata: Metadata = {
  title: "FreshKeep — Food Waste Tracker",
  description:
    "Track kitchen expiry dates, rescue soon-to-expire food, and shop smarter.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-neutral-50 text-neutral-900 antialiased">
        <header className="sticky top-0 z-10 border-b border-neutral-200 bg-white">
          <div className="mx-auto flex max-w-md items-center justify-between px-4 py-3">
            <Link href="/" className="text-base font-bold text-emerald-700">
              FreshKeep
            </Link>
            <Link
              href="/impact"
              className="rounded-lg border border-neutral-200 px-2.5 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-100"
            >
              Impact
            </Link>
          </div>
        </header>

        <main className="mx-auto max-w-md px-4 pb-24 pt-4">{children}</main>
        <BottomNav />
      </body>
    </html>
  );
}