// Keyword fallback for picking a category when the AI match fails (PROJECT_BRIEF_v3_1, Section 6:
// "fallback: keyword/fuzzy matching; AI failure = confidence 0"). Owner: Harneil.
// It only picks a CATEGORY (which decides the tier). It never supplies shelf-life numbers.

import type { Category } from "@/shared/types";

// Checked in order, so safety-sensitive categories win: "leftover fried rice" -> leftovers,
// "frozen chicken" -> poultry (strict), "almond milk" -> dairy (strict, the cautious choice).
const RULES: [Category, string[]][] = [
  ["leftovers", ["leftover", "leftovers", "cooked", "takeaway", "fried rice", "curry"]],
  ["poultry", ["chicken", "turkey", "duck"]],
  ["fish", ["fish", "salmon", "tuna", "prawn", "prawns", "shrimp", "squid", "cod", "sardine", "sardines", "seafood"]],
  ["deli", ["ham", "salami", "deli", "bacon", "sausage", "sausages", "pepperoni"]],
  ["meat", ["beef", "pork", "lamb", "mutton", "steak", "mince", "minced"]],
  ["eggs", ["egg", "eggs"]],
  ["dairy", ["milk", "milks", "yogurt", "yoghurt", "cheese", "butter", "cream", "dairy", "dairies"]],
  ["frozen", ["frozen", "ice cream"]],
  ["bread", ["bread", "bun", "buns", "roti", "bagel", "croissant", "loaf", "tortilla"]],
  ["produce", [
    "spinach", "lettuce", "apple", "apples", "banana", "bananas", "tomato", "tomatoes", "onion", "onions",
    "carrot", "carrots", "potato", "potatoes", "cabbage", "kangkung", "cucumber", "broccoli", "grapes",
    "orange", "oranges", "mango", "mangoes", "fruit", "fruits", "vegetable", "vegetables", "herbs",
    "coriander", "chilli", "chillies", "garlic", "ginger", "avocado", "berries", "strawberries",
  ]],
  ["beverage", ["juice", "soda", "coffee", "tea", "drink", "drinks", "water", "beverage", "beverages"]],
  ["pantry", [
    "rice", "pasta", "noodle", "noodles", "flour", "sugar", "oil", "sauce", "cereal", "canned", "can",
    "beans", "oats", "lentils", "biscuits", "crackers", "spice", "spices", "salt",
  ]],
];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Category guessed from the item name and any Open Food Facts hint ("en:milks"), or null. */
export function categoryFromKeywords(name: string, categoryHint?: string): Category | null {
  const text = `${name} ${categoryHint ?? ""}`.toLowerCase().replace(/[^a-z\s]/g, " ");
  for (const [category, words] of RULES) {
    if (words.some((w) => new RegExp(`\\b${escape(w)}\\b`).test(text))) return category;
  }
  return null;
}
