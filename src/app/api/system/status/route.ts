import os from "node:os";
import { NextResponse } from "next/server";
import { listOllamaModels } from "@/lib/ai";
import { getSettings, getStorageInfo, getTokenUsageSummary } from "@/lib/db";
import type { SystemStatus } from "@/lib/types";

export async function GET() {
  const settings = getSettings();
  const isVercel = Boolean(process.env.VERCEL);
  const totalRamGb = Number((os.totalmem() / 1024 ** 3).toFixed(1));
  const freeRamGb = Number((os.freemem() / 1024 ** 3).toFixed(1));
  const cpus = os.cpus() || [];
  const cpuCores = cpus.length || 4;
  const cpuModel = cpus[0]?.model?.trim() || "Unknown CPU";
  const arch = os.arch();
  const port = process.env.CAREERPILOT_PORT || process.env.PORT || "3847";

  const lanUrls: string[] = [];
  if (!isVercel) {
    const nets = os.networkInterfaces();
    for (const entries of Object.values(nets)) {
      for (const info of entries || []) {
        if (info.family === "IPv4" && !info.internal) {
          lanUrls.push(`http://${info.address}:${port}`);
        }
      }
    }
  }

  // PC hardware suitability check for running local Ollama models
  let ollamaSuitable = false;
  let recommendedModel = "llama3.2:3b";
  let suitabilityReason = "";

  if (isVercel) {
    ollamaSuitable = false;
    recommendedModel = "gemini-2.5-flash";
    suitabilityReason =
      "Running in Cloud (Vercel) mode — local Ollama is not available in serverless cloud. Connect a free Gemini API key or OpenAI/Anthropic/OpenRouter key.";
  } else if (totalRamGb >= 15) {
    ollamaSuitable = true;
    recommendedModel = "llama3.1:latest";
    suitabilityReason = `Your PC has ${totalRamGb} GB RAM & ${cpuCores} CPU threads — ideal for 8B local models like llama3.1:latest (100% free & private).`;
  } else if (totalRamGb >= 8) {
    ollamaSuitable = true;
    recommendedModel = "llama3.2:3b";
    suitabilityReason = `Your PC has ${totalRamGb} GB RAM — suitable for lightweight 3B local models like llama3.2:3b (run: ollama pull llama3.2:3b).`;
  } else {
    ollamaSuitable = false;
    recommendedModel = "gemini-2.5-flash";
    suitabilityReason = `Your PC has ${totalRamGb} GB RAM (< 8 GB minimum for smooth local LLMs). We recommend connecting a free Google Gemini API key instead.`;
  }

  let ollamaReachable = false;
  let installedModels: string[] = [];
  if (!isVercel) {
    try {
      installedModels = await listOllamaModels(settings.ollamaUrl);
      ollamaReachable = true;
    } catch {
      ollamaReachable = false;
    }
  }

  const hasCloudKey = Boolean(
    (settings.aiProvider === "gemini" && settings.geminiApiKey) ||
      (settings.aiProvider === "openai" && settings.openaiApiKey) ||
      (settings.aiProvider === "anthropic" && settings.anthropicApiKey) ||
      (settings.aiProvider === "openrouter" && settings.openrouterApiKey)
  );

  const aiReady =
    settings.aiProvider === "ollama" ? ollamaReachable && installedModels.length > 0 : hasCloudKey;

  const status: SystemStatus = {
    runtimeMode: isVercel ? "cloud_vercel" : "local_pc",
    storage: getStorageInfo(),
    hardware: {
      totalRamGb,
      freeRamGb,
      cpuCores,
      cpuModel,
      arch,
      platform: os.platform(),
      ollamaSuitable,
      recommendedModel,
      suitabilityReason,
    },
    lanUrls,
    ollama: {
      reachable: ollamaReachable,
      url: settings.ollamaUrl,
      installedModels,
      hasSuitableModel: installedModels.length > 0,
    },
    activeProvider: settings.aiProvider,
    aiReady,
    needsOnboarding: !aiReady,
    tokenUsage: getTokenUsageSummary(),
    tokenEstimates: [
      {
        action: "resume_parse_eval",
        label: "Parse & Evaluate Resume",
        estimatedTokens: 2400,
        estimatedTimeLocal: "15–35s",
        estimatedTimeCloud: "2–5s",
      },
      {
        action: "job_fit_eval",
        label: "Score 1 Job Fit (1–5 Rubric)",
        estimatedTokens: 1400,
        estimatedTimeLocal: "8–20s",
        estimatedTimeCloud: "1–3s",
      },
      {
        action: "tailor_kit",
        label: "Tailor Resume + Cover Letter + Reviewer Critique",
        estimatedTokens: 5200,
        estimatedTimeLocal: "30–70s",
        estimatedTimeCloud: "4–9s",
      },
      {
        action: "refine_chat",
        label: "Interactive AI Refinement Turn",
        estimatedTokens: 2100,
        estimatedTimeLocal: "12–25s",
        estimatedTimeCloud: "2–4s",
      },
      {
        action: "email_analyze",
        label: "Analyze Received Email & Draft Reply",
        estimatedTokens: 1100,
        estimatedTimeLocal: "6–15s",
        estimatedTimeCloud: "1–3s",
      },
    ],
    jobBoardCapacity: [
      {
        source: "Remotive / Arbeitnow / Himalayas",
        auth: "Free (No Key)",
        rateLimit: "~30–60 req/min (10-min cache enabled)",
        tenUserNotes: "Easily handles 10+ concurrent users via built-in 10-min query cache.",
      },
      {
        source: "Greenhouse / Lever / Ashby Public ATS",
        auth: "Free (No Key)",
        rateLimit: "Public JSON feeds (~60 req/min/board)",
        tenUserNotes: "Direct company career pages; cached per query to avoid throttling.",
      },
      {
        source: "JSearch (LinkedIn, Indeed, Glassdoor)",
        auth: "Optional API Key",
        rateLimit: "Free tier: 200 req/month (~6–7 searches/day)",
        tenUserNotes: "For 10 active users, upgrade JSearch plan or use per-user BYOK keys.",
      },
      {
        source: "Adzuna Global Jobs",
        auth: "Optional App ID + Key",
        rateLimit: "Free tier: 250 req/day, 25 req/min",
        tenUserNotes: "Handles 10 users (~25 searches/user/day) with 10-min cache.",
      },
    ],
  };

  return NextResponse.json(status);
}
