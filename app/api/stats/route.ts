// GET /api/stats: items eaten, items wasted, streak (Section 5.1). Owner: Harneil.

import { connection } from "next/server";
import type { StatsResponse } from "@/shared/types";
import { listAllItems } from "@/lib/db";
import { computeStats } from "@/lib/stats";
import { serverError } from "@/lib/errors";

export async function GET() {
  await connection(); // streak depends on today's date
  try {
    const body: StatsResponse = { stats: computeStats(await listAllItems()) };
    return Response.json(body);
  } catch {
    return serverError();
  }
}
