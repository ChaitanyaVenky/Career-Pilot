"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  CreditCard,
  ExternalLink,
  HardDrive,
  KeyRound,
  Loader2,
  Monitor,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import type { AIProviderType, AppSettings, SystemStatus } from "@/lib/types";

interface StartupSetupModalProps {
  status: SystemStatus;
  settings: AppSettings;
  onClose: () => void;
  onSaved: (settings: AppSettings) => Promise<void>;
}

export function StartupSetupModal({
  status,
  settings,
  onClose,
  onSaved,
}: StartupSetupModalProps) {
  const isCloud = status.runtimeMode === "cloud_vercel";
  const [provider, setProvider] = useState<AIProviderType>(
    isCloud && settings.aiProvider === "ollama" ? "gemini" : settings.aiProvider
  );
  const [apiKey, setApiKey] = useState(
    provider === "gemini"
      ? settings.geminiApiKey
      : provider === "openai"
      ? settings.openaiApiKey
      : provider === "anthropic"
      ? settings.anthropicApiKey
      : settings.openrouterApiKey
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSaveKey() {
    setSaving(true);
    setError(null);
    try {
      const patch: Partial<AppSettings> = { aiProvider: provider };
      if (provider === "gemini") patch.geminiApiKey = apiKey.trim();
      if (provider === "openai") patch.openaiApiKey = apiKey.trim();
      if (provider === "anthropic") patch.anthropicApiKey = apiKey.trim();
      if (provider === "openrouter") patch.openrouterApiKey = apiKey.trim();

      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save");
      await onSaved(data.settings);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden my-8">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                CareerPilot — System Check & AI Setup
              </h2>
              <p className="text-xs text-slate-500">
                Local-first Windows EXE & Android companion. Check your PC specs, pick local Ollama
                (free) or a cloud API key, and review token estimates.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Storage Persistence Notice */}
          {isCloud ? (
            <div className="p-3.5 rounded-xl border border-amber-300 bg-amber-50 text-amber-950 text-xs flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="font-bold text-amber-900">
                  Web App Notice: Data Is Not Permanently Stored on Vercel
                </div>
                <p className="leading-relaxed">
                  Uploaded resumes, tailored cover letters, application counts, and API keys are
                  only held temporarily in this serverless session. Export your files before
                  closing, or use the <strong>Windows Desktop (.exe)</strong> for permanent local
                  storage that continues where you left off.
                </p>
              </div>
            </div>
          ) : (
            <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/70 text-emerald-950 text-xs flex items-start gap-2.5">
              <HardDrive className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div className="font-bold text-emerald-900">
                  Permanent Windows Local Storage Enabled
                </div>
                <p className="leading-relaxed">
                  Everything you upload or generate (resume, tailored cover letters, jobs, applied
                  count, emails) is automatically saved to{" "}
                  <code className="px-1 py-0.5 rounded bg-white border border-emerald-200">
                    {status.storage.dataDir}
                  </code>{" "}
                  so you can resume anytime.
                </p>
              </div>
            </div>
          )}

          {/* Hardware / Runtime Status Card */}
          <div
            className={`p-4 rounded-xl border text-xs space-y-1.5 ${
              status.ollama.reachable
                ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                : "bg-indigo-50/70 border-indigo-200 text-indigo-950"
            }`}
          >
            <div className="flex items-center gap-2 font-semibold text-sm">
              <Monitor className="w-4 h-4 shrink-0" />
              {status.ollama.reachable
                ? `Local Ollama Connected (${status.ollama.installedModels.join(", ") || "No model pulled yet"})`
                : `PC Detected: ${status.hardware.totalRamGb} GB RAM (${status.hardware.freeRamGb} GB free) · ${status.hardware.cpuCores} CPU Threads · ${status.hardware.arch}`}
            </div>
            <p className="text-[11px] opacity-85">CPU: {status.hardware.cpuModel}</p>
            <p className="leading-relaxed">{status.hardware.suitabilityReason}</p>
            {status.lanUrls && status.lanUrls.length > 0 && (
              <p className="text-[11px] pt-1">
                Android APK Connect URL (same Wi-Fi):{" "}
                <code className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-800">
                  {status.lanUrls[0]}
                </code>
              </p>
            )}
            {!isCloud && !status.ollama.reachable && status.hardware.ollamaSuitable && (
              <div className="pt-1.5 flex flex-wrap items-center gap-2">
                <a
                  href="https://ollama.com/download"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold"
                >
                  Download Ollama (Free) <ExternalLink className="w-3 h-3" />
                </a>
                <code className="px-2.5 py-1 rounded bg-white border border-slate-200 text-slate-800">
                  ollama pull {status.hardware.recommendedModel}
                </code>
              </div>
            )}
          </div>

          {/* API Key Quick Setup */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-indigo-600" />
                {isCloud ? "Enter Your AI API Key to Start" : "Or Connect a Cloud AI API Key"}
              </h3>
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
                className="text-xs font-semibold text-indigo-600 hover:underline flex items-center gap-1"
              >
                Get Free Gemini Key <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  ["gemini", "Google Gemini (Free Tier)"],
                  ["openai", "OpenAI"],
                  ["anthropic", "Anthropic Claude"],
                  ["openrouter", "OpenRouter"],
                ] as [AIProviderType, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => {
                    setProvider(id);
                    setApiKey(
                      id === "gemini"
                        ? settings.geminiApiKey
                        : id === "openai"
                        ? settings.openaiApiKey
                        : id === "anthropic"
                        ? settings.anthropicApiKey
                        : settings.openrouterApiKey
                    );
                  }}
                  className={`px-2.5 py-2 rounded-lg text-xs font-semibold border transition ${
                    provider === id
                      ? "bg-indigo-600 border-indigo-600 text-white"
                      : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {provider !== "ollama" && (
              <div className="flex gap-2">
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={`Paste your ${provider.toUpperCase()} API key here...`}
                  className="flex-1 rounded-lg bg-white border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
                />
                <button
                  onClick={handleSaveKey}
                  disabled={saving || !apiKey.trim()}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                  Save & Connect
                </button>
              </div>
            )}
            {error && <p className="text-xs text-rose-600">{error}</p>}
          </div>

          {/* Live Per-Transaction Token Usage Log (Desktop + Android APK) */}
          {status.tokenUsage.recentLogs && status.tokenUsage.recentLogs.length > 0 && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <Zap className="w-4 h-4 text-emerald-600" />
                  Live Token Consumption Log
                </h3>
                <span className="text-[11px] font-semibold text-slate-600 tabular-nums">
                  {status.tokenUsage.totalCalls} calls ·{" "}
                  {status.tokenUsage.totalTokens.toLocaleString()} total tokens ·{" "}
                  {status.tokenUsage.totalCostUsd === 0
                    ? "$0.00 (Free Local)"
                    : `$${status.tokenUsage.totalCostUsd.toFixed(5)}`}
                </span>
              </div>
              <div className="rounded-xl border border-slate-200 overflow-x-auto">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-1.5 px-2.5">Action</th>
                      <th className="py-1.5 px-2.5">Model</th>
                      <th className="py-1.5 px-2.5">Tokens</th>
                      <th className="py-1.5 px-2.5">Time</th>
                      <th className="py-1.5 px-2.5">Cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {status.tokenUsage.recentLogs.map((log) => (
                      <tr key={log.id}>
                        <td className="py-1.5 px-2.5 font-medium text-slate-800">{log.action}</td>
                        <td className="py-1.5 px-2.5 text-slate-600">{log.model}</td>
                        <td className="py-1.5 px-2.5 tabular-nums font-semibold text-indigo-700">
                          {log.totalTokens.toLocaleString()}
                        </td>
                        <td className="py-1.5 px-2.5 tabular-nums text-slate-600">
                          {(log.durationMs / 1000).toFixed(1)}s
                        </td>
                        <td className="py-1.5 px-2.5 tabular-nums text-emerald-700">
                          {log.isFreeLocal ? "Free" : `$${log.estimatedCostUsd.toFixed(5)}`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Transparent Token & Speed Estimator */}
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-500" />
              Beforehand Token Consumption & Speed Guide
            </h3>
            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-2 px-3">Action</th>
                    <th className="py-2 px-3">Est. Tokens</th>
                    <th className="py-2 px-3">Local Ollama</th>
                    <th className="py-2 px-3">Cloud API</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {status.tokenEstimates.map((e) => (
                    <tr key={e.action}>
                      <td className="py-2 px-3 font-medium text-slate-800">{e.label}</td>
                      <td className="py-2 px-3 tabular-nums text-indigo-700 font-semibold">
                        ~{e.estimatedTokens.toLocaleString()}
                      </td>
                      <td className="py-2 px-3 text-slate-600">{e.estimatedTimeLocal} (Free)</td>
                      <td className="py-2 px-3 text-slate-600">{e.estimatedTimeCloud}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Job Board Limits & Multi-User Capacity */}
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Cpu className="w-4 h-4 text-emerald-600" />
              Job Search Sources & Rate Limits (10-Min Smart Cache Enabled)
            </h3>
            <div className="grid sm:grid-cols-2 gap-2 text-xs">
              {status.jobBoardCapacity.map((b) => (
                <div key={b.source} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="font-semibold text-slate-900">{b.source}</div>
                  <div className="text-indigo-700 font-medium">{b.auth} · {b.rateLimit}</div>
                  <div className="text-slate-500 mt-0.5">{b.tenUserNotes}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Top Up / Credits Links */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200 text-xs">
            <div className="flex items-center gap-2 text-slate-600">
              <CreditCard className="w-4 h-4 text-slate-400" />
              <span>Need more cloud tokens?</span>
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
                className="text-indigo-600 font-semibold hover:underline"
              >
                Gemini
              </a>
              <span>·</span>
              <a
                href="https://platform.openai.com/settings/organization/billing/overview"
                target="_blank"
                rel="noreferrer"
                className="text-indigo-600 font-semibold hover:underline"
              >
                OpenAI Billing
              </a>
              <span>·</span>
              <a
                href="https://openrouter.ai/credits"
                target="_blank"
                rel="noreferrer"
                className="text-indigo-600 font-semibold hover:underline"
              >
                OpenRouter Credits
              </a>
            </div>
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold"
            >
              Continue to Dashboard
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
