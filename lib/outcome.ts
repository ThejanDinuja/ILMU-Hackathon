// Shared handler for POST /api/items/:id/eaten and /wasted (Section 5.8). Owner: Harneil.

import type { ItemResponse } from "@/shared/types";
import { getItem, updateItem } from "@/lib/db";
import { outcomeChanges } from "@/lib/items";
import { ITEM_NOT_ACTIVE, badRequest, notFound, serverError } from "@/lib/errors";

/** Soft outcome: the row stays so /api/stats can count it. Only active items can be resolved. */
export async function resolveItem(id: string, status: "eaten" | "wasted"): Promise<Response> {
  try {
    const existing = await getItem(id);
    if (!existing) return notFound();
    if (existing.status !== "active") return badRequest(ITEM_NOT_ACTIVE);
    const item = await updateItem(id, outcomeChanges(status));
    if (!item) return notFound();
    const body: ItemResponse = { item };
    return Response.json(body);
  } catch {
    return serverError();
  }
}
