import { NextResponse } from "next/server";
import { callAI, callAIJson } from "@/lib/ai";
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
      action: "tailor_application",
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

    // Guarantee a tailored cover letter even if a smaller local model omitted it in the large JSON
    let coverLetter = (tailored.coverLetter || "").trim();
    if (coverLetter.length < 60) {
      try {
        coverLetter = (
          await callAI({
            action: "cover_letter",
            system:
              "Write a concise, human-sounding, strictly fact-grounded cover letter (220-300 words, no cliches, no placeholder brackets). Output ONLY the cover letter text.",
            prompt: `${buildProfilePrompt(profile, preferences)}\n\n${buildJobPrompt(job)}`,
          })
        ).trim();
      } catch {
        coverLetter = `Dear ${job.company} Hiring Team,\n\nI am writing to express my interest in the ${job.title} role. With my background as ${profile.headline || "a software engineer"} and hands-on experience in ${profile.skills.slice(0, 6).join(", ")}, I am excited about the opportunity to contribute to your team.\n\nBest regards,\n${profile.fullName}`;
      }
    }

    // Pass 3: Secondary Reviewer Agent critique loop (ai-job-search style)
    let reviewerCritique: ReviewerCritique | null = null;
    if (runReviewer) {
      try {
        const critique = await callAIJson<ReviewerCritique>({
          action: "reviewer_critique",
          system: REVIEWER_AGENT_SYSTEM,
          prompt: buildReviewerPrompt(profile, job, normalizedResume, coverLetter),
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

    const rawGuide = tailored.applyGuide;
    const applyMethod: ApplyGuide["applyMethod"] = job.applyEmail
      ? "direct_email"
      : job.url
      ? "ats_portal"
      : "manual_outreach";

    const applyGuide: ApplyGuide = {
      canApplyByEmail: Boolean(job.applyEmail),
      applyMethod,
      portalName:
        rawGuide?.portalName ||
        (job.source ? job.source.split(":")[0].toUpperCase() : "Company Portal"),
      steps:
        Array.isArray(rawGuide?.steps) && rawGuide.steps.length > 0
          ? rawGuide.steps
          : [
              job.url
                ? `Open the official job posting at ${job.url}`
                : "Navigate to the company careers page",
              "Export your tailored resume as PDF and attach it along with the cover letter.",
              "Use the pre-drafted screening answers and recruiter outreach below to boost your response rate.",
            ],
      screeningAnswers:
        Array.isArray(rawGuide?.screeningAnswers) && rawGuide.screeningAnswers.length > 0
          ? rawGuide.screeningAnswers
          : [
              {
                question: `Why do you want to join ${job.company}?`,
                answer: `My background in ${profile.skills.slice(0, 5).join(", ")} aligns closely with the ${job.title} role at ${job.company}.`,
              },
              {
                question: "Availability & notice period",
                answer: preferences.noticePeriod || "Immediate / 30 days",
              },
            ],
      recruiterOutreach: rawGuide?.recruiterOutreach || "",
      tipsToStandOut: Array.isArray(rawGuide?.tipsToStandOut) ? rawGuide.tipsToStandOut : [],
    };

    const application = upsertApplication(job.id, {
      tailoredResume: normalizedResume,
      atsReport,
      reviewerCritique,
      coverLetter,
      applicationEmailSubject:
        tailored.applicationEmailSubject || `Application: ${job.title} — ${profile.fullName}`,
      applicationEmailBody: tailored.applicationEmailBody || coverLetter,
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
