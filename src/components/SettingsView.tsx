"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Cpu,
  ExternalLink,
  KeyRound,
  Loader2,
  Mail,
  RefreshCw,
  Search,
} from "lucide-react";
import { saveByokSettings } from "@/lib/byok";
import type { AIProviderType, AppSettings } from "@/lib/types";

interface SettingsViewProps {
  settings: AppSettings;
  onSettingsUpdated: (s: AppSettings) => void;
}

const INPUT_CLS =
  "w-full rounded-lg bg-white border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 focus:outline-none";

const PROVIDER_LINKS: Record<AIProviderType, { label: string; url: string }> = {
  ollama: { label: "Download Ollama (Free)", url: "https://ollama.com/download" },
  gemini: { label: "Get Free Gemini Key", url: "https://aistudio.google.com/apikey" },
  openai: { label: "Get OpenAI Key", url: "https://platform.openai.com/api-keys" },
  anthropic: { label: "Get Claude Key", url: "https://console.anthropic.com/settings/keys" },
  openrouter: { label: "Get OpenRouter Key", url: "https://openrouter.ai/keys" },
};

export function SettingsView({ settings, onSettingsUpdated }: SettingsViewProps) {
  const [form, setForm] = useState<AppSettings>(settings);
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [loadingModels, setLoadingModels] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [banner, setBanner] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  async function detectOllamaModels(url?: string) {
    setLoadingModels(true);
    try {
      const res = await fetch(
        `/api/settings/ollama-models?url=${encodeURIComponent(url || form.ollamaUrl)}`
      );
      const data = await res.json();
      setOllamaModels(data.models || []);
    } catch {
      setOllamaModels([]);
    } finally {
      setLoadingModels(false);
    }
  }

  useEffect(() => {
    detectOllamaModels(form.ollamaUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSave() {
    setSaving(true);
    setBanner(null);
    try {
      // Save BYOK keys privately in the user's browser localStorage as well
      saveByokSettings({
        aiProvider: form.aiProvider,
        geminiApiKey: form.geminiApiKey,
        geminiModel: form.geminiModel,
        openaiApiKey: form.openaiApiKey,
        openaiBaseUrl: form.openaiBaseUrl,
        openaiModel: form.openaiModel,
        anthropicApiKey: form.anthropicApiKey,
        anthropicModel: form.anthropicModel,
        openrouterApiKey: form.openrouterApiKey,
        openrouterModel: form.openrouterModel,
        jsearchApiKey: form.jsearchApiKey,
        jsearchHost: form.jsearchHost,
        adzunaAppId: form.adzunaAppId,
        adzunaAppKey: form.adzunaAppKey,
        adzunaCountry: form.adzunaCountry,
        atsCompanyBoards: form.atsCompanyBoards,
      });

      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save");
      onSettingsUpdated(data.settings);
      setBanner({
        type: "ok",
        text: "Settings saved! Your API keys stay private to your device/browser.",
      });
    } catch (err) {
      setBanner({ type: "err", text: err instanceof Error ? err.message : "Failed to save" });
    } finally {
      setSaving(false);
    }
  }

  async function handleTestAI() {
    setTesting(true);
    setBanner(null);
    try {
      const res = await fetch("/api/settings/test-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Connection failed");
      setBanner({
        type: "ok",
        text: `Connected to ${form.aiProvider.toUpperCase()} successfully! Model replied: "${data.reply}"`,
      });
    } catch (err) {
      setBanner({ type: "err", text: err instanceof Error ? err.message : "Test failed" });
    } finally {
      setTesting(false);
    }
  }

  const activeLink = PROVIDER_LINKS[form.aiProvider];

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings, AI Providers & API Keys</h1>
        <p className="text-sm text-slate-600">
          Bring your own API key (Google Gemini free tier, OpenAI, Claude, or OpenRouter) — or run
          local Ollama models 100% free &amp; private on Windows.
        </p>
      </div>

      {banner && (
        <div
          className={`p-4 rounded-xl border text-sm ${
            banner.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-rose-50 border-rose-200 text-rose-900"
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* AI Provider Card */}
      <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <Cpu className="w-4 h-4 text-indigo-600" />
            AI Model Provider
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={activeLink.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-xs font-semibold text-indigo-700"
            >
              {activeLink.label} <ExternalLink className="w-3 h-3" />
            </a>
            <button
              onClick={handleTestAI}
              disabled={testing}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-xs font-semibold text-emerald-800"
            >
              {testing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              )}
              Test AI Connection
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {(
            [
              ["gemini", "Google Gemini"],
              ["ollama", "Ollama (Local)"],
              ["openai", "OpenAI"],
              ["anthropic", "Anthropic"],
              ["openrouter", "OpenRouter"],
            ] as [AIProviderType, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setForm({ ...form, aiProvider: id })}
              className={`px-3 py-2 rounded-lg text-xs font-semibold border transition ${
                form.aiProvider === id
                  ? "bg-indigo-600 border-indigo-600 text-white"
                  : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {form.aiProvider === "ollama" && (
          <div className="grid sm:grid-cols-2 gap-4 pt-2">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Ollama Base URL</label>
              <input
                value={form.ollamaUrl}
                onChange={(e) => setForm({ ...form, ollamaUrl: e.target.value })}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-slate-600">Local Model</label>
                <button
                  onClick={() => detectOllamaModels(form.ollamaUrl)}
                  className="text-[11px] font-semibold text-indigo-600 hover:underline flex items-center gap-1"
                >
                  <RefreshCw className={`w-3 h-3 ${loadingModels ? "animate-spin" : ""}`} />
                  Detect Models
                </button>
              </div>
              {ollamaModels.length > 0 ? (
                <select
                  value={form.ollamaModel}
                  onChange={(e) => setForm({ ...form, ollamaModel: e.target.value })}
                  className={INPUT_CLS}
                >
                  {ollamaModels.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  value={form.ollamaModel}
                  onChange={(e) => setForm({ ...form, ollamaModel: e.target.value })}
                  placeholder="llama3.1:latest"
                  className={INPUT_CLS}
                />
              )}
            </div>
          </div>
        )}

        {form.aiProvider === "gemini" && (
          <div className="grid sm:grid-cols-2 gap-4 pt-2">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Gemini API Key</label>
              <input
                type="password"
                value={form.geminiApiKey}
                onChange={(e) => setForm({ ...form, geminiApiKey: e.target.value })}
                placeholder="AIza..."
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Gemini Model</label>
              <input
                value={form.geminiModel}
                onChange={(e) => setForm({ ...form, geminiModel: e.target.value })}
                placeholder="gemini-2.5-flash"
                className={INPUT_CLS}
              />
            </div>
          </div>
        )}

        {form.aiProvider === "openai" && (
          <div className="grid sm:grid-cols-3 gap-4 pt-2">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">OpenAI API Key</label>
              <input
                type="password"
                value={form.openaiApiKey}
                onChange={(e) => setForm({ ...form, openaiApiKey: e.target.value })}
                placeholder="sk-..."
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Model</label>
              <input
                value={form.openaiModel}
                onChange={(e) => setForm({ ...form, openaiModel: e.target.value })}
                placeholder="gpt-4o-mini"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Base URL</label>
              <input
                value={form.openaiBaseUrl}
                onChange={(e) => setForm({ ...form, openaiBaseUrl: e.target.value })}
                className={INPUT_CLS}
              />
            </div>
          </div>
        )}

        {form.aiProvider === "anthropic" && (
          <div className="grid sm:grid-cols-2 gap-4 pt-2">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Anthropic API Key</label>
              <input
                type="password"
                value={form.anthropicApiKey}
                onChange={(e) => setForm({ ...form, anthropicApiKey: e.target.value })}
                placeholder="sk-ant-..."
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Claude Model</label>
              <input
                value={form.anthropicModel}
                onChange={(e) => setForm({ ...form, anthropicModel: e.target.value })}
                placeholder="claude-3-5-sonnet-latest"
                className={INPUT_CLS}
              />
            </div>
          </div>
        )}

        {form.aiProvider === "openrouter" && (
          <div className="grid sm:grid-cols-2 gap-4 pt-2">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">OpenRouter API Key</label>
              <input
                type="password"
                value={form.openrouterApiKey}
                onChange={(e) => setForm({ ...form, openrouterApiKey: e.target.value })}
                placeholder="sk-or-..."
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">OpenRouter Model</label>
              <input
                value={form.openrouterModel}
                onChange={(e) => setForm({ ...form, openrouterModel: e.target.value })}
                placeholder="anthropic/claude-3.5-sonnet"
                className={INPUT_CLS}
              />
            </div>
          </div>
        )}
      </div>

      {/* Job Search Sources Card — Ordered by Highest Volume & Usefulness First */}
      <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <Search className="w-4 h-4 text-emerald-600" />
            Job Discovery Boards &amp; API Keys (Ordered: Most Useful First)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Sources are ranked from highest job volume and easiest setup at the top. Click the
            links to visit each website and grab your free API key.
          </p>
        </div>

        {/* #1 Top Free Direct ATS & Job Boards */}
        <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-200 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-600 text-white mr-2">
                #1 Best · Free
              </span>
              <span className="text-sm font-semibold text-slate-900">
                Public ATS Boards + Remotive / Arbeitnow / Himalayas
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <a
                href="https://remotive.com"
                target="_blank"
                rel="noreferrer"
                className="text-indigo-600 font-semibold hover:underline inline-flex items-center gap-0.5"
              >
                Remotive <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href="https://www.arbeitnow.com"
                target="_blank"
                rel="noreferrer"
                className="text-indigo-600 font-semibold hover:underline inline-flex items-center gap-0.5"
              >
                Arbeitnow <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href="https://himalayas.app"
                target="_blank"
                rel="noreferrer"
                className="text-indigo-600 font-semibold hover:underline inline-flex items-center gap-0.5"
              >
                Himalayas <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
          <label className="block text-xs font-medium text-slate-600">
            Zero API key needed. Add direct company boards (format: <code>greenhouse:slug</code>,{" "}
            <code>lever:slug</code>, <code>ashby:slug</code>)
          </label>
          <input
            value={form.atsCompanyBoards}
            onChange={(e) => setForm({ ...form, atsCompanyBoards: e.target.value })}
            className={INPUT_CLS}
          />
        </div>

        {/* #2 JSearch — Highest Aggregator Volume */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-600 text-white mr-2">
                #2 Most Jobs
              </span>
              <span className="text-sm font-semibold text-slate-900">
                JSearch (LinkedIn, Indeed, Glassdoor &amp; ZipRecruiter)
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <a
                href="https://rapidapi.com/letscrape-6bRBa3QguO5/api/jsearch"
                target="_blank"
                rel="noreferrer"
                className="text-indigo-600 font-semibold hover:underline inline-flex items-center gap-0.5"
              >
                Get RapidAPI Key <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href="https://www.openwebninja.com/api/jsearch"
                target="_blank"
                rel="noreferrer"
                className="text-indigo-600 font-semibold hover:underline inline-flex items-center gap-0.5"
              >
                Get OpenWeb Ninja Key <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                JSearch API Key (Optional)
              </label>
              <input
                type="password"
                value={form.jsearchApiKey}
                onChange={(e) => setForm({ ...form, jsearchApiKey: e.target.value })}
                placeholder="Paste RapidAPI or OpenWeb Ninja key"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">JSearch Host</label>
              <select
                value={form.jsearchHost}
                onChange={(e) =>
                  setForm({ ...form, jsearchHost: e.target.value as "rapidapi" | "openwebninja" })
                }
                className={INPUT_CLS}
              >
                <option value="rapidapi">RapidAPI</option>
                <option value="openwebninja">OpenWeb Ninja</option>
              </select>
            </div>
          </div>
        </div>

        {/* #3 Adzuna Global Jobs */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-700 text-white mr-2">
                #3 Global Free Tier
              </span>
              <span className="text-sm font-semibold text-slate-900">
                Adzuna Global Jobs (250 free requests/day)
              </span>
            </div>
            <a
              href="https://developer.adzuna.com/signup"
              target="_blank"
              rel="noreferrer"
              className="text-xs text-indigo-600 font-semibold hover:underline inline-flex items-center gap-0.5"
            >
              Get Adzuna App ID &amp; Key <ExternalLink className="w-3 h-3" />
            </a>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Adzuna App ID (Optional)
              </label>
              <input
                value={form.adzunaAppId}
                onChange={(e) => setForm({ ...form, adzunaAppId: e.target.value })}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Adzuna App Key (Optional)
              </label>
              <input
                type="password"
                value={form.adzunaAppKey}
                onChange={(e) => setForm({ ...form, adzunaAppKey: e.target.value })}
                className={INPUT_CLS}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Optional SMTP Card */}
      <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
          <Mail className="w-4 h-4 text-amber-600" />
          Optional SMTP Email Sending (Direct Email Applications)
        </h2>
        <div className="grid sm:grid-cols-3 gap-4">
          <input
            placeholder="SMTP Host (e.g. smtp.gmail.com)"
            value={form.smtpHost}
            onChange={(e) => setForm({ ...form, smtpHost: e.target.value })}
            className={INPUT_CLS}
          />
          <input
            placeholder="SMTP Port (587)"
            value={form.smtpPort}
            onChange={(e) => setForm({ ...form, smtpPort: e.target.value })}
            className={INPUT_CLS}
          />
          <input
            placeholder="From Address"
            value={form.smtpFrom}
            onChange={(e) => setForm({ ...form, smtpFrom: e.target.value })}
            className={INPUT_CLS}
          />
          <input
            placeholder="SMTP Username / Email"
            value={form.smtpUser}
            onChange={(e) => setForm({ ...form, smtpUser: e.target.value })}
            className={INPUT_CLS}
          />
          <input
            type="password"
            placeholder="SMTP App Password"
            value={form.smtpPass}
            onChange={(e) => setForm({ ...form, smtpPass: e.target.value })}
            className={`sm:col-span-2 ${INPUT_CLS}`}
          />
        </div>
      </div>

      <div className="flex justify-end">
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 px-6 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
          Save All Settings
        </button>
      </div>
    </div>
  );
}
