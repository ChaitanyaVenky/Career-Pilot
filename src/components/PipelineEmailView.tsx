"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  Inbox,
  Loader2,
  Mail,
  Send,
  Sparkles,
} from "lucide-react";
import type { ApplicationRecord, EmailLogRecord, JobRecord, JobStatus } from "@/lib/types";

interface PipelineEmailViewProps {
  jobs: JobRecord[];
  applications: ApplicationRecord[];
  emails: EmailLogRecord[];
  onRefresh: () => Promise<void>;
  onOpenTailor: (jobId: number) => void;
}

const STATUSES: JobStatus[] = [
  "discovered",
  "evaluated",
  "tailored",
  "ready_to_apply",
  "applied",
  "interview",
  "offer",
  "rejected",
  "skipped",
];

const INPUT_CLS =
  "w-full rounded-lg bg-white border border-slate-200 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none";

export function PipelineEmailView({
  jobs,
  applications,
  emails,
  onRefresh,
  onOpenTailor,
}: PipelineEmailViewProps) {
  const [filter, setFilter] = useState<string>("all");
  const [selectedJobId, setSelectedJobId] = useState<number | null>(jobs[0]?.id ?? null);

  const selectedJob = jobs.find((j) => j.id === selectedJobId) || null;
  const selectedApp = applications.find((a) => a.jobId === selectedJobId) || null;
  const [toEmail, setToEmail] = useState(selectedJob?.applyEmail || "");
  const [sending, setSending] = useState(false);

  const [inboundJobId, setInboundJobId] = useState<string>(selectedJobId ? String(selectedJobId) : "");
  const [inboundFrom, setInboundFrom] = useState("");
  const [inboundSubject, setInboundSubject] = useState("");
  const [inboundBody, setInboundBody] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const filteredJobs = filter === "all" ? jobs : jobs.filter((j) => j.status === filter);

  async function handleStatusChange(jobId: number, status: JobStatus) {
    await fetch(`/api/jobs/${jobId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    await onRefresh();
  }

  async function handleSendViaSmtp() {
    if (!selectedJob || !selectedApp) return;
    const recipient = toEmail.trim() || selectedJob.applyEmail;
    if (!recipient) {
      setFeedback({ type: "err", text: "Enter a recipient email address first." });
      return;
    }
    setSending(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/emails/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobId: selectedJob.id,
          to: recipient,
          subject: selectedApp.applicationEmailSubject,
          body: selectedApp.applicationEmailBody,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Send failed");
      await onRefresh();
      setFeedback({
        type: "ok",
        text: `Application email sent to ${recipient} and job marked as Applied!`,
      });
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Send failed" });
    } finally {
      setSending(false);
    }
  }

  async function handleAnalyzeEmail() {
    if (!inboundBody.trim()) {
      setFeedback({ type: "err", text: "Paste the received email text first." });
      return;
    }
    setAnalyzing(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/emails/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobId: inboundJobId ? Number(inboundJobId) : null,
          fromEmail: inboundFrom,
          subject: inboundSubject,
          body: inboundBody,
          autoUpdateStatus: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Analysis failed");
      setInboundFrom("");
      setInboundSubject("");
      setInboundBody("");
      await onRefresh();
      setFeedback({
        type: "ok",
        text: `Email classified as "${data.email.classification}". Pipeline status updated to "${data.email.suggestedStatus}" and next steps + reply drafted below!`,
      });
    } catch (err) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Analysis failed" });
    } finally {
      setAnalyzing(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Apply & Email Pipeline</h1>
        <p className="text-sm text-slate-600">
          Track every application, send direct emails or follow guided portal instructions, and
          paste any post-application email for AI classification, status updates, and reply drafts.
        </p>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-xl border text-sm ${
            feedback.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-rose-50 border-rose-200 text-rose-900"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Pipeline Table */}
      <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">
            Applications Pipeline ({jobs.length})
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {["all", "evaluated", "tailored", "applied", "interview", "offer", "rejected"].map(
              (st) => (
                <button
                  key={st}
                  onClick={() => setFilter(st)}
                  className={`px-2.5 py-1 rounded-full text-xs font-medium capitalize transition ${
                    filter === st
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {st}
                </button>
              )
            )}
          </div>
        </div>

        {filteredJobs.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">No jobs in this filter.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-2 pr-3">Role & Company</th>
                  <th className="py-2 pr-3">Fit</th>
                  <th className="py-2 pr-3">Apply Mode</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredJobs.map((job) => {
                  const isSelected = job.id === selectedJobId;
                  return (
                    <tr
                      key={job.id}
                      onClick={() => {
                        setSelectedJobId(job.id);
                        setToEmail(job.applyEmail || "");
                        setInboundJobId(String(job.id));
                      }}
                      className={`cursor-pointer transition ${
                        isSelected ? "bg-indigo-50/60" : "hover:bg-slate-50"
                      }`}
                    >
                      <td className="py-3 pr-3">
                        <div className="font-semibold text-slate-900">{job.title}</div>
                        <div className="text-xs text-slate-500">{job.company}</div>
                      </td>
                      <td className="py-3 pr-3 text-xs tabular-nums">
                        {job.fitScore !== null ? (
                          <span className="font-semibold text-emerald-700">
                            {job.tierRating?.toFixed(1)}/5 ({job.fitScore}%)
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-3 pr-3 text-xs">
                        {job.applyEmail ? (
                          <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-medium">
                            Direct Email
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-medium">
                            Portal / Guided
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-3" onClick={(e) => e.stopPropagation()}>
                        <select
                          value={job.status}
                          onChange={(e) => handleStatusChange(job.id, e.target.value as JobStatus)}
                          className="rounded-lg bg-white border border-slate-200 px-2 py-1 text-xs text-slate-800"
                        >
                          {STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s.replace("_", " ")}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 text-right" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => onOpenTailor(job.id)}
                          className="text-xs text-indigo-600 hover:underline font-semibold"
                        >
                          Open Tailor Kit
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Two-Column Action Area */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <Mail className="w-4 h-4 text-indigo-600" />
            Apply Action: {selectedJob ? `${selectedJob.title} @ ${selectedJob.company}` : "Select a job"}
          </h2>

          {!selectedJob ? (
            <p className="text-sm text-slate-500">Click any job row in the table above.</p>
          ) : !selectedApp?.tailoredResume ? (
            <div className="space-y-3 text-sm text-slate-600">
              <p>This job hasn’t been tailored yet. Generate a tailored resume & apply playbook first.</p>
              <button
                onClick={() => onOpenTailor(selectedJob.id)}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
              >
                Go to Tailor Workbench →
              </button>
            </div>
          ) : (
            <div className="space-y-4 text-sm">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="text-xs font-semibold uppercase tracking-wider text-indigo-700">
                  Option 1: Apply by Email (If Employer Accepts Email)
                </div>
                <input
                  value={toEmail}
                  onChange={(e) => setToEmail(e.target.value)}
                  placeholder="Recruiter or hiring@company.com email"
                  className={INPUT_CLS}
                />
                <div className="flex flex-wrap gap-2">
                  <a
                    href={`mailto:${encodeURIComponent(
                      toEmail || selectedJob.applyEmail || ""
                    )}?subject=${encodeURIComponent(
                      selectedApp.applicationEmailSubject
                    )}&body=${encodeURIComponent(selectedApp.applicationEmailBody)}`}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open in Mail Client
                  </a>
                  <button
                    onClick={handleSendViaSmtp}
                    disabled={sending}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-xs font-semibold text-white"
                  >
                    {sending ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    Send via SMTP & Mark Applied
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                  Option 2: Guided Portal Apply (“How to Apply & Get This Job”)
                </div>
                {selectedApp.applyGuide?.steps && (
                  <ol className="list-decimal pl-5 text-xs text-slate-700 space-y-1">
                    {selectedApp.applyGuide.steps.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ol>
                )}
                <div className="flex flex-wrap gap-2 pt-2">
                  {selectedJob.url && (
                    <a
                      href={selectedJob.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white"
                    >
                      Open Job Portal <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  <button
                    onClick={() => handleStatusChange(selectedJob.id, "applied")}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Mark as Applied
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Post-Application Email Analyzer */}
        <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Inbox className="w-4 h-4 text-amber-500" />
              Post-Application Email & Reply Assistant
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Received a confirmation, recruiter email, interview invite, or rejection? Paste it
              here — AI updates your pipeline status, extracts next steps, and drafts your reply.
            </p>
          </div>

          <div className="space-y-2.5">
            <select
              value={inboundJobId}
              onChange={(e) => setInboundJobId(e.target.value)}
              className={INPUT_CLS}
            >
              <option value="">(Optional) Link to a job in your pipeline</option>
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.title} — {j.company}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={inboundFrom}
                onChange={(e) => setInboundFrom(e.target.value)}
                placeholder="From email (recruiter@company.com)"
                className={INPUT_CLS}
              />
              <input
                value={inboundSubject}
                onChange={(e) => setInboundSubject(e.target.value)}
                placeholder="Email Subject"
                className={INPUT_CLS}
              />
            </div>
            <textarea
              rows={4}
              value={inboundBody}
              onChange={(e) => setInboundBody(e.target.value)}
              placeholder="Paste the email content you received after applying..."
              className={INPUT_CLS}
            />
            <button
              onClick={handleAnalyzeEmail}
              disabled={analyzing || !inboundBody.trim()}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold"
            >
              {analyzing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              Analyze Email, Update Status & Draft Reply
            </button>
          </div>
        </div>
      </div>

      {/* Email Log History */}
      {emails.length > 0 && (
        <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
          <h2 className="text-base font-semibold text-slate-900">Email Activity & Drafted Replies</h2>
          <div className="space-y-3">
            {emails.map((em) => (
              <div
                key={em.id}
                className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 font-semibold">
                      {em.classification}
                    </span>
                    <span className="font-semibold text-slate-900">{em.subject || "(No subject)"}</span>
                  </div>
                  <span className="text-slate-500">
                    {em.direction === "outbound" ? `To: ${em.toEmail}` : `From: ${em.fromEmail}`}
                  </span>
                </div>

                {em.nextSteps.length > 0 && (
                  <ul className="list-disc pl-4 text-emerald-800 space-y-0.5">
                    {em.nextSteps.map((st, i) => (
                      <li key={i}>{st}</li>
                    ))}
                  </ul>
                )}

                {em.draftedReply && (
                  <div className="p-3 rounded-lg bg-white border border-slate-200 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-amber-700 font-semibold">AI Drafted Reply:</span>
                      <button
                        onClick={() => navigator.clipboard.writeText(em.draftedReply)}
                        className="flex items-center gap-1 text-indigo-600 font-semibold hover:underline"
                      >
                        <Copy className="w-3 h-3" /> Copy Reply
                      </button>
                    </div>
                    <p className="whitespace-pre-wrap text-slate-800">{em.draftedReply}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
