"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import type { Item } from "@/shared/types";
import { ItemCard } from "@/components/ItemCard";
import { PushSubscribeButton } from "@/components/PushSubscribeButton";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/states/StatusStates";

export default function InventoryPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { items } = await api.getItems();
      setItems([...items].sort((a, b) => a.expiryDate.localeCompare(b.expiryDate)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load inventory");
    } finally {
      setLoading(false);
    }
  }, []);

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

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold md:text-2xl">Kitchen Inventory</h1>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Sorted by soonest expiry
          </p>
        </div>
        <span className="rounded-full bg-neutral-200 px-2.5 py-0.5 text-xs font-medium text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
          {items.length} active
        </span>
      </div>

      <PushSubscribeButton />

      {loading && <LoadingState label="Loading your kitchen..." />}
      {!loading && error && <ErrorState message={error} onRetry={load} />}
      {!loading && !error && items.length === 0 && (
        <EmptyState
          title="Your kitchen is empty"
          description="Scan or add your first grocery item to start tracking expiry dates."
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

      {!loading && !error && items.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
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