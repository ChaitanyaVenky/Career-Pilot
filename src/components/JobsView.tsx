"use client";

import React, { useState } from "react";
import {
  ExternalLink,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Wand2,
} from "lucide-react";
import type { JobPreferences, JobRecord } from "@/lib/types";

interface JobsViewProps {
  jobs: JobRecord[];
  preferences: JobPreferences;
  onRefresh: () => Promise<void>;
  onSelectForTailor: (jobId: number) => void;
}

const ALL_SOURCES = [
  { id: "remotive", label: "Remotive (Free)" },
  { id: "arbeitnow", label: "Arbeitnow (Free)" },
  { id: "himalayas", label: "Himalayas (Free)" },
  { id: "ats", label: "Greenhouse/Lever/Ashby (Free)" },
  { id: "jsearch", label: "JSearch (API Key)" },
  { id: "adzuna", label: "Adzuna (API Key)" },
];

const INPUT_CLS =
  "rounded-lg bg-white border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 focus:outline-none";

export function JobsView({
  jobs,
  preferences,
  onRefresh,
  onSelectForTailor,
}: JobsViewProps) {
  const [query, setQuery] = useState(preferences.targetRoles[0] || "software engineer");
  const [location, setLocation] = useState(preferences.locations[0] || "");
  const [sources, setSources] = useState<string[]>(["remotive", "arbeitnow", "himalayas", "ats"]);
  const [searching, setSearching] = useState(false);
  const [evaluatingId, setEvaluatingId] = useState<number | null>(null);
  const [batchEvaluating, setBatchEvaluating] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [showManual, setShowManual] = useState(false);
  const [manualForm, setManualForm] = useState({
    title: "",
    company: "",
    location: "",
    url: "",
    applyEmail: "",
    description: "",
  });

  function toggleSource(id: string) {
    setSources((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  }

  async function handleSearch(autoMatchResume = false) {
    setSearching(true);
    setErrorMsg(null);
    setStatusMsg(
      autoMatchResume
        ? "Auto-matching live jobs against your resume & skills..."
        : "Searching live job boards..."
    );
    try {
      const res = await fetch("/api/jobs/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: autoMatchResume ? "" : query,
          location,
          sources,
          limitPerSource: 8,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Search failed");
      await onRefresh();
      const summary = Object.entries(data.sourceCounts || {})
        .map(([k, v]) => `${k}: ${v}`)
        .join(", ");
      setStatusMsg(
        `Searched "${data.query}" — found ${data.totalFound} jobs (${data.insertedCount} new saved, ranked by skill overlap). Sources: ${summary}.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Search failed");
    } finally {
      setSearching(false);
    }
  }

  async function handleManualAdd() {
    setSearching(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/jobs/manual", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(manualForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add job");
      setManualForm({ title: "", company: "", location: "", url: "", applyEmail: "", description: "" });
      setShowManual(false);
      await onRefresh();
      setStatusMsg(`Added "${data.job.title}" at ${data.job.company}. Click Evaluate Fit to score it!`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to add job");
    } finally {
      setSearching(false);
    }
  }

  async function handleEvaluate(jobId: number) {
    setEvaluatingId(jobId);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/jobs/${jobId}/evaluate`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Evaluation failed");
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Evaluation failed");
    } finally {
      setEvaluatingId(null);
    }
  }

  async function handleBatchEvaluate() {
    const unscored = jobs.filter((j) => j.fitScore === null).slice(0, 5);
    if (unscored.length === 0) {
      setStatusMsg("All jobs are already evaluated!");
      return;
    }
    setBatchEvaluating(true);
    setErrorMsg(null);
    try {
      for (let i = 0; i < unscored.length; i++) {
        setStatusMsg(`Evaluating job ${i + 1} of ${unscored.length}: ${unscored[i].title}...`);
        const res = await fetch(`/api/jobs/${unscored[i].id}/evaluate`, { method: "POST" });
        if (!res.ok) {
          const d = await res.json();
          throw new Error(d.error || "Evaluation failed");
        }
        await onRefresh();
      }
      setStatusMsg(`Evaluated ${unscored.length} jobs against your profile & preferences!`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Batch evaluation failed");
    } finally {
      setBatchEvaluating(false);
    }
  }

  async function handleDelete(jobId: number) {
    await fetch(`/api/jobs/${jobId}`, { method: "DELETE" });
    await onRefresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Find Jobs & Fit Triage</h1>
          <p className="text-sm text-slate-600">
            Search zero-key public boards & company ATS portals, rank by resume skill match, and
            score fit on the 1–5 rubric.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setShowManual(!showManual)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 border border-slate-200"
          >
            <Plus className="w-4 h-4" />
            Add Job by URL / JD
          </button>
          <button
            onClick={handleBatchEvaluate}
            disabled={batchEvaluating || jobs.length === 0}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-xs font-semibold text-emerald-800 disabled:opacity-50"
          >
            {batchEvaluating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4 text-emerald-600" />
            )}
            Score Next 5 Jobs with AI
          </button>
        </div>
      </div>

      {/* Search Card */}
      <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
        <div className="grid sm:grid-cols-12 gap-3">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Job title or keyword (e.g. Full Stack Engineer, Python, AI)"
            className={`sm:col-span-5 ${INPUT_CLS}`}
          />
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Location (optional, e.g. Remote, US, India)"
            className={`sm:col-span-3 ${INPUT_CLS}`}
          />
          <button
            onClick={() => handleSearch(false)}
            disabled={searching || sources.length === 0}
            className="sm:col-span-2 flex items-center justify-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold text-sm py-2.5"
          >
            {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            Search
          </button>
          <button
            onClick={() => handleSearch(true)}
            disabled={searching || sources.length === 0}
            className="sm:col-span-2 flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold text-xs py-2.5 px-2"
            title="Automatically uses your resume skills & target roles"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Auto-Match Resume
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {ALL_SOURCES.map((s) => {
            const active = sources.includes(s.id);
            return (
              <button
                key={s.id}
                onClick={() => toggleSource(s.id)}
                className={`px-3 py-1 rounded-full text-xs font-medium border transition ${
                  active
                    ? "bg-indigo-50 border-indigo-300 text-indigo-700"
                    : "bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-800"
                }`}
              >
                {s.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Manual Job Entry */}
      {showManual && (
        <div className="rounded-2xl bg-white border border-indigo-200 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Add Job Posting Manually or via URL</h2>
          <div className="grid sm:grid-cols-3 gap-3">
            <input
              placeholder="Job Title (auto-filled if URL given)"
              value={manualForm.title}
              onChange={(e) => setManualForm({ ...manualForm, title: e.target.value })}
              className={INPUT_CLS}
            />
            <input
              placeholder="Company Name"
              value={manualForm.company}
              onChange={(e) => setManualForm({ ...manualForm, company: e.target.value })}
              className={INPUT_CLS}
            />
            <input
              placeholder="Location / Remote"
              value={manualForm.location}
              onChange={(e) => setManualForm({ ...manualForm, location: e.target.value })}
              className={INPUT_CLS}
            />
            <input
              placeholder="Job Posting URL (optional — auto-fetches text)"
              value={manualForm.url}
              onChange={(e) => setManualForm({ ...manualForm, url: e.target.value })}
              className={`sm:col-span-2 ${INPUT_CLS}`}
            />
            <input
              placeholder="Apply Email (if direct email apply)"
              value={manualForm.applyEmail}
              onChange={(e) => setManualForm({ ...manualForm, applyEmail: e.target.value })}
              className={INPUT_CLS}
            />
          </div>
          <textarea
            rows={4}
            placeholder="Paste the full Job Description here (optional if URL is fetchable)..."
            value={manualForm.description}
            onChange={(e) => setManualForm({ ...manualForm, description: e.target.value })}
            className={`w-full ${INPUT_CLS}`}
          />
          <div className="flex justify-end gap-2">
            <button
              onClick={() => setShowManual(false)}
              className="px-4 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 text-sm font-medium"
            >
              Cancel
            </button>
            <button
              onClick={handleManualAdd}
              disabled={searching}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold"
            >
              Save Job Posting
            </button>
          </div>
        </div>
      )}

      {statusMsg && (
        <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 text-sm text-indigo-900">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-900">
          {errorMsg}
        </div>
      )}

      {/* Jobs List */}
      {jobs.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-12 text-center text-slate-500 text-sm">
          No jobs discovered yet. Click <strong>Search</strong>, <strong>Auto-Match Resume</strong>,
          or <strong>Add Job by URL / JD</strong> above.
        </div>
      ) : (
        <div className="space-y-3">
          {jobs.map((job) => {
            const ev = job.evaluation;
            return (
              <div
                key={job.id}
                className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3 hover:border-slate-300 transition"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-slate-900">{job.title}</h3>
                      <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
                        {job.source}
                      </span>
                      {ev && (
                        <span
                          className={`text-xs px-2.5 py-0.5 rounded-full font-semibold tabular-nums ${
                            ev.tierScore >= 4
                              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                              : ev.tierScore >= 3
                              ? "bg-amber-50 text-amber-800 border border-amber-200"
                              : "bg-rose-50 text-rose-800 border border-rose-200"
                          }`}
                        >
                          {ev.tierScore.toFixed(1)}/5 · {ev.matchPercent}% · {ev.recommendation}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-500 mt-0.5">
                      <span className="text-slate-800 font-medium">{job.company}</span>
                      {job.location ? ` · ${job.location}` : ""}
                      {job.salary ? ` · ${job.salary}` : ""}
                      {job.applyEmail ? ` · Email: ${job.applyEmail}` : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {job.url && (
                      <a
                        href={job.url}
                        target="_blank"
                        rel="noreferrer"
                        className="p-2 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600"
                        title="Open original posting"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                    <button
                      onClick={() => handleEvaluate(job.id)}
                      disabled={evaluatingId === job.id}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 border border-slate-200"
                    >
                      {evaluatingId === job.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                      )}
                      {ev ? "Re-Score" : "Evaluate Fit"}
                    </button>
                    <button
                      onClick={() => onSelectForTailor(job.id)}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white"
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      Tailor & Apply
                    </button>
                    <button
                      onClick={() => handleDelete(job.id)}
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-600"
                      title="Delete job"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {ev ? (
                  <div className="pt-3 border-t border-slate-100 space-y-2 text-xs">
                    <p className="text-slate-700 text-sm">{ev.summary}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {ev.matchedSkills.slice(0, 8).map((s, i) => (
                        <span
                          key={i}
                          className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-medium"
                        >
                          ✓ {s}
                        </span>
                      ))}
                      {ev.missingSkills.slice(0, 6).map((s, i) => (
                        <span
                          key={i}
                          className="px-2.5 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 font-medium"
                        >
                          ✗ {s}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 line-clamp-2">{job.description}</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
