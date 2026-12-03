import * as webpush from "web-push";
import { deleteSubscription } from "@/lib/db";

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
}

export interface SendPushResult {
  ok: boolean;
  endpoint: string;
  statusCode?: number;
  error?: string;
}

let vapidConfigured = false;

function ensureVapidConfigured(): boolean {
  if (vapidConfigured) return true;

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject =
    process.env.VAPID_SUBJECT?.trim() || "mailto:admin@pantrypal.app";

  if (!publicKey || !privateKey) {
    return false;
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);
  vapidConfigured = true;
  return true;
}

export async function sendPushNotification(
  subscription: PushSubscriptionJSON,
  payload: PushPayload
): Promise<SendPushResult> {
  const endpoint = subscription.endpoint ?? "";

  if (!ensureVapidConfigured()) {
    return {
      ok: false,
      endpoint,
      error: "VAPID keys are not configured in environment variables",
    };
  }

  if (!endpoint || !subscription.keys?.p256dh || !subscription.keys?.auth) {
    return {
      ok: false,
      endpoint,
      error: "Invalid push subscription object",
    };
  }

  try {
    const res = await webpush.sendNotification(
      {
        endpoint,
        keys: {
          p256dh: subscription.keys.p256dh,
          auth: subscription.keys.auth,
        },
      },
      JSON.stringify(payload)
    );

    return {
      ok: true,
      endpoint,
      statusCode: res.statusCode,
    };
  } catch (err: unknown) {
    const statusCode =
      typeof err === "object" && err !== null && "statusCode" in err
        ? Number((err as { statusCode?: number }).statusCode)
        : undefined;

    if (statusCode === 404 || statusCode === 410) {
      await deleteSubscription(endpoint).catch(() => {});
    }

    return {
      ok: false,
      endpoint,
      statusCode,
      error:
        err instanceof Error
          ? err.message
          : "Failed to send push notification",
    };
  }
}