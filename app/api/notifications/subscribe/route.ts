import { NextResponse } from "next/server";
import { deleteSubscription, saveSubscription } from "@/lib/db";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { subscription?: PushSubscriptionJSON } & PushSubscriptionJSON;
    const subscription: PushSubscriptionJSON = body?.subscription ?? body;

    if (!subscription || typeof subscription.endpoint !== "string" || !subscription.endpoint.trim()) {
      return NextResponse.json(
        { ok: false, error: "Invalid push subscription: missing endpoint" },
        { status: 400 }
      );
    }

    await saveSubscription(subscription);
    return NextResponse.json({ ok: true, endpoint: subscription.endpoint }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save push subscription";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as { endpoint?: string };
    const { searchParams } = new URL(request.url);
    const endpoint = body?.endpoint?.trim() || searchParams.get("endpoint")?.trim();

    if (!endpoint) {
      return NextResponse.json(
        { ok: false, error: "Missing endpoint to unsubscribe" },
        { status: 400 }
      );
    }

    await deleteSubscription(endpoint);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to remove push subscription";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}