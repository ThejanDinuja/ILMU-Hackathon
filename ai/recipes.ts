import { z } from "zod";
import { callLLM, extractJsonObject } from "./LLM";
import { recipeSchema } from "./schemas";
import type { TestingLLMOverride } from "./testing/override";
import type { Item, Recipe } from "@/shared/types";

export interface GenerateRecipesOptions {
  preferences?: string[];
  servings?: number;
  mode?: "expiry_first" | "available";
  craving?: string;
}

const recipesResponseSchema = z.object({
  recipes: z.array(recipeSchema),
});

function daysUntilExpiry(expiryDateStr: string, now: Date): number {
  const expiry = new Date(expiryDateStr);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfExpiry = new Date(
    expiry.getFullYear(),
    expiry.getMonth(),
    expiry.getDate()
  );
  return Math.round(
    (startOfExpiry.getTime() - startOfToday.getTime()) / (1000 * 60 * 60 * 24)
  );
}

export async function generateRecipes(
  inventory: Item[],
  options: GenerateRecipesOptions = {},
  override?: TestingLLMOverride
): Promise<Recipe[]> {
  const now = new Date();
  const activeItems = inventory.filter((item) => item.status === "active");

  // Strict items use a 2-day urgency window; estimated items use a 3-day window.
  const expiringItems = activeItems.filter((item) => {
    const days = daysUntilExpiry(item.expiryDate, now);
    if (item.tier === "strict") return days <= 2;
    return days >= 0 && days <= 3;
  });

  const expiringIds = new Set(expiringItems.map((i) => i.id));
  const servings = options.servings ?? 2;
  const mode = options.mode ?? "expiry_first";

  const systemPrompt = [
    "You are PantryPal's recipe generator focused on reducing household food waste.",
    "Prioritize items in EXPIRING_ITEMS when mode is 'expiry_first' or when urgent items exist.",
    `Scale ingredient quantities for ${servings} serving(s).`,
    "Never mark an expiring item as missing if it is in the user's active inventory.",
    'Respond ONLY with a JSON object of shape: {"recipes":[...]}',
    "Each recipe must include: id, title, servings, timeMinutes, ingredients ([{name, amount, fromInventoryItemId?, missing}]), steps (string[]), usesExpiringItemIds (string[]), wasteScore (0..1).",
  ].join(" ");

  const userPrompt = JSON.stringify({
    mode,
    servings,
    preferences: options.preferences ?? [],
    craving: options.craving ?? null,
    expiringItems: expiringItems.map((i) => ({
      id: i.id,
      name: i.name,
      category: i.category,
      tier: i.tier,
      quantity: i.quantity,
      unit: i.unit,
      expiryDate: i.expiryDate,
    })),
    availableInventory: activeItems.map((i) => ({
      id: i.id,
      name: i.name,
      category: i.category,
      tier: i.tier,
      quantity: i.quantity,
      unit: i.unit,
      expiryDate: i.expiryDate,
    })),
  });

  const res = await callLLM({
    systemPrompt,
    userPrompt,
    jsonMode: true,
    temperature: 0.4,
    ...override,
  });

  const rawJson = extractJsonObject(res.text);
  const parsed = recipesResponseSchema.safeParse(rawJson);

  if (!parsed.success) {
    throw new Error(
      `Invalid recipes response: ${parsed.error.issues[0]?.message ?? "schema mismatch"}`
    );
  }

  return parsed.data.recipes.map((recipe, idx) => {
    const referencedIds = recipe.ingredients
      .map((ing) =>
        "fromInventoryItemId" in ing && typeof ing.fromInventoryItemId === "string"
          ? ing.fromInventoryItemId
          : undefined
      )
      .filter((id): id is string => Boolean(id));

    const derivedExpiring = Array.from(
      new Set([
        ...(recipe.usesExpiringItemIds ?? []),
        ...referencedIds.filter((id) => expiringIds.has(id)),
      ])
    );

    const hasLinkedInventory = recipe.ingredients.some(
      (ing) =>
        "fromInventoryItemId" in ing &&
        typeof ing.fromInventoryItemId === "string" &&
        ing.fromInventoryItemId.length > 0
    );

    const computedWasteScore =
      typeof recipe.wasteScore === "number"
        ? Math.max(0, Math.min(1, recipe.wasteScore))
        : Math.max(
            0.1,
            Math.min(
              1,
              derivedExpiring.length * 0.35 + (hasLinkedInventory ? 0.25 : 0)
            )
          );

    return {
      ...recipe,
      id: recipe.id || `recipe-${idx + 1}`,
      servings: recipe.servings || servings,
      usesExpiringItemIds: derivedExpiring,
      wasteScore: computedWasteScore,
    } as Recipe;
  });
}