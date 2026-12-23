import type { AppSettings } from "./types";

const STORAGE_KEY = "careerpilot_byok_v1";

export type ByokSettings = Partial<
  Pick<
    AppSettings,
    | "aiProvider"
    | "geminiApiKey"
    | "geminiModel"
    | "openaiApiKey"
    | "openaiBaseUrl"
    | "openaiModel"
    | "anthropicApiKey"
    | "anthropicModel"
    | "openrouterApiKey"
    | "openrouterModel"
    | "jsearchApiKey"
    | "jsearchHost"
    | "adzunaAppId"
    | "adzunaAppKey"
    | "adzunaCountry"
    | "atsCompanyBoards"
  >
>;

export function loadByokSettings(): ByokSettings {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as ByokSettings) : {};
  } catch {
    return {};
  }
}

export function saveByokSettings(partial: ByokSettings): ByokSettings {
  const merged = { ...loadByokSettings(), ...partial };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
    } catch {
      // Ignore quota errors
    }
  }
  return merged;
}

export function hasByokAiKey(settings?: ByokSettings): boolean {
  const s = settings ?? loadByokSettings();
  return Boolean(
    (s.aiProvider === "gemini" && s.geminiApiKey) ||
      (s.aiProvider === "openai" && s.openaiApiKey) ||
      (s.aiProvider === "anthropic" && s.anthropicApiKey) ||
      (s.aiProvider === "openrouter" && s.openrouterApiKey) ||
      (!s.aiProvider && (s.geminiApiKey || s.openaiApiKey || s.anthropicApiKey || s.openrouterApiKey))
  );
}

export function getByokHeaders(settings?: ByokSettings): Record<string, string> {
  const s = settings ?? loadByokSettings();
  const h: Record<string, string> = {};
  if (s.aiProvider) h["x-cp-ai-provider"] = s.aiProvider;
  if (s.geminiApiKey) h["x-cp-gemini-key"] = s.geminiApiKey;
  if (s.geminiModel) h["x-cp-gemini-model"] = s.geminiModel;
  if (s.openaiApiKey) h["x-cp-openai-key"] = s.openaiApiKey;
  if (s.openaiModel) h["x-cp-openai-model"] = s.openaiModel;
  if (s.openaiBaseUrl) h["x-cp-openai-base-url"] = s.openaiBaseUrl;
  if (s.anthropicApiKey) h["x-cp-anthropic-key"] = s.anthropicApiKey;
  if (s.anthropicModel) h["x-cp-anthropic-model"] = s.anthropicModel;
  if (s.openrouterApiKey) h["x-cp-openrouter-key"] = s.openrouterApiKey;
  if (s.openrouterModel) h["x-cp-openrouter-model"] = s.openrouterModel;
  if (s.jsearchApiKey) h["x-cp-jsearch-key"] = s.jsearchApiKey;
  if (s.jsearchHost) h["x-cp-jsearch-host"] = s.jsearchHost;
  if (s.adzunaAppId) h["x-cp-adzuna-id"] = s.adzunaAppId;
  if (s.adzunaAppKey) h["x-cp-adzuna-key"] = s.adzunaAppKey;
  return h;
}
