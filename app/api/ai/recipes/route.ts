import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateRecipes } from "@/ai/recipes";
import { CATEGORIES } from "@/ai/schemas";
import { getTestingLLMOverride } from "@/ai/testing/override";
import type { Item } from "@/shared/types";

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

const recipesRequestSchema = z.object({
  inventory: z.array(itemSchema),
  preferences: z.array(z.string()).optional(),
  servings: z.number().int().positive().max(30).optional(),
  mode: z.enum(["expiry_first", "available"]).optional(),
  craving: z.string().trim().max(120).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body: unknown = await req.json().catch(() => null);
    const parsed = recipesRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request body" },
        { status: 400 }
      );
    }

    const override = getTestingLLMOverride(req);
    const recipes = await generateRecipes(
      parsed.data.inventory as Item[],
      {
        preferences: parsed.data.preferences,
        servings: parsed.data.servings,
        mode: parsed.data.mode,
        craving: parsed.data.craving,
      },
      override
    );

    return NextResponse.json({ recipes }, { status: 200 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to generate recipes";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}