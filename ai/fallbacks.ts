import type { Recipe } from "@/shared/types";

export interface MinimalInventoryItem {
  id: string;
  name: string;
  category: string;
  tier: "strict" | "estimated";
  quantity: number;
  unit: string;
  storage: string;
  expiryDate: string;
  status: string;
}

export interface UsableInventoryItem extends MinimalInventoryItem {
  daysUntilExpiry: number;
}

interface RecipeTemplate {
  id: string;
  title: string;
  servings: number;
  timeMinutes: number;
  slotKeywords: Record<string, string[]>;
  build: (
    picks: Record<string, UsableInventoryItem | undefined>
  ) => Omit<Recipe, "usesExpiringItemIds" | "wasteScore">;
}

const RECIPE_TEMPLATES: RecipeTemplate[] = [
  {
    id: "fallback-loaded-instant-noodles",
    title: "Loaded Greens & Egg Instant Noodles",
    servings: 1,
    timeMinutes: 10,
    slotKeywords: {
      greens: ["spinach", "lettuce", "rocket", "arugula", "kale", "greens", "herb", "choy"],
      egg: ["egg"],
      protein: ["chicken", "tofu", "ham", "deli", "pork", "beef", "fish", "shrimp"],
    },
    build: ({ greens, egg, protein }) => ({
      id: "fallback-loaded-instant-noodles",
      title: "Loaded Greens & Egg Instant Noodles",
      servings: 1,
      timeMinutes: 10,
      ingredients: [
        { name: "Instant noodle pack", amount: "1 pack", missing: true },
        {
          name: greens?.name ?? "Leafy greens",
          amount: "1 handful",
          ...(greens ? { fromInventoryItemId: greens.id, missing: false } : { missing: true }),
        },
        {
          name: egg?.name ?? "Egg",
          amount: "1 pc",
          ...(egg ? { fromInventoryItemId: egg.id, missing: false } : { missing: true }),
        },
        ...(protein
          ? [
              {
                name: protein.name,
                amount: "100 g",
                fromInventoryItemId: protein.id,
                missing: false,
              },
            ]
          : []),
      ],
      steps: [
        "Boil water and cook the noodles with any protein or leafy greens in the final 1 to 2 minutes.",
        "Swirl in a beaten or whole egg until set, then stir through seasoning to taste.",
      ],
    }),
  },
  {
    id: "fallback-garlic-tomato-pasta",
    title: "One-Pan Tomato, Greens & Cheese Pasta",
    servings: 2,
    timeMinutes: 18,
    slotKeywords: {
      pasta: ["pasta", "spaghetti", "penne", "macaroni", "noodle"],
      tomato: ["tomato", "sauce", "paste", "pesto"],
      greens: ["spinach", "basil", "rocket", "kale", "greens"],
      cheese: ["cheese", "parmesan", "cheddar", "mozzarella"],
    },
    build: ({ pasta, tomato, greens, cheese }) => ({
      id: "fallback-garlic-tomato-pasta",
      title: "One-Pan Tomato, Greens & Cheese Pasta",
      servings: 2,
      timeMinutes: 18,
      ingredients: [
        {
          name: pasta?.name ?? "Pasta",
          amount: "180 g",
          ...(pasta ? { fromInventoryItemId: pasta.id, missing: false } : { missing: true }),
        },
        {
          name: tomato?.name ?? "Tomatoes or tomato sauce",
          amount: "1 cup",
          ...(tomato ? { fromInventoryItemId: tomato.id, missing: false } : { missing: true }),
        },
        {
          name: greens?.name ?? "Spinach or greens",
          amount: "1 cup",
          ...(greens ? { fromInventoryItemId: greens.id, missing: false } : { missing: true }),
        },
        {
          name: cheese?.name ?? "Grated cheese",
          amount: "3 tbsp",
          ...(cheese ? { fromInventoryItemId: cheese.id, missing: false } : { missing: true }),
        },
        { name: "Garlic & olive oil", amount: "1 tbsp", missing: true },
      ],
      steps: [
        "Cook pasta in salted boiling water until al dente, reserving a splash of pasta water.",
        "Sauté garlic and tomatoes/sauce in a pan, wilt in greens, toss with pasta and cheese, and loosen with pasta water if needed.",
      ],
    }),
  },
  {
    id: "fallback-greens-egg-scramble",
    title: "Wilted Greens, Mushroom & Egg Scramble",
    servings: 2,
    timeMinutes: 12,
    slotKeywords: {
      eggs: ["egg"],
      greens: ["spinach", "lettuce", "kale", "rocket", "greens", "herb"],
      mushroom: ["mushroom", "pepper", "onion", "tomato"],
      dairy: ["milk", "cheese", "yogurt"],
    },
    build: ({ eggs, greens, mushroom, dairy }) => ({
      id: "fallback-greens-egg-scramble",
      title: "Wilted Greens, Mushroom & Egg Scramble",
      servings: 2,
      timeMinutes: 12,
      ingredients: [
        {
          name: eggs?.name ?? "Eggs",
          amount: "3 pcs",
          ...(eggs ? { fromInventoryItemId: eggs.id, missing: false } : { missing: true }),
        },
        {
          name: greens?.name ?? "Leafy greens",
          amount: "1 cup",
          ...(greens ? { fromInventoryItemId: greens.id, missing: false } : { missing: true }),
        },
        {
          name: mushroom?.name ?? "Mushrooms or veggies",
          amount: "1/2 cup",
          ...(mushroom ? { fromInventoryItemId: mushroom.id, missing: false } : { missing: true }),
        },
        ...(dairy
          ? [
              {
                name: dairy.name,
                amount: "2 tbsp",
                fromInventoryItemId: dairy.id,
                missing: false,
              },
            ]
          : []),
      ],
      steps: [
        "Sauté mushrooms or chopped veggies over medium heat for 3 to 4 minutes.",
        "Add leafy greens until wilted, pour in whisked eggs, and gently fold until softly set.",
      ],
    }),
  },
  {
    id: "fallback-leftover-fried-rice",
    title: " Fridge-Cleanout Egg & Veggie Fried Rice",
    servings: 2,
    timeMinutes: 12,
    slotKeywords: {
      leftover: ["leftover", "rice", "cooked"],
      veggie: ["carrot", "pea", "corn", "spinach", "mushroom", "onion", "pepper"],
      protein: ["egg", "chicken", "tofu", "pork", "ham", "shrimp"],
    },
    build: ({ leftover, veggie, protein }) => ({
      id: "fallback-leftover-fried-rice",
      title: "Fridge-Cleanout Egg & Veggie Fried Rice",
      servings: 2,
      timeMinutes: 12,
      ingredients: [
        {
          name: leftover?.name ?? "Cooked rice or leftovers",
          amount: "2 cups",
          ...(leftover ? { fromInventoryItemId: leftover.id, missing: false } : { missing: true }),
        },
        {
          name: veggie?.name ?? "Mixed vegetables",
          amount: "1 cup",
          ...(veggie ? { fromInventoryItemId: veggie.id, missing: false } : { missing: true }),
        },
        {
          name: protein?.name ?? "Eggs or cooked protein",
          amount: "2 pcs",
          ...(protein ? { fromInventoryItemId: protein.id, missing: false } : { missing: true }),
        },
        { name: "Soy sauce & oil", amount: "1 tbsp", missing: true },
      ],
      steps: [
        "Heat oil in a wok or skillet and stir-fry diced veggies and protein on high heat.",
        "Add rice/leftovers, break up clumps, splash in soy sauce, and toss until hot and slightly crisp.",
      ],
    }),
  },
  {
    id: "fallback-cheesy-melt-toast",
    title: "Crispy Cheese, Tomato & Greens Melt",
    servings: 1,
    timeMinutes: 10,
    slotKeywords: {
      bread: ["bread", "toast", "wrap", "bun", "loaf"],
      cheese: ["cheese", "cheddar", "mozzarella", "slice"],
      topping: ["tomato", "ham", "deli", "spinach", "avocado", "mushroom"],
    },
    build: ({ bread, cheese, topping }) => ({
      id: "fallback-cheesy-melt-toast",
      title: "Crispy Cheese, Tomato & Greens Melt",
      servings: 1,
      timeMinutes: 10,
      ingredients: [
        {
          name: bread?.name ?? "Bread slices",
          amount: "2 slices",
          ...(bread ? { fromInventoryItemId: bread.id, missing: false } : { missing: true }),
        },
        {
          name: cheese?.name ?? "Cheese",
          amount: "1 to 2 slices",
          ...(cheese ? { fromInventoryItemId: cheese.id, missing: false } : { missing: true }),
        },
        {
          name: topping?.name ?? "Tomato or deli/greens",
          amount: "1/2 cup",
          ...(topping ? { fromInventoryItemId: topping.id, missing: false } : { missing: true }),
        },
      ],
      steps: [
        "Layer cheese and fillings between bread slices.",
        "Toast in a skillet or sandwich press over medium-low heat until golden and melted.",
      ],
    }),
  },
  {
    id: "fallback-tofu-greens-stirfry",
    title: "Crispy Tofu & Greens Garlic Stir-Fry",
    servings: 2,
    timeMinutes: 15,
    slotKeywords: {
      tofu: ["tofu", "tempeh", "chicken", "fish"],
      greens: ["spinach", "bok choy", "choy", "broccoli", "kale", "greens", "cabbage"],
      jar: ["sauce", "paste", "soy", "chili", "garlic"],
    },
    build: ({ tofu, greens, jar }) => ({
      id: "fallback-tofu-greens-stirfry",
      title: "Crispy Tofu & Greens Garlic Stir-Fry",
      servings: 2,
      timeMinutes: 15,
      ingredients: [
        {
          name: tofu?.name ?? "Tofu",
          amount: "200 g",
          ...(tofu ? { fromInventoryItemId: tofu.id, missing: false } : { missing: true }),
        },
        {
          name: greens?.name ?? "Greens",
          amount: "2 cups",
          ...(greens ? { fromInventoryItemId: greens.id, missing: false } : { missing: true }),
        },
        {
          name: jar?.name ?? "Savory sauce or paste",
          amount: "1 tbsp",
          ...(jar ? { fromInventoryItemId: jar.id, missing: false } : { missing: true }),
        },
      ],
      steps: [
        "Pan-sear cubed tofu until golden on the outside.",
        "Add greens and splash in sauce/seasoning, tossing for 2 to 3 minutes until tender-crisp.",
      ],
    }),
  },
  {
    id: "fallback-yogurt-fruit-bowl",
    title: "Soft Fruit, Berry & Yogurt Breakfast Bowl",
    servings: 1,
    timeMinutes: 5,
    slotKeywords: {
      fruit: ["berry", "berries", "strawberry", "blueberry", "banana", "peach", "mango", "fruit"],
      yogurt: ["yogurt", "yoghurt", "milk", "cream"],
      crunch: ["oat", "granola", "bread", "toast", "nut"],
    },
    build: ({ fruit, yogurt, crunch }) => ({
      id: "fallback-yogurt-fruit-bowl",
      title: "Soft Fruit, Berry & Yogurt Breakfast Bowl",
      servings: 1,
      timeMinutes: 5,
      ingredients: [
        {
          name: yogurt?.name ?? "Yogurt",
          amount: "1 cup",
          ...(yogurt ? { fromInventoryItemId: yogurt.id, missing: false } : { missing: true }),
        },
        {
          name: fruit?.name ?? "Ripe fruit or berries",
          amount: "1 cup",
          ...(fruit ? { fromInventoryItemId: fruit.id, missing: false } : { missing: true }),
        },
        {
          name: crunch?.name ?? "Oats or granola",
          amount: "1/3 cup",
          ...(crunch ? { fromInventoryItemId: crunch.id, missing: false } : { missing: true }),
        },
      ],
      steps: [
        "Spoon yogurt into a bowl and slice any soft fruit or berries.",
        "Top with fruit and crunch ingredients and serve immediately.",
      ],
    }),
  },
  {
    id: "fallback-creamy-herb-pasta",
    title: "Creamy Milk/Yogurt & Herb Pantry Pasta",
    servings: 2,
    timeMinutes: 15,
    slotKeywords: {
      dairy: ["milk", "yogurt", "cream", "cheese"],
      pasta: ["pasta", "noodle", "spaghetti", "penne"],
      herb: ["herb", "spinach", "mushroom", "pea", "garlic"],
    },
    build: ({ dairy, pasta, herb }) => ({
      id: "fallback-creamy-herb-pasta",
      title: "Creamy Milk/Yogurt & Herb Pantry Pasta",
      servings: 2,
      timeMinutes: 15,
      ingredients: [
        {
          name: pasta?.name ?? "Pasta or noodles",
          amount: "180 g",
          ...(pasta ? { fromInventoryItemId: pasta.id, missing: false } : { missing: true }),
        },
        {
          name: dairy?.name ?? "Milk or yogurt",
          amount: "1/2 cup",
          ...(dairy ? { fromInventoryItemId: dairy.id, missing: false } : { missing: true }),
        },
        {
          name: herb?.name ?? "Herbs or greens",
          amount: "1/2 cup",
          ...(herb ? { fromInventoryItemId: herb.id, missing: false } : { missing: true }),
        },
      ],
      steps: [
        "Boil pasta or noodles until tender and drain, saving a little cooking liquid.",
        "Simmer on low heat with milk/yogurt and herbs/greens until creamy, then toss with pasta.",
      ],
    }),
  },
  {
    id: "fallback-banana-bread-oat-bake",
    title: "Ripe Banana & Oat/Bread Quick Bake or Toast",
    servings: 2,
    timeMinutes: 15,
    slotKeywords: {
      banana: ["banana", "apple", "pear", "fruit"],
      base: ["bread", "oat", "flour", "egg"],
      spread: ["yogurt", "milk", "butter", "honey", "nut"],
    },
    build: ({ banana, base, spread }) => ({
      id: "fallback-banana-bread-oat-bake",
      title: "Ripe Banana & Oat/Bread Quick Bake or Toast",
      servings: 2,
      timeMinutes: 15,
      ingredients: [
        {
          name: banana?.name ?? "Ripe bananas",
          amount: "2 pcs",
          ...(banana ? { fromInventoryItemId: banana.id, missing: false } : { missing: true }),
        },
        {
          name: base?.name ?? "Bread or oats",
          amount: "2 slices / 1 cup",
          ...(base ? { fromInventoryItemId: base.id, missing: false } : { missing: true }),
        },
        {
          name: spread?.name ?? "Yogurt or spread",
          amount: "2 tbsp",
          ...(spread ? { fromInventoryItemId: spread.id, missing: false } : { missing: true }),
        },
      ],
      steps: [
        "Mash ripe bananas or slice fruit evenly.",
        "Toast or bake with your base and finish with the topping before serving.",
      ],
    }),
  },
];

