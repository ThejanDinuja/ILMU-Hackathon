// GET /api/stats logic (PROJECT_BRIEF_v3_1, Section 5.1). Owner: Harneil.

import type { Item, Stats } from "@/shared/types";
import { addDays, toKLDate, todayKL } from "@/shared/dates";

/**
 * itemsEaten / itemsWasted: rows by final status (hard-deleted items are gone, so never counted).
 * streakDays: consecutive days, counting back from today (KL), on which nothing was marked
 * wasted, starting no earlier than the day the first item was added. 0 if there are no items.
 */
export function computeStats(items: Item[], today: string = todayKL()): Stats {
  const itemsEaten = items.filter((i) => i.status === "eaten").length;
  const itemsWasted = items.filter((i) => i.status === "wasted").length;
  if (items.length === 0) return { itemsEaten, itemsWasted, streakDays: 0 };

  const firstDay = items.map((i) => toKLDate(i.createdAt)).sort()[0];
  const wastedDays = new Set(
    items.filter((i) => i.status === "wasted" && i.outcomeAt).map((i) => toKLDate(i.outcomeAt!)),
  );

  let streakDays = 0;
  for (let day = today; day >= firstDay && !wastedDays.has(day); day = addDays(day, -1)) {
    streakDays++;
  }
  return { itemsEaten, itemsWasted, streakDays };
}
