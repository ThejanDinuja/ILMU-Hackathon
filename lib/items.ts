// Item rules for the API routes (PROJECT_BRIEF_v3_1, Sections 3 and 5.8). Owner: Harneil.
// Routes call these; lib/db.ts only stores and fetches. Validation is hand-written
// so this file needs no extra packages.

import {
  CATEGORIES, DATE_SOURCES, STORAGES,
  type Category, type CreateItemRequest, type DateSource, type Item,
  type UpdateItemRequest,
} from "@/shared/types";
import { isISODate, nowISO, todayKL } from "@/shared/dates";
import { tierForCategory } from "@/lib/tiers";

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T =>
  typeof v === "string" && (list as readonly string[]).includes(v);

const text = (v: unknown, max = 200): v is string =>
  typeof v === "string" && v.trim().length > 0 && v.trim().length <= max;

/** Checks every field that may appear in a create or update body. Returns an error message or null. */
function checkField(key: string, v: unknown): string | null {
  switch (key) {
    case "name": return text(v, 120) ? null : "name must be a non-empty string";
    case "category": return oneOf(CATEGORIES, v) ? null : `category must be one of: ${CATEGORIES.join(", ")}`;
    case "quantity": return typeof v === "number" && Number.isFinite(v) && v > 0 ? null : "quantity must be a number above 0";
    case "unit": return text(v, 20) ? null : "unit must be a non-empty string";
    case "storage": return oneOf(STORAGES, v) ? null : `storage must be one of: ${STORAGES.join(", ")}`;
    case "purchaseDate":
    case "expiryDate": return typeof v === "string" && isISODate(v) ? null : `${key} must be a date like 2026-12-08`;
    case "dateSource": return oneOf(DATE_SOURCES, v) ? null : `dateSource must be one of: ${DATE_SOURCES.join(", ")}`;
    case "foodkeeperId": return Number.isInteger(v) && (v as number) >= 0 ? null : "foodkeeperId must be a whole number";
    case "barcode": return text(v, 64) ? null : "barcode must be a non-empty string";
    case "imageUrl": return text(v, 2048) ? null : "imageUrl must be a non-empty string";
    default: return null;
  }
}

const EDITABLE = [
  "name", "category", "quantity", "unit", "storage", "purchaseDate",
  "expiryDate", "dateSource", "foodkeeperId", "barcode", "imageUrl",
] as const;
const REQUIRED_ON_CREATE = ["name", "category", "quantity", "unit", "storage", "expiryDate", "dateSource"] as const;

/** POST /api/items body. tier, id, createdAt, status and outcomeAt are ignored if sent. */
export function parseCreateBody(body: unknown): Parsed<CreateItemRequest> {
  if (!isObject(body)) return { ok: false, error: "Body must be a JSON object" };
  for (const key of REQUIRED_ON_CREATE) {
    if (body[key] === undefined || body[key] === null) return { ok: false, error: `${key} is required` };
  }
  const out: Record<string, unknown> = {};
  for (const key of EDITABLE) {
    const v = body[key];
    if (v === undefined || v === null) continue;
    const err = checkField(key, v);
    if (err) return { ok: false, error: err };
    out[key] = typeof v === "string" ? v.trim() : v;
  }
  return { ok: true, value: out as CreateItemRequest };
}

/** PATCH /api/items/:id body. id, createdAt, status, outcomeAt and tier are ignored if sent. */
export function parseUpdateBody(body: unknown): Parsed<UpdateItemRequest> {
  if (!isObject(body)) return { ok: false, error: "Body must be a JSON object" };
  const out: Record<string, unknown> = {};
  for (const key of EDITABLE) {
    const v = body[key];
    if (v === undefined) continue;
    const err = checkField(key, v);
    if (err) return { ok: false, error: err };
    out[key] = typeof v === "string" ? v.trim() : v;
  }
  if (Object.keys(out).length === 0) return { ok: false, error: "No fields to update" };
  return { ok: true, value: out as UpdateItemRequest };
}

/** Builds a new active Item. The server sets id, tier (from category), status, createdAt and, if missing, purchaseDate. */
export function buildNewItem(input: CreateItemRequest): Item {
  const item: Item = {
    id: crypto.randomUUID(),
    name: input.name,
    category: input.category,
    tier: tierForCategory(input.category),
    quantity: input.quantity,
    unit: input.unit,
    storage: input.storage,
    purchaseDate: input.purchaseDate ?? todayKL(),
    expiryDate: input.expiryDate,
    dateSource: input.dateSource,
    status: "active",
    createdAt: nowISO(),
  };
  if (input.foodkeeperId) item.foodkeeperId = input.foodkeeperId; // 0 = no match, so leave it out
  if (input.barcode) item.barcode = input.barcode;
  if (input.imageUrl) item.imageUrl = input.imageUrl;
  return item;
}

/**
 * Turns a PATCH body into the changes to store:
 * - a new category recalculates tier
 * - any expiryDate in the body sets dateSource to "manual" (Section 5.8, confirmed)
 */
export function buildChanges(patch: UpdateItemRequest): Partial<Item> {
  const changes: Partial<Item> = { ...patch };
  delete changes.tier;
  if (patch.category) changes.tier = tierForCategory(patch.category as Category);
  if (patch.expiryDate !== undefined) changes.dateSource = "manual" as DateSource;
  return changes;
}

/** Changes for POST /eaten and /wasted. The route checks the item is active first. */
export function outcomeChanges(status: "eaten" | "wasted"): Partial<Item> {
  return { status, outcomeAt: nowISO() };
}

