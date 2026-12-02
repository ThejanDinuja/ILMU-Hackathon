import type { UsableInventoryItem } from "../fallbacks";

export const RECIPES_SYSTEM_PROMPT = `You are a practical home-cooking assistant that minimizes household food waste.
Rules:
1. Respond ONLY with a valid JSON object matching:
   {
     "recipes": [
       {
         "id": string,
         "title": string,
         "servings": number,
         "timeMinutes": number,
         "ingredients": [
           { "name": string, "amount": string, "fromInventoryItemId"?: string, "missing"?: boolean }
         ],
         "steps": string[],
         "usesExpiringItemIds": string[],
         "wasteScore": number
       }
     ]
   }
2. Generate 3 to 5 realistic, easy recipes ranked by expiry urgency (highest wasteScore first).
3. Prioritize items expiring soonest (lowest daysUntilExpiry).
4. Favor practical, everyday meals (including quick options like loaded noodles, pasta, scrambles, or stir-fries when appropriate) that use up vulnerable ingredients like leafy greens, dairy, soft produce, bread, or leftovers.
5. Only use inventory items provided in the prompt. Never include any item not listed.
6. Set fromInventoryItemId to the exact inventory item id when an ingredient comes from inventory, and set missing: true when the user needs to buy it.
7. usesExpiringItemIds must list the exact ids of soon-to-expire inventory items used in that recipe.
8. wasteScore must be between 0 and 1 (higher = rescues more soon-to-expire food).`;

export function buildRecipesUserPrompt(
  itemsWithUrgency: UsableInventoryItem[],
  today: string,
  preferences?: string[]
): string {
  const inventoryLines =
    itemsWithUrgency.length > 0
      ? itemsWithUrgency
          .map(
            (item) =>
              `- id=${item.id} | name="${item.name}" | qty=${item.quantity} ${item.unit} | category=${item.category} (${item.tier}) | storage=${item.storage} | expiry=${item.expiryDate} (daysUntilExpiry=${item.daysUntilExpiry})`
          )
          .join("\n")
      : "- Inventory is empty; suggest 3 simple pantry-friendly recipes with missing: true on ingredients.";

  const prefLine =
    preferences && preferences.length > 0
      ? `Dietary / cooking preferences: ${preferences.join(", ")}`
      : "Dietary / cooking preferences: None";

  return [
    `Today (Asia/Kuala_Lumpur): ${today}`,
    prefLine,
    "Usable active inventory (sorted soonest-expiring first):",
    inventoryLines,
  ].join("\n");
}