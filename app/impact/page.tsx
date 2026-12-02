"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import type { Stats } from "@/shared/types";
import { ErrorState, LoadingState } from "@/components/states/StatusStates";

export default function ImpactPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { stats: res } = await api.getStats();
      setStats(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load stats");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const total = stats ? stats.itemsEaten + stats.itemsWasted : 0;
  const rescueRate =
    total > 0 && stats ? Math.round((stats.itemsEaten / total) * 100) : 0;

  return (
    <section className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Your Impact</h1>
        <p className="text-xs text-neutral-500">
          Track food rescued and your zero-waste streak
        </p>
      </div>

      {loading && <LoadingState label="Loading your stats..." />}
      {!loading && error && <ErrorState message={error} onRetry={load} />}

      {!loading && !error && stats && (
        <>
          {/* Streak hero card */}
          <div className="rounded-xl bg-emerald-600 p-5 text-white">
            <p className="text-xs font-medium uppercase tracking-wide text-emerald-100">
              Zero-Waste Streak
            </p>
            <p className="mt-1 text-4xl font-bold">
              {stats.streakDays}{" "}
              <span className="text-lg font-medium text-emerald-100">
                {stats.streakDays === 1 ? "day" : "days"}
              </span>
            </p>
            <p className="mt-1.5 text-xs text-emerald-100">
              Consecutive days with nothing marked wasted
            </p>
          </div>

          {/* Eaten vs Wasted */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-neutral-200 bg-white p-4">
              <p className="text-xs text-neutral-500">Items Eaten</p>
              <p className="mt-1 text-3xl font-bold text-emerald-700">
                {stats.itemsEaten}
              </p>
            </div>
            <div className="rounded-xl border border-neutral-200 bg-white p-4">
              <p className="text-xs text-neutral-500">Items Wasted</p>
              <p className="mt-1 text-3xl font-bold text-red-600">
                {stats.itemsWasted}
              </p>
            </div>
          </div>

          {/* Rescue rate bar */}
          <div className="space-y-2 rounded-xl border border-neutral-200 bg-white p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-neutral-700">
                Food rescue rate
              </span>
              <span className="font-semibold text-emerald-700">
                {total > 0 ? `${rescueRate}%` : "No outcomes yet"}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-neutral-100">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all"
                style={{ width: `${rescueRate}%` }}
              />
            </div>
            <p className="text-[11px] text-neutral-500">
              Mark items as Eaten or Wasted from your pantry to update these
              numbers.
            </p>
          </div>

          <div className="flex gap-2">
            <Link
              href="/expiring"
              className="flex-1 rounded-lg bg-emerald-600 py-2.5 text-center text-xs font-medium text-white hover:bg-emerald-700"
            >
              Check Expiring Soon
            </Link>
            <Link
              href="/recipes"
              className="flex-1 rounded-lg border border-neutral-300 bg-white py-2.5 text-center text-xs font-medium text-neutral-700 hover:bg-neutral-50"
            >
              Rescue Recipes
            </Link>
          </div>
        </>
      )}
    </section>
  );
}