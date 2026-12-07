// Database helpers used by the API routes and Thejan's notifications / waste learning
// (PROJECT_BRIEF_v3_1, Section 6). Owner: Harneil. Signatures are fixed; import from "@/lib/db".
//
// With DATABASE_URL set (Supabase), everything goes to Postgres via Prisma (lib/dbPrisma.ts).
// Without it (e.g. a teammate's machine with no database credentials), the temporary
// in-memory store is used instead (lib/dbMemory.ts), so the app still runs.

import type { ExpiringItem, Item } from "@/shared/types";
import * as memory from "@/lib/dbMemory";
import * as postgres from "@/lib/dbPrisma";

let warned = false;
function impl(): typeof memory {
  if (process.env.DATABASE_URL) return postgres;
  if (!warned) {
    warned = true;
    console.warn("[db] DATABASE_URL is not set: using the temporary in-memory store (data resets on restart).");
  }
  return memory;
}

/** Replace all items with the demo data (8 mock items + ~3 weeks of history). */
export const resetDb = (): Promise<void> => impl().resetDb();

// Items (Harneil's routes)
export const listActiveItems = (): Promise<Item[]> => impl().listActiveItems();
export const listAllItems = (): Promise<Item[]> => impl().listAllItems();
export const getItem = (id: string): Promise<Item | null> => impl().getItem(id);
export const insertItem = (item: Item): Promise<Item> => impl().insertItem(item);
export const updateItem = (id: string, changes: Partial<Item>): Promise<Item | null> => impl().updateItem(id, changes);
export const deleteItem = (id: string): Promise<boolean> => impl().deleteItem(id);

// Thejan's interface (Section 6): fixed signatures
export const listExpiringItems = (days: number, includeExpired = false): Promise<ExpiringItem[]> =>
  impl().listExpiringItems(days, includeExpired);
export const saveSubscription = (sub: PushSubscriptionJSON): Promise<void> => impl().saveSubscription(sub);
export const listSubscriptions = (): Promise<PushSubscriptionJSON[]> => impl().listSubscriptions();
export const deleteSubscription = (endpoint: string): Promise<void> => impl().deleteSubscription(endpoint);
export const listResolvedItems = (days: number): Promise<Item[]> => impl().listResolvedItems(days);
