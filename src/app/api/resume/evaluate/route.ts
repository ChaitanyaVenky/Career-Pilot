import { NextResponse } from "next/server";
import { callAIJson } from "@/lib/ai";
import { getPreferences, getProfileState, saveProfile } from "@/lib/db";
import { buildProfilePrompt, EVALUATE_RESUME_SYSTEM } from "@/lib/prompts";
import type { ResumeEvaluation } from "@/lib/types";

export async function POST() {
  try {
    const { profile } = getProfileState();
    const prefs = getPreferences();

    if (!profile.fullName && !profile.rawResumeText && profile.experience.length === 0) {
      return NextResponse.json(
        { error: "Please upload a resume or fill out your profile details first." },
        { status: 400 }
      );
    }

    const hasStructured =
      profile.experience.length > 0 || profile.skills.length > 0 || profile.projects.length > 0;
    const compactPrompt = hasStructured
      ? `CANDIDATE PROFILE (JSON):\n${JSON.stringify({
          fullName: profile.fullName,
          headline: profile.headline,
          location: profile.location,
          summary: profile.summary?.slice(0, 800),
          skills: profile.skills.slice(0, 40),
          experience: profile.experience.slice(0, 6).map((e) => ({
            company: e.company,
            role: e.role,
            dates: `${e.startDate} - ${e.current ? "Present" : e.endDate}`,
            bullets: (e.bullets || []).slice(0, 6),
          })),
          education: profile.education.slice(0, 3),
          projectsCount: profile.projects.length,
          projectSample: profile.projects.slice(0, 5).map((p) => ({
            name: p.name,
            technologies: (p.technologies || []).slice(0, 8),
          })),
          certificationsCount: profile.certifications.length,
          targetRoles: prefs.targetRoles,
          workMode: prefs.workMode,
          locations: prefs.locations,
        })}`
      : `${buildProfilePrompt(profile, prefs)}${
          profile.rawResumeText
            ? `\n\nORIGINAL RESUME TEXT:\n${profile.rawResumeText.slice(0, 6000)}`
            : ""
        }`;

    const aiEval = await callAIJson<Partial<ResumeEvaluation>>({
      action: "resume_evaluate",
      system: EVALUATE_RESUME_SYSTEM,
      prompt: compactPrompt,
    });

    const evaluation: ResumeEvaluation = {
      overallScore: Number(aiEval.overallScore ?? 72),
      atsScore: Number(aiEval.atsScore ?? 72),
      impactScore: Number(aiEval.impactScore ?? 70),
      clarityScore: Number(aiEval.clarityScore ?? 75),
      verdict: aiEval.verdict || "Evaluation complete.",
      strengths: Array.isArray(aiEval.strengths) ? aiEval.strengths : [],
      issues: Array.isArray(aiEval.issues) ? aiEval.issues : [],
      missingSections: Array.isArray(aiEval.missingSections) ? aiEval.missingSections : [],
      suggestedQuestions: Array.isArray(aiEval.suggestedQuestions) ? aiEval.suggestedQuestions : [],
      evaluatedAt: new Date().toISOString(),
    };

    const saved = saveProfile(profile, evaluation);
    return NextResponse.json(saved);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to evaluate resume" },
      { status: 500 }
    );
  }
}
