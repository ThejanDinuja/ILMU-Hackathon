"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChefHat, Clock, Package, Plus, ShoppingCart } from "lucide-react";

const TABS = [
  { href: "/", label: "Pantry", icon: Package },
  { href: "/expiring", label: "Expiring", icon: Clock },
  { href: "/add", label: "Add", icon: Plus, primary: true },
  { href: "/recipes", label: "Recipes", icon: ChefHat },
  { href: "/shopping-list", label: "Shop", icon: ShoppingCart },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-neutral-200 bg-white/95 backdrop-blur dark:border-neutral-800 dark:bg-neutral-900/95 md:hidden">
      <div className="mx-auto grid max-w-md grid-cols-5 items-center px-2 py-1.5">
        {TABS.map((tab) => {
          const active = pathname === tab.href;
          const Icon = tab.icon;

          if (tab.primary) {
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className="mx-auto flex h-10 w-12 flex-col items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm hover:bg-emerald-700"
                aria-label="Add item"
              >
                <Icon className="h-5 w-5" />
              </Link>
            );
          }

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[11px] font-medium transition-colors ${
                active
                  ? "text-emerald-700 dark:text-emerald-400"
                  : "text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}