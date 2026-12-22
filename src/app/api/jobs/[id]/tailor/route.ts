import { NextResponse } from "next/server";
import { callAIJson } from "@/lib/ai";
import { runDeterministicAtsCheck } from "@/lib/ats";
import {
  getJobById,
  getPreferences,
  getProfileState,
  updateJobFields,
  upsertApplication,
} from "@/lib/db";
import {
  buildJobPrompt,
  buildProfilePrompt,
  buildReviewerPrompt,
  REVIEWER_AGENT_SYSTEM,
  TAILOR_APPLICATION_SYSTEM,
} from "@/lib/prompts";
import type { ApplyGuide, ReviewerCritique, TailoredResume } from "@/lib/types";

interface TailorResponse {
  tailoredResume: TailoredResume;
  coverLetter: string;
  applicationEmailSubject: string;
  applicationEmailBody: string;
  applyGuide: ApplyGuide;
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const job = getJobById(Number(id));
    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const runReviewer = body.runReviewer !== false;

    const { profile } = getProfileState();
    const preferences = getPreferences();

    if (!profile.fullName && profile.experience.length === 0) {
      return NextResponse.json(
        { error: "Please complete your profile or upload a resume before tailoring." },
        { status: 400 }
      );
    }

    // Pass 1: Fact-grounded tailored resume + cover letter + email + "How to Apply" playbook
    const tailored = await callAIJson<TailorResponse>({
      system: TAILOR_APPLICATION_SYSTEM,
      prompt: `${buildProfilePrompt(profile, preferences)}\n\n${buildJobPrompt(job)}`,
    });

    const normalizedResume: TailoredResume = {
      fullName: tailored.tailoredResume?.fullName || profile.fullName,
      headline: tailored.tailoredResume?.headline || profile.headline,
      contactLine:
        tailored.tailoredResume?.contactLine ||
        [profile.email, profile.phone, profile.location, profile.linkedin, profile.github]
          .filter(Boolean)
          .join(" | "),
      summary: tailored.tailoredResume?.summary || profile.summary,
      skills: Array.isArray(tailored.tailoredResume?.skills)
        ? tailored.tailoredResume.skills
        : [{ category: "Skills", items: profile.skills }],
      experience: Array.isArray(tailored.tailoredResume?.experience)
        ? tailored.tailoredResume.experience
        : [],
      projects: Array.isArray(tailored.tailoredResume?.projects)
        ? tailored.tailoredResume.projects
        : [],
      education: Array.isArray(tailored.tailoredResume?.education)
        ? tailored.tailoredResume.education
        : [],
      certifications: Array.isArray(tailored.tailoredResume?.certifications)
        ? tailored.tailoredResume.certifications
        : [],
    };

    // Pass 2: Deterministic ATS keyword coverage & fact-verification check (career-ops style)
    const atsReport = runDeterministicAtsCheck(job.description, normalizedResume, profile);

    // Pass 3: Secondary Reviewer Agent critique loop (ai-job-search style)
    let reviewerCritique: ReviewerCritique | null = null;
    if (runReviewer) {
      try {
        const critique = await callAIJson<ReviewerCritique>({
          system: REVIEWER_AGENT_SYSTEM,
          prompt: buildReviewerPrompt(profile, job, normalizedResume, tailored.coverLetter || ""),
        });
        reviewerCritique = {
          score: Number(critique.score ?? 80),
          verdict: critique.verdict || "",
          strengths: Array.isArray(critique.strengths) ? critique.strengths : [],
          improvements: Array.isArray(critique.improvements) ? critique.improvements : [],
          redFlags: Array.isArray(critique.redFlags) ? critique.redFlags : [],
        };
      } catch {
        reviewerCritique = null;
      }
    }

    const applyGuide: ApplyGuide = tailored.applyGuide || {
      canApplyByEmail: Boolean(job.applyEmail),
      applyMethod: job.applyEmail ? "direct_email" : "ats_portal",
      portalName: job.source || "Company Portal",
      steps: [
        job.url
          ? `Open the official job posting at ${job.url}`
          : "Navigate to the company careers page",
        "Export your tailored resume as PDF and attach it along with the cover letter.",
        "Use the pre-drafted screening answers and recruiter outreach below to boost your response rate.",
      ],
      screeningAnswers: [],
      recruiterOutreach: "",
      tipsToStandOut: [],
    };
    if (job.applyEmail) {
      applyGuide.canApplyByEmail = true;
    }

    const application = upsertApplication(job.id, {
      tailoredResume: normalizedResume,
      atsReport,
      reviewerCritique,
      coverLetter: tailored.coverLetter || "",
      applicationEmailSubject:
        tailored.applicationEmailSubject || `Application: ${job.title} — ${profile.fullName}`,
      applicationEmailBody: tailored.applicationEmailBody || tailored.coverLetter || "",
      applyGuide,
    });

    const updatedJob =
      job.status === "discovered" || job.status === "evaluated"
        ? updateJobFields(job.id, { status: "tailored" })
        : job;

    return NextResponse.json({ job: updatedJob, application });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to tailor application" },
      { status: 500 }
    );
  }
}