function urgencyWeight(daysUntilExpiry: number): number {
  if (daysUntilExpiry <= 0) return 1.0;
  if (daysUntilExpiry === 1) return 0.9;
  if (daysUntilExpiry === 2) return 0.78;
  if (daysUntilExpiry === 3) return 0.65;
  if (daysUntilExpiry <= 7) return 0.4;
  return 0.15;
}

function matchSlot(
  usableItems: UsableInventoryItem[],
  keywords: string[],
  claimedIds: Set<string>
): UsableInventoryItem | undefined {
  const lowerKws = keywords.map((k) => k.toLowerCase());
  const candidates = usableItems.filter((item) => {
    const n = item.name.toLowerCase();
    const c = item.category.toLowerCase();
    return lowerKws.some((kw) => n.includes(kw) || c.includes(kw));
  });

  if (candidates.length === 0) return undefined;

  // Prefer unclaimed items expiring soonest first
  candidates.sort((a, b) => {
    const aClaimed = claimedIds.has(a.id) ? 1 : 0;
    const bClaimed = claimedIds.has(b.id) ? 1 : 0;
    if (aClaimed !== bClaimed) return aClaimed - bClaimed;
    return a.daysUntilExpiry - b.daysUntilExpiry;
  });

  return candidates[0];
}

