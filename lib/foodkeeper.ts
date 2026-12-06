// FoodKeeper lookup (PROJECT_BRIEF_v3_1, Sections 3 and 6). Owner: Harneil.
//
// PLACEHOLDER until data/foodkeeper.json is in the repo. Both functions keep their
// final signatures, so lib/estimate.ts and Thejan's matching won't change when the
// real loader lands. Until then there is no shelf-life data, and the estimate
// endpoint falls back to the conservative default and asks the user for a date.
// Shelf-life numbers must only ever come from the dataset, never from code or AI.

import type { FoodKeeperEntry, Storage } from "@/shared/types";

export function getFoodKeeperEntries(): FoodKeeperEntry[] {
  return [];
}

/**
 * Minimum shelf life in days from purchase, unopened, for an entry and storage method.
 * "counter" uses the pantry range (FoodKeeper has no counter column).
 * null = no data (unknown id, no range for that storage, or dataset not loaded).
 */
export function getShelfLifeDays(foodkeeperId: number, storage: Storage): number | null {
  const entry = getFoodKeeperEntries().find((e) => e.id === foodkeeperId);
  if (!entry) return null;
  const range = storage === "counter" ? entry.pantry : entry[storage];
  return range ? range.minDays : null;
}
