// FoodKeeper lookup (PROJECT_BRIEF_v3_1, Sections 3 and 6). Owner: Harneil.
//
// Reads data/foodkeeper.json: the USDA FSIS FoodKeeper dataset (public domain, CC0), parsed by
// scripts/build-foodkeeper.ts so every shelf-life range is already in whole days. To refresh the data, rerun
// that script on a new raw download; never edit the JSON by hand.
// Both functions keep the signatures agreed in the brief, so lib/estimate.ts and Thejan's matching don't change.
// Shelf-life numbers must only ever come from the dataset, never from code or AI.

import type { FoodKeeperEntry, Storage } from "@/shared/types";
import foodkeeperData from "@/data/foodkeeper.json";

// Static import so the data is bundled into the serverless functions (no filesystem reads at runtime).
const ENTRIES: FoodKeeperEntry[] = (foodkeeperData as unknown as { entries: FoodKeeperEntry[] }).entries;
const BY_ID = new Map<number, FoodKeeperEntry>(ENTRIES.map((e) => [e.id, e]));

/** All FoodKeeper entries. Shared array: treat as read-only (callers must not mutate it). */
export function getFoodKeeperEntries(): FoodKeeperEntry[] {
  return ENTRIES;
}

/**
 * Minimum shelf life in days from purchase, unopened, for an entry and storage method.
 * "counter" uses the pantry range (FoodKeeper has no counter column).
 * null = no data (unknown id, or no numeric range for that storage, e.g. "Not Recommended",
 * "When Ripe" or "Package use-by date" in the dataset).
 */
export function getShelfLifeDays(foodkeeperId: number, storage: Storage): number | null {
  const entry = BY_ID.get(foodkeeperId);
  if (!entry) return null;
  const range = storage === "counter" ? entry.pantry : entry[storage];
  return range ? range.minDays : null;
}
