import { GoogleGenAI } from "@google/genai";

export interface CallLLMOptions {
  systemPrompt: string;
  userPrompt: string;
  jsonMode?: boolean;
  timeoutMs?: number;
  temperature?: number;
}

export interface CallLLMResult {
  text: string;
  provider: "ilmu" | "gemini";
}

const DEFAULT_TIMEOUT_MS = 12_000;
const DEFAULT_ILMU_BASE_URL = "https://api.ilmu.ai/v1";
const DEFAULT_ILMU_MODEL = "ilmu-chat";
const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

async function callIlmu(opts: CallLLMOptions, timeoutMs: number): Promise<string> {
  const apiKey = process.env.ILMU_API_KEY;
  if (!apiKey) {
    throw new Error("ILMU_API_KEY is not set");
  }

  const baseUrl = (process.env.ILMU_BASE_URL || DEFAULT_ILMU_BASE_URL).replace(/\/+$/, "");
  const model = process.env.ILMU_MODEL || DEFAULT_ILMU_MODEL;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: opts.temperature ?? 0.2,
        ...(opts.jsonMode ? { response_format: { type: "json_object" } } : {}),
        messages: [
          { role: "system", content: opts.systemPrompt },
          { role: "user", content: opts.userPrompt },
        ],
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      throw new Error(`ILMU HTTP ${res.status}: ${errBody.slice(0, 300)}`);
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content;
    if (!content || !content.trim()) {
      throw new Error("Empty response from ILMU");
    }
    return content;
  } finally {
    clearTimeout(timer);
  }
}

async function callGemini(opts: CallLLMOptions, timeoutMs: number): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set");
  }

  const ai = new GoogleGenAI({ apiKey });

  const timeoutPromise = new Promise<never>((_, reject) => {
    const id = setTimeout(() => {
      clearTimeout(id);
      reject(new Error(`Gemini request timed out after ${timeoutMs}ms`));
    }, timeoutMs);
  });

  const requestPromise = ai.models.generateContent({
    model: process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL,
    contents: opts.userPrompt,
    config: {
      systemInstruction: opts.systemPrompt,
      temperature: opts.temperature ?? 0.2,
      ...(opts.jsonMode ? { responseMimeType: "application/json" } : {}),
    },
  });

  const response = await Promise.race([requestPromise, timeoutPromise]);
  const text = response.text;
  if (!text || !text.trim()) {
    throw new Error("Empty response from Gemini");
  }
  return text;
}

export function extractJsonObject(raw: string): unknown {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  return JSON.parse(cleaned);
}

export async function callLLM(opts: CallLLMOptions): Promise<CallLLMResult> {
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const errors: string[] = [];

  try {
    const text = await callIlmu(opts, timeoutMs);
    return { text, provider: "ilmu" };
  } catch (err) {
    errors.push(`ILMU: ${err instanceof Error ? err.message : String(err)}`);
  }

  try {
    const text = await callGemini(opts, timeoutMs);
    return { text, provider: "gemini" };
  } catch (err) {
    errors.push(`Gemini: ${err instanceof Error ? err.message : String(err)}`);
  }

  throw new Error(`All LLM providers failed -> ${errors.join(" | ")}`);
}