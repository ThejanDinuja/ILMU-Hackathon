// Parser for the raw USDA FSIS FoodKeeper JSON (https://www.fsis.usda.gov/shared/data/EN/foodkeeper.json,
// public domain / CC0). Pure functions only: used by scripts/build-foodkeeper.ts to produce
// data/foodkeeper.json, and by the tests. The app itself never reads the raw file. Owner: Harneil.
//
// Raw shape (verified against FMA-Data-v128.xlsx, 7 Dec 2026):
//   { fileName, sheets: [{ name, data: [ [ {Column: value}, {Column: value}, ... ], ... ] }] }
// i.e. every row is a list of one-key objects. We use the "Product" sheet only.
//
// Conversion rules (Section 3: shelf-life numbers come ONLY from this dataset):
// - Every range is converted to whole days. Days x1, Weeks x7, Months x30, Years x365, Hours /24 rounded down.
//   1 month = 30 days is the cautious end (a real month is 28 to 31 days, a year of 12 months would be 360).
// - Non-numeric metrics ("When Ripe", "Indefinitely", "Not Recommended", "Package use-by date") give NO range,
//   so the estimate falls back to the conservative default and asks the user for a date.
// - "DOP_*" columns are shelf life from the date of purchase (unopened); they win. The plain Pantry/Refrigerate/
//   Freeze columns (mostly homemade or cooked items) are the fallback.
// - Opened and thawed columns are ignored: the app estimates from purchase, unopened.

import type { FoodKeeperEntry, ShelfLifeRange } from "@/shared/types";

export type RawCell = Record<string, string | number | null>;
export interface RawSheet { name: string; data: RawCell[][] }
export interface RawFoodKeeperFile { fileName?: string; sheets: RawSheet[] }

type RawProduct = Record<string, string | number | null | undefined>;

const DAYS_PER_UNIT: Record<string, number> = {
  day: 1, days: 1,
  week: 7, weeks: 7,
  month: 30, months: 30,
  year: 365, years: 365,
};

/** Converts a value plus a FoodKeeper metric to whole days, or null if the metric is not a time unit. */
export function toDays(value: number, metric: string): number | null {
  const m = metric.trim().toLowerCase();
  if (m === "hours" || m === "hour") return Math.floor(value / 24);
  const perUnit = DAYS_PER_UNIT[m];
  return perUnit === undefined ? null : Math.round(value * perUnit);
}

function isNum(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v) && v >= 0;
}

/** One shelf-life group (e.g. "DOP_Refrigerate") to a range in days, or undefined if it has no usable numbers. */
function rangeFor(p: RawProduct, prefix: string): ShelfLifeRange | undefined {
  const min = p[`${prefix}_Min`];
  const max = p[`${prefix}_Max`];
  const metric = p[`${prefix}_Metric`];
  if (!isNum(min) || typeof metric !== "string") return undefined;
  const minDays = toDays(min, metric);
  const maxDays = toDays(isNum(max) ? max : min, metric);
  if (minDays === null || maxDays === null) return undefined;
  return { minDays, maxDays: Math.max(minDays, maxDays) };
}

function pick(p: RawProduct, dopPrefix: string, plainPrefix: string): ShelfLifeRange | undefined {
  return rangeFor(p, dopPrefix) ?? rangeFor(p, plainPrefix);
}

function text(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const t = v.trim();
  return t ? t : undefined;
}

function parseKeywords(raw: unknown, fallbackName: string): string[] {
  const parts = (typeof raw === "string" ? raw : "")
    .split(",")
    .map((k) => k.trim().toLowerCase())
    .filter(Boolean);
  const unique = [...new Set(parts)];
  return unique.length > 0 ? unique : [fallbackName.toLowerCase()];
}

function flattenRow(row: RawCell[]): RawProduct {
  const out: RawProduct = {};
  for (const cell of row) {
    for (const [key, value] of Object.entries(cell)) out[key] = value;
  }
  return out;
}

export function parseFoodKeeperSource(raw: RawFoodKeeperFile): FoodKeeperEntry[] {
  const sheet = raw.sheets?.find((s) => s.name === "Product");
  if (!sheet) throw new Error('FoodKeeper source has no "Product" sheet');

  const entries: FoodKeeperEntry[] = [];
  for (const row of sheet.data) {
    const p = flattenRow(row);
    const name = text(p.Name);
    if (!isNum(p.ID) || !name) continue; // skip malformed rows

    const entry: FoodKeeperEntry = {
      id: Math.round(p.ID),
      name,
      keywords: parseKeywords(p.Keywords, name),
    };
    const subtitle = text(p.Name_subtitle);
    if (subtitle) entry.subtitle = subtitle;

    const pantry = pick(p, "DOP_Pantry", "Pantry");
    const fridge = pick(p, "DOP_Refrigerate", "Refrigerate");
    const freezer = pick(p, "DOP_Freeze", "Freeze");
    if (pantry) entry.pantry = pantry;
    if (fridge) entry.fridge = fridge;
    if (freezer) entry.freezer = freezer;

    entries.push(entry);
  }
  return entries;
}
