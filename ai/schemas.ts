import { z } from "zod";

export const CATEGORIES = [
  "meat",
  "poultry",
  "fish",
  "dairy",
  "eggs",
  "deli",
  "leftovers",
  "produce",
  "bread",
  "pantry",
  "frozen",
  "beverage",
  "other",
] as const;

export type AICategory = (typeof CATEGORIES)[number];

export const matchOutputSchema = z.object({
  foodkeeperId: z.number().int().nonnegative(),
  category: z.enum(CATEGORIES),
  confidence: z.number().min(0).max(1),
});

export type MatchOutput = z.infer<typeof matchOutputSchema>;

export const recipeIngredientSchema = z.object({
  name: z.string().min(1),
  amount: z.string().min(1),
  fromInventoryItemId: z.string().min(1).optional(),
  missing: z.boolean().optional(),
});

export const recipeSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  servings: z.number().int().positive(),
  timeMinutes: z.number().int().positive(),
  ingredients: z.array(recipeIngredientSchema).min(1),
  steps: z.array(z.string().min(1)).min(1),
  usesExpiringItemIds: z.array(z.string()),
  wasteScore: z.number().min(0).max(1),
});

export const recipesOutputSchema = z.object({
  recipes: z.array(recipeSchema).min(1).max(6),
});

export const shoppingListItemSchema = z.object({
  name: z.string().min(1),
  quantity: z.number().positive(),
  unit: z.string().min(1),
  reason: z.string().min(1),
  alreadyHave: z.number().nonnegative().optional(),
});

export const shoppingListOutputSchema = z.object({
  list: z.array(shoppingListItemSchema),
});