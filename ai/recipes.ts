import type { Item, Recipe } from "@/shared/types";
import { callLLM, extractJsonObject } from "./LLM";
import {
  getFallbackRecipes,
  type MinimalInventoryItem,
  type UsableInventoryItem,
} from "./fallbacks";
import { buildRecipesUserPrompt, RECIPES_SYSTEM_PROMPT } from "./prompts/recipePrompts";
import { recipesOutputSchema } from "./schemas";

export type RecipeGenerationMode = "expiry_first" | "available";

export interface GenerateRecipesOptions {
  preferences?: string[];
  servings?: number;
  mode?: RecipeGenerationMode;
  craving?: string;
}

function getTodayKL(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuala_Lumpur" }).format(
    new Date()
  );
}

function diffDays(fromISO: string, toISO: string): number {
  const [fy, fm, fd] = fromISO.slice(0, 10).split("-").map(Number);
  const [ty, tm, td] = toISO.slice(0, 10).split("-").map(Number);
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  return Math.round((toUtc - fromUtc) / 86_400_000);
}

export function filterUsableItems(
  inventory: MinimalInventoryItem[],
  today = getTodayKL()
): UsableInventoryItem[] {
  return inventory
    .filter((item) => {
      if (item.status !== "active") return false;
      const isExpired = item.expiryDate.slice(0, 10) < today;
      // Never suggest already-expired strict-tier items
      if (item.tier === "strict" && isExpired) return false;
      return true;
    })
    .map((item) => ({
      ...item,
      daysUntilExpiry: diffDays(today, item.expiryDate),
    }))
    .sort((a, b) => a.daysUntilExpiry - b.daysUntilExpiry);
}

function buildAugmentedPrompt(
  usable: UsableInventoryItem[],
  today: string,
  options: GenerateRecipesOptions
): string {
  const basePrompt = buildRecipesUserPrompt(usable, today, options.preferences);
  const extraLines: string[] = [
    `Recipe mode: ${options.mode ?? "expiry_first"} (use "expiry_first" to prioritize soon-to-expire items; use "available" to prioritize what's available or matches any requested dish while still avoiding expired strict-tier items and marking unowned items missing: true).`,
  ];

  if (options.servings && options.servings > 0) {
    extraLines.push(`Target servings: ${options.servings}`);
  }
  if (options.craving && options.craving.trim()) {
    extraLines.push(`Requested dish / craving: ${options.craving.trim()}`);
  }

  return `${basePrompt}\n${extraLines.join("\n")}`;
}

export async function generateRecipes(
  inventory: Item[],
  preferencesOrOptions?: string[] | GenerateRecipesOptions
): Promise<Recipe[]> {
  const options: GenerateRecipesOptions = Array.isArray(preferencesOrOptions)
    ? { preferences: preferencesOrOptions }
    : (preferencesOrOptions ?? {});

  const today = getTodayKL();
  const usable = filterUsableItems(inventory, today);
  const validIds = new Set(usable.map((i) => i.id));
  const expiringIds = new Set(
    usable.filter((i) => i.daysUntilExpiry <= 3).map((i) => i.id)
  );

  const userPrompt = buildAugmentedPrompt(usable, today, options);
  const targetServings =
    options.servings && options.servings > 0 ? Math.round(options.servings) : undefined;

  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await callLLM({
        systemPrompt: RECIPES_SYSTEM_PROMPT,
        userPrompt,
        jsonMode: true,
        temperature: options.mode === "available" ? 0.5 : 0.35,
      });

      try {
        const json = extractJsonObject(res.text);
        const parsed = recipesOutputSchema.safeParse(json);
        if (parsed.success) {
          const cleaned: Recipe[] = parsed.data.recipes.slice(0, 5).map((r, idx) => {
            const sanitizedIngredients = r.ingredients.map((ing) => {
              const hasValidId =
                ing.fromInventoryItemId && validIds.has(ing.fromInventoryItemId);
              return {
                name: ing.name,
                amount: ing.amount,
                ...(hasValidId
                  ? { fromInventoryItemId: ing.fromInventoryItemId, missing: false }
                  : { missing: ing.missing ?? true }),
              };
            });

            const usedExpiringFromIngredients = sanitizedIngredients
              .map((ing) => ing.fromInventoryItemId)
              .filter((id): id is string => Boolean(id) && expiringIds.has(id));

            const sanitizedExpiringIds = Array.from(
              new Set([
                ...r.usesExpiringItemIds.filter((id) => validIds.has(id)),
                ...usedExpiringFromIngredients,
              ])
            );

            const usedInventoryCount = sanitizedIngredients.filter(
              (ing) => Boolean(ing.fromInventoryItemId)
            ).length;
            const totalIngredients = Math.max(1, sanitizedIngredients.length);
            const availabilityRatio = usedInventoryCount / totalIngredients;

            const normalizedWasteScore = Number(
              Math.min(1, Math.max(0, r.wasteScore)).toFixed(2)
            );
            const effectiveScore =
              options.mode === "available"
                ? Number((availabilityRatio * 0.7 + normalizedWasteScore * 0.3).toFixed(2))
                : normalizedWasteScore;

            return {
              id: r.id || `recipe-${idx + 1}`,
              title: r.title,
              servings: targetServings ?? r.servings,
              timeMinutes: r.timeMinutes,
              ingredients: sanitizedIngredients,
              steps: r.steps,
              usesExpiringItemIds: sanitizedExpiringIds,
              wasteScore: effectiveScore,
            };
          });

          cleaned.sort((a, b) => b.wasteScore - a.wasteScore);
          return cleaned;
        }
      } catch {
        // Retry once on invalid JSON or schema mismatch
      }
    }
  } catch {
    // Fall back to cached sample recipes when providers fail
  }

  const fallback = getFallbackRecipes(usable);
  return targetServings
    ? fallback.map((recipe) => ({ ...recipe, servings: targetServings }))
    : fallback;
}