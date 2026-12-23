"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Mail,
  MessageSquare,
  Printer,
  Send,
  ShieldCheck,
  Sparkles,
  Wand2,
} from "lucide-react";
import { resumeToMarkdown } from "@/lib/ats";
import type { ApplicationRecord, JobRecord } from "@/lib/types";
import { ResumePreview } from "./ResumePreview";

interface TailorViewProps {
  jobs: JobRecord[];
  applications: ApplicationRecord[];
  selectedJobId: number | null;
  onSelectJob: (id: number) => void;
  onRefresh: () => Promise<void>;
}

export function TailorView({
  jobs,
  applications,
  selectedJobId,
  onSelectJob,
  onRefresh,
}: TailorViewProps) {
  const activeJobId = selectedJobId ?? jobs[0]?.id ?? null;
  const activeJob = jobs.find((j) => j.id === activeJobId) || null;
  const activeApp = applications.find((a) => a.jobId === activeJobId) || null;

  const [subTab, setSubTab] = useState<"resume" | "cover" | "email" | "guide">("resume");
  const [templateId, setTemplateId] = useState<ApplicationRecord["templateId"]>(
    activeApp?.templateId || "classic-ats"
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [chatInput, setChatInput] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  function copyText(key: string, text: string) {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  }

  async function handleTailor() {
    if (!activeJob) return;
    setBusy("Tailoring resume (verified facts only), running ATS check, and spawning Reviewer Agent...");
    setError(null);
    try {
      const res = await fetch(`/api/jobs/${activeJob.id}/tailor`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ runReviewer: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Tailoring failed");
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tailoring failed");
    } finally {
      setBusy(null);
    }
  }

  async function handleRefine(customInstruction?: string) {
    if (!activeJob) return;
    const instruction = (customInstruction ?? chatInput).trim();
    if (!instruction) return;
    setBusy("Refining your tailored application...");
    setError(null);
    try {
      const res = await fetch(`/api/jobs/${activeJob.id}/refine`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ instruction }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Refinement failed");
      if (!customInstruction) setChatInput("");
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Refinement failed");
    } finally {
      setBusy(null);
    }
  }

  async function handleTemplateChange(next: ApplicationRecord["templateId"]) {
    setTemplateId(next);
    if (activeJob) {
      await fetch(`/api/jobs/${activeJob.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ templateId: next }),
      });
    }
  }

  function handleDownloadMarkdown() {
    if (!activeApp?.tailoredResume || !activeJob) return;
    const md = resumeToMarkdown(activeApp.tailoredResume);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Resume-${activeJob.company}-${activeJob.title}`.replace(/[^a-zA-Z0-9-_]+/g, "_") + ".md";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleMarkApplied() {
    if (!activeJob) return;
    await fetch(`/api/jobs/${activeJob.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: activeJob.status === "applied" ? "tailored" : "applied" }),
    });
    await onRefresh();
  }

  if (jobs.length === 0) {
    return (
      <div className="rounded-2xl bg-white border border-slate-200 p-12 text-center text-slate-500 text-sm">
        No jobs available to tailor yet. Go to <strong>Find Jobs</strong> first to search or paste a
        job posting.
      </div>
    );
  }

  const currentTemplate = activeApp?.templateId || templateId;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Tailor Resume, Cover Letter & Apply Kit</h1>
          <p className="text-sm text-slate-600">
            Strictly fact-grounded tailoring + deterministic ATS check + Reviewer Agent critique +
            interactive refinement.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeJobId ?? ""}
            onChange={(e) => onSelectJob(Number(e.target.value))}
            className="rounded-lg bg-white border border-slate-200 px-3 py-2 text-sm text-slate-900 max-w-xs"
          >
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title} — {j.company} {j.fitScore !== null ? `(${j.fitScore}%)` : ""}
              </option>
            ))}
          </select>

          <button
            onClick={handleTailor}
            disabled={Boolean(busy) || !activeJob}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-semibold"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
            {activeApp?.tailoredResume ? "Regenerate Kit" : "Tailor Resume & Kit"}
          </button>
        </div>
      </div>

      {busy && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-800 text-sm">
          <Loader2 className="w-4 h-4 animate-spin shrink-0 text-indigo-600" />
          <span>{busy}</span>
        </div>
      )}
      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-sm">
          {error}
        </div>
      )}

      {!activeApp?.tailoredResume ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
            <Sparkles className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-semibold text-slate-900">
            Ready to tailor for {activeJob?.title} @ {activeJob?.company}
          </h2>
          <p className="text-sm text-slate-600 max-w-xl mx-auto">
            Click <strong>Tailor Resume & Kit</strong> to generate a fact-verified resume, cover
            letter, application email, ATS keyword report, Reviewer Agent critique, and step-by-step
            application playbook.
          </p>
        </div>
      ) : (
        <>
          {/* Quality Gates Row */}
          <div className="grid lg:grid-cols-2 gap-4">
            {activeApp.atsReport && (
              <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-semibold text-sm text-slate-900">
                    <ShieldCheck
                      className={`w-4 h-4 ${
                        activeApp.atsReport.factCheckPassed ? "text-emerald-600" : "text-amber-600"
                      }`}
                    />
                    Deterministic ATS & Fact Verification
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 tabular-nums">
                    {activeApp.atsReport.keywordCoveragePercent}% JD Keywords Matched
                  </span>
                </div>

                {activeApp.atsReport.factCheckPassed ? (
                  <div className="text-xs text-emerald-700 font-medium flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Verified-Facts Check Passed — all employers & institutions match your profile.
                  </div>
                ) : (
                  <div className="space-y-1">
                    {activeApp.atsReport.factCheckWarnings.map((w, i) => (
                      <div key={i} className="text-xs text-amber-800 flex items-start gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
                        <span>{w}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {activeApp.atsReport.matchedKeywords.slice(0, 10).map((k, i) => (
                    <span
                      key={i}
                      className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200"
                    >
                      ✓ {k}
                    </span>
                  ))}
                  {activeApp.atsReport.missingKeywords.slice(0, 6).map((k, i) => (
                    <span
                      key={i}
                      className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600"
                    >
                      missing: {k}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {activeApp.reviewerCritique && (
              <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-semibold text-sm text-slate-900 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    Reviewer Agent Critique
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 tabular-nums">
                      Score: {activeApp.reviewerCritique.score}/100
                    </span>
                    {activeApp.reviewerCritique.improvements.length > 0 && (
                      <button
                        onClick={() =>
                          handleRefine(
                            `Apply these reviewer improvements while staying strictly factual: ${activeApp.reviewerCritique?.improvements.join(
                              "; "
                            )}`
                          )
                        }
                        disabled={Boolean(busy)}
                        className="text-xs px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold"
                      >
                        1-Click Apply Fixes
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-xs text-slate-600">{activeApp.reviewerCritique.verdict}</p>
                {activeApp.reviewerCritique.improvements.length > 0 && (
                  <ul className="list-disc pl-4 text-xs text-slate-700 space-y-0.5">
                    {activeApp.reviewerCritique.improvements.slice(0, 3).map((imp, i) => (
                      <li key={i}>{imp}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* Sub-Tabs & Export Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div className="flex flex-wrap gap-1.5 bg-white p-1 rounded-xl border border-slate-200">
              {(
                [
                  ["resume", "Tailored Resume"],
                  ["cover", "Cover Letter"],
                  ["email", "Application Email"],
                  ["guide", "How to Apply Playbook"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setSubTab(id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    subTab === id
                      ? "bg-indigo-600 text-white"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {subTab === "resume" && (
                <>
                  <select
                    value={currentTemplate}
                    onChange={(e) =>
                      handleTemplateChange(e.target.value as ApplicationRecord["templateId"])
                    }
                    className="rounded-lg bg-white border border-slate-200 px-2.5 py-1.5 text-xs text-slate-800"
                  >
                    <option value="classic-ats">Classic ATS Template</option>
                    <option value="modern-clean">Modern Executive Template</option>
                    <option value="technical-compact">Technical Compact Template</option>
                  </select>
                  <button
                    onClick={() => window.print()}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Print / Save PDF
                  </button>
                  <button
                    onClick={handleDownloadMarkdown}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Markdown
                  </button>
                </>
              )}
              <button
                onClick={handleMarkApplied}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition ${
                  activeJob?.status === "applied"
                    ? "bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-800"
                    : "bg-indigo-50 hover:bg-indigo-100 border-indigo-200 text-indigo-700"
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {activeJob?.status === "applied" ? "Applied ✓" : "Mark as Applied"}
              </button>
            </div>
          </div>

          {/* Main Workbench + Interactive Refinement Chat */}
          <div className="grid xl:grid-cols-12 gap-6 items-start">
            <div className="xl:col-span-8">
              {subTab === "resume" && (
                <ResumePreview resume={activeApp.tailoredResume} templateId={currentTemplate} />
              )}

              {subTab === "cover" && (
                <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-slate-900">Tailored Cover Letter</h3>
                    <button
                      onClick={() => copyText("cover", activeApp.coverLetter)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      {copiedKey === "cover" ? "Copied!" : "Copy Cover Letter"}
                    </button>
                  </div>
                  <div className="whitespace-pre-wrap text-sm text-slate-800 leading-relaxed bg-slate-50 p-5 rounded-xl border border-slate-200">
                    {activeApp.coverLetter}
                  </div>
                </div>
              )}

              {subTab === "email" && (
                <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-semibold text-slate-900 flex items-center gap-2">
                      <Mail className="w-4 h-4 text-indigo-600" />
                      Ready-to-Send Application Email
                    </h3>
                    <div className="flex gap-2">
                      <button
                        onClick={() =>
                          copyText(
                            "email",
                            `Subject: ${activeApp.applicationEmailSubject}\n\n${activeApp.applicationEmailBody}`
                          )
                        }
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        {copiedKey === "email" ? "Copied!" : "Copy Email"}
                      </button>
                      <a
                        href={`mailto:${encodeURIComponent(
                          activeJob?.applyEmail || ""
                        )}?subject=${encodeURIComponent(
                          activeApp.applicationEmailSubject
                        )}&body=${encodeURIComponent(activeApp.applicationEmailBody)}`}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Open in Mail App
                      </a>
                    </div>
                  </div>
                  <div className="text-xs text-slate-500">
                    Detected Apply Email:{" "}
                    <span className="text-slate-900 font-semibold">
                      {activeJob?.applyEmail || "None found — apply using the official portal link in the How to Apply tab"}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-sm">
                    <span className="text-slate-500">Subject: </span>
                    <span className="text-slate-900 font-semibold">
                      {activeApp.applicationEmailSubject}
                    </span>
                  </div>
                  <div className="whitespace-pre-wrap text-sm text-slate-800 leading-relaxed bg-slate-50 p-5 rounded-xl border border-slate-200">
                    {activeApp.applicationEmailBody}
                  </div>
                </div>
              )}

              {subTab === "guide" && activeApp.applyGuide && (
                <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-semibold text-slate-900">
                        How to Apply & Win This Role ({activeApp.applyGuide.portalName})
                      </h3>
                      <p className="text-xs text-slate-500">
                        Method:{" "}
                        {activeApp.applyGuide.canApplyByEmail
                          ? "Direct Email Application Available"
                          : "External ATS Portal — Follow these exact steps"}
                      </p>
                    </div>
                    {activeJob?.url && (
                      <a
                        href={activeJob.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white"
                      >
                        Open Application Portal <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>

                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-indigo-700 mb-2">
                      Step-by-Step Instructions
                    </h4>
                    <ol className="list-decimal pl-5 space-y-1.5 text-sm text-slate-800">
                      {activeApp.applyGuide.steps.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ol>
                  </div>

                  {activeApp.applyGuide.screeningAnswers.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                        Pre-Filled Screening Question Answers
                      </h4>
                      {activeApp.applyGuide.screeningAnswers.map((qa, i) => (
                        <div
                          key={i}
                          className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1"
                        >
                          <div className="text-xs font-semibold text-slate-900">{qa.question}</div>
                          <div className="text-sm text-slate-700">{qa.answer}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  {activeApp.applyGuide.recruiterOutreach && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-amber-700">
                          Recruiter / Hiring Manager Outreach Note
                        </h4>
                        <button
                          onClick={() =>
                            copyText("outreach", activeApp.applyGuide?.recruiterOutreach || "")
                          }
                          className="text-xs font-semibold text-indigo-600 hover:underline"
                        >
                          {copiedKey === "outreach" ? "Copied!" : "Copy"}
                        </button>
                      </div>
                      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-800 whitespace-pre-wrap">
                        {activeApp.applyGuide.recruiterOutreach}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Interactive Refinement Chat */}
            <div className="xl:col-span-4 rounded-2xl bg-white border border-slate-200 p-4 flex flex-col h-[620px]">
              <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
                <MessageSquare className="w-4 h-4 text-indigo-600" />
                <h3 className="text-sm font-semibold text-slate-900">Refine with AI Coach</h3>
              </div>

              <div className="flex-1 overflow-y-auto py-3 space-y-3 text-xs">
                {activeApp.chatHistory.length === 0 ? (
                  <div className="text-slate-600 space-y-2">
                    <p>Ask me to adjust your tailored resume or cover letter, e.g.:</p>
                    {[
                      "Make the summary punchier and more leadership-focused",
                      "Trim older roles so it fits cleanly on 1 page",
                      "Emphasize my backend & API architecture experience",
                    ].map((prompt, i) => (
                      <button
                        key={i}
                        onClick={() => handleRefine(prompt)}
                        disabled={Boolean(busy)}
                        className="block w-full text-left p-2.5 rounded-lg bg-slate-50 hover:bg-indigo-50 border border-slate-200 text-slate-700 transition"
                      >
                        “{prompt}”
                      </button>
                    ))}
                  </div>
                ) : (
                  activeApp.chatHistory.map((m, i) => (
                    <div
                      key={i}
                      className={`p-3 rounded-xl ${
                        m.role === "user"
                          ? "bg-indigo-50 border border-indigo-200 text-indigo-950 ml-4"
                          : "bg-slate-50 border border-slate-200 text-slate-800 mr-4"
                      }`}
                    >
                      <div className="font-semibold text-[10px] uppercase tracking-wider opacity-70 mb-1">
                        {m.role === "user" ? "You" : "CareerPilot"}
                      </div>
                      {m.content}
                    </div>
                  ))
                )}
              </div>

              <div className="pt-3 border-t border-slate-200 flex gap-2">
                <input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleRefine()}
                  placeholder="Ask to tweak resume or cover letter..."
                  className="flex-1 rounded-lg bg-white border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-indigo-600 focus:outline-none"
                />
                <button
                  onClick={() => handleRefine()}
                  disabled={Boolean(busy) || !chatInput.trim()}
                  className="p-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
