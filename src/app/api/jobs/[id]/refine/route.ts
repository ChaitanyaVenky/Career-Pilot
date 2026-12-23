import { NextResponse } from "next/server";
import { callAIJson } from "@/lib/ai";
import { runDeterministicAtsCheck } from "@/lib/ats";
import {
  getApplicationByJobId,
  getJobById,
  getProfileState,
  upsertApplication,
} from "@/lib/db";
import { buildJobPrompt, buildProfilePrompt, REFINE_CHAT_SYSTEM } from "@/lib/prompts";
import type { TailoredResume } from "@/lib/types";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const jobId = Number(id);
    const job = getJobById(jobId);
    const app = getApplicationByJobId(jobId);

    if (!job || !app || !app.tailoredResume) {
      return NextResponse.json(
        { error: "Please tailor this job application first before refining it." },
        { status: 400 }
      );
    }

    const body = await request.json();
    const instruction = String(body.instruction || "").trim();
    if (!instruction) {
      return NextResponse.json({ error: "Please enter a refinement instruction." }, { status: 400 });
    }

    const { profile } = getProfileState();

    const aiRes = await callAIJson<{
      reply: string;
      tailoredResume: TailoredResume;
      coverLetter: string;
    }>({
      action: "refine_chat",
      system: REFINE_CHAT_SYSTEM,
      prompt: `${buildProfilePrompt(profile)}\n\n${buildJobPrompt(job)}\n\nCURRENT TAILORED RESUME:\n${JSON.stringify(
        app.tailoredResume,
        null,
        2
      )}\n\nCURRENT COVER LETTER:\n${app.coverLetter}\n\nUSER INSTRUCTION:\n${instruction}`,
    });

    const nextResume = aiRes.tailoredResume || app.tailoredResume;
    const nextCover = aiRes.coverLetter ?? app.coverLetter;
    const atsReport = runDeterministicAtsCheck(job.description, nextResume, profile);

    const now = new Date().toISOString();
    const nextHistory = [
      ...app.chatHistory,
      { role: "user" as const, content: instruction, timestamp: now },
      { role: "assistant" as const, content: aiRes.reply || "Updated your tailored application.", timestamp: now },
    ];

    const updated = upsertApplication(jobId, {
      tailoredResume: nextResume,
      coverLetter: nextCover,
      atsReport,
      chatHistory: nextHistory,
    });

    return NextResponse.json({ application: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Refinement failed" },
      { status: 500 }
    );
  }
}
