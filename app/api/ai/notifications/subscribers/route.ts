import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { deleteSubscription, saveSubscription } from "@/lib/db";

const subscriptionSchema = z.object({
  endpoint: z.string().url("Valid push endpoint URL is required"),
  expirationTime: z.number().nullable().optional(),
  keys: z.object({
    p256dh: z.string().min(1, "p256dh key is required"),
    auth: z.string().min(1, "auth key is required"),
  }),
});

export async function POST(req: NextRequest) {
  try {
    const body: unknown = await req.json().catch(() => null);
    const parsed = subscriptionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid push subscription" },
        { status: 400 }
      );
    }

    await saveSubscription(parsed.data as PushSubscriptionJSON);
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to save subscription";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const body: unknown = await req.json().catch(() => null);
    const endpoint =
      typeof body === "object" &&
      body !== null &&
      "endpoint" in body &&
      typeof (body as { endpoint?: unknown }).endpoint === "string"
        ? (body as { endpoint: string }).endpoint.trim()
        : "";

    if (!endpoint) {
      return NextResponse.json(
        { error: "Subscription endpoint is required" },
        { status: 400 }
      );
    }

    await deleteSubscription(endpoint);
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to delete subscription";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}