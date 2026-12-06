// GET /api/items: active items, soonest expiry first.
// POST /api/items: create an item ("Bought" / "Save to Pantry"). Owner: Harneil.

import { connection } from "next/server";
import type { ItemResponse, ItemsResponse } from "@/shared/types";
import { insertItem, listActiveItems } from "@/lib/db";
import { buildNewItem, parseCreateBody } from "@/lib/items";
import { badRequest, readJson, serverError } from "@/lib/errors";

export async function GET() {
  await connection(); // always run per request, never prerendered (cacheComponents is on)
  try {
    const body: ItemsResponse = { items: await listActiveItems() };
    return Response.json(body);
  } catch {
    return serverError();
  }
}

export async function POST(request: Request) {
  const parsed = parseCreateBody(await readJson(request));
  if (!parsed.ok) return badRequest(parsed.error);
  try {
    const body: ItemResponse = { item: await insertItem(buildNewItem(parsed.value)) };
    return Response.json(body, { status: 201 });
  } catch {
    return serverError();
  }
}
