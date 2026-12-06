// THE SHARED CONTRACT (PROJECT_BRIEF_v3, Section 5).
// Owner: Harneil. Do not edit without telling the team first.
// Import from "@/shared/types"; never redefine these types elsewhere.

// ---------------------------------------------------------------------------
// 5.1 Core types
// Each union is built from a const array, so the same values can be used at
// runtime (zod enums, dropdowns) and the type stays identical to the brief.
// ---------------------------------------------------------------------------

export const TIERS = ["strict", "estimated"] as const;
export type Tier = (typeof TIERS)[number];

export const DATE_SOURCES = ["label", "estimated", "manual"] as const;
export type DateSource = (typeof DATE_SOURCES)[number];

export const STORAGES = ["fridge", "freezer", "pantry", "counter"] as const;
export type Storage = (typeof STORAGES)[number];

export const ITEM_STATUSES = ["active", "eaten", "wasted"] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];

export const CATEGORIES = [
  "meat", "poultry", "fish", "dairy", "eggs", "deli", "leftovers",
  "produce", "bread", "pantry", "frozen", "beverage", "other",
] as const;
export type Category = (typeof CATEGORIES)[number];

export interface Item {
  id: string;                 // uuid
  name: string;               // "Organic baby spinach"
  category: Category;
  tier: Tier;                 // ALWAYS derived by the server from category
  quantity: number;
  unit: string;               // "pcs", "g", "L", "pack"
  storage: Storage;
  purchaseDate: string;       // ISO date "2026-12-01", server-set via "Bought" button
  expiryDate: string;         // ISO date
  dateSource: DateSource;     // label = printed date, estimated = FoodKeeper, manual = user typed/corrected
  status: ItemStatus;         // new items are "active"
  outcomeAt?: string;         // ISO datetime, set when marked eaten/wasted
  foodkeeperId?: number;
  barcode?: string;
  imageUrl?: string;
  createdAt: string;          // ISO datetime
}
// NOTE: no price field for now (money saved is postponed).

export type ExpiringItem = Item & { isExpired: boolean };

export interface Stats {
  itemsEaten: number;
  itemsWasted: number;
  // Consecutive days, counting back from today (Asia/Kuala_Lumpur), on which
  // nothing was marked wasted, starting no earlier than the date the first
  // item was added. 0 if no items have been added yet.
  streakDays: number;
}

// ---------------------------------------------------------------------------
// 5.2 Scan result (Jayden's output; NOT yet an Item)
// Flow: ScanResult -> POST /api/expiry/estimate -> complete the item -> POST /api/items
// ---------------------------------------------------------------------------

export interface ScanResult {
  name?: string;              // from Open Food Facts or user
  brand?: string;
  barcode?: string;
  categoryHint?: string;      // raw Open Food Facts category, may be messy
  labelExpiryDate?: string;   // ISO date, if OCR found a printed date
  ocrRawText?: string;
  ocrConfidence?: number;     // 0..1
}

// ---------------------------------------------------------------------------
// 5.3 Expiry estimate
// ---------------------------------------------------------------------------

export interface EstimateRequest {
  name: string;
  storage: Storage;
  purchaseDate?: string;      // optional; server defaults to today (Asia/Kuala_Lumpur)
  categoryHint?: string;
  labelExpiryDate?: string;   // if provided, dateSource = "label" and this wins
}

export interface EstimateResponse {
  category: Category;
  tier: Tier;                 // derived from category
  expiryDate: string;
  dateSource: DateSource;
  foodkeeperId?: number;
  needsUserDate: boolean;     // true if (strict tier AND no label date) OR (match confidence < 0.6 AND no label date)
  note?: string;              // e.g. "Conservative default used" / "Low-confidence match, please check the date"
}

// ---------------------------------------------------------------------------
// 5.4 Recipes
// ---------------------------------------------------------------------------

export interface RecipeIngredient {
  name: string;
  amount: string;
  fromInventoryItemId?: string;
  missing?: boolean;
}

