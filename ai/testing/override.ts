import type { NextRequest } from "next/server";
import type { LLMProvider } from "../LLM";

export interface TestingLLMOverride {
  provider?: LLMProvider;
  model?: string;
}

export function getTestingLLMOverride(req: NextRequest): TestingLLMOverride {
  // Automatically disable overrides in production unless explicitly allowed
  if (
    process.env.NODE_ENV === "production" &&
    process.env.ALLOW_AI_PROVIDER_OVERRIDE !== "true"
  ) {
    return {};
  }

  const rawProvider = (
    req.headers.get("x-ai-provider") ??
    req.nextUrl.searchParams.get("provider") ??
    ""
  )
    .trim()
    .toLowerCase();

  const rawModel = (
    req.headers.get("x-ai-model") ??
    req.nextUrl.searchParams.get("model") ??
    ""
  ).trim();

  const provider: LLMProvider | undefined =
    rawProvider === "ilmu" || rawProvider === "gemini"
      ? rawProvider
      : undefined;

  return {
    provider,
    model: rawModel || undefined,
  };
}