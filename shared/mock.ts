// Mock data for building against the contract (PROJECT_BRIEF_v3, Section 5.9).
// Dates are generated relative to today (KL time) on every call, never hardcoded,
// so "expiring soon" and "expired" stay correct all week.
// The getters return fresh objects each call, so changing one copy can't leak into another.
// Owner: Harneil.

import type {
  EstimateResponse, Item, Recipe, ScanResult, ShoppingListItem, Stats,
} from "@/shared/types";
import { daysFromToday, klDateTime } from "@/shared/dates";
import { tierForCategory } from "@/lib/tiers";

// Fixed ids so recipes, tests and UI keys can refer to items.
export const MOCK_IDS = {
  milk: "00000000-0000-4000-8000-000000000001",
  spinach: "00000000-0000-4000-8000-000000000002",
  chicken: "00000000-0000-4000-8000-000000000003",
  yogurt: "00000000-0000-4000-8000-000000000004",
  rice: "00000000-0000-4000-8000-000000000005",
  eggs: "00000000-0000-4000-8000-000000000006",
  bananas: "00000000-0000-4000-8000-000000000007",
  friedRice: "00000000-0000-4000-8000-000000000008",
} as const;

// Fills in the two fields the server would set: tier (from category) and createdAt.
function mockItem(fields: Omit<Item, "tier" | "createdAt">): Item {
  return {
    ...fields,
    tier: tierForCategory(fields.category),
    createdAt: klDateTime(fields.purchaseDate, "18:00"),
  };
}

/**
 * The 8 items from Section 5.9: two expiring within 2 days (milk, chicken),
 * one expired (yogurt), one eaten (bananas), one wasted (fried rice).
 */
export function getMockItems(): Item[] {
  const yesterdayEvening = klDateTime(daysFromToday(-1), "20:00");
  return [
    mockItem({
      id: MOCK_IDS.milk, name: "Whole milk", category: "dairy",
      quantity: 1, unit: "L", storage: "fridge",
      purchaseDate: daysFromToday(-3), expiryDate: daysFromToday(2),
      dateSource: "label", status: "active",
    }),
    mockItem({
      id: MOCK_IDS.spinach, name: "Baby spinach", category: "produce",
      quantity: 1, unit: "pack", storage: "fridge",
      purchaseDate: daysFromToday(-2), expiryDate: daysFromToday(3),
      dateSource: "estimated", status: "active",
    }),
    mockItem({
      id: MOCK_IDS.chicken, name: "Chicken breast", category: "poultry",
      quantity: 500, unit: "g", storage: "fridge",
      purchaseDate: daysFromToday(-1), expiryDate: daysFromToday(1),
      dateSource: "manual", status: "active",
    }),
    mockItem({
      id: MOCK_IDS.yogurt, name: "Yogurt", category: "dairy",
      quantity: 4, unit: "pcs", storage: "fridge",
      purchaseDate: daysFromToday(-9), expiryDate: daysFromToday(-2), // expired
      dateSource: "label", status: "active",
    }),
    mockItem({
      id: MOCK_IDS.rice, name: "Jasmine rice", category: "pantry",
      quantity: 5, unit: "kg", storage: "pantry",
      purchaseDate: daysFromToday(-5), expiryDate: daysFromToday(200),
      dateSource: "estimated", status: "active",
    }),
    mockItem({
      id: MOCK_IDS.eggs, name: "Eggs", category: "eggs",
      quantity: 10, unit: "pcs", storage: "fridge",
      purchaseDate: daysFromToday(-4), expiryDate: daysFromToday(10),
      dateSource: "label", status: "active",
    }),
    mockItem({
      id: MOCK_IDS.bananas, name: "Bananas", category: "produce",
      quantity: 6, unit: "pcs", storage: "counter",
      purchaseDate: daysFromToday(-5), expiryDate: daysFromToday(-1),
      dateSource: "estimated", status: "eaten", outcomeAt: yesterdayEvening,
    }),
    mockItem({
      id: MOCK_IDS.friedRice, name: "Leftover fried rice", category: "leftovers",
      quantity: 1, unit: "box", storage: "fridge",
      purchaseDate: daysFromToday(-4), expiryDate: daysFromToday(-2),
      dateSource: "manual", status: "wasted", outcomeAt: yesterdayEvening,
    }),
  ];
}

