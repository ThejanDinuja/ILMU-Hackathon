import { GoogleGenAI } from "@google/genai";

export type LLMProvider = "ilmu" | "gemini";

export interface CallLLMOptions {
  systemPrompt: string;
  userPrompt: string;
  jsonMode?: boolean;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
  // Testing overrides (optional; omit or lock down before final demo/prod)
  provider?: LLMProvider;
  model?: string;
  attemptedModels?: string[];
}

export interface CallLLMResult {
  text: string;
  provider: LLMProvider;
  model: string;
}

const DEFAULT_TIMEOUT_MS = 25_000;
const DEFAULT_MAX_TOKENS = 2048;
const DEFAULT_ILMU_BASE_URL = "https://api.ilmu.ai/anthropic";
const DEFAULT_ILMU_MODEL = process.env.ILMU_MODEL || "ilmu-glm-5.3";

const DEFAULT_GEMINI_WATERFALL = [
  "gemini-4-hydrogen",
  "gemini-3.8-flash",
  "gemini-3.5-flash-lite",
  "gemma-4-31b-it",
] as const;

function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]+/g, "").trim();
}

function formatCause(err: unknown): string {
  if (!(err instanceof Error) || !err.cause) return "";
  const cause = err.cause as { code?: string; message?: string };
  if (cause.code && cause.message) {
    return ` [${cause.code}: ${cause.message}]`;
  }
  if (cause.code) {
    return ` [${cause.code}]`;
  }
  return ` [${String(err.cause)}]`;
}

function getGeminiWaterfall(explicitModel?: string): string[] {
  const envList = process.env.GEMINI_MODELS
    ?.split(",")
    .map((m) => m.trim())
    .filter(Boolean);

  const baseList =
    envList && envList.length > 0
      ? envList
      : process.env.GEMINI_MODEL?.trim()
        ? [process.env.GEMINI_MODEL.trim(), ...DEFAULT_GEMINI_WATERFALL]
        : [...DEFAULT_GEMINI_WATERFALL];

  const ordered = explicitModel ? [explicitModel, ...baseList] : baseList;
  return Array.from(new Set(ordered));
}

function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  label: string
): Promise<T> {
  const startedAt = Date.now();
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(
        new Error(
          `${label} timed out after ${Date.now() - startedAt}ms (limit ${timeoutMs}ms)`
        )
      );
    }, timeoutMs);

    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

async function callILMU(
  options: CallLLMOptions,
  timeoutMs: number
): Promise<{ text: string; model: string }> {
  const rawKey = process.env.ILMU_API_KEY;
  if (!rawKey) {
    throw new Error("ILMU_API_KEY is not configured");
  }
  const apiKey = sanitizeHeaderValue(rawKey);
  if (!apiKey) {
    throw new Error("ILMU_API_KEY is empty after sanitization");
  }

  const model = sanitizeHeaderValue(options.model || DEFAULT_ILMU_MODEL);
  const baseUrl = sanitizeHeaderValue(
    process.env.ILMU_BASE_URL || DEFAULT_ILMU_BASE_URL
  ).replace(/\/+$/, "");
  const isAnthropicEndpoint = baseUrl.endsWith("/anthropic");
  const maxTokens = options.maxTokens ?? DEFAULT_MAX_TOKENS;

  const startedAt = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "User-Agent": "Mozilla/5.0 PantryPal/1.0",
    ...(isAnthropicEndpoint
      ? {
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        }
      : {
          Authorization: `Bearer ${apiKey}`,
        }),
  };

  const url = isAnthropicEndpoint
    ? `${baseUrl}/v1/messages`
    : `${baseUrl}/chat/completions`;

  const body = isAnthropicEndpoint
    ? JSON.stringify({
        model,
        max_tokens: maxTokens,
        temperature: options.temperature ?? 0.2,
        system: options.systemPrompt,
        messages: [{ role: "user", content: options.userPrompt }],
      })
    : JSON.stringify({
        model,
        max_tokens: maxTokens,
        temperature: options.temperature ?? 0.2,
        ...(options.jsonMode ? { response_format: { type: "json_object" } } : {}),
        messages: [
          { role: "system", content: options.systemPrompt },
          { role: "user", content: options.userPrompt },
        ],
      });

  try {
    let response: Response;
    try {
      response = await fetch(url, {
        method: "POST",
        headers,
        body,
        signal: controller.signal,
      });
    } catch (fetchErr) {
      const elapsed = Date.now() - startedAt;
      const isTimeout =
        controller.signal.aborted ||
        (fetchErr instanceof Error && fetchErr.name === "AbortError");
      const reason = isTimeout
        ? `timed out after ${elapsed}ms (limit ${timeoutMs}ms)`
        : `${fetchErr instanceof Error ? fetchErr.message : String(fetchErr)} after ${elapsed}ms${formatCause(fetchErr)}`;
      throw new Error(`ILMU (${model}) fetch to ${url} failed: ${reason}`);
    }

    const elapsed = Date.now() - startedAt;

    if (!response.ok) {
      const errBody = await response.text().catch(() => "");
      throw new Error(
        `ILMU (${model}) HTTP ${response.status} after ${elapsed}ms: ${errBody.slice(0, 300)}`
      );
    }

    let data: {
      content?: Array<{ type?: string; text?: string }>;
      choices?: Array<{ message?: { content?: string | null } }>;
    };
    try {
      data = (await response.json()) as typeof data;
    } catch (parseErr) {
      throw new Error(
        `ILMU (${model}) invalid JSON response after ${elapsed}ms: ${
          parseErr instanceof Error ? parseErr.message : String(parseErr)
        }`
      );
    }

    const text = isAnthropicEndpoint
      ? data.content?.find((c) => c.type === "text")?.text
      : data.choices?.[0]?.message?.content;

    if (!text || typeof text !== "string") {
      throw new Error(`ILMU (${model}) returned empty content after ${elapsed}ms`);
    }

    return { text, model };
  } finally {
    clearTimeout(timer);
  }
}

