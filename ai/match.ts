import { z } from "zod";
import { getFoodKeeperEntries } from "@/lib/foodkeeper";
import type { FoodKeeperEntry } from "@/shared/types";
import { callLLM, extractJsonObject } from "./LLM";
import { CATEGORIES } from "./schemas";
import type { TestingLLMOverride } from "./testing/override";

export interface MatchResult {
  foodkeeperId: number;
  category: (typeof CATEGORIES)[number];
  confidence: number;
}

export interface ShortlistCandidate {
  id: number;
  name: string;
  subtitle?: string;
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

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 1);
}

/**
 * Pure shortlist builder so it can be tested directly with fake FoodKeeperEntry
 * items before real dataset entries are loaded.
 */
export function buildFoodKeeperShortlist(
  entries: readonly FoodKeeperEntry[],
  itemName: string,
  categoryHint?: string,
  limit = 20
): ShortlistCandidate[] {
  if (!entries || entries.length === 0 || limit <= 0) {
    return [];
  }

  const normalizedName = itemName.trim().toLowerCase();
  const terms = Array.from(
    new Set([
      ...tokenize(itemName),
      ...(categoryHint ? tokenize(categoryHint) : []),
    ])
  );

  const scored = entries
    .map((entry, index) => {
      const entryName = entry.name.toLowerCase();
      const entrySubtitle = (entry.subtitle ?? "").toLowerCase();
      const entryKeywords = (entry.keywords ?? []).map((k) => k.toLowerCase());

      let score = 0;

      if (normalizedName.length > 1) {
        if (entryName === normalizedName) score += 30;
        else if (entryName.includes(normalizedName)) score += 18;
        if (entrySubtitle.includes(normalizedName)) score += 10;
      }

      for (const term of terms) {
        if (entryName.includes(term)) score += 6;
        if (entrySubtitle.includes(term)) score += 3;
        if (entryKeywords.some((kw) => kw.includes(term) || term.includes(kw))) {
          score += 5;
        }
      }

      return { entry, score, index };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, limit);

  return scored.map(({ entry }) => ({
    id: entry.id,
    name: entry.name,
    ...(entry.subtitle ? { subtitle: entry.subtitle } : {}),
  }));
}

function resolveAllowedFoodKeeperId(
  rawId: number | null | undefined,
  shortlist: readonly ShortlistCandidate[]
): number {
  if (typeof rawId !== "number" || !Number.isInteger(rawId) || rawId <= 0) {
    return 0;
  }
  return shortlist.some((candidate) => candidate.id === rawId) ? rawId : 0;
}

export async function matchItem(
  name: string,
  categoryHint?: string,
  override?: TestingLLMOverride
): Promise<MatchResult> {
  let entries: FoodKeeperEntry[] = [];
  try {
    entries = getFoodKeeperEntries();
  } catch (err) {
    console.warn(
      "[matchItem] getFoodKeeperEntries failed, continuing with empty shortlist:",
      err instanceof Error ? err.message : String(err)
    );
  }

  const shortlist = buildFoodKeeperShortlist(entries, name, categoryHint, 20);
  const hasCandidates = shortlist.length > 0;

  const systemPrompt = hasCandidates
    ? [
        "You classify grocery/pantry items into categories and select a matching USDA FoodKeeper ID from the provided candidate list ONLY.",
        `Allowed categories: ${CATEGORIES.join(", ")}.`,
        "Pick foodkeeperId ONLY from the candidate ids in the prompt, or use 0 if none match.",
        "Never invent or guess a foodkeeperId outside the candidate list, and do not output shelf-life numbers.",
        'Respond ONLY with a JSON object matching: {"foodkeeperId": number, "category": string, "confidence": number}.',
        "confidence must be between 0 and 1.",
      ].join(" ")
    : [
        "You classify grocery/pantry items into categories.",
        `Allowed categories: ${CATEGORIES.join(", ")}.`,
        "No FoodKeeper candidates are available, so always set foodkeeperId to 0.",
        'Respond ONLY with a JSON object matching: {"foodkeeperId": number, "category": string, "confidence": number}.',
        "confidence must be between 0 and 1.",
      ].join(" ");

  const userPrompt = [
    `Item name: ${name}`,
    categoryHint ? `Category hint: ${categoryHint}` : null,
    hasCandidates
      ? `FoodKeeper candidates: ${JSON.stringify(shortlist)}`
      : "FoodKeeper candidates: []",
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const res = await callLLM({
      systemPrompt,
      userPrompt,
      jsonMode: true,
      temperature: 0.1,
      maxTokens: 256,
      ...override,
    });

    let parsedJson: unknown;
    try {
      parsedJson = extractJsonObject(res.text);
    } catch (parseErr) {
      console.warn(
        `[matchItem] JSON parse failed from ${res.provider}:${res.model} for "${name}":`,
        parseErr instanceof Error ? parseErr.message : String(parseErr)
      );
      return FALLBACK_MATCH;
    }

    const validated = matchResponseSchema.safeParse(parsedJson);
    if (!validated.success) {
      console.warn(
        `[matchItem] Zod validation failed from ${res.provider}:${res.model} for "${name}":`,
        validated.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(", ")
      );
      return FALLBACK_MATCH;
    }

    const foodkeeperId = hasCandidates
      ? resolveAllowedFoodKeeperId(validated.data.foodkeeperId, shortlist)
      : 0;
    const clampedConfidence = Math.max(0, Math.min(1, validated.data.confidence));
    const confidence = foodkeeperId === 0 ? 0 : clampedConfidence;

    return {
      foodkeeperId,
      category: validated.data.category,
      confidence,
    };
  } catch (err) {
    console.warn(
      `[matchItem] LLM call failed for "${name}", falling back to default:`,
      err instanceof Error ? err.message : String(err)
    );
    return FALLBACK_MATCH;
  }
}