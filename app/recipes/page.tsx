"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { loadPlannedRecipes, savePlannedRecipes } from "@/lib/plannedRecipes";
import type { Item, Recipe } from "@/shared/types";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/states/StatusStates";

const PREF_OPTIONS = [
  "Quick (<20 min)",
  "High protein",
  "Vegetarian",
  "Halal",
] as const;

export default function RecipesPage() {
  const [inventory, setInventory] = useState<Item[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [planned, setPlanned] = useState<Recipe[]>([]);
  const [selectedPrefs, setSelectedPrefs] = useState<string[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setPlanned(loadPlannedRecipes());
  }, []);

  const load = useCallback(async (prefs: string[]) => {
    setLoading(true);
    setError(null);
    try {
      const { items } = await api.getItems();
      setInventory(items);
      if (items.length === 0) {
        setRecipes([]);
        return;
      }
      const { recipes: generated } = await api.getRecipes(
        items,
        prefs.length > 0 ? prefs : undefined
      );
      setRecipes(generated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load recipes");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load([]);
  }, [load]);

  function togglePref(pref: string) {
    setSelectedPrefs((prev) =>
      prev.includes(pref) ? prev.filter((p) => p !== pref) : [...prev, pref]
    );
  }

  function togglePlanned(recipe: Recipe) {
    setPlanned((prev) => {
      const exists = prev.some((r) => r.id === recipe.id);
      const next = exists
        ? prev.filter((r) => r.id !== recipe.id)
        : [...prev, recipe];
      savePlannedRecipes(next);
      return next;
    });
  }

  const itemNameById = new Map(inventory.map((i) => [i.id, i.name]));

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold md:text-2xl">Rescue Recipes</h1>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Prioritizes items expiring soonest
          </p>
        </div>
        {planned.length > 0 && (
          <Link
            href="/shopping-list"
            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
          >
            Shop ({planned.length})
          </Link>
        )}
      </div>

      {/* Preferences & Regenerate */}
      <div className="flex flex-col gap-2.5 rounded-xl border border-neutral-200 bg-white p-3 dark:border-neutral-800 dark:bg-neutral-900 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {PREF_OPTIONS.map((pref) => {
            const active = selectedPrefs.includes(pref);
            return (
              <button
                key={pref}
                type="button"
                onClick={() => togglePref(pref)}
                className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                  active
                    ? "bg-emerald-600 text-white"
                    : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700"
                }`}
              >
                {pref}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={() => load(selectedPrefs)}
          className="shrink-0 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100 disabled:opacity-50 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950"
        >
          {loading ? "Generating..." : "Refresh recipes"}
        </button>
      </div>

      {loading && <LoadingState label="Cooking up rescue ideas..." />}
      {!loading && error && (
        <ErrorState message={error} onRetry={() => load(selectedPrefs)} />
      )}
      {!loading && !error && inventory.length === 0 && (
        <EmptyState
          title="Your pantry is empty"
          description="Add a few items first so we can suggest recipes to use them up."
          action={
            <Link
              href="/add"
              className="inline-block rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
            >
              + Add Item
            </Link>
          }
        />
      )}
      {!loading && !error && inventory.length > 0 && recipes.length === 0 && (
        <EmptyState
          title="No recipes found"
          description="Try clearing a filter or adding more ingredients."
        />
      )}

      {!loading && !error && recipes.length > 0 && (
        <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-2">
          {recipes.map((recipe) => {
            const isPlanned = planned.some((r) => r.id === recipe.id);
            const isExpanded = expandedId === recipe.id;
            const expiringNames = recipe.usesExpiringItemIds
              .map((id) => itemNameById.get(id))
              .filter(Boolean) as string[];
            const missingCount = recipe.ingredients.filter(
              (ing) => ing.missing
            ).length;

            return (
              <article
                key={recipe.id}
                className="space-y-3 rounded-xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                      {recipe.title}
                    </h2>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      {recipe.timeMinutes} min · {recipe.servings} servings ·{" "}
                      {Math.round(recipe.wasteScore * 100)}% waste rescue
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => togglePlanned(recipe)}
                    className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      isPlanned
                        ? "bg-emerald-600 text-white hover:bg-emerald-700"
                        : "border border-emerald-600 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-500 dark:text-emerald-400 dark:hover:bg-emerald-950/60"
                    }`}
                  >
                    {isPlanned ? "Planned ✓" : "+ Plan"}
                  </button>
                </div>

                {expiringNames.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {expiringNames.map((name) => (
                      <span
                        key={name}
                        className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-950/70 dark:text-amber-300"
                      >
                        Uses {name}
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between border-t border-neutral-100 pt-2.5 text-xs dark:border-neutral-800">
                  <span className="text-neutral-600 dark:text-neutral-400">
                    {missingCount === 0
                      ? "You have all ingredients"
                      : `${missingCount} missing ingredient${missingCount > 1 ? "s" : ""}`}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedId(isExpanded ? null : recipe.id)
                    }
                    className="font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                  >
                    {isExpanded ? "Hide details" : "View ingredients & steps"}
                  </button>
                </div>

                {isExpanded && (
                  <div className="space-y-3 border-t border-neutral-100 pt-3 text-xs dark:border-neutral-800">
                    <div>
                      <h3 className="mb-1.5 font-semibold text-neutral-800 dark:text-neutral-200">
                        Ingredients
                      </h3>
                      <ul className="space-y-1">
                        {recipe.ingredients.map((ing, idx) => (
                          <li
                            key={`${ing.name}-${idx}`}
                            className="flex items-center justify-between gap-2"
                          >
                            <span
                              className={
                                ing.missing
                                  ? "text-amber-800 dark:text-amber-300"
                                  : "text-neutral-700 dark:text-neutral-300"
                              }
                            >
                              {ing.name} ({ing.amount})
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                                ing.missing
                                  ? "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300"
                                  : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300"
                              }`}
                            >
                              {ing.missing ? "Missing" : "In pantry"}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <h3 className="mb-1.5 font-semibold text-neutral-800 dark:text-neutral-200">
                        Steps
                      </h3>
                      <ol className="list-decimal space-y-1 pl-4 text-neutral-700 dark:text-neutral-300">
                        {recipe.steps.map((step, idx) => (
                          <li key={idx}>{step}</li>
                        ))}
                      </ol>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}