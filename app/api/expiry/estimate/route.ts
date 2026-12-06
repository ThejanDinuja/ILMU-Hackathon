// POST /api/expiry/estimate: category, tier and expiry date for a new item (Section 5.3).
// Owner: Harneil. Uses Thejan's matchItem for the category; rules are in lib/estimate.ts.

import type { Category, EstimateApiResponse } from "@/shared/types";
import { matchItem } from "@/ai/match";
import { estimateExpiry, parseEstimateBody, type Matcher } from "@/lib/estimate";
import { badRequest, readJson, serverError } from "@/lib/errors";

const aiMatcher: Matcher = async (name, categoryHint) => {
  const m = await matchItem(name, categoryHint);
  return { foodkeeperId: m.foodkeeperId, category: m.category as Category, confidence: m.confidence };
};

export async function POST(request: Request) {
  const parsed = parseEstimateBody(await readJson(request));
  if (!parsed.ok) return badRequest(parsed.error);
  try {
    const body: EstimateApiResponse = { estimate: await estimateExpiry(parsed.value, aiMatcher) };
    return Response.json(body);
  } catch {
    return serverError();
  }
}
