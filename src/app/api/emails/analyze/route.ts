import { NextResponse } from "next/server";
import { callAIJson } from "@/lib/ai";
import {
  createEmailLog,
  getJobById,
  getProfileState,
  updateJobFields,
} from "@/lib/db";
import { ANALYZE_EMAIL_SYSTEM, buildProfilePrompt } from "@/lib/prompts";
import type { JobStatus } from "@/lib/types";

const ALLOWED_STATUSES: JobStatus[] = ["applied", "interview", "offer", "rejected", "evaluated"];

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const jobId = body.jobId ? Number(body.jobId) : null;
    const fromEmail = String(body.fromEmail || "").trim();
    const subject = String(body.subject || "").trim();
    const emailBody = String(body.body || "").trim();
    const autoUpdateStatus = body.autoUpdateStatus !== false;

    if (!emailBody) {
      return NextResponse.json(
        { error: "Please paste the email content you received." },
        { status: 400 }
      );
    }

    const job = jobId ? getJobById(jobId) : null;
    const { profile } = getProfileState();

    const aiRes = await callAIJson<{
      classification: string;
      suggestedStatus: string;
      nextSteps: string[];
      draftedReply: string;
    }>({
      action: "email_analyze",
      system: ANALYZE_EMAIL_SYSTEM,
      prompt: `${buildProfilePrompt(profile)}\n\n${
        job ? `ASSOCIATED JOB: ${job.title} at ${job.company}\n\n` : ""
      }RECEIVED EMAIL:\nFrom: ${fromEmail || "Unknown"}\nSubject: ${subject || "No subject"}\n\n${emailBody}`,
    });

    const suggestedStatus = ALLOWED_STATUSES.includes(aiRes.suggestedStatus as JobStatus)
      ? (aiRes.suggestedStatus as JobStatus)
      : "applied";

    const rawClass = String(aiRes.classification || "Other").trim();
    const classification = rawClass.includes("|") ? rawClass.split("|")[0].trim() : rawClass;

    const log = createEmailLog({
      jobId,
      direction: "inbound",
      fromEmail,
      toEmail: profile.email || "",
      subject,
      body: emailBody,
      classification,
      suggestedStatus,
      nextSteps: Array.isArray(aiRes.nextSteps) ? aiRes.nextSteps : [],
      draftedReply: aiRes.draftedReply || "",
    });

    let updatedJob = job;
    if (job && autoUpdateStatus) {
      updatedJob = updateJobFields(job.id, { status: suggestedStatus });
    }

    return NextResponse.json({ email: log, job: updatedJob });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to analyze email" },
      { status: 500 }
    );
  }
}