// Past outcomes for the waste-learning algorithm (v3.1): [name, category, storage, quantity, unit, daysAgo, status].
// Produce: 8 resolved here + the eaten bananas = 9, 4 wasted (~44%, so the shopping list buys less).
// Dairy: 6 resolved, 1 wasted (~17%).
// Bread: 5 resolved, 0 wasted. Poultry: 3 resolved (below the 5-item minimum, so no change).
// No waste in the last 2 days, so the streak is still decided by the fried rice above.
const HISTORY: [string, Item["category"], Item["storage"], number, string, number, "eaten" | "wasted"][] = [
  ["Lettuce", "produce", "fridge", 1, "pcs", 3, "wasted"],
  ["Tomatoes", "produce", "fridge", 4, "pcs", 4, "wasted"],
  ["Spinach", "produce", "fridge", 1, "pack", 6, "wasted"],
  ["Carrots", "produce", "fridge", 6, "pcs", 8, "eaten"],
  ["Bananas", "produce", "counter", 6, "pcs", 11, "eaten"],
  ["Coriander", "produce", "fridge", 1, "pack", 13, "wasted"],
  ["Apples", "produce", "fridge", 5, "pcs", 16, "eaten"],
  ["Cucumber", "produce", "fridge", 2, "pcs", 20, "eaten"],
  ["Whole milk", "dairy", "fridge", 1, "L", 5, "eaten"],
  ["Yogurt", "dairy", "fridge", 4, "pcs", 9, "eaten"],
  ["Cheddar cheese", "dairy", "fridge", 200, "g", 12, "eaten"],
  ["Whole milk", "dairy", "fridge", 1, "L", 15, "wasted"],
  ["Butter", "dairy", "fridge", 250, "g", 19, "eaten"],
  ["Yogurt", "dairy", "fridge", 4, "pcs", 23, "eaten"],
  ["White bread", "bread", "pantry", 1, "pack", 4, "eaten"],
  ["Wholemeal bread", "bread", "pantry", 1, "pack", 10, "eaten"],
  ["Roti canai", "bread", "freezer", 5, "pcs", 14, "eaten"],
  ["White bread", "bread", "pantry", 1, "pack", 18, "eaten"],
  ["Buns", "bread", "pantry", 6, "pcs", 22, "eaten"],
  ["Chicken thighs", "poultry", "fridge", 500, "g", 7, "eaten"],
  ["Chicken breast", "poultry", "fridge", 500, "g", 14, "eaten"],
  ["Chicken wings", "poultry", "fridge", 1, "kg", 21, "eaten"],
];

/**
 * About 3 weeks of eaten/wasted items for waste learning and the seed.
 * Kept separate from getMockItems(), so the frontend mocks and getMockStats() don't change.
 */
export function getMockHistory(): Item[] {
  return HISTORY.map(([name, category, storage, quantity, unit, daysAgo, status], i) => {
    const outcomeDay = daysFromToday(-daysAgo);
    return mockItem({
      id: `00000000-0000-4000-8000-${String(100 + i).padStart(12, "0")}`,
      name, category, quantity, unit, storage,
      purchaseDate: daysFromToday(-daysAgo - 5),
      expiryDate: status === "wasted" ? daysFromToday(-daysAgo - 1) : outcomeDay,
      dateSource: tierForCategory(category) === "strict" ? "label" : "estimated",
      status,
      outcomeAt: klDateTime(outcomeDay, "20:00"),
    });
  });
}

/** Active items only, as GET /api/items returns them. */
export function getMockActiveItems(): Item[] {
  return getMockItems().filter((i) => i.status === "active");
}

