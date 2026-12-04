import { z } from "zod";
import { callLLM, extractJsonObject } from "./LLM";
import { CATEGORIES } from "./schemas";
import type { TestingLLMOverride } from "./testing/override";

export interface MatchResult {
  foodkeeperId: number | null;
  category: (typeof CATEGORIES)[number];
  confidence: number;
}

const matchResponseSchema = z.object({
  foodkeeperId: z.number().int().nullable().optional(),
  category: z.enum(CATEGORIES),
  confidence: z.number().min(0).max(1),
});

const FALLBACK_MATCH: MatchResult = {
  foodkeeperId: null,
  category: "other",
  confidence: 0.25,
};

export async function matchItem(
  name: string,
  categoryHint?: string,
  override?: TestingLLMOverride
): Promise<MatchResult> {
  const systemPrompt = [
    "You classify grocery/pantry items into categories and optional USDA FoodKeeper IDs.",
    `Allowed categories: ${CATEGORIES.join(", ")}.`,
    'Respond ONLY with a JSON object matching: {"foodkeeperId": number | null, "category": string, "confidence": number}.',
    "confidence must be between 0 and 1.",
  ].join(" ");

  const userPrompt = [
    `Item name: ${name}`,
    categoryHint ? `Category hint: ${categoryHint}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const res = await callLLM({
      systemPrompt,
      userPrompt,
      jsonMode: true,
      temperature: 0.1,
      ...override,
    });

    const parsedJson = extractJsonObject(res.text);
    const validated = matchResponseSchema.safeParse(parsedJson);

    if (!validated.success) {
      return FALLBACK_MATCH;
    }

    return {
      foodkeeperId: validated.data.foodkeeperId ?? null,
      category: validated.data.category,
      confidence: Math.max(0, Math.min(1, validated.data.confidence)),
    };
  } catch {
    return FALLBACK_MATCH;
  }
}