export interface Recipe {
  id: string;
  title: string;
  servings: number;
  timeMinutes: number;
  ingredients: RecipeIngredient[];
  steps: string[];
  usesExpiringItemIds: string[];   // soon-to-expire items this recipe uses
  wasteScore: number;              // 0..1, higher = rescues more soon-to-expire food
}

// ---------------------------------------------------------------------------
// 5.5 Shopping list
// ---------------------------------------------------------------------------

export interface ShoppingListItem {
  name: string;
  quantity: number;
  unit: string;
  reason: string;             // "Needed for Spinach omelette; you have 0"
  alreadyHave?: number;       // amount in stock that was subtracted
}

// ---------------------------------------------------------------------------
// AI match result (shape from 5.7 /api/ai/match and the matchItem interface
// in Section 6). Named here so routes and callers share one definition.
// ---------------------------------------------------------------------------

export interface ItemMatch {
  foodkeeperId: number;       // 0 = no FoodKeeper match (v3.1)
  category: Category;
  confidence: number;         // 0..1; AI failure = 0
}

// ---------------------------------------------------------------------------
// FoodKeeper entry (Section 6: "Harneil defines it after looking at the dataset")
// PLACEHOLDER until data/foodkeeper.json is in the repo.
// This is the NORMALISED shape that lib/foodkeeper.ts will produce from the raw
// file: every range already converted to days, "counter" reads the pantry range.
// ---------------------------------------------------------------------------

export interface ShelfLifeRange {
  minDays: number;
  maxDays: number;
}

export interface FoodKeeperEntry {
  id: number;
  name: string;               // "Spinach"
  subtitle?: string;          // "Fresh", "Canned", ...
  keywords: string[];         // ["baby spinach", "leafy greens"]
  pantry?: ShelfLifeRange;    // unopened, from purchase
  fridge?: ShelfLifeRange;
  freezer?: ShelfLifeRange;
}

// ---------------------------------------------------------------------------
// 5.6 / 5.7 Request and response shapes for every endpoint.
// Success = object with named keys (never a bare array).
// Error   = { error: string } with status 400 / 404 / 500.
// ---------------------------------------------------------------------------

export interface ApiError {
  error: string;
}

/** POST /api/items body: Item minus id, createdAt, status, outcomeAt, tier; purchaseDate optional */
export type CreateItemRequest =
  Omit<Item, "id" | "createdAt" | "status" | "outcomeAt" | "tier" | "purchaseDate">
  & { purchaseDate?: string };

/** PATCH /api/items/:id body: partial Item. id, createdAt, status are not allowed; tier is ignored. */
export type UpdateItemRequest = Partial<Omit<Item, "id" | "createdAt" | "status">>;

export interface ItemsResponse { items: Item[] }                     // GET /api/items
export interface ItemResponse { item: Item }                         // POST /api/items (201), PATCH, eaten, wasted
export interface OkResponse { ok: true }                             // DELETE /api/items/:id, POST /api/notifications/subscribe
export interface ExpiringItemsResponse { items: ExpiringItem[] }     // GET /api/items/expiring
export interface EstimateApiResponse { estimate: EstimateResponse }  // POST /api/expiry/estimate
export interface StatsResponse { stats: Stats }                      // GET /api/stats

export interface MatchRequest { name: string; categoryHint?: string } // POST /api/ai/match
export interface MatchResponse { match: ItemMatch }

export const RECIPE_MODES = ["expiry_first", "available"] as const;
export type RecipeMode = (typeof RECIPE_MODES)[number];

/** POST /api/ai/recipes. v3.1 adds optional servings, mode (default "expiry_first") and craving. */
export interface RecipesRequest {
  inventory: Item[];
  preferences?: string[];
  servings?: number;
  mode?: RecipeMode;
  craving?: string;
}
export interface RecipesResponse { recipes: Recipe[] }

export interface ShoppingListRequest { inventory: Item[]; plannedRecipes: Recipe[] } // POST /api/ai/shopping-list
export interface ShoppingListResponse { list: ShoppingListItem[] }

/** Push payload (Section 6, Thejan <-> Kaung): shown by public/sw.js, opens url on click */
export interface PushPayload {
  title: string;
  body: string;
  url?: string;
}