/**
 * Matches getMockItems(): 1 eaten, 1 wasted.
 * Streak = 1: nothing wasted today, but the fried rice was wasted yesterday.
 */
export function getMockStats(): Stats {
  return { itemsEaten: 1, itemsWasted: 1, streakDays: 1 };
}

/** What <Scanner /> might return for a carton of milk with a readable date. */
export function getMockScanResult(): ScanResult {
  const labelDate = daysFromToday(5);
  return {
    name: "Fresh milk 1L",
    brand: "Example Dairy",
    barcode: "9550000000001",
    categoryHint: "en:milks",
    labelExpiryDate: labelDate,
    ocrRawText: `EXP ${labelDate}`,
    ocrConfidence: 0.92,
  };
}

/** Two estimate outcomes, so the Add Item screen can test both UI states. */
export function getMockEstimates(): { fromLabel: EstimateResponse; needsDate: EstimateResponse } {
  return {
    fromLabel: {
      category: "dairy", tier: "strict",
      expiryDate: daysFromToday(5), dateSource: "label",
      needsUserDate: false,
    },
    needsDate: {
      category: "produce", tier: "estimated",
      expiryDate: daysFromToday(2), dateSource: "estimated",
      needsUserDate: true, note: "Low-confidence match, please check the date",
    },
  };
}

/** Sample recipes built on the mock inventory (no expired items used). */
export function getMockRecipes(): Recipe[] {
  return [
    {
      id: "recipe-1", title: "Chicken and spinach stir-fry", servings: 2, timeMinutes: 20,
      ingredients: [
        { name: "Chicken breast", amount: "300 g", fromInventoryItemId: MOCK_IDS.chicken },
        { name: "Baby spinach", amount: "1 pack", fromInventoryItemId: MOCK_IDS.spinach },
        { name: "Jasmine rice", amount: "200 g", fromInventoryItemId: MOCK_IDS.rice },
        { name: "Garlic", amount: "3 cloves", missing: true },
        { name: "Soy sauce", amount: "2 tbsp", missing: true },
      ],
      steps: [
        "Cook the rice.",
        "Slice the chicken and stir-fry with garlic until cooked through.",
        "Add the spinach and soy sauce, toss until wilted, and serve over rice.",
      ],
      usesExpiringItemIds: [MOCK_IDS.chicken, MOCK_IDS.spinach],
      wasteScore: 0.9,
    },
    {
      id: "recipe-2", title: "Spinach omelette", servings: 1, timeMinutes: 10,
      ingredients: [
        { name: "Eggs", amount: "3", fromInventoryItemId: MOCK_IDS.eggs },
        { name: "Baby spinach", amount: "1 handful", fromInventoryItemId: MOCK_IDS.spinach },
        { name: "Whole milk", amount: "50 ml", fromInventoryItemId: MOCK_IDS.milk },
        { name: "Cheddar cheese", amount: "30 g", missing: true },
      ],
      steps: [
        "Whisk the eggs with the milk.",
        "Wilt the spinach in a pan, pour in the eggs and cook until set.",
        "Add the cheese, fold and serve.",
      ],
      usesExpiringItemIds: [MOCK_IDS.spinach, MOCK_IDS.milk],
      wasteScore: 0.7,
    },
  ];
}

/** Shopping list for both mock recipes: only what's missing from stock. */
export function getMockShoppingList(): ShoppingListItem[] {
  return [
    { name: "Garlic", quantity: 3, unit: "cloves", reason: "Needed for Chicken and spinach stir-fry; you have 0", alreadyHave: 0 },
    { name: "Soy sauce", quantity: 1, unit: "bottle", reason: "Needed for Chicken and spinach stir-fry; you have 0", alreadyHave: 0 },
    { name: "Cheddar cheese", quantity: 30, unit: "g", reason: "Needed for Spinach omelette; you have 0", alreadyHave: 0 },
  ];
}
