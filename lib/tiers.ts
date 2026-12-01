// Category -> tier rules (PROJECT_BRIEF_v3, Section 3).
// The server ALWAYS derives tier from category on POST, PATCH and estimate.
// Any tier sent by the client is ignored. Owner: Harneil.
//
// Pure module with no server imports, so the frontend mock API can use it too.

import type { Category, Tier } from "@/shared/types";

// Record<Category, Tier> makes the build fail if a category is ever added to
// /shared/types.ts without a tier here.
export const CATEGORY_TIER: Record<Category, Tier> = {
  // Strict tier: food-safety sensitive. Printed date required, else a short
  // conservative default and the user is asked for a date.
  meat: "strict",
  poultry: "strict",
  fish: "strict",
  dairy: "strict",
  eggs: "strict",
  deli: "strict",
  leftovers: "strict",

  // Estimated tier: lower risk. purchaseDate + FoodKeeper shelf life.
  produce: "estimated",
  bread: "estimated",
  pantry: "estimated",
  frozen: "estimated",

  // Not named in Section 3. Team decision, documented in BACKEND_README:
  beverage: "estimated", // mostly sealed, low risk
  other: "strict",       // unknown food: be cautious and ask for a date
};

export function tierForCategory(category: Category): Tier {
  return CATEGORY_TIER[category];
}
