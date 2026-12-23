"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  FileUp,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  UserCheck,
} from "lucide-react";
import type { JobPreferences, ResumeEvaluation, UserProfile } from "@/lib/types";

interface ProfileViewProps {
  profile: UserProfile;
  evaluation: ResumeEvaluation | null;
  preferences: JobPreferences;
  onProfileUpdated: (profile: UserProfile, evaluation: ResumeEvaluation | null) => void;
  onPreferencesUpdated: (prefs: JobPreferences) => void;
  onGoToJobs: () => void;
}

const INPUT_CLS =
  "w-full rounded-lg bg-white border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100 focus:outline-none transition";

export function ProfileView({
  profile,
  evaluation,
  preferences,
  onProfileUpdated,
  onPreferencesUpdated,
  onGoToJobs,
}: ProfileViewProps) {
  const [mode, setMode] = useState<"upload" | "form" | "preferences" | "summary">(
    profile.fullName ? "summary" : "upload"
  );
  const [form, setForm] = useState<UserProfile>(profile);
  const [prefs, setPrefs] = useState<JobPreferences>(preferences);
  const [rawPaste, setRawPaste] = useState("");
  const [skillsInput, setSkillsInput] = useState(profile.skills.join(", "));
  const [rolesInput, setRolesInput] = useState(preferences.targetRoles.join(", "));
  const [locationsInput, setLocationsInput] = useState(preferences.locations.join(", "));
  const [industriesInput, setIndustriesInput] = useState(preferences.industries.join(", "));
  const [mustHavesInput, setMustHavesInput] = useState(preferences.mustHaves.join(", "));
  const [dealbreakersInput, setDealbreakersInput] = useState(preferences.dealbreakers.join(", "));

  const [busy, setBusy] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [message, setMessage] = useState<{ type: "ok" | "err" | "warn"; text: string } | null>(
    null
  );

  useEffect(() => {
    if (!busy) {
      setElapsedSec(0);
      return;
    }
    const started = Date.now();
    const timer = setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - started) / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, [busy]);

  function syncLocalForm(p: UserProfile) {
    setForm(p);
    setSkillsInput(p.skills.join(", "));
  }

  async function handleFileUpload(file: File | null) {
    if (!file && !rawPaste.trim()) {
      setMessage({ type: "err", text: "Select a resume file or paste resume text first." });
      return;
    }
    setBusy("Parsing and evaluating your resume with AI...");
    setMessage(null);
    try {
      const fd = new FormData();
      if (file) fd.append("file", file);
      if (rawPaste.trim()) fd.append("rawText", rawPaste.trim());

      const res = await fetch("/api/resume/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");

      syncLocalForm(data.profile);
      onProfileUpdated(data.profile, data.evaluation);
      if (data.warning) {
        setMessage({ type: "warn", text: data.warning });
      } else {
        setMessage({
          type: "ok",
          text: "Resume parsed and evaluated! Review the feedback below, edit any fields if needed, and fill out your job preferences.",
        });
      }
      setMode("form");
    } catch (err) {
      setMessage({ type: "err", text: err instanceof Error ? err.message : "Upload failed" });
    } finally {
      setBusy(null);
    }
  }

  async function handleSaveProfile(evaluateAfter = false) {
    setBusy(evaluateAfter ? "Saving profile & evaluating resume..." : "Saving profile...");
    setMessage(null);
    try {
      const payload: UserProfile = {
        ...form,
        skills: skillsInput
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      };
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile: payload }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");

      let latestEval = data.evaluation;
      if (evaluateAfter) {
        const evalRes = await fetch("/api/resume/evaluate", { method: "POST" });
        const evalData = await evalRes.json();
        if (!evalRes.ok) throw new Error(evalData.error || "Evaluation failed");
        latestEval = evalData.evaluation;
      }

      syncLocalForm(data.profile);
      onProfileUpdated(data.profile, latestEval);
      setMessage({
        type: "ok",
        text: evaluateAfter
          ? "Profile saved and resume evaluated!"
          : "Profile saved! Now tell us what jobs you are looking for.",
      });
    } catch (err) {
      setMessage({ type: "err", text: err instanceof Error ? err.message : "Save failed" });
    } finally {
      setBusy(null);
    }
  }

  async function handleSavePreferences() {
    setBusy("Saving job preferences...");
    setMessage(null);
    try {
      const payload: JobPreferences = {
        ...prefs,
        targetRoles: rolesInput
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        locations: locationsInput
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        industries: industriesInput
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        mustHaves: mustHavesInput
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        dealbreakers: dealbreakersInput
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      };
      const res = await fetch("/api/preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferences: payload }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");
      setPrefs(data.preferences);
      onPreferencesUpdated(data.preferences);
      setMessage({
        type: "ok",
        text: "Job preferences saved! Review your complete summary below.",
      });
      setMode("summary");
    } catch (err) {
      setMessage({ type: "err", text: err instanceof Error ? err.message : "Save failed" });
    } finally {
      setBusy(null);
    }
  }

  function addExperience() {
    setForm((prev) => ({
      ...prev,
      experience: [
        ...prev.experience,
        {
          id: `exp-${Date.now()}`,
          company: "",
          role: "",
          location: "",
          startDate: "",
          endDate: "",
          bullets: [""],
        },
      ],
    }));
  }

  function addEducation() {
    setForm((prev) => ({
      ...prev,
      education: [
        ...prev.education,
        {
          id: `edu-${Date.now()}`,
          institution: "",
          degree: "",
          field: "",
          startDate: "",
          endDate: "",
        },
      ],
    }));
  }

  function addProject() {
    setForm((prev) => ({
      ...prev,
      projects: [
        ...prev.projects,
        {
          id: `proj-${Date.now()}`,
          name: "",
          description: "",
          technologies: [],
          link: "",
          bullets: [""],
        },
      ],
    }));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Resume & Job Goals</h1>
          <p className="text-sm text-slate-600">
            Upload your resume for instant AI parsing & evaluation, or fill out your details manually.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 bg-white p-1 rounded-xl border border-slate-200">
          {(
            [
              ["upload", "1. Upload", FileUp],
              ["form", "2. Profile Form", ClipboardList],
              ["preferences", "3. Job Goals", Sparkles],
              ["summary", "4. Summary", UserCheck],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              onClick={() => setMode(id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                mode === id
                  ? "bg-indigo-600 text-white shadow-2xs"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {busy && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-900 text-sm">
          <Loader2 className="w-4 h-4 animate-spin shrink-0 text-indigo-600 mt-0.5" />
          <div className="space-y-0.5">
            <div className="font-medium">
              {busy}{" "}
              <span className="tabular-nums text-indigo-700 font-semibold">
                ({elapsedSec}s)
              </span>
            </div>
            <div className="text-xs text-indigo-700/90">
              Local Ollama (`llama3.1:latest`) typically takes 40–120s for a detailed resume. For
              2–5s speed, switch to a free Google Gemini API key in Settings.
            </div>
          </div>
        </div>
      )}
      {message && (
        <div
          className={`p-4 rounded-xl border text-sm ${
            message.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : message.type === "warn"
              ? "bg-amber-50 border-amber-200 text-amber-900"
              : "bg-rose-50 border-rose-200 text-rose-900"
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Resume Evaluation Card */}
      {evaluation && (
        <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-600" />
                AI Resume Evaluation Report
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">{evaluation.verdict}</p>
            </div>
            <button
              onClick={() => handleSaveProfile(true)}
              disabled={Boolean(busy)}
              className="px-3.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 border border-slate-200"
            >
              Re-Evaluate Resume
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              ["Overall", evaluation.overallScore],
              ["ATS Ready", evaluation.atsScore],
              ["Impact", evaluation.impactScore],
              ["Clarity", evaluation.clarityScore],
            ].map(([label, score]) => (
              <div
                key={String(label)}
                className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-center"
              >
                <div className="text-xs text-slate-500 font-medium">{label}</div>
                <div
                  className={`text-2xl font-bold mt-0.5 tabular-nums ${
                    Number(score) >= 80
                      ? "text-emerald-600"
                      : Number(score) >= 65
                      ? "text-amber-600"
                      : "text-rose-600"
                  }`}
                >
                  {score}/100
                </div>
              </div>
            ))}
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                Strengths
              </h3>
              <ul className="space-y-1.5 text-sm text-slate-700">
                {evaluation.strengths.map((s, i) => (
                  <li key={i} className="flex gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-700">
                Recommended Changes Before Applying
              </h3>
              <div className="space-y-2">
                {evaluation.issues.map((iss, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1"
                  >
                    <div className="flex items-center gap-1.5">
                      <AlertTriangle
                        className={`w-3.5 h-3.5 shrink-0 ${
                          iss.severity === "high"
                            ? "text-rose-600"
                            : iss.severity === "medium"
                            ? "text-amber-600"
                            : "text-slate-500"
                        }`}
                      />
                      <span className="font-semibold text-slate-900">{iss.section}:</span>
                      <span className="text-slate-700">{iss.issue}</span>
                    </div>
                    <div className="text-indigo-700 font-medium pl-5">Fix: {iss.fix}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {evaluation.suggestedQuestions.length > 0 && (
            <div className="pt-3 border-t border-slate-200">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-indigo-700 mb-1.5">
                Questions to Clarify (Answer in Job Goals or Profile)
              </h3>
              <ul className="list-disc pl-5 text-sm text-slate-700 space-y-1">
                {evaluation.suggestedQuestions.map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* TAB 1: UPLOAD OR MANUAL */}
      {mode === "upload" && (
        <div className="grid md:grid-cols-2 gap-6">
          <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Option A: Upload Your Resume</h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Supports <strong>PDF, DOCX, TXT, or Markdown (.md)</strong>. AI extracts your
                structured profile and evaluates what needs improvement immediately.
              </p>
            </div>
            <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-indigo-500 hover:bg-indigo-50/30 rounded-xl p-8 cursor-pointer transition bg-slate-50">
              <FileUp className="w-8 h-8 text-indigo-600 mb-2" />
              <span className="text-sm font-semibold text-slate-900">
                Click to choose resume file
              </span>
              <span className="text-xs text-slate-500 mt-1">PDF, DOCX, TXT, MD</span>
              <input
                type="file"
                accept=".pdf,.docx,.txt,.md,.markdown"
                className="hidden"
                disabled={Boolean(busy)}
                onChange={(e) => handleFileUpload(e.target.files?.[0] || null)}
              />
            </label>

            <div className="space-y-2 pt-2">
              <label className="text-xs font-medium text-slate-600">
                Or paste your resume text directly:
              </label>
              <textarea
                rows={5}
                value={rawPaste}
                onChange={(e) => setRawPaste(e.target.value)}
                placeholder="Paste your full resume text here..."
                className={INPUT_CLS}
              />
              <button
                onClick={() => handleFileUpload(null)}
                disabled={Boolean(busy) || !rawPaste.trim()}
                className="w-full py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold text-sm transition"
              >
                Parse & Evaluate Pasted Resume
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-6 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <h2 className="text-lg font-semibold text-slate-900">
                Option B: Fill Out Profile Form Manually
              </h2>
              <p className="text-sm text-slate-600">
                Enter your career history directly in our clean structured form and run the AI
                resume evaluator anytime.
              </p>
              <ul className="text-sm text-slate-700 space-y-2.5 pt-2">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>100% local SQLite database — your private career data stays on your device.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Single verified source of truth so tailored resumes never invent fake credentials.</span>
                </li>
              </ul>
            </div>
            <button
              onClick={() => setMode("form")}
              className="w-full py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm transition"
            >
              Open Manual Profile Form →
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: PROFILE FORM */}
      {mode === "form" && (
        <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-6">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {(
              [
                ["fullName", "Full Name", "Jane Doe"],
                ["headline", "Professional Headline", "Senior Full-Stack Engineer"],
                ["email", "Email", "jane@example.com"],
                ["phone", "Phone", "+1 555 123 4567"],
                ["location", "Location", "San Francisco, CA / Remote"],
                ["linkedin", "LinkedIn URL", "linkedin.com/in/janedoe"],
                ["github", "GitHub URL", "github.com/janedoe"],
                ["portfolio", "Portfolio / Website", "janedoe.dev"],
              ] as const
            ).map(([field, label, placeholder]) => (
              <div key={field}>
                <label className="block text-xs font-medium text-slate-600 mb-1">{label}</label>
                <input
                  type="text"
                  value={String(form[field] || "")}
                  onChange={(e) => setForm({ ...form, [field]: e.target.value })}
                  placeholder={placeholder}
                  className={INPUT_CLS}
                />
              </div>
            ))}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Professional Summary
            </label>
            <textarea
              rows={3}
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              placeholder="3-4 sentences summarizing your experience, core strengths, and impact..."
              className={INPUT_CLS}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Skills (comma-separated)
            </label>
            <input
              type="text"
              value={skillsInput}
              onChange={(e) => setSkillsInput(e.target.value)}
              placeholder="TypeScript, React, Next.js, Python, PostgreSQL, AWS, Docker"
              className={INPUT_CLS}
            />
          </div>

          {/* Experience */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Work Experience</h3>
              <button
                onClick={addExperience}
                className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700"
              >
                <Plus className="w-3.5 h-3.5" /> Add Role
              </button>
            </div>
            {form.experience.map((exp, idx) => (
              <div
                key={exp.id || idx}
                className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
              >
                <div className="grid sm:grid-cols-4 gap-3">
                  <input
                    placeholder="Company"
                    value={exp.company}
                    onChange={(e) => {
                      const next = [...form.experience];
                      next[idx] = { ...exp, company: e.target.value };
                      setForm({ ...form, experience: next });
                    }}
                    className={INPUT_CLS}
                  />
                  <input
                    placeholder="Role / Title"
                    value={exp.role}
                    onChange={(e) => {
                      const next = [...form.experience];
                      next[idx] = { ...exp, role: e.target.value };
                      setForm({ ...form, experience: next });
                    }}
                    className={INPUT_CLS}
                  />
                  <input
                    placeholder="Start (e.g. Jan 2022)"
                    value={exp.startDate}
                    onChange={(e) => {
                      const next = [...form.experience];
                      next[idx] = { ...exp, startDate: e.target.value };
                      setForm({ ...form, experience: next });
                    }}
                    className={INPUT_CLS}
                  />
                  <div className="flex gap-2">
                    <input
                      placeholder="End (or Present)"
                      value={exp.endDate}
                      onChange={(e) => {
                        const next = [...form.experience];
                        next[idx] = { ...exp, endDate: e.target.value };
                        setForm({ ...form, experience: next });
                      }}
                      className={INPUT_CLS}
                    />
                    <button
                      onClick={() =>
                        setForm({
                          ...form,
                          experience: form.experience.filter((_, i) => i !== idx),
                        })
                      }
                      className="p-2 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <textarea
                  rows={3}
                  placeholder="Achievement bullets (one per line)"
                  value={exp.bullets.join("\n")}
                  onChange={(e) => {
                    const next = [...form.experience];
                    next[idx] = { ...exp, bullets: e.target.value.split("\n") };
                    setForm({ ...form, experience: next });
                  }}
                  className={INPUT_CLS}
                />
              </div>
            ))}
          </div>

          {/* Education & Projects */}
          <div className="grid md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">Education</h3>
                <button
                  onClick={addEducation}
                  className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Education
                </button>
              </div>
              {form.education.map((ed, idx) => (
                <div
                  key={ed.id || idx}
                  className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
                >
                  <div className="flex gap-2">
                    <input
                      placeholder="Institution"
                      value={ed.institution}
                      onChange={(e) => {
                        const next = [...form.education];
                        next[idx] = { ...ed, institution: e.target.value };
                        setForm({ ...form, education: next });
                      }}
                      className={INPUT_CLS}
                    />
                    <button
                      onClick={() =>
                        setForm({ ...form, education: form.education.filter((_, i) => i !== idx) })
                      }
                      className="p-2 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      placeholder="Degree & Field"
                      value={ed.degree}
                      onChange={(e) => {
                        const next = [...form.education];
                        next[idx] = { ...ed, degree: e.target.value };
                        setForm({ ...form, education: next });
                      }}
                      className={INPUT_CLS}
                    />
                    <input
                      placeholder="Dates (e.g. 2018-2022)"
                      value={ed.endDate}
                      onChange={(e) => {
                        const next = [...form.education];
                        next[idx] = { ...ed, endDate: e.target.value };
                        setForm({ ...form, education: next });
                      }}
                      className={INPUT_CLS}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">Key Projects</h3>
                <button
                  onClick={addProject}
                  className="flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Project
                </button>
              </div>
              {form.projects.map((p, idx) => (
                <div
                  key={p.id || idx}
                  className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
                >
                  <div className="flex gap-2">
                    <input
                      placeholder="Project Name"
                      value={p.name}
                      onChange={(e) => {
                        const next = [...form.projects];
                        next[idx] = { ...p, name: e.target.value };
                        setForm({ ...form, projects: next });
                      }}
                      className={INPUT_CLS}
                    />
                    <button
                      onClick={() =>
                        setForm({ ...form, projects: form.projects.filter((_, i) => i !== idx) })
                      }
                      className="p-2 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    placeholder="Highlights / bullets (one per line)"
                    value={p.bullets.join("\n")}
                    onChange={(e) => {
                      const next = [...form.projects];
                      next[idx] = { ...p, bullets: e.target.value.split("\n") };
                      setForm({ ...form, projects: next });
                    }}
                    className={INPUT_CLS}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-4 border-t border-slate-200">
            <button
              onClick={() => handleSaveProfile(false)}
              disabled={Boolean(busy)}
              className="px-4 py-2.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-sm font-medium"
            >
              Save Profile
            </button>
            <button
              onClick={() => handleSaveProfile(true)}
              disabled={Boolean(busy)}
              className="px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold flex items-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              Save & Evaluate Resume
            </button>
            <button
              onClick={() => setMode("preferences")}
              className="ml-auto px-4 py-2.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-sm font-semibold"
            >
              Next: Job Goals →
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: JOB GOALS */}
      {mode === "preferences" && (
        <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-5">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">What kind of jobs are you looking for?</h2>
            <p className="text-sm text-slate-600">
              CareerPilot uses these goals to search job boards, score job fit (1–5 rubric), and
              pre-fill screening answers.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Target Roles / Job Titles (comma-separated)
              </label>
              <input
                value={rolesInput}
                onChange={(e) => setRolesInput(e.target.value)}
                placeholder="Full Stack Engineer, AI Engineer, Backend Developer"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Preferred Locations (comma-separated)
              </label>
              <input
                value={locationsInput}
                onChange={(e) => setLocationsInput(e.target.value)}
                placeholder="Remote, Bangalore, London, US"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Seniority Level</label>
              <select
                value={prefs.seniority}
                onChange={(e) =>
                  setPrefs({ ...prefs, seniority: e.target.value as JobPreferences["seniority"] })
                }
                className={INPUT_CLS}
              >
                <option value="intern">Intern</option>
                <option value="entry">Entry / Junior (0-2 yrs)</option>
                <option value="mid">Mid-Level (2-5 yrs)</option>
                <option value="senior">Senior (5+ yrs)</option>
                <option value="staff">Staff / Principal</option>
                <option value="lead">Tech Lead / Manager</option>
                <option value="executive">Director / Executive</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Work Mode</label>
              <select
                value={prefs.workMode}
                onChange={(e) =>
                  setPrefs({ ...prefs, workMode: e.target.value as JobPreferences["workMode"] })
                }
                className={INPUT_CLS}
              >
                <option value="remote">Remote Only</option>
                <option value="hybrid">Hybrid</option>
                <option value="onsite">Onsite</option>
                <option value="any">Any</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Minimum Expected Salary
              </label>
              <input
                value={prefs.minSalary}
                onChange={(e) => setPrefs({ ...prefs, minSalary: e.target.value })}
                placeholder="e.g. $120,000 or 25 LPA"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Visa Sponsorship
              </label>
              <select
                value={prefs.visaSponsorship}
                onChange={(e) =>
                  setPrefs({
                    ...prefs,
                    visaSponsorship: e.target.value as JobPreferences["visaSponsorship"],
                  })
                }
                className={INPUT_CLS}
              >
                <option value="not_needed">Not Needed</option>
                <option value="preferred">Preferred</option>
                <option value="needed">Required</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Target Industries (comma-separated)
              </label>
              <input
                value={industriesInput}
                onChange={(e) => setIndustriesInput(e.target.value)}
                placeholder="AI/ML, SaaS, FinTech, Developer Tools"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Notice Period</label>
              <input
                value={prefs.noticePeriod}
                onChange={(e) => setPrefs({ ...prefs, noticePeriod: e.target.value })}
                placeholder="Immediate / 2 weeks / 30 days"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Must-Haves (comma-separated)
              </label>
              <input
                value={mustHavesInput}
                onChange={(e) => setMustHavesInput(e.target.value)}
                placeholder="Strong engineering culture, TypeScript, equity"
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Dealbreakers (comma-separated)
              </label>
              <input
                value={dealbreakersInput}
                onChange={(e) => setDealbreakersInput(e.target.value)}
                placeholder="Crypto, unpaid overtime, 5-day onsite"
                className={INPUT_CLS}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Additional Notes / Career Goals
            </label>
            <textarea
              rows={2}
              value={prefs.additionalNotes}
              onChange={(e) => setPrefs({ ...prefs, additionalNotes: e.target.value })}
              placeholder="Anything else the AI should consider when evaluating or tailoring applications..."
              className={INPUT_CLS}
            />
          </div>

          <div className="flex justify-end">
            <button
              onClick={handleSavePreferences}
              disabled={Boolean(busy)}
              className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold"
            >
              Save Goals & View Summary →
            </button>
          </div>
        </div>
      )}

      {/* TAB 4: SUMMARY */}
      {mode === "summary" && (
        <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                {profile.fullName || "Profile Not Filled Yet"}
              </h2>
              <p className="text-sm font-medium text-indigo-600">{profile.headline}</p>
              <p className="text-xs text-slate-500 mt-1">
                {[profile.email, profile.phone, profile.location, profile.linkedin, profile.github]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setMode("form")}
                className="px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700"
              >
                Edit Profile
              </button>
              <button
                onClick={() => setMode("preferences")}
                className="px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700"
              >
                Edit Goals
              </button>
              <button
                onClick={onGoToJobs}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white"
              >
                Find Matching Jobs →
              </button>
            </div>
          </div>

          {profile.summary && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Summary
              </h3>
              <p className="text-sm text-slate-700">{profile.summary}</p>
            </div>
          )}

          {profile.skills.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Verified Skills ({profile.skills.length})
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {profile.skills.map((s, i) => (
                  <span
                    key={i}
                    className="px-2.5 py-1 rounded-full bg-slate-100 text-xs font-medium text-slate-700 border border-slate-200"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="grid md:grid-cols-2 gap-6 pt-2">
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Experience ({profile.experience.length})
              </h3>
              {profile.experience.length === 0 ? (
                <p className="text-xs text-slate-500">No experience entries yet.</p>
              ) : (
                profile.experience.map((e, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
                  >
                    <div className="font-semibold text-slate-900">
                      {e.role} @ {e.company}
                    </div>
                    <div className="text-xs text-slate-500">
                      {e.startDate} – {e.endDate || "Present"}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-indigo-700">
                Target Job Goals
              </h3>
              <div className="p-4 rounded-xl bg-indigo-50/50 border border-indigo-200 text-sm space-y-1.5">
                <div>
                  <span className="text-slate-500">Roles: </span>
                  <span className="text-slate-900 font-semibold">
                    {preferences.targetRoles.join(", ") || "Not set"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Seniority & Mode: </span>
                  <span className="text-slate-900 capitalize">
                    {preferences.seniority} · {preferences.workMode}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Locations: </span>
                  <span className="text-slate-900">
                    {preferences.locations.join(", ") || "Any"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Min Salary: </span>
                  <span className="text-slate-900">{preferences.minSalary || "Flexible"}</span>
                </div>
                {preferences.dealbreakers.length > 0 && (
                  <div>
                    <span className="text-slate-500">Dealbreakers: </span>
                    <span className="text-rose-700 font-medium">
                      {preferences.dealbreakers.join(", ")}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
