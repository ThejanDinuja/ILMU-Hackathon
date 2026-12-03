import type { ExpiringItem } from "@/shared/types";

export interface EmailSendResult {
  sent: boolean;
  skipped?: boolean;
  error?: string;
}

export async function sendExpiryDigestEmail(
  items: ExpiringItem[],
  recipientOverride?: string
): Promise<EmailSendResult> {
  if (items.length === 0) {
    return { sent: false, skipped: true };
  }

  const apiKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail =
    process.env.REMINDER_EMAIL_FROM?.trim() || "onboarding@resend.dev";
  const toEmail =
    recipientOverride?.trim() || process.env.REMINDER_EMAIL_TO?.trim();

  if (!apiKey || !toEmail) {
    return {
      sent: false,
      skipped: true,
      error: "Email env vars not configured (RESEND_API_KEY, REMINDER_EMAIL_TO)",
    };
  }

  const lines = items.map((item) => {
    const status = item.isExpired ? "EXPIRED" : `Due ${item.expiryDate}`;
    return `- ${item.name} (${item.quantity} ${item.unit}, ${item.storage}) — ${status}`;
  });

  const subject =
    items.length === 1
      ? `PantryPal Reminder: ${items[0].name} (${items[0].expiryDate})`
      : `PantryPal Reminder: ${items.length} items expiring or expired`;

  const text = [
    "Here are your pantry items that need attention:",
    "",
    ...lines,
  ].join("\n");

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [toEmail],
        subject,
        text,
      }),
    });

    if (!res.ok) {
      const errBody = await res.text();
      return {
        sent: false,
        error: `Resend error (${res.status}): ${errBody}`,
      };
    }

    return { sent: true };
  } catch (err) {
    return {
      sent: false,
      error: err instanceof Error ? err.message : "Failed to send digest email",
    };
  }
}