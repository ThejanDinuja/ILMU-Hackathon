import {
  Category,
  CreateItemInput,
  EstimateRequest,
  EstimateResponse,
  ExpiringItem,
  Item,
  Recipe,
  ShoppingListItem,
  Stats,
  UpdateItemInput,
  createInitialMockItems,
  daysFromToday,
  getTierForCategory,
  todayKL,
} from "./tempShared";

const STORAGE_KEY = "foodwaste_mock_items_v1";

function loadItems(): Item[] {
  if (typeof window === "undefined") return createInitialMockItems();
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    const initial = createInitialMockItems();
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
    return initial;
  }
  try {
    return JSON.parse(raw) as Item[];
  } catch {
    return createInitialMockItems();
  }
}

function saveItems(items: Item[]): void {
  if (typeof window !== "undefined") {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }
}

function delay(ms = 120): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function inferCategory(name: string, hint?: string): {
  category: Category;
  days: number;
  confidence: number;
  foodkeeperId?: number;
} {
  const text = `${name} ${hint ?? ""}`.toLowerCase();
  if (/chicken|turkey|duck/.test(text))
    return { category: "poultry", days: 2, confidence: 0.92, foodkeeperId: 101 };
  if (/beef|pork|lamb|steak/.test(text))
    return { category: "meat", days: 3, confidence: 0.9, foodkeeperId: 102 };
  if (/fish|salmon|tuna|shrimp|prawn/.test(text))
    return { category: "fish", days: 2, confidence: 0.9, foodkeeperId: 103 };
  if (/milk|yogurt|cheese|cream|butter/.test(text))
    return { category: "dairy", days: 5, confidence: 0.88, foodkeeperId: 104 };
  if (/egg/.test(text))
    return { category: "eggs", days: 21, confidence: 0.95, foodkeeperId: 105 };
  if (/leftover|cooked/.test(text))
    return { category: "leftovers", days: 3, confidence: 0.85, foodkeeperId: 106 };
  if (/spinach|lettuce|tomato|banana|apple|carrot|broccoli|avocado|onion/.test(text))
    return { category: "produce", days: 5, confidence: 0.86, foodkeeperId: 1234 };
  if (/bread|bun|loaf|toast/.test(text))
    return { category: "bread", days: 5, confidence: 0.85, foodkeeperId: 108 };
  if (/rice|pasta|flour|oil|sauce|beans/.test(text))
    return { category: "pantry", days: 180, confidence: 0.9, foodkeeperId: 2045 };
  if (/frozen|ice cream/.test(text))
    return { category: "frozen", days: 90, confidence: 0.85, foodkeeperId: 110 };
  if (/juice|soda|drink|tea|coffee/.test(text))
    return { category: "beverage", days: 14, confidence: 0.8, foodkeeperId: 111 };

  // Low-confidence fallback (< 0.6 triggers needsUserDate)
  return { category: "other", days: 2, confidence: 0.4 };
}

