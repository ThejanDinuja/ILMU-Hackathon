import { NextRequest, NextResponse } from "next/server";
import { dispatchExpiryReminders } from "@/lib/reminders";

function isAuthorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;

  const authHeader = req.headers.get("authorization");
  if (authHeader === `Bearer ${secret}`) {
    return true;
  }

  const querySecret = req.nextUrl.searchParams.get("secret");
  return querySecret === secret;
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const lookaheadParam = req.nextUrl.searchParams.get("lookaheadDays");
    const lookaheadDays = lookaheadParam
      ? Math.max(1, Math.min(30, Number(lookaheadParam) || 3))
      : 3;

    const recipientEmail =
      req.nextUrl.searchParams.get("email")?.trim() || undefined;

    const summary = await dispatchExpiryReminders({
      lookaheadDays,
      includeExpired: true,
      recipientEmail,
    });

    return NextResponse.json({ ok: true, ...summary }, { status: 200 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to run reminder cron";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}