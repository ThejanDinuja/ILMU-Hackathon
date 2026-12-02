import type { Item, Recipe, ShoppingListItem } from "@/shared/types";
import { filterUsableItems } from "./recipes";
import { callLLM, extractJsonObject } from "./LLM";
import { buildShoppingUserPrompt, SHOPPING_SYSTEM_PROMPT } from "./prompts/shoppingPrompt";
import { shoppingListOutputSchema } from "./schemas";
import type { UsableInventoryItem } from "./fallbacks";

function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\b(fresh|organic|baby|large|small|sliced|chopped|cooked|raw|frozen)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function findMatchingStockItem(
  ingredientName: string,
  usableInventory: UsableInventoryItem[]
): UsableInventoryItem | undefined {
  const target = normalizeName(ingredientName);
  if (!target) return undefined;

  return usableInventory.find((inv) => {
    const invNorm = normalizeName(inv.name);
    if (!invNorm) return false;
    if (invNorm === target || invNorm.includes(target) || target.includes(invNorm)) {
      return true;
    }
    const targetTokens = target.split(" ").filter((t) => t.length > 2);
    const invTokens = new Set(invNorm.split(" ").filter((t) => t.length > 2));
    return targetTokens.some((tok) => invTokens.has(tok));
  });
}

function buildFallbackShoppingList(
  usableInventory: UsableInventoryItem[],
  plannedRecipes: Recipe[]
): ShoppingListItem[] {
  const aggregated = new Map<string, ShoppingListItem>();

  for (const recipe of plannedRecipes) {
    for (const ing of recipe.ingredients) {
      const stockMatch = findMatchingStockItem(ing.name, usableInventory);
      const isExplicitlyMissing = ing.missing === true;
      const isUnmatchedStock = !stockMatch && !ing.fromInventoryItemId;

      if (!isExplicitlyMissing && !isUnmatchedStock) {
        continue;
      }

      const key = normalizeName(ing.name) || ing.name.toLowerCase();
      const existing = aggregated.get(key);
      const alreadyHaveQty = stockMatch ? stockMatch.quantity : 0;

      if (existing) {
        existing.quantity = Number((existing.quantity + 1).toFixed(2));
        if (!existing.reason.includes(recipe.title)) {
          existing.reason = `${existing.reason}; also needed for ${recipe.title}`;
        }
      } else {
        aggregated.set(key, {
          name: ing.name.trim(),
          quantity: 1,
          unit: stockMatch?.unit || "pack",
          reason: `Needed for ${recipe.title}; you have ${alreadyHaveQty} ${stockMatch?.unit || ""}`.trim(),
          alreadyHave: alreadyHaveQty,
        });
      }
    }
  }

  return Array.from(aggregated.values());
}

export async function generateShoppingList(
  inventory: Item[],
  plannedRecipes: Recipe[]
): Promise<ShoppingListItem[]> {
  const usableInventory = filterUsableItems(inventory);

  if (!Array.isArray(plannedRecipes) || plannedRecipes.length === 0) {
    return [];
  }

  const userPrompt = buildShoppingUserPrompt(usableInventory, plannedRecipes);

  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await callLLM({
        systemPrompt: SHOPPING_SYSTEM_PROMPT,
        userPrompt,
        jsonMode: true,
        temperature: 0.2,
      });

      try {
        const json = extractJsonObject(res.text);
        const parsed = shoppingListOutputSchema.safeParse(json);
        if (parsed.success) {
          return parsed.data.list.map((entry) => {
            const matched = findMatchingStockItem(entry.name, usableInventory);
            const alreadyHave =
              typeof entry.alreadyHave === "number"
                ? entry.alreadyHave
                : matched
                  ? matched.quantity
                  : 0;

            return {
              name: entry.name.trim(),
              quantity: Number(Math.max(0.1, entry.quantity).toFixed(2)),
              unit: entry.unit.trim() || matched?.unit || "unit",
              reason: entry.reason.trim(),
              alreadyHave,
            };
          });
        }
      } catch {
        // Retry once on invalid JSON or schema mismatch
      }
    }
  } catch {
    // Fall back to deterministic stock subtraction if LLM providers fail
  }

  return buildFallbackShoppingList(usableInventory, plannedRecipes);
}