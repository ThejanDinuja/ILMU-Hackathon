// IN-MEMORY stand-in for the database (PROJECT_BRIEF_v3, Section 6).
// The Prisma + Supabase version replaces the bodies of these functions later
// WITHOUT changing any signature, so callers never notice the swap.
// Owner: Harneil.
//
// Limits of the in-memory version: data resets when the server restarts, and
// on Vercel each serverless instance has its own copy. Fine for building
// against; not for the demo.

import type { ExpiringItem, Item } from "@/shared/types";
import { addDays, isExpired, todayKL, toKLDate } from "@/shared/dates";
import { getMockHistory, getMockItems } from "@/shared/mock";

interface MemoryDb {
  items: Map<string, Item>;
  subscriptions: Map<string, PushSubscriptionJSON>; // keyed by endpoint
}

// Stored on globalThis so dev hot reloads and separate route bundles share one copy.
const globalForDb = globalThis as typeof globalThis & { __foodWasteMemDb?: MemoryDb };

function freshDb(): MemoryDb {
  return {
    items: new Map([...getMockItems(), ...getMockHistory()].map((item) => [item.id, item])),
    subscriptions: new Map(),
  };
}

function store(): MemoryDb {
  return (globalForDb.__foodWasteMemDb ??= freshDb());
}

// Return copies, like a real database would, so callers can't change stored rows by accident.
const copy = (item: Item): Item => ({ ...item });

const byExpiryThenName = (a: Item, b: Item) =>
  a.expiryDate.localeCompare(b.expiryDate) || a.name.localeCompare(b.name);

/** Put the store back to the 8 mock items plus past history, and no subscriptions (seed/reset). */
export async function resetDb(): Promise<void> {
  globalForDb.__foodWasteMemDb = freshDb();
}

// ---------------------------------------------------------------------------
// Items: used by Harneil's routes. Business rules (tier from category,
// "Item is not active", dateSource "manual" on PATCH) live in the routes,
// not here. This layer only stores and fetches.
// ---------------------------------------------------------------------------

/** Active items, soonest expiry first. (GET /api/items) */
export async function listActiveItems(): Promise<Item[]> {
  return [...store().items.values()]
    .filter((item) => item.status === "active")
    .sort(byExpiryThenName)
    .map(copy);
}

/** Every row, including eaten and wasted. (GET /api/stats) */
export async function listAllItems(): Promise<Item[]> {
  return [...store().items.values()].map(copy);
}

export async function getItem(id: string): Promise<Item | null> {
  const item = store().items.get(id);
  return item ? copy(item) : null;
}

export async function insertItem(item: Item): Promise<Item> {
  store().items.set(item.id, copy(item));
  return copy(item);
}

/** Merges changes into the row. id and createdAt can never change. Returns null if not found. */
export async function updateItem(id: string, changes: Partial<Item>): Promise<Item | null> {
  const existing = store().items.get(id);
  if (!existing) return null;
  const updated: Item = { ...existing, ...changes, id: existing.id, createdAt: existing.createdAt };
  store().items.set(id, updated);
  return copy(updated);
}

/** Hard delete ("added by mistake"). Returns false if not found. */
export async function deleteItem(id: string): Promise<boolean> {
  return store().items.delete(id);
}

// ---------------------------------------------------------------------------
// Thejan's interface (Section 6). Signatures are FIXED: agreed with Thejan,
// used by lib/reminders.ts, /api/notifications/subscribe and waste learning.
// ---------------------------------------------------------------------------

/**
 * Active items expiring from today to today + days (inclusive), soonest first,
 * each flagged with isExpired. With includeExpired, items already past their
 * date (expiryDate < today) are included too, and sort first.
 */
export async function listExpiringItems(days: number, includeExpired = false): Promise<ExpiringItem[]> {
  const today = todayKL();
  const lastDay = addDays(today, days);
  return [...store().items.values()]
    .filter((item) => item.status === "active")
    .filter((item) => item.expiryDate <= lastDay)
    .filter((item) => includeExpired || item.expiryDate >= today)
    .sort(byExpiryThenName)
    .map((item) => ({ ...item, isExpired: isExpired(item.expiryDate, today) }));
}

/** Saves a browser push subscription. Saving the same endpoint again replaces it. */
export async function saveSubscription(sub: PushSubscriptionJSON): Promise<void> {
  if (!sub.endpoint) throw new Error("Push subscription has no endpoint");
  store().subscriptions.set(sub.endpoint, { ...sub });
}

export async function listSubscriptions(): Promise<PushSubscriptionJSON[]> {
  return [...store().subscriptions.values()].map((sub) => ({ ...sub }));
}

/**
 * v3.1, for waste learning: eaten and wasted items whose outcomeAt falls in the
 * last `days` days, counting today (KL time). days = 7 means today and the 6 days before.
 * Hard-deleted items are gone from the store, so they are never counted. Newest first.
 */
export async function listResolvedItems(days: number): Promise<Item[]> {
  const firstDay = addDays(todayKL(), -(days - 1));
  return [...store().items.values()]
    .filter((item) => item.status !== "active" && item.outcomeAt)
    .filter((item) => toKLDate(item.outcomeAt!) >= firstDay)
    .sort((a, b) => b.outcomeAt!.localeCompare(a.outcomeAt!))
    .map(copy);
}

/** Removes a dead subscription (web-push returned 404/410). No error if it's already gone. */
export async function deleteSubscription(endpoint: string): Promise<void> {
  store().subscriptions.delete(endpoint);
}
