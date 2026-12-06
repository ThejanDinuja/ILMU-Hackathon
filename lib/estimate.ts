// POST /api/expiry/estimate logic (PROJECT_BRIEF_v3_1, Sections 3 and 5.3). Owner: Harneil.
//
// Rules:
// 1. A printed label date always wins: dateSource "label", no question for the user.
// 2. Otherwise the AI (Thejan's matchItem) picks a category and FoodKeeper entry.
//    If the AI fails or isn't sure, the keyword fallback picks the category.
// 3. Tier always comes from the category.
// 4. needsUserDate is true when there's no label date AND any of:
//    strict tier, match confidence < 0.6, or no FoodKeeper shelf life to use.
// 5. Shelf-life numbers only come from FoodKeeper (lib/foodkeeper.ts). Without them,
//    the date is the conservative default: purchase date + 2 days.

import {
  STORAGES,
  type Category, type EstimateRequest, type EstimateResponse, type ItemMatch, type Storage,
} from "@/shared/types";
import { addDays, isISODate, todayKL } from "@/shared/dates";
import { tierForCategory } from "@/lib/tiers";
import { getShelfLifeDays } from "@/lib/foodkeeper";
import { categoryFromKeywords } from "@/lib/categoryKeywords";
import type { Parsed } from "@/lib/items";

export const LOW_CONFIDENCE_THRESHOLD = 0.6;
export const CONSERVATIVE_DEFAULT_DAYS = 2;
const MATCH_TIMEOUT_MS = 8000;

export const NOTES = {
  lowConfidence: "Low-confidence match, please check the date",
  noShelfLife: "Conservative default used, please check the date",
  strictNeedsLabel: "Please add the printed use-by date",
} as const;

export type Matcher = (name: string, categoryHint?: string) => Promise<ItemMatch>;

export function parseEstimateBody(body: unknown): Parsed<EstimateRequest> {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, error: "Body must be a JSON object" };
  }
  const b = body as Record<string, unknown>;
  if (typeof b.name !== "string" || !b.name.trim()) return { ok: false, error: "name is required" };
  if (typeof b.storage !== "string" || !(STORAGES as readonly string[]).includes(b.storage)) {
    return { ok: false, error: `storage must be one of: ${STORAGES.join(", ")}` };
  }
  for (const key of ["purchaseDate", "labelExpiryDate"] as const) {
    if (b[key] !== undefined && b[key] !== null && (typeof b[key] !== "string" || !isISODate(b[key] as string))) {
      return { ok: false, error: `${key} must be a date like 2026-12-08` };
    }
  }
  if (b.categoryHint !== undefined && b.categoryHint !== null && typeof b.categoryHint !== "string") {
    return { ok: false, error: "categoryHint must be a string" };
  }
  return {
    ok: true,
    value: {
      name: b.name.trim(),
      storage: b.storage as Storage,
      purchaseDate: (b.purchaseDate as string | undefined) ?? undefined,
      categoryHint: (b.categoryHint as string | undefined)?.trim() || undefined,
      labelExpiryDate: (b.labelExpiryDate as string | undefined) ?? undefined,
    },
  };
}

/** Runs the AI match with a time limit. Any failure or timeout counts as confidence 0. */
async function safeMatch(matcher: Matcher, name: string, hint?: string): Promise<ItemMatch | null> {
  try {
    return await Promise.race([
      matcher(name, hint),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), MATCH_TIMEOUT_MS)),
    ]);
  } catch {
    return null;
  }
}

export async function estimateExpiry(req: EstimateRequest, matcher: Matcher): Promise<EstimateResponse> {
  const purchaseDate = req.purchaseDate ?? todayKL();
  const match = await safeMatch(matcher, req.name, req.categoryHint);

  // AI category if it found something; otherwise keywords; otherwise "other" (strict, so the user is asked).
  const aiUsable = match !== null && match.confidence > 0;
  const confidence = aiUsable ? match.confidence : 0;
  const category: Category = aiUsable
    ? match.category
    : categoryFromKeywords(req.name, req.categoryHint) ?? "other";
  const tier = tierForCategory(category);
  const foodkeeperId = aiUsable && match.foodkeeperId > 0 ? match.foodkeeperId : undefined;

  // Rule 1: label date wins.
  if (req.labelExpiryDate) {
    return {
      category, tier, expiryDate: req.labelExpiryDate, dateSource: "label",
      ...(foodkeeperId ? { foodkeeperId } : {}),
      needsUserDate: false,
    };
  }

  const lowConfidence = confidence < LOW_CONFIDENCE_THRESHOLD;
  const shelfLife = foodkeeperId ? getShelfLifeDays(foodkeeperId, req.storage) : null;

  let days: number;
  let note: string | undefined;
  if (lowConfidence) {
    days = Math.min(CONSERVATIVE_DEFAULT_DAYS, shelfLife ?? CONSERVATIVE_DEFAULT_DAYS);
    note = NOTES.lowConfidence;
  } else if (shelfLife === null) {
    days = CONSERVATIVE_DEFAULT_DAYS;
    note = NOTES.noShelfLife;
  } else {
    days = shelfLife; // FoodKeeper minimum: the cautious end of the range
    note = tier === "strict" ? NOTES.strictNeedsLabel : undefined;
  }

  return {
    category, tier,
    expiryDate: addDays(purchaseDate, days),
    dateSource: "estimated",
    ...(foodkeeperId ? { foodkeeperId } : {}),
    needsUserDate: tier === "strict" || lowConfidence || shelfLife === null,
    ...(note ? { note } : {}),
  };
}
