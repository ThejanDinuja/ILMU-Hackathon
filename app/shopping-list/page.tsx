"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { loadPlannedRecipes, savePlannedRecipes } from "@/lib/plannedRecipes";
import type { Recipe, ShoppingListItem } from "@/shared/types";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/states/StatusStates";

export default function ShoppingListPage() {
  const [planned, setPlanned] = useState<Recipe[]>([]);
  const [list, setList] = useState<ShoppingListItem[]>([]);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (recipesToPlan: Recipe[]) => {
    setLoading(true);
    setError(null);
    try {
      if (recipesToPlan.length === 0) {
        setList([]);
        return;
      }
      const { items } = await api.getItems();
      const { list: generated } = await api.getShoppingList(
        items,
        recipesToPlan
      );
      setList(generated);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to build shopping list"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const saved = loadPlannedRecipes();
    setPlanned(saved);
    load(saved);
  }, [load]);

  function removePlanned(id: string) {
    const next = planned.filter((r) => r.id !== id);
    setPlanned(next);
    savePlannedRecipes(next);
    load(next);
  }

  function toggleChecked(key: string) {
    setChecked((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  return (
    <section className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold md:text-2xl">Shopping List</h1>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Only what&apos;s missing for your planned recipes
          </p>
        </div>
        <Link
          href="/recipes"
          className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800"
        >
          Pick Recipes
        </Link>
      </div>

      {/* Planned recipes chips */}
      {planned.length > 0 && (
        <div className="space-y-2 rounded-xl border border-neutral-200 bg-white p-3 dark:border-neutral-800 dark:bg-neutral-900">
          <p className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
            Planned meals ({planned.length})
          </p>
          <div className="flex flex-wrap gap-1.5">
            {planned.map((r) => (
              <span
                key={r.id}
                className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300"
              >
                {r.title}
                <button
                  type="button"
                  onClick={() => removePlanned(r.id)}
                  aria-label={`Remove ${r.title}`}
                  className="text-emerald-600 hover:text-emerald-900 dark:text-emerald-400 dark:hover:text-emerald-200"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>
      )}

      {loading && <LoadingState label="Calculating missing ingredients..." />}
      {!loading && error && (
        <ErrorState message={error} onRetry={() => load(planned)} />
      )}
      {!loading && !error && planned.length === 0 && (
        <EmptyState
          title="No recipes planned yet"
          description="Tap '+ Plan' on any rescue recipe to generate your smart shopping list."
          action={
            <Link
              href="/recipes"
              className="inline-block rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
            >
              Browse Recipes
            </Link>
          }
        />
      )}
      {!loading && !error && planned.length > 0 && list.length === 0 && (
        <EmptyState
          title="You have everything!"
          description="No missing ingredients needed for your planned meals."
        />
      )}

      {!loading && !error && list.length > 0 && (
        <ul className="divide-y divide-neutral-100 rounded-xl border border-neutral-200 bg-white dark:divide-neutral-800 dark:border-neutral-800 dark:bg-neutral-900">
          {list.map((item, idx) => {
            const key = `${item.name}-${idx}`;
            const isDone = Boolean(checked[key]);
            return (
              <li key={key} className="p-3.5">
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={isDone}
                    onChange={() => toggleChecked(key)}
                    className="mt-0.5 h-4 w-4 rounded accent-emerald-600"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span
                        className={`text-sm font-medium ${
                          isDone
                            ? "text-neutral-400 line-through dark:text-neutral-600"
                            : "text-neutral-900 dark:text-neutral-100"
                        }`}
                      >
                        {item.name}
                      </span>
                      <span className="shrink-0 text-xs font-medium text-neutral-600 dark:text-neutral-400">
                        {item.quantity === 1 && /^\d/.test(item.unit)
                          ? item.unit
                          : `${item.quantity} ${item.unit}`}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                      {item.reason}
                    </p>
                    {item.alreadyHave !== undefined && item.alreadyHave > 0 && (
                      <p className="mt-0.5 text-[11px] text-emerald-700 dark:text-emerald-400">
                        Already in pantry: {item.alreadyHave}
                      </p>
                    )}
                  </div>
                </label>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}