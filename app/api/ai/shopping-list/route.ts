import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateShoppingList } from "@/ai/shoppingList";
import { CATEGORIES, recipeSchema } from "@/ai/schemas";
import { getTestingLLMOverride } from "@/ai/testing/override";
import type { Item, Recipe } from "@/shared/types";

const itemSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  category: z.enum(CATEGORIES),
  tier: z.enum(["strict", "estimated"]),
  quantity: z.number(),
  unit: z.string(),
  storage: z.enum(["fridge", "freezer", "pantry", "counter"]),
  purchaseDate: z.string(),
  expiryDate: z.string(),
  dateSource: z.enum(["label", "estimated", "manual"]),
  status: z.enum(["active", "eaten", "wasted"]),
  outcomeAt: z.string().optional(),
  foodkeeperId: z.number().optional(),
  barcode: z.string().optional(),
  imageUrl: z.string().optional(),
  createdAt: z.string(),
});

const shoppingListRequestSchema = z.object({
  inventory: z.array(itemSchema),
  plannedRecipes: z.array(recipeSchema),
});

export async function POST(req: NextRequest) {
  try {
    const body: unknown = await req.json().catch(() => null);
    const parsed = shoppingListRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request body" },
        { status: 400 }
      );
    }

    const override = getTestingLLMOverride(req);
    const list = await generateShoppingList(
      parsed.data.inventory as Item[],
      parsed.data.plannedRecipes as Recipe[],
      override
    );

    return NextResponse.json({ list }, { status: 200 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to generate shopping list";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}