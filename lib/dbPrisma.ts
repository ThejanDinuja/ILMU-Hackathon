// Supabase (Postgres) database via Prisma. Owner: Harneil.
// Same functions and behaviour as lib/dbMemory.ts; lib/db.ts picks which one runs.

import type { Prisma, Item as ItemRow, PushSubscription as SubscriptionRow } from "@prisma/client";
import type { Category, DateSource, ExpiringItem, Item, ItemStatus, Storage, Tier } from "@/shared/types";
import { addDays, isExpired, klDateTime, todayKL } from "@/shared/dates";
import { getMockHistory, getMockItems } from "@/shared/mock";
import { prisma } from "@/lib/prisma";

const NOT_FOUND = "P2025"; // Prisma: "record to update/delete does not exist"
const isNotFound = (e: unknown) => (e as { code?: string } | null)?.code === NOT_FOUND;

/** Database row -> contract Item (nulls become missing optional fields). */
function toItem(row: ItemRow): Item {
  const item: Item = {
    id: row.id,
    name: row.name,
    category: row.category as Category,
    tier: row.tier as Tier,
    quantity: row.quantity,
    unit: row.unit,
    storage: row.storage as Storage,
    purchaseDate: row.purchaseDate,
    expiryDate: row.expiryDate,
    dateSource: row.dateSource as DateSource,
    status: row.status as ItemStatus,
    createdAt: row.createdAt.toISOString(),
  };
  if (row.outcomeAt) item.outcomeAt = row.outcomeAt.toISOString();
  if (row.foodkeeperId !== null) item.foodkeeperId = row.foodkeeperId;
  if (row.barcode !== null) item.barcode = row.barcode;
  if (row.imageUrl !== null) item.imageUrl = row.imageUrl;
  return item;
}

/** Contract Item -> new database row. */
function toCreateData(item: Item): Prisma.ItemCreateInput {
  return {
    id: item.id,
    name: item.name,
    category: item.category,
    tier: item.tier,
    quantity: item.quantity,
    unit: item.unit,
    storage: item.storage,
    purchaseDate: item.purchaseDate,
    expiryDate: item.expiryDate,
    dateSource: item.dateSource,
    status: item.status,
    outcomeAt: item.outcomeAt ? new Date(item.outcomeAt) : null,
    foodkeeperId: item.foodkeeperId ?? null,
    barcode: item.barcode ?? null,
    imageUrl: item.imageUrl ?? null,
    createdAt: new Date(item.createdAt),
  };
}

/** Partial contract fields -> database update. id and createdAt never change. */
function toUpdateData(changes: Partial<Item>): Prisma.ItemUpdateInput {
  const data: Prisma.ItemUpdateInput = {};
  if (changes.name !== undefined) data.name = changes.name;
  if (changes.category !== undefined) data.category = changes.category;
  if (changes.tier !== undefined) data.tier = changes.tier;
  if (changes.quantity !== undefined) data.quantity = changes.quantity;
  if (changes.unit !== undefined) data.unit = changes.unit;
  if (changes.storage !== undefined) data.storage = changes.storage;
  if (changes.purchaseDate !== undefined) data.purchaseDate = changes.purchaseDate;
  if (changes.expiryDate !== undefined) data.expiryDate = changes.expiryDate;
  if (changes.dateSource !== undefined) data.dateSource = changes.dateSource;
  if (changes.status !== undefined) data.status = changes.status;
  if (changes.outcomeAt !== undefined) data.outcomeAt = new Date(changes.outcomeAt);
  if (changes.foodkeeperId !== undefined) data.foodkeeperId = changes.foodkeeperId;
  if (changes.barcode !== undefined) data.barcode = changes.barcode;
  if (changes.imageUrl !== undefined) data.imageUrl = changes.imageUrl;
  return data;
}

const ORDER_BY_EXPIRY = [{ expiryDate: "asc" as const }, { name: "asc" as const }];

/**
 * Replaces every item with the demo data: the 8 mock items plus ~3 weeks of history.
 * Push subscriptions are kept, so phones registered for the demo stay registered.
 */
export async function resetDb(): Promise<void> {
  const db = prisma();
  await db.$transaction([
    db.item.deleteMany(),
    db.item.createMany({ data: [...getMockItems(), ...getMockHistory()].map(toCreateData) }),
  ]);
}

export async function listActiveItems(): Promise<Item[]> {
  const rows = await prisma().item.findMany({ where: { status: "active" }, orderBy: ORDER_BY_EXPIRY });
  return rows.map(toItem);
}

export async function listAllItems(): Promise<Item[]> {
  return (await prisma().item.findMany()).map(toItem);
}

export async function getItem(id: string): Promise<Item | null> {
  const row = await prisma().item.findUnique({ where: { id } });
  return row ? toItem(row) : null;
}

export async function insertItem(item: Item): Promise<Item> {
  return toItem(await prisma().item.create({ data: toCreateData(item) }));
}

export async function updateItem(id: string, changes: Partial<Item>): Promise<Item | null> {
  try {
    return toItem(await prisma().item.update({ where: { id }, data: toUpdateData(changes) }));
  } catch (e) {
    if (isNotFound(e)) return null;
    throw e;
  }
}

export async function deleteItem(id: string): Promise<boolean> {
  try {
    await prisma().item.delete({ where: { id } });
    return true;
  } catch (e) {
    if (isNotFound(e)) return false;
    throw e;
  }
}

export async function listExpiringItems(days: number, includeExpired = false): Promise<ExpiringItem[]> {
  const today = todayKL();
  const rows = await prisma().item.findMany({
    where: {
      status: "active",
      expiryDate: includeExpired ? { lte: addDays(today, days) } : { gte: today, lte: addDays(today, days) },
    },
    orderBy: ORDER_BY_EXPIRY,
  });
  return rows.map(toItem).map((item) => ({ ...item, isExpired: isExpired(item.expiryDate, today) }));
}

export async function saveSubscription(sub: PushSubscriptionJSON): Promise<void> {
  if (!sub.endpoint) throw new Error("Push subscription has no endpoint");
  const data = {
    expirationTime: sub.expirationTime ?? null,
    p256dh: sub.keys?.p256dh ?? null,
    auth: sub.keys?.auth ?? null,
  };
  await prisma().pushSubscription.upsert({
    where: { endpoint: sub.endpoint },
    create: { endpoint: sub.endpoint, ...data },
    update: data,
  });
}

export async function listSubscriptions(): Promise<PushSubscriptionJSON[]> {
  const rows: SubscriptionRow[] = await prisma().pushSubscription.findMany();
  return rows.map((r) => ({
    endpoint: r.endpoint,
    expirationTime: r.expirationTime,
    keys: { p256dh: r.p256dh ?? "", auth: r.auth ?? "" },
  }));
}

/** Eaten + wasted items whose outcomeAt falls in the last `days` days, counting today (KL). Newest first. */
export async function listResolvedItems(days: number): Promise<Item[]> {
  const since = new Date(klDateTime(addDays(todayKL(), -(days - 1)), "00:00"));
  const rows = await prisma().item.findMany({
    where: { status: { in: ["eaten", "wasted"] }, outcomeAt: { gte: since } },
    orderBy: { outcomeAt: "desc" },
  });
  return rows.map(toItem);
}

export async function deleteSubscription(endpoint: string): Promise<void> {
  await prisma().pushSubscription.deleteMany({ where: { endpoint } });
}
