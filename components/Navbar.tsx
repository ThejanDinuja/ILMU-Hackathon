"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Leaf, Plus } from "lucide-react";
import { ThemeToggle } from "./ThemeToggle";
import { NotificationButton } from "./NotificationButton";

const NAV_LINKS = [
  { href: "/", label: "Pantry" },
  { href: "/expiring", label: "Expiring" },
  { href: "/recipes", label: "Recipes" },
  { href: "/shopping-list", label: "Shop" },
  { href: "/impact", label: "Impact" },
];

export function Navbar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white/90 backdrop-blur dark:border-neutral-800 dark:bg-neutral-900/90">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
        <Link
          href="/"
          className="flex items-center gap-2 text-lg font-bold tracking-tight text-emerald-700 dark:text-emerald-400"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white">
            <Leaf className="h-4 w-4" />
          </span>
          FreshKeep
        </Link>

        {/* Desktop navigation */}
        <nav className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300"
                    : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/add"
            className="hidden items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-emerald-700 md:inline-flex"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Item
          </Link>

          <Link
            href="/impact"
            className="rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800 md:hidden"
          >
            Impact
          </Link>

          <NotificationButton />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}