"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Cpu, KeyRound, Loader2, Mail, RefreshCw, Search } from "lucide-react";
import type { AIProviderType, AppSettings } from "@/lib/types";

interface SettingsViewProps {
  settings: AppSettings;
  onSettingsUpdated: (s: AppSettings) => void;
}

const INPUT_CLS =
  "w-full rounded-lg bg-white border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 focus:outline-none";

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
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save");
      onSettingsUpdated(data.settings);
      setBanner({ type: "ok", text: "Settings saved locally to SQLite!" });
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

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings, AI Providers & API Keys</h1>
        <p className="text-sm text-slate-600">
          Use local Ollama models for 100% free & private operation (zero API key needed), or
          connect Gemini, OpenAI, Anthropic, or OpenRouter API keys.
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
          <button
            onClick={handleTestAI}
            disabled={testing}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-xs font-semibold text-emerald-800"
          >
            {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
            Test AI Connection
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {(
            [
              ["ollama", "Ollama (Local)"],
              ["gemini", "Google Gemini"],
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

      {/* Job Search Sources Card */}
      <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
          <Search className="w-4 h-4 text-emerald-600" />
          Job Discovery Boards & Optional Aggregator Keys
        </h2>

        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">
            Public ATS Company Boards (Free, No Key — format: greenhouse:slug, lever:slug, ashby:slug)
          </label>
          <input
            value={form.atsCompanyBoards}
            onChange={(e) => setForm({ ...form, atsCompanyBoards: e.target.value })}
            className={INPUT_CLS}
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              JSearch API Key (Optional — LinkedIn/Indeed/Glassdoor)
            </label>
            <input
              type="password"
              value={form.jsearchApiKey}
              onChange={(e) => setForm({ ...form, jsearchApiKey: e.target.value })}
              placeholder="RapidAPI or OpenWeb Ninja key"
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
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Adzuna App ID (Optional)</label>
            <input
              value={form.adzunaAppId}
              onChange={(e) => setForm({ ...form, adzunaAppId: e.target.value })}
              className={INPUT_CLS}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Adzuna App Key (Optional)</label>
            <input
              type="password"
              value={form.adzunaAppKey}
              onChange={(e) => setForm({ ...form, adzunaAppKey: e.target.value })}
              className={INPUT_CLS}
            />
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