/**
 * Selects recipes that minimize food waste by greedily maximizing
 * marginal coverage of soon-to-expire usable inventory items.
 */
export function selectMinimalWasteRecipes(
  usableItems: UsableInventoryItem[],
  desiredCount = 4
): Recipe[] {
  const targetCount = Math.min(5, Math.max(3, desiredCount));
  const coveredItemIds = new Set<string>();
  const picked: Recipe[] = [];
  const usedTemplateIds = new Set<string>();

  const itemMap = new Map<string, UsableInventoryItem>();
  for (const item of usableItems) {
    itemMap.set(item.id, item);
  }

  for (let step = 0; step < targetCount; step++) {
    let bestCandidate: {
      templateId: string;
      recipe: Recipe;
      score: number;
      matchedIds: string[];
    } | null = null;

    for (const tpl of RECIPE_TEMPLATES) {
      if (usedTemplateIds.has(tpl.id)) continue;

      const picks: Record<string, UsableInventoryItem | undefined> = {};
      const slotClaimed = new Set<string>();

      for (const [slot, keywords] of Object.entries(tpl.slotKeywords)) {
        const match = matchSlot(usableItems, keywords, slotClaimed);
        if (match) {
          picks[slot] = match;
          slotClaimed.add(match.id);
        }
      }

      const built = tpl.build(picks);
      const matchedIds = Array.from(
        new Set(
          built.ingredients
            .map((ing) => ing.fromInventoryItemId)
            .filter((id): id is string => Boolean(id))
        )
      );

      const missingCount = built.ingredients.filter((ing) => ing.missing).length;

      let marginalUrgencyGain = 0;
      let totalUrgency = 0;

      for (const id of matchedIds) {
        const item = itemMap.get(id);
        if (!item) continue;
        const w = urgencyWeight(item.daysUntilExpiry);
        totalUrgency += w;
        if (!coveredItemIds.has(id)) {
          marginalUrgencyGain += w * 1.5;
        }
      }

      const maxPossibleUrgency = Math.max(1, matchedIds.length);
      const wasteScore = Number(
        Math.min(1, Math.max(0.1, totalUrgency / maxPossibleUrgency)).toFixed(2)
      );

      // Higher score = rescues more uncovered urgent items with fewer missing ingredients
      const quickBonus = built.timeMinutes <= 15 ? 0.08 : 0;
      const score = marginalUrgencyGain + matchedIds.length * 0.25 - missingCount * 0.12 + quickBonus;

      if (!bestCandidate || score > bestCandidate.score) {
        bestCandidate = {
          templateId: tpl.id,
          matchedIds,
          score,
          recipe: {
            ...built,
            usesExpiringItemIds: matchedIds.filter((id) => {
              const it = itemMap.get(id);
              return it ? it.daysUntilExpiry <= 3 : false;
            }),
            wasteScore,
          },
        };
      }
    }

    if (!bestCandidate) break;

    usedTemplateIds.add(bestCandidate.templateId);
    for (const id of bestCandidate.matchedIds) {
      coveredItemIds.add(id);
    }
    picked.push(bestCandidate.recipe);
  }

  picked.sort((a, b) => b.wasteScore - a.wasteScore);
  return picked;
}

export function getFallbackRecipes(usableItems: UsableInventoryItem[]): Recipe[] {
  return selectMinimalWasteRecipes(usableItems, 4);
}