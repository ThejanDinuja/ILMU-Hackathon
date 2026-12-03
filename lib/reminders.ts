import { listExpiringItems, listSubscriptions } from "@/lib/db";
import { sendExpiryDigestEmail } from "@/lib/email";
import { sendPushNotification } from "@/lib/push";
import type { ExpiringItem } from "@/shared/types";

export interface ReminderDispatchSummary {
  matchedItems: number;
  expiredCount: number;
  subscriptionsFound: number;
  pushSent: number;
  pushFailed: number;
  emailSent: boolean;
  emailSkipped?: boolean;
  emailError?: string;
}

function getDaysUntilExpiry(expiryDate: string): number {
  const [y, m, d] = expiryDate.split("-").map(Number);
  const now = new Date();
  const todayUtc = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  );
  const expiryUtc = Date.UTC(y, (m || 1) - 1, d || 1);
  return Math.round((expiryUtc - todayUtc) / (1000 * 60 * 60 * 24));
}

export function filterItemsDueForReminder(items: ExpiringItem[]): ExpiringItem[] {
  return items.filter((item) => {
    if (item.isExpired) return true;
    const daysLeft = getDaysUntilExpiry(item.expiryDate);
    return daysLeft <= 2;
  });
}

function buildPushMessage(items: ExpiringItem[]) {
  const expired = items.filter((i) => i.isExpired);
  const soon = items.filter((i) => !i.isExpired);

  if (items.length === 1) {
    const item = items[0];
    return {
      title: item.isExpired
        ? `Expired: ${item.name}`
        : `Expiring soon: ${item.name}`,
      body: item.isExpired
        ? `${item.name} (${item.quantity} ${item.unit}) passed its date (${item.expiryDate}).`
        : `${item.name} (${item.quantity} ${item.unit}) is due on ${item.expiryDate}.`,
      url: "/",
    };
  }

  const parts: string[] = [];
  if (expired.length > 0) parts.push(`${expired.length} expired`);
  if (soon.length > 0) parts.push(`${soon.length} expiring soon`);

  return {
    title: `PantryPal: ${items.length} items need attention`,
    body: `${parts.join(" and ")} — check your pantry before waste happens.`,
    url: "/",
  };
}

export async function dispatchExpiryReminders(options?: {
  lookaheadDays?: number;
  includeExpired?: boolean;
  recipientEmail?: string;
}): Promise<ReminderDispatchSummary> {
  const lookaheadDays = options?.lookaheadDays ?? 3;
  const includeExpired = options?.includeExpired ?? true;

  const candidates = await listExpiringItems(lookaheadDays, includeExpired);
  const dueItems = filterItemsDueForReminder(candidates);
  const expiredCount = dueItems.filter((i) => i.isExpired).length;

  const subscriptions = await listSubscriptions();
  let pushSent = 0;
  let pushFailed = 0;

  if (dueItems.length > 0 && subscriptions.length > 0) {
    const payload = buildPushMessage(dueItems);
    const results = await Promise.all(
      subscriptions.map((sub) => sendPushNotification(sub, payload))
    );
    for (const r of results) {
      if (r.ok) pushSent += 1;
      else pushFailed += 1;
    }
  }

  const emailResult =
    dueItems.length > 0
      ? await sendExpiryDigestEmail(dueItems, options?.recipientEmail)
      : { sent: false, skipped: true };

  return {
    matchedItems: dueItems.length,
    expiredCount,
    subscriptionsFound: subscriptions.length,
    pushSent,
    pushFailed,
    emailSent: emailResult.sent,
    emailSkipped: emailResult.skipped,
    emailError: emailResult.error,
  };
}