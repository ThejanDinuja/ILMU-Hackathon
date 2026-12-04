"use client";

import type { Item } from "@/shared/types";
import { ExpiryBadge } from "./ExpiryBadge";
import { SourceBadge } from "./SourceBadge";
import { ItemThumbnail } from "./ItemThumbnail";

interface ItemCardProps {
  item: Item;
  busy?: boolean;
  onEaten: (id: string) => void;
  onWasted: (id: string) => void;
  onDelete?: (id: string) => void;
}

export function ItemCard({
  item,
  busy = false,
  onEaten,
  onWasted,
  onDelete,
}: ItemCardProps) {
  return (
    <div className="flex h-full flex-col justify-between rounded-xl border border-neutral-200 bg-white p-4 shadow-xs transition-colors dark:border-neutral-800 dark:bg-neutral-900">
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-3">
            <ItemThumbnail name={item.name} />
            <div className="min-w-0">
              <h3 className="truncate font-semibold text-neutral-900 dark:text-neutral-100">
                {item.name}
              </h3>
              <p className="text-xs capitalize text-neutral-500 dark:text-neutral-400">
                {item.quantity} {item.unit} · {item.storage} · {item.category}
              </p>
            </div>
          </div>
          <SourceBadge source={item.dateSource} />
        </div>

        <div className="mt-3">
          <ExpiryBadge expiryDate={item.expiryDate} tier={item.tier} />
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2 border-t border-neutral-100 pt-3 dark:border-neutral-800">
        <button
          disabled={busy}
          onClick={() => onEaten(item.id)}
          className="flex-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          Eaten
        </button>
        <button
          disabled={busy}
          onClick={() => onWasted(item.id)}
          className="flex-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 disabled:opacity-50 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300 dark:hover:bg-red-950"
        >
          Wasted
        </button>
        {onDelete && (
          <button
            disabled={busy}
            onClick={() => onDelete(item.id)}
            title="Remove mistake"
            className="rounded-lg border border-neutral-200 px-2.5 py-1.5 text-xs text-neutral-500 hover:bg-neutral-100 disabled:opacity-50 dark:border-neutral-700 dark:text-neutral-400 dark:hover:bg-neutral-800"
          >
            ✕
          </button>
        )}
      </div>
    </div>
  );
}