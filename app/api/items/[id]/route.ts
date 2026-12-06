// PATCH /api/items/:id: edit an item. DELETE /api/items/:id: hard delete ("added by mistake").
// Owner: Harneil.

import type { ItemResponse, OkResponse } from "@/shared/types";
import { deleteItem, getItem, updateItem } from "@/lib/db";
import { buildChanges, parseUpdateBody } from "@/lib/items";
import { badRequest, notFound, readJson, serverError } from "@/lib/errors";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Ctx) {
  const { id } = await params;
  const parsed = parseUpdateBody(await readJson(request));
  if (!parsed.ok) return badRequest(parsed.error);
  try {
    if (!(await getItem(id))) return notFound();
    const item = await updateItem(id, buildChanges(parsed.value));
    if (!item) return notFound();
    const body: ItemResponse = { item };
    return Response.json(body);
  } catch {
    return serverError();
  }
}

export async function DELETE(_request: Request, { params }: Ctx) {
  const { id } = await params;
  try {
    if (!(await deleteItem(id))) return notFound();
    const body: OkResponse = { ok: true };
    return Response.json(body);
  } catch {
    return serverError();
  }
}
