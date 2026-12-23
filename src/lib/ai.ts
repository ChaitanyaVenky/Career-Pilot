import { getSettings, logTokenUsage } from "./db";
import type { AIProviderType, AppSettings } from "./types";

export interface AICompletionOptions {
  system: string;
  prompt: string;
  action?: string;
  jsonMode?: boolean;
  temperature?: number;
  settingsOverride?: Partial<AppSettings>;
}

interface RawAIResult {
  text: string;
  promptTokens: number;
  completionTokens: number;
  model: string;
}

function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

function estimateCostUsd(
  provider: AIProviderType,
  model: string,
  promptTokens: number,
  completionTokens: number
): number {
  if (provider === "ollama") return 0;
  const m = model.toLowerCase();
  // Approximate USD per 1M tokens (input / output)
  let inPerM = 0.25;
  let outPerM = 1.0;
  if (provider === "gemini" || m.includes("gemini")) {
    inPerM = m.includes("pro") ? 1.25 : 0.15;
    outPerM = m.includes("pro") ? 5.0 : 0.6;
  } else if (m.includes("gpt-4o-mini")) {
    inPerM = 0.15;
    outPerM = 0.6;
  } else if (m.includes("gpt-4o")) {
    inPerM = 2.5;
    outPerM = 10.0;
  } else if (provider === "anthropic" || m.includes("claude")) {
    inPerM = 3.0;
    outPerM = 15.0;
  }
  return (promptTokens / 1_000_000) * inPerM + (completionTokens / 1_000_000) * outPerM;
}

export async function callAI(options: AICompletionOptions): Promise<string> {
  const settings = { ...getSettings(), ...(options.settingsOverride || {}) };
  const temperature = options.temperature ?? 0.25;
  const startedAt = Date.now();

  let result: RawAIResult;
  switch (settings.aiProvider) {
    case "ollama":
      result = await callOllama(settings, options.system, options.prompt, options.jsonMode, temperature);
      break;
    case "gemini":
      result = await callGemini(settings, options.system, options.prompt, options.jsonMode, temperature);
      break;
    case "openai":
      result = await callOpenAICompatible(
        settings.openaiBaseUrl || "https://api.openai.com/v1",
        settings.openaiApiKey,
        settings.openaiModel || "gpt-4o-mini",
        options.system,
        options.prompt,
        options.jsonMode,
        temperature
      );
      break;
    case "openrouter":
      result = await callOpenAICompatible(
        "https://openrouter.ai/api/v1",
        settings.openrouterApiKey,
        settings.openrouterModel || "anthropic/claude-3.5-sonnet",
        options.system,
        options.prompt,
        options.jsonMode,
        temperature
      );
      break;
    case "anthropic":
      result = await callAnthropic(settings, options.system, options.prompt, temperature);
      break;
    default:
      throw new Error(`Unsupported AI provider: ${settings.aiProvider}`);
  }

  const durationMs = Date.now() - startedAt;
  const promptTokens = result.promptTokens || estimateTokens(`${options.system}\n${options.prompt}`);
  const completionTokens = result.completionTokens || estimateTokens(result.text);
  const totalTokens = promptTokens + completionTokens;
  const isFreeLocal = settings.aiProvider === "ollama";
  const cost = estimateCostUsd(settings.aiProvider, result.model, promptTokens, completionTokens);

  try {
    logTokenUsage({
      action: options.action || "ai_call",
      provider: settings.aiProvider,
      model: result.model,
      promptTokens,
      completionTokens,
      totalTokens,
      estimatedCostUsd: cost,
      isFreeLocal,
      durationMs,
    });
  } catch {
    // Non-fatal telemetry error
  }

  return result.text;
}

async function callOllama(
  settings: AppSettings,
  system: string,
  prompt: string,
  jsonMode?: boolean,
  temperature = 0.25
): Promise<RawAIResult> {
  const baseUrl = (settings.ollamaUrl || "http://localhost:11434").replace(/\/$/, "");
  const model = settings.ollamaModel || "llama3.1:latest";

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 180_000);
  try {
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        stream: false,
        format: jsonMode ? "json" : undefined,
        options: { temperature, num_ctx: 8192 },
        messages: [
          { role: "system", content: system },
          { role: "user", content: prompt },
        ],
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(
        `Ollama error (${res.status}): ${text || "Make sure Ollama is running locally (ollama serve)."}`
      );
    }
    const data = (await res.json()) as {
      message?: { content?: string };
      prompt_eval_count?: number;
      eval_count?: number;
    };
    return {
      text: data.message?.content?.trim() || "",
      promptTokens: Number(data.prompt_eval_count || 0),
      completionTokens: Number(data.eval_count || 0),
      model,
    };
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error(
        `Ollama request timed out after 3 minutes (${model}). Try a smaller model like llama3.2:3b or switch to a free Google Gemini API key for 2–5s responses.`
      );
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}

