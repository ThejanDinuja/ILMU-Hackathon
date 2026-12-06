// GET /api/items/expiring?days=3[&expired=true] (Section 5.8). Owner: Harneil.

import { connection } from "next/server";
import type { ExpiringItemsResponse } from "@/shared/types";
import { listExpiringItems } from "@/lib/db";
import { badRequest, serverError } from "@/lib/errors";

export async function GET(request: Request) {
  await connection(); // "today" must be computed per request
  const params = new URL(request.url).searchParams;
  const rawDays = params.get("days") ?? "3";
  const days = Number(rawDays);
  if (!/^\d+$/.test(rawDays) || days > 365) return badRequest("days must be a whole number from 0 to 365");
  try {
    const body: ExpiringItemsResponse = {
      items: await listExpiringItems(days, params.get("expired") === "true"),
    };
    return Response.json(body);
  } catch {
    return serverError();
  }
}
