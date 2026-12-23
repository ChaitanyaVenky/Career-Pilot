import { NextResponse } from "next/server";
import { callAIJson } from "@/lib/ai";
import { getJobById, getPreferences, getProfileState, updateJobEvaluation } from "@/lib/db";
import { buildJobPrompt, buildProfilePrompt, EVALUATE_JOB_FIT_SYSTEM } from "@/lib/prompts";
import type { JobEvaluation } from "@/lib/types";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const job = getJobById(Number(id));
    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    const { profile } = getProfileState();
    const preferences = getPreferences();
    if (!profile.fullName && profile.skills.length === 0 && profile.experience.length === 0) {
      return NextResponse.json(
        { error: "Please upload your resume or fill in your profile before evaluating jobs." },
        { status: 400 }
      );
    }

    const aiRes = await callAIJson<Partial<Omit<JobEvaluation, "evaluatedAt">>>({
      action: "job_evaluate",
      system: EVALUATE_JOB_FIT_SYSTEM,
      prompt: `${buildProfilePrompt(profile, preferences)}\n\n${buildJobPrompt(job)}`,
    });

    const tierScore = Math.max(1, Math.min(5, Number(aiRes.tierScore ?? 3)));
    const allowedRecs: JobEvaluation["recommendation"][] = [
      "Apply Now",
      "Tailor & Apply",
      "Worth Considering",
      "Skip",
    ];
    const recommendation: JobEvaluation["recommendation"] = allowedRecs.includes(
      aiRes.recommendation as JobEvaluation["recommendation"]
    )
      ? (aiRes.recommendation as JobEvaluation["recommendation"])
      : tierScore >= 4.5
      ? "Apply Now"
      : tierScore >= 3.5
      ? "Tailor & Apply"
      : tierScore >= 2.5
      ? "Worth Considering"
      : "Skip";

    const evaluation: JobEvaluation = {
      tierScore,
      matchPercent: Math.max(0, Math.min(100, Math.round(Number(aiRes.matchPercent ?? 60)))),
      recommendation,
      summary: aiRes.summary || "",
      matchedSkills: Array.isArray(aiRes.matchedSkills) ? aiRes.matchedSkills : [],
      missingSkills: Array.isArray(aiRes.missingSkills) ? aiRes.missingSkills : [],
      pros: Array.isArray(aiRes.pros) ? aiRes.pros : [],
      cons: Array.isArray(aiRes.cons) ? aiRes.cons : [],
      legitimacyNotes: aiRes.legitimacyNotes || "",
      evaluatedAt: new Date().toISOString(),
    };

    const updated = updateJobEvaluation(job.id, evaluation);
    return NextResponse.json({ job: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to evaluate job fit" },
      { status: 500 }
    );
  }
}