async function callGeminiWaterfall(
  options: CallLLMOptions,
  timeoutMs: number,
  attemptedModels: string[]
): Promise<{ text: string; model: string }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
  }

  const ai = new GoogleGenAI({ apiKey });
  const candidates = getGeminiWaterfall(
    options.provider === "gemini" ? options.model : undefined
  );
  const errors: string[] = [];

  for (const model of candidates) {
    attemptedModels.push(`gemini:${model}`);
    const startedAt = Date.now();
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model,
          contents: options.userPrompt,
          config: {
            systemInstruction: options.systemPrompt,
            temperature: options.temperature ?? 0.2,
            ...(options.maxTokens ? { maxOutputTokens: options.maxTokens } : {}),
            ...(options.jsonMode ? { responseMimeType: "application/json" } : {}),
          },
        }),
        timeoutMs,
        `Gemini (${model})`
      );

      const text = response.text;
      if (!text || typeof text !== "string") {
        throw new Error(
          `Gemini (${model}) returned empty content after ${Date.now() - startedAt}ms`
        );
      }

      return { text, model };
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
  }

  throw new Error(`Gemini waterfall failed: ${errors.join(" | ")}`);
}

export async function callLLM(options: CallLLMOptions): Promise<CallLLMResult> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const attemptedModels: string[] = [];
  const errors: string[] = [];

  const providerOrder: LLMProvider[] = options.provider
    ? [options.provider, options.provider === "ilmu" ? "gemini" : "ilmu"]
    : ["ilmu", "gemini"];

  for (const provider of providerOrder) {
    if (provider === "ilmu") {
      const ilmuModel =
        options.provider === "ilmu"
          ? options.model || DEFAULT_ILMU_MODEL
          : DEFAULT_ILMU_MODEL;
      attemptedModels.push(`ilmu:${ilmuModel}`);
      try {
        const res = await callILMU(
          {
            ...options,
            model: options.provider === "ilmu" ? options.model : undefined,
          },
          timeoutMs
        );
        return { text: res.text, provider: "ilmu", model: res.model };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.warn(`[callLLM] ${msg}`);
        errors.push(msg);
      }
    } else {
      try {
        const res = await callGeminiWaterfall(options, timeoutMs, attemptedModels);
        return { text: res.text, provider: "gemini", model: res.model };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.warn(`[callLLM] ${msg}`);
        errors.push(msg);
      }
    }
  }

  throw new Error(
    `All providers failed (${attemptedModels.join(" -> ")}): ${errors.join(" | ")}`
  );
}

export function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;

  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start !== -1 && end !== -1 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1));
    }
    throw new Error(
      `Could not extract valid JSON object from LLM response: ${candidate.slice(0, 200)}`
    );
  }
}