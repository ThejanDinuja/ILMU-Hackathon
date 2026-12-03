import { z } from "zod";
import { callLLM, extractJsonObject } from "./LLM";
import { CATEGORIES } from "./schemas";
import type { TestingLLMOverride } from "./testing/override";

export interface MatchResult {
  foodkeeperId: number;
  category: (typeof CATEGORIES)[number];
  confidence: number;
}

const matchResponseSchema = z.object({
  foodkeeperId: z.number().int().nullable().optional(),
  category: z.enum(CATEGORIES),
  confidence: z.number().min(0).max(1),
});

const FALLBACK_MATCH: MatchResult = {
  foodkeeperId: 0,
  category: "other",
  confidence: 0,
};

export async function matchItem(
  name: string,
  categoryHint?: string,
  override?: TestingLLMOverride
): Promise<MatchResult> {
  const systemPrompt = [
    "You classify grocery/pantry items into categories and optional USDA FoodKeeper IDs.",
    `Allowed categories: ${CATEGORIES.join(", ")}.`,
    "Use foodkeeperId 0 when there is no FoodKeeper match.",
    'Respond ONLY with a JSON object matching: {"foodkeeperId": number, "category": string, "confidence": number}.',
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

    const foodkeeperId = validated.data.foodkeeperId ?? 0;
    const clampedConfidence = Math.max(0, Math.min(1, validated.data.confidence));
    const confidence = foodkeeperId === 0 ? 0 : clampedConfidence;

    return {
      foodkeeperId,
      category: validated.data.category,
      confidence,
    };
  } catch {
    return FALLBACK_MATCH;
  }
}