export const mockApi = {
  async getItems(): Promise<{ items: Item[] }> {
    await delay();
    const active = loadItems()
      .filter((i) => i.status === "active")
      .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
    return { items: active };
  },

  async createItem(input: CreateItemInput): Promise<{ item: Item }> {
    await delay();
    const items = loadItems();
    const newItem: Item = {
      ...input,
      id: crypto.randomUUID(),
      tier: getTierForCategory(input.category),
      purchaseDate: input.purchaseDate || todayKL(),
      status: "active",
      createdAt: new Date().toISOString(),
    };
    saveItems([...items, newItem]);
    return { item: newItem };
  },

  async updateItem(id: string, patch: UpdateItemInput): Promise<{ item: Item }> {
    await delay();
    const items = loadItems();
    const idx = items.findIndex((i) => i.id === id);
    if (idx === -1) throw new Error("Item not found");

    const current = items[idx];
    const nextCategory = patch.category ?? current.category;
    const updated: Item = {
      ...current,
      ...patch,
      id: current.id,
      createdAt: current.createdAt,
      status: current.status,
      category: nextCategory,
      tier: getTierForCategory(nextCategory),
      dateSource: patch.expiryDate ? "manual" : (patch.dateSource ?? current.dateSource),
    };

    items[idx] = updated;
    saveItems(items);
    return { item: updated };
  },

  async deleteItem(id: string): Promise<{ ok: true }> {
    await delay();
    const items = loadItems();
    const next = items.filter((i) => i.id !== id);
    if (next.length === items.length) throw new Error("Item not found");
    saveItems(next);
    return { ok: true };
  },

  async markEaten(id: string): Promise<{ item: Item }> {
    await delay();
    const items = loadItems();
    const idx = items.findIndex((i) => i.id === id);
    if (idx === -1) throw new Error("Item not found");
    if (items[idx].status !== "active") throw new Error("Item is not active");

    items[idx] = {
      ...items[idx],
      status: "eaten",
      outcomeAt: new Date().toISOString(),
    };
    saveItems(items);
    return { item: items[idx] };
  },

  async markWasted(id: string): Promise<{ item: Item }> {
    await delay();
    const items = loadItems();
    const idx = items.findIndex((i) => i.id === id);
    if (idx === -1) throw new Error("Item not found");
    if (items[idx].status !== "active") throw new Error("Item is not active");

    items[idx] = {
      ...items[idx],
      status: "wasted",
      outcomeAt: new Date().toISOString(),
    };
    saveItems(items);
    return { item: items[idx] };
  },

  async getExpiringItems(
    days = 3,
    includeExpired = false
  ): Promise<{ items: ExpiringItem[] }> {
    await delay();
    const today = todayKL();
    const cutoff = daysFromToday(days);

    const matching = loadItems()
      .filter((item) => item.status === "active")
      .filter((item) => {
        const isExpired = item.expiryDate < today;
        if (isExpired) return includeExpired;
        return item.expiryDate <= cutoff;
      })
      .map<ExpiringItem>((item) => ({
        ...item,
        isExpired: item.expiryDate < today,
      }))
      .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));

    return { items: matching };
  },

  async estimateExpiry(req: EstimateRequest): Promise<{ estimate: EstimateResponse }> {
    await delay(200);
    const match = inferCategory(req.name, req.categoryHint);
    const tier = getTierForCategory(match.category);

    if (req.labelExpiryDate) {
      return {
        estimate: {
          category: match.category,
          tier,
          expiryDate: req.labelExpiryDate,
          dateSource: "label",
          foodkeeperId: match.foodkeeperId,
          needsUserDate: false,
        },
      };
    }

    const lowConfidence = match.confidence < 0.6;
    const needsUserDate = tier === "strict" || lowConfidence;
    const shelfDays = lowConfidence
      ? 2
      : req.storage === "freezer"
      ? Math.max(match.days, 60)
      : match.days;

    return {
      estimate: {
        category: match.category,
        tier,
        expiryDate: daysFromToday(shelfDays),
        dateSource: "estimated",
        foodkeeperId: match.foodkeeperId,
        needsUserDate,
        note: lowConfidence
          ? "Low-confidence match, please check the date"
          : tier === "strict"
          ? "Conservative default used — please check the printed Use by date"
          : undefined,
      },
    };
  },

  async subscribeNotifications(
    _subscription: PushSubscriptionJSON
  ): Promise<{ ok: true }> {
    await delay();
    return { ok: true };
  },

  async getStats(): Promise<{ stats: Stats }> {
    await delay();
    const items = loadItems();
    const itemsEaten = items.filter((i) => i.status === "eaten").length;
    const itemsWasted = items.filter((i) => i.status === "wasted").length;

    if (items.length === 0) {
      return { stats: { itemsEaten: 0, itemsWasted: 0, streakDays: 0 } };
    }

    // Count consecutive days back from today with no wasted items
    const wastedDates = new Set(
      items
        .filter((i) => i.status === "wasted" && i.outcomeAt)
        .map((i) => i.outcomeAt!.slice(0, 10))
    );
    const earliestDate = items
      .map((i) => i.createdAt.slice(0, 10))
      .sort()[0];

    let streakDays = 0;
    for (let offset = 0; offset < 365; offset++) {
      const date = daysFromToday(-offset);
      if (date < earliestDate) break;
      if (wastedDates.has(date)) break;
      streakDays++;
    }

    return { stats: { itemsEaten, itemsWasted, streakDays } };
  },

  async getRecipes(
    inventory: Item[],
    _preferences?: string[]
  ): Promise<{ recipes: Recipe[] }> {
    await delay(300);
    const today = todayKL();
    const usable = inventory.filter(
      (i) => i.status === "active" && !(i.tier === "strict" && i.expiryDate < today)
    );
    const findBy = (re: RegExp) => usable.find((i) => re.test(i.name.toLowerCase()));

    const chicken = findBy(/chicken/);
    const spinach = findBy(/spinach/);
    const milk = findBy(/milk/);
    const eggs = findBy(/egg/);
    const rice = findBy(/rice/);

    const recipes: Recipe[] = [
      {
        id: "r-1",
        title: "Garlic Chicken & Spinach Rice Bowl",
        servings: 2,
        timeMinutes: 20,
        ingredients: [
          { name: "Chicken breast", amount: "300g", fromInventoryItemId: chicken?.id, missing: !chicken },
          { name: "Baby spinach", amount: "1 pack", fromInventoryItemId: spinach?.id, missing: !spinach },
          { name: "Jasmine rice", amount: "1 cup", fromInventoryItemId: rice?.id, missing: !rice },
          { name: "Garlic", amount: "3 cloves", missing: true },
          { name: "Soy sauce", amount: "2 tbsp", missing: true },
        ],
        steps: [
          "Cook jasmine rice according to package directions.",
          "Dice chicken breast and sear in a hot pan for 6–7 minutes until cooked through.",
          "Add minced garlic and soy sauce, toss for 1 minute.",
          "Fold in baby spinach until just wilted and serve over rice.",
        ],
        usesExpiringItemIds: [chicken?.id, spinach?.id].filter(Boolean) as string[],
        wasteScore: 0.94,
      },
      {
        id: "r-2",
        title: "Creamy Spinach & Egg Omelette",
        servings: 1,
        timeMinutes: 10,
        ingredients: [
          { name: "Eggs", amount: "3 pcs", fromInventoryItemId: eggs?.id, missing: !eggs },
          { name: "Whole milk", amount: "50 ml", fromInventoryItemId: milk?.id, missing: !milk },
          { name: "Baby spinach", amount: "1 handful", fromInventoryItemId: spinach?.id, missing: !spinach },
          { name: "Butter", amount: "1 tbsp", missing: true },
        ],
        steps: [
          "Whisk eggs with milk, salt, and pepper.",
          "Melt butter in a non-stick skillet over medium heat and wilt spinach.",
          "Pour in egg mixture, cook until set, fold and serve.",
        ],
        usesExpiringItemIds: [milk?.id, spinach?.id].filter(Boolean) as string[],
        wasteScore: 0.82,
      },
      {
        id: "r-3",
        title: "Simple Egg Fried Rice",
        servings: 2,
        timeMinutes: 15,
        ingredients: [
          { name: "Jasmine rice", amount: "2 cups cooked", fromInventoryItemId: rice?.id, missing: !rice },
          { name: "Eggs", amount: "2 pcs", fromInventoryItemId: eggs?.id, missing: !eggs },
          { name: "Spring onion", amount: "2 stalks", missing: true },
        ],
        steps: [
          "Scramble eggs in a hot wok and set aside.",
          "Stir-fry day-old rice over high heat for 3 minutes.",
          "Return eggs, season with soy sauce, and top with spring onions.",
        ],
        usesExpiringItemIds: [eggs?.id].filter(Boolean) as string[],
        wasteScore: 0.55,
      },
    ];

    return { recipes };
  },

  async getShoppingList(
    inventory: Item[],
    plannedRecipes: Recipe[]
  ): Promise<{ list: ShoppingListItem[] }> {
    await delay(250);
    const activeNames = new Map(
      inventory
        .filter((i) => i.status === "active")
        .map((i) => [i.name.toLowerCase(), i])
    );

    const list: ShoppingListItem[] = [];
    const seen = new Set<string>();

    for (const recipe of plannedRecipes) {
      for (const ing of recipe.ingredients) {
        const key = ing.name.toLowerCase();
        if (seen.has(key)) continue;

        const owned = activeNames.get(key);
        if (!owned && ing.missing) {
          seen.add(key);
          list.push({
            name: ing.name,
            quantity: 1,
            unit: ing.amount,
            reason: `Needed for ${recipe.title}; you have 0`,
            alreadyHave: 0,
          });
        }
      }
    }

    return { list };
  },
};