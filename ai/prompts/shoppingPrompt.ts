import type { Recipe } from "@/shared/types";
import type { UsableInventoryItem } from "../fallbacks";

export const SHOPPING_SYSTEM_PROMPT = `You generate a practical grocery shopping list from planned recipes and current household inventory.
Rules:
1. Respond ONLY with a valid JSON object matching:
   {
     "list": [
       {
         "name": string,
         "quantity": number,
         "unit": string,
         "reason": string,
         "alreadyHave"?: number
       }
     ]
   }
2. Subtract what the household already has in usable active inventory (and ignore items that are already available enough or not needed by the planned recipes).
3. Only include items that are actually missing or insufficient for the planned recipes.
4. "quantity" must be a positive number; "unit" should be a clear unit ("pcs", "g", "L", "pack", "cup", "tbsp", etc.).
5. "reason" must explain which planned recipe needs it and what is currently in stock (e.g. "Needed for Spinach omelette; you have 0").
6. When a matching item exists in stock (even if partially used or zero), set "alreadyHave" to the current stock quantity in matching/comparable terms when clear.`;

export function buildShoppingUserPrompt(
  usableInventory: UsableInventoryItem[],
  plannedRecipes: Recipe[]
): string {
  const inventoryLines =
    usableInventory.length > 0
      ? usableInventory
          .map(
            (item) =>
              `- id=${item.id} | name="${item.name}" | qty=${item.quantity} ${item.unit} | category=${item.category} (${item.tier}) | expiry=${item.expiryDate}`
          )
          .join("\n")
      : "- None in usable active inventory.";

  const recipeLines =
    plannedRecipes.length > 0
      ? plannedRecipes
          .map((recipe, idx) => {
            const ingList = recipe.ingredients
              .map(
                (ing) =>
                  `${ing.name} (${ing.amount}${ing.missing ? ", marked missing" : ""})`
              )
              .join("; ");
            return `${idx + 1}. "${recipe.title}" (servings=${recipe.servings}) -> Ingredients: ${ingList}`;
          })
          .join("\n")
      : "- No planned recipes provided.";

  return [
    "Usable active inventory:",
    inventoryLines,
    "Planned recipes:",
    recipeLines,
  ].join("\n");
}