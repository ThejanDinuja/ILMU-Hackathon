"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api, type ExpiringItem } from "@/lib/api";
import { ItemCard } from "@/components/ItemCard";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/states/StatusStates";

const DAY_OPTIONS = [3, 7, 14] as const;

export default function ExpiringPage() {
  const [items, setItems] = useState<ExpiringItem[]>([]);
  const [days, setDays] = useState<number>(3);
  const [includeExpired, setIncludeExpired] = useState<boolean>(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { items } = await api.getExpiringItems(days, includeExpired);
      setItems(items);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load expiring items"
      );
    } finally {
      setLoading(false);
    }
  }, [days, includeExpired]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleAction(
    id: string,
    action: "eaten" | "wasted" | "delete"
  ) {
    setBusyId(id);
    try {
      if (action === "eaten") await api.markEaten(id);
      else if (action === "wasted") await api.markWasted(id);
      else await api.deleteItem(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusyId(null);
    }
  }

  const expiredItems = items.filter((i) => i.isExpired);
  const soonItems = items.filter((i) => !i.isExpired);

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Expiring Soon</h1>
          <p className="text-xs text-neutral-500">
            Use these first to prevent waste
          </p>
        </div>
        {soonItems.length > 0 && (
          <Link
            href="/recipes"
            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
          >
            Rescue Recipes
          </Link>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-white p-3">
        <div className="flex items-center gap-1.5">
          {DAY_OPTIONS.map((d) => (
            <button
              key={d}
              onClick={() => setDays(d)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                days === d
                  ? "bg-emerald-600 text-white"
                  : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
              }`}
            >
              Next {d}d
            </button>
          ))}
        </div>

        <label className="flex cursor-pointer items-center gap-1.5 text-xs text-neutral-700">
          <input
            type="checkbox"
            checked={includeExpired}
            onChange={(e) => setIncludeExpired(e.target.checked)}
            className="h-3.5 w-3.5 rounded accent-emerald-600"
          />
          Show expired
        </label>
      </div>

      {loading && <LoadingState label="Checking expiry dates..." />}
      {!loading && error && <ErrorState message={error} onRetry={load} />}
      {!loading && !error && items.length === 0 && (
        <EmptyState
          title="Nothing expiring soon"
          description={`No items expiring within the next ${days} days.`}
          action={
            <Link
              href="/"
              className="inline-block rounded-lg border border-neutral-300 px-4 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-100"
            >
              View full pantry
            </Link>
          }
        />
      )}

      {!loading && !error && expiredItems.length > 0 && (
        <div className="space-y-2.5">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-red-700">
            Expired ({expiredItems.length})
          </h2>
          {expiredItems.map((item) => (
            <ItemCard
              key={item.id}
              item={item}
              busy={busyId === item.id}
              onEaten={(id) => handleAction(id, "eaten")}
              onWasted={(id) => handleAction(id, "wasted")}
              onDelete={(id) => handleAction(id, "delete")}
            />
          ))}
        </div>
      )}

      {!loading && !error && soonItems.length > 0 && (
        <div className="space-y-2.5">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-amber-700">
            Expiring within {days} days ({soonItems.length})
          </h2>
          {soonItems.map((item) => (
            <ItemCard
              key={item.id}
              item={item}
              busy={busyId === item.id}
              onEaten={(id) => handleAction(id, "eaten")}
              onWasted={(id) => handleAction(id, "wasted")}
              onDelete={(id) => handleAction(id, "delete")}
            />
          ))}
        </div>
      )}
    </section>
  );
}