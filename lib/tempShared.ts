// TEMPORARY: Delete once Harneil merges /shared/types.ts, /shared/dates.ts, /shared/mock.ts

export type Tier = "strict" | "estimated";
export type DateSource = "label" | "estimated" | "manual";
export type Storage = "fridge" | "freezer" | "pantry" | "counter";
export type ItemStatus = "active" | "eaten" | "wasted";
export type Category =
  | "meat"
  | "poultry"
  | "fish"
  | "dairy"
  | "eggs"
  | "deli"
  | "leftovers"
  | "produce"
  | "bread"
  | "pantry"
  | "frozen"
  | "beverage"
  | "other";

export interface Item {
  id: string;
  name: string;
  category: Category;
  tier: Tier;
  quantity: number;
  unit: string;
  storage: Storage;
  purchaseDate: string;
  expiryDate: string;
  dateSource: DateSource;
  status: ItemStatus;
  outcomeAt?: string;
  foodkeeperId?: number;
  barcode?: string;
  imageUrl?: string;
  createdAt: string;
}

export type ExpiringItem = Item & { isExpired: boolean };

export interface Stats {
  itemsEaten: number;
  itemsWasted: number;
  streakDays: number;
}

export interface ScanResult {
  name?: string;
  brand?: string;
  barcode?: string;
  categoryHint?: string;
  labelExpiryDate?: string;
  ocrRawText?: string;
  ocrConfidence?: number;
}

export interface EstimateRequest {
  name: string;
  storage: Storage;
  purchaseDate?: string;
  categoryHint?: string;
  labelExpiryDate?: string;
}

export interface EstimateResponse {
  category: Category;
  tier: Tier;
  expiryDate: string;
  dateSource: DateSource;
  foodkeeperId?: number;
  needsUserDate: boolean;
  note?: string;
}

export interface Recipe {
  id: string;
  title: string;
  servings: number;
  timeMinutes: number;
  ingredients: {
    name: string;
    amount: string;
    fromInventoryItemId?: string;
    missing?: boolean;
  }[];
  steps: string[];
  usesExpiringItemIds: string[];
  wasteScore: number;
}

export interface ShoppingListItem {
  name: string;
  quantity: number;
  unit: string;
  reason: string;
  alreadyHave?: number;
}

export type CreateItemInput = Omit<
  Item,
  "id" | "createdAt" | "status" | "outcomeAt" | "tier" | "purchaseDate"
> & {
  purchaseDate?: string;
};

export type UpdateItemInput = Partial<
  Omit<Item, "id" | "createdAt" | "status" | "tier">
>;

// --- Date helpers (Asia/Kuala_Lumpur) ---

export function todayKL(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kuala_Lumpur",
  }).format(new Date());
}

export function daysFromToday(n: number): string {
  const [y, m, d] = todayKL().split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

// --- Category -> Tier rule ---

const STRICT_CATEGORIES = new Set<Category>([
  "meat",
  "poultry",
  "fish",
  "dairy",
  "eggs",
  "deli",
  "leftovers",
]);

export function getTierForCategory(category: Category): Tier {
  return STRICT_CATEGORIES.has(category) ? "strict" : "estimated";
}

// --- Relative-date mock items (8 items per Section 5.9) ---

export function createInitialMockItems(): Item[] {
  return [
    {
      id: "1",
      name: "Whole milk",
      category: "dairy",
      tier: "strict",
      quantity: 1,
      unit: "L",
      storage: "fridge",
      purchaseDate: daysFromToday(-3),
      expiryDate: daysFromToday(2),
      dateSource: "label",
      status: "active",
      createdAt: `${daysFromToday(-3)}T10:00:00Z`,
    },
    {
      id: "2",
      name: "Baby spinach",
      category: "produce",
      tier: "estimated",
      quantity: 1,
      unit: "pack",
      storage: "fridge",
      purchaseDate: daysFromToday(-2),
      expiryDate: daysFromToday(3),
      dateSource: "estimated",
      foodkeeperId: 1234,
      status: "active",
      createdAt: `${daysFromToday(-2)}T10:00:00Z`,
    },
    {
      id: "3",
      name: "Chicken breast",
      category: "poultry",
      tier: "strict",
      quantity: 500,
      unit: "g",
      storage: "fridge",
      purchaseDate: daysFromToday(-1),
      expiryDate: daysFromToday(1),
      dateSource: "manual",
      status: "active",
      createdAt: `${daysFromToday(-1)}T10:00:00Z`,
    },
    {
      id: "4",
      name: "Yogurt",
      category: "dairy",
      tier: "strict",
      quantity: 1,
      unit: "pack",
      storage: "fridge",
      purchaseDate: daysFromToday(-10),
      expiryDate: daysFromToday(-2),
      dateSource: "label",
      status: "active",
      createdAt: `${daysFromToday(-10)}T10:00:00Z`,
    },
    {
      id: "5",
      name: "Jasmine rice",
      category: "pantry",
      tier: "estimated",
      quantity: 2,
      unit: "kg",
      storage: "pantry",
      purchaseDate: daysFromToday(-14),
      expiryDate: daysFromToday(200),
      dateSource: "estimated",
      foodkeeperId: 2045,
      status: "active",
      createdAt: `${daysFromToday(-14)}T10:00:00Z`,
    },
    {
      id: "6",
      name: "Eggs",
      category: "eggs",
      tier: "strict",
      quantity: 12,
      unit: "pcs",
      storage: "fridge",
      purchaseDate: daysFromToday(-4),
      expiryDate: daysFromToday(10),
      dateSource: "label",
      status: "active",
      createdAt: `${daysFromToday(-4)}T10:00:00Z`,
    },
    {
      id: "7",
      name: "Bananas",
      category: "produce",
      tier: "estimated",
      quantity: 6,
      unit: "pcs",
      storage: "counter",
      purchaseDate: daysFromToday(-6),
      expiryDate: daysFromToday(-1),
      dateSource: "estimated",
      status: "eaten",
      outcomeAt: `${daysFromToday(-2)}T18:00:00Z`,
      createdAt: `${daysFromToday(-6)}T10:00:00Z`,
    },
    {
      id: "8",
      name: "Leftover fried rice",
      category: "leftovers",
      tier: "strict",
      quantity: 1,
      unit: "box",
      storage: "fridge",
      purchaseDate: daysFromToday(-5),
      expiryDate: daysFromToday(-2),
      dateSource: "manual",
      status: "wasted",
      outcomeAt: `${daysFromToday(-2)}T09:00:00Z`,
      createdAt: `${daysFromToday(-5)}T10:00:00Z`,
    },
  ];
}