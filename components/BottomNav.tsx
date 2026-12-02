"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "Pantry" },
  { href: "/expiring", label: "Expiring" },
  { href: "/add", label: "+ Add" },
  { href: "/recipes", label: "Recipes" },
  { href: "/shopping-list", label: "Shop" },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-20 border-t border-neutral-200 bg-white">
      <div className="mx-auto flex max-w-md items-center justify-around px-1 py-2">
        {TABS.map((tab) => {
          const active = pathname === tab.href;
          const isAdd = tab.href === "/add";
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                isAdd
                  ? "bg-emerald-600 text-white hover:bg-emerald-700"
                  : active
                  ? "bg-emerald-50 text-emerald-700"
                  : "text-neutral-600 hover:text-neutral-900"
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}