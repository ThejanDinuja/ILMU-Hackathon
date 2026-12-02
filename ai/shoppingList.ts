import { z } from "zod";
import { callLLM, extractJsonObject } from "./LLM";
import { shoppingListItemSchema } from "./schemas";
import type { TestingLLMOverride } from "./testing/override";
import type { Item, Recipe } from "@/shared/types";

export interface ShoppingListEntry {
  name: string;
  quantity: number;
  unit: string;
  reason: string;
  alreadyHave: number;
}

const shoppingListResponseSchema = z.object({
  list: z.array(shoppingListItemSchema),
});

export async function generateShoppingList(
  inventory: Item[],
  plannedRecipes: Recipe[],
  override?: TestingLLMOverride
): Promise<ShoppingListEntry[]> {
  const activeItems = inventory.filter((item) => item.status === "active");

  const systemPrompt = [
    "You generate a consolidated grocery shopping list from planned recipes and current active inventory.",
    "Subtract quantities already available in active inventory (alreadyHave) and do not add items already covered unless more is needed.",
    "Include clear reasons referencing the planned recipe(s) and what the user already has.",
    'Respond ONLY with a JSON object of shape: {"list":[{"name":string,"quantity":number,"unit":string,"reason":string,"alreadyHave":number}]}.',
  ].join(" ");

  const userPrompt = JSON.stringify({
    activeInventory: activeItems.map((i) => ({
      id: i.id,
      name: i.name,
      category: i.category,
      quantity: i.quantity,
      unit: i.unit,
      expiryDate: i.expiryDate,
    })),
    plannedRecipes: plannedRecipes.map((r) => ({
      id: r.id,
      title: r.title,
      servings: r.servings,
      ingredients: r.ingredients,
    })),
  });

  const res = await callLLM({
    systemPrompt,
    userPrompt,
    jsonMode: true,
    temperature: 0.2,
    ...override,
  });

  const rawJson = extractJsonObject(res.text);
  const parsed = shoppingListResponseSchema.safeParse(rawJson);

  if (!parsed.success) {
    throw new Error(
      `Invalid shopping list response: ${parsed.error.issues[0]?.message ?? "schema mismatch"}`
    );
  }

  return parsed.data.list.map((entry) => ({
    name: entry.name,
    quantity: Math.max(0, entry.quantity),
    unit: entry.unit,
    reason: entry.reason,
    alreadyHave: Math.max(0, entry.alreadyHave ?? 0),
  }));
}