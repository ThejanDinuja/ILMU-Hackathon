import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { matchItem } from "@/ai/match";
import { getTestingLLMOverride } from "@/ai/testing/override";

const matchRequestSchema = z.object({
  name: z.string().trim().min(1, "Item name is required"),
  categoryHint: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body: unknown = await req.json().catch(() => null);
    const parsed = matchRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request body" },
        { status: 400 }
      );
    }

    const override = getTestingLLMOverride(req);
    const match = await matchItem(
      parsed.data.name,
      parsed.data.categoryHint,
      override
    );

    return NextResponse.json({ match }, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to match item";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}