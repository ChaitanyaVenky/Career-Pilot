import { getSettings } from "./db";
import type { AppSettings } from "./types";

export interface AICompletionOptions {
  system: string;
  prompt: string;
  jsonMode?: boolean;
  temperature?: number;
  settingsOverride?: Partial<AppSettings>;
}

export async function callAI(options: AICompletionOptions): Promise<string> {
  const settings = { ...getSettings(), ...(options.settingsOverride || {}) };
  const temperature = options.temperature ?? 0.25;

  switch (settings.aiProvider) {
    case "ollama":
      return callOllama(settings, options.system, options.prompt, options.jsonMode, temperature);
    case "gemini":
      return callGemini(settings, options.system, options.prompt, options.jsonMode, temperature);
    case "openai":
      return callOpenAICompatible(
        settings.openaiBaseUrl || "https://api.openai.com/v1",
        settings.openaiApiKey,
        settings.openaiModel || "gpt-4o-mini",
        options.system,
        options.prompt,
        options.jsonMode,
        temperature
      );
    case "openrouter":
      return callOpenAICompatible(
        "https://openrouter.ai/api/v1",
        settings.openrouterApiKey,
        settings.openrouterModel || "anthropic/claude-3.5-sonnet",
        options.system,
        options.prompt,
        options.jsonMode,
        temperature
      );
    case "anthropic":
      return callAnthropic(settings, options.system, options.prompt, temperature);
    default:
      throw new Error(`Unsupported AI provider: ${settings.aiProvider}`);
  }
}

async function callOllama(
  settings: AppSettings,
  system: string,
  prompt: string,
  jsonMode?: boolean,
  temperature = 0.25
): Promise<string> {
  const baseUrl = (settings.ollamaUrl || "http://localhost:11434").replace(/\/$/, "");
  const model = settings.ollamaModel || "llama3.1:latest";

  const res = await fetch(`${baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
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
  const data = (await res.json()) as { message?: { content?: string } };
  return data.message?.content?.trim() || "";
}

async function callGemini(
  settings: AppSettings,
  system: string,
  prompt: string,
  jsonMode?: boolean,
  temperature = 0.25
): Promise<string> {
  if (!settings.geminiApiKey) {
    throw new Error("Gemini API key is not configured. Add it in Settings or .env.");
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
  };
  return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
}

async function callOpenAICompatible(
  baseUrl: string,
  apiKey: string,
  model: string,
  system: string,
  prompt: string,
  jsonMode?: boolean,
  temperature = 0.25
): Promise<string> {
  if (!apiKey) {
    throw new Error("API key is not configured for OpenAI/OpenRouter. Add it in Settings or .env.");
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
  };
  return data.choices?.[0]?.message?.content?.trim() || "";
}

async function callAnthropic(
  settings: AppSettings,
  system: string,
  prompt: string,
  temperature = 0.25
): Promise<string> {
  if (!settings.anthropicApiKey) {
    throw new Error("Anthropic API key is not configured. Add it in Settings or .env.");
  }
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": settings.anthropicApiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: settings.anthropicModel || "claude-3-5-sonnet-latest",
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
  const data = (await res.json()) as { content?: { text?: string }[] };
  return data.content?.[0]?.text?.trim() || "";
}

export async function callAIJson<T>(options: AICompletionOptions): Promise<T> {
  const raw = await callAI({ ...options, jsonMode: true });
  return extractJson<T>(raw);
}

export function extractJson<T>(raw: string): T {
  const trimmed = raw.trim();
  // Try direct parse first
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    // Strip markdown fences
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced?.[1]) {
      try {
        return JSON.parse(fenced[1].trim()) as T;
      } catch {
        // continue
      }
    }
    // Find first { ... } or [ ... ]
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
  const res = await fetch(`${baseUrl}/api/tags`, { method: "GET" });
  if (!res.ok) {
    throw new Error(`Could not connect to Ollama at ${baseUrl}`);
  }
  const data = (await res.json()) as { models?: { name: string }[] };
  return (data.models || []).map((m) => m.name);
}