async function callGemini(
  settings: AppSettings,
  system: string,
  prompt: string,
  jsonMode?: boolean,
  temperature = 0.25
): Promise<RawAIResult> {
  if (!settings.geminiApiKey) {
    throw new Error("Gemini API key is not configured. Add it in Settings or the Startup Modal.");
  }
  const model = settings.geminiModel || "gemini-2.5-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(settings.geminiApiKey)}`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        temperature,
        responseMimeType: jsonMode ? "application/json" : "text/plain",
      },
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Gemini API error (${res.status}): ${text}`);
  }
  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
    usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
  };
  return {
    text: data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "",
    promptTokens: Number(data.usageMetadata?.promptTokenCount || 0),
    completionTokens: Number(data.usageMetadata?.candidatesTokenCount || 0),
    model,
  };
}

async function callOpenAICompatible(
  baseUrl: string,
  apiKey: string,
  model: string,
  system: string,
  prompt: string,
  jsonMode?: boolean,
  temperature = 0.25
): Promise<RawAIResult> {
  if (!apiKey) {
    throw new Error("API key is not configured for OpenAI/OpenRouter. Add it in Settings.");
  }
  const url = `${baseUrl.replace(/\/$/, "")}/chat/completions`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature,
      response_format: jsonMode ? { type: "json_object" } : undefined,
      messages: [
        { role: "system", content: system },
        { role: "user", content: prompt },
      ],
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`OpenAI-compatible API error (${res.status}): ${text}`);
  }
  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };
  return {
    text: data.choices?.[0]?.message?.content?.trim() || "",
    promptTokens: Number(data.usage?.prompt_tokens || 0),
    completionTokens: Number(data.usage?.completion_tokens || 0),
    model,
  };
}

async function callAnthropic(
  settings: AppSettings,
  system: string,
  prompt: string,
  temperature = 0.25
): Promise<RawAIResult> {
  if (!settings.anthropicApiKey) {
    throw new Error("Anthropic API key is not configured. Add it in Settings.");
  }
  const model = settings.anthropicModel || "claude-3-5-sonnet-latest";
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": settings.anthropicApiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      max_tokens: 4096,
      temperature,
      system,
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Anthropic API error (${res.status}): ${text}`);
  }
  const data = (await res.json()) as {
    content?: { text?: string }[];
    usage?: { input_tokens?: number; output_tokens?: number };
  };
  return {
    text: data.content?.[0]?.text?.trim() || "",
    promptTokens: Number(data.usage?.input_tokens || 0),
    completionTokens: Number(data.usage?.output_tokens || 0),
    model,
  };
}

export async function callAIJson<T>(options: AICompletionOptions): Promise<T> {
  const raw = await callAI({ ...options, jsonMode: true });
  return extractJson<T>(raw);
}

export function extractJson<T>(raw: string): T {
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced?.[1]) {
      try {
        return JSON.parse(fenced[1].trim()) as T;
      } catch {
        // continue
      }
    }
    const firstBrace = trimmed.indexOf("{");
    const lastBrace = trimmed.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1)) as T;
    }
    throw new Error(`AI did not return valid JSON. Raw response preview: ${trimmed.slice(0, 300)}`);
  }
}

export async function listOllamaModels(ollamaUrl?: string): Promise<string[]> {
  const baseUrl = (ollamaUrl || getSettings().ollamaUrl || "http://localhost:11434").replace(
    /\/$/,
    ""
  );
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch(`${baseUrl}/api/tags`, {
      method: "GET",
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Could not connect to Ollama at ${baseUrl}`);
    }
    const data = (await res.json()) as { models?: { name: string }[] };
    return (data.models || []).map((m) => m.name);
  } finally {
    clearTimeout(timeout);
  }
}
