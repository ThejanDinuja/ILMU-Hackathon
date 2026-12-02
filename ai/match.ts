import fs from "node:fs";
import path from "node:path";
import { callLLM, extractJsonObject } from "./LLM";
import { CATEGORIES, matchOutputSchema } from "./schemas";
import type { Category } from "@/shared/types";

export interface MatchResult {
  foodkeeperId: number;
  category: Category;
  confidence: number;
}

interface FoodKeeperCandidate {
  id: number;
  name: string;
  category?: string;
}

const BUILTIN_CANDIDATES: FoodKeeperCandidate[] = [
  { id: 1, name: "Whole milk", category: "dairy" },
  { id: 2, name: "Baby spinach", category: "produce" },
  { id: 3, name: "Chicken breast", category: "poultry" },
  { id: 4, name: "Plain yogurt", category: "dairy" },
  { id: 5, name: "Jasmine rice", category: "pantry" },
  { id: 6, name: "Large eggs", category: "eggs" },
  { id: 7, name: "Bananas", category: "produce" },
  { id: 8, name: "Cooked fried rice", category: "leftovers" },
  { id: 9, name: "Sliced bread", category: "bread" },
  { id: 10, name: "Ground beef", category: "meat" },
  { id: 11, name: "Salmon fillet", category: "fish" },
  { id: 12, name: "Cheddar cheese", category: "dairy" },
];

function mapCategory(raw: string, hint?: string): Category {
  const combined = `${raw} ${hint ?? ""}`.toLowerCase();
  for (const cat of CATEGORIES) {
    if (combined.includes(cat)) return cat;
  }
  if (combined.includes("vegetable") || combined.includes("fruit") || combined.includes("greens")) {
    return "produce";
  }
  if (combined.includes("beef") || combined.includes("pork") || combined.includes("lamb")) {
    return "meat";
  }
  if (combined.includes("chicken") || combined.includes("turkey")) {
    return "poultry";
  }
  if (combined.includes("seafood") || combined.includes("shrimp") || combined.includes("tuna")) {
    return "fish";
  }
  if (combined.includes("milk") || combined.includes("cheese") || combined.includes("yogurt")) {
    return "dairy";
  }
  if (combined.includes("leftover") || combined.includes("cooked")) {
    return "leftovers";
  }
  return "other";
}

function loadCandidates(): FoodKeeperCandidate[] {
  try {
    const filePath = path.join(process.cwd(), "data", "foodkeeper.json");
    if (!fs.existsSync(filePath)) return BUILTIN_CANDIDATES;
    const raw = JSON.parse(fs.readFileSync(filePath, "utf8")) as unknown;
    const arr = Array.isArray(raw)
      ? raw
      : Array.isArray((raw as { items?: unknown[] })?.items)
        ? (raw as { items: unknown[] }).items
        : Array.isArray((raw as { entries?: unknown[] })?.entries)
          ? (raw as { entries: unknown[] }).entries
          : [];

    const parsed: FoodKeeperCandidate[] = [];
    for (let i = 0; i < arr.length; i++) {
      const entry = arr[i] as Record<string, unknown>;
      const name = typeof entry?.name === "string" ? entry.name.trim() : "";
      if (!name) continue;
      const id = typeof entry?.id === "number" ? entry.id : i + 1;
      const category = typeof entry?.category === "string" ? entry.category : undefined;
      parsed.push({ id, name, category });
    }
    return parsed.length > 0 ? parsed : BUILTIN_CANDIDATES;
  } catch {
    return BUILTIN_CANDIDATES;
  }
}

function lexicalSimilarity(a: string, b: string): number {
  const tokensA = new Set(
    a
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((t) => t.length > 1)
  );
  const tokensB = new Set(
    b
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((t) => t.length > 1)
  );
  if (tokensA.size === 0 || tokensB.size === 0) return 0;

  let overlap = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) overlap++;
  }
  return overlap / Math.max(tokensA.size, tokensB.size);
}

export async function matchItem(
  name: string,
  categoryHint?: string
): Promise<MatchResult> {
  const cleanName = name.trim();
  if (!cleanName) {
    return { foodkeeperId: 0, category: "other", confidence: 0 };
  }

  const candidates = loadCandidates();
  const topCandidates = [...candidates]
    .sort((a, b) => lexicalSimilarity(cleanName, b.name) - lexicalSimilarity(cleanName, a.name))
    .slice(0, 25);

  const systemPrompt = `You match a grocery item name to the closest USDA FoodKeeper entry and internal category.
Rules:
1. Respond ONLY with valid JSON: { "foodkeeperId": number, "category": string, "confidence": number }.
2. NEVER output shelf-life numbers, days, or expiry dates.
3. Choose foodkeeperId from the provided candidates (or 0 if none reasonably matches).
4. Use category from: meat, poultry, fish, dairy, eggs, deli, leftovers, produce, bread, pantry, frozen, beverage, other.
5. confidence must be between 0 and 1.`;

  const userPrompt = [
    `Item name: "${cleanName}"`,
    categoryHint ? `Category hint: "${categoryHint}"` : "Category hint: none",
    "Candidates:",
    ...topCandidates.map(
      (c) => `- id=${c.id} | name="${c.name}"${c.category ? ` | hint=${c.category}` : ""}`
    ),
  ].join("\n");

  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await callLLM({
        systemPrompt,
        userPrompt,
        jsonMode: true,
        temperature: 0.1,
      });

      try {
        const json = extractJsonObject(res.text);
        const parsed = matchOutputSchema.safeParse(json);
        if (parsed.success) {
          const matchedCandidate = candidates.find(
            (c) => c.id === parsed.data.foodkeeperId
          );
          const lexScore = matchedCandidate
            ? lexicalSimilarity(cleanName, matchedCandidate.name)
            : 0;
          const blendedConfidence = Number(
            Math.min(
              1,
              Math.max(0, parsed.data.confidence * 0.75 + lexScore * 0.25)
            ).toFixed(2)
          );

          return {
            foodkeeperId: matchedCandidate ? matchedCandidate.id : 0,
            category: mapCategory(
              parsed.data.category || matchedCandidate?.category || "other",
              categoryHint
            ),
            confidence: matchedCandidate ? blendedConfidence : 0,
          };
        }
      } catch {
        // Retry once on malformed JSON or schema mismatch
      }
    }
  } catch {
    // Return zero-confidence no-match on provider failure
  }

  return { foodkeeperId: 0, category: "other", confidence: 0 };
}