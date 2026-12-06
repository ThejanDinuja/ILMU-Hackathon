import type { Metadata, Viewport } from "next";
import { Auth0Provider } from "@auth0/nextjs-auth0/client";
import { Navbar } from "@/components/Navbar";
import { BottomNav } from "@/components/BottomNav";
import "./globals.css";

export const metadata: Metadata = {
  title: "PantryPal — Smart Food Waste Tracker",
  description:
    "Track kitchen expiry dates, rescue soon-to-expire ingredients with AI recipes, and cut food waste.",
};

export const viewport: Viewport = {
  themeColor: "#059669",  
};

const THEME_INIT_SCRIPT = `
(function() {
  try {
    var saved = localStorage.getItem("freshkeep:theme");
    if (saved === "dark" || (!saved && window.matchMedia("(prefers-color-scheme: dark)").matches)) {
      document.documentElement.classList.add("dark");
    }
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-screen flex-col">
        <Auth0Provider>
          <Navbar />
          <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-24 pt-6 md:pb-10">
            {children}
          </main>
          <BottomNav />
        </Auth0Provider>
      </body>
    </html>
  );
}