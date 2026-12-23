import { NextResponse } from "next/server";
import { callAIJson } from "@/lib/ai";
import { EMPTY_PROFILE, saveProfile } from "@/lib/db";
import { EVALUATE_RESUME_SYSTEM, PARSE_RESUME_SYSTEM } from "@/lib/prompts";
import { extractResumeText } from "@/lib/resume-parser";
import type { ResumeEvaluation, UserProfile } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const rawPaste = formData.get("rawText");

    let extractedText = "";
    if (file && typeof file !== "string") {
      const arrayBuf = await file.arrayBuffer();
      extractedText = await extractResumeText(Buffer.from(arrayBuf), file.name);
    } else if (typeof rawPaste === "string" && rawPaste.trim()) {
      extractedText = rawPaste.trim();
    } else {
      return NextResponse.json(
        { error: "Please upload a resume file (PDF, DOCX, TXT, MD) or paste resume text." },
        { status: 400 }
      );
    }

    if (extractedText.length < 40) {
      return NextResponse.json(
        { error: "Could not extract enough readable text from the resume. Try a text-based PDF, DOCX, or paste the text directly." },
        { status: 400 }
      );
    }

    // Step 1: Parse resume into structured profile JSON via active AI provider
    let parsedProfile: UserProfile = { ...EMPTY_PROFILE, rawResumeText: extractedText };
    let parseWarning = "";
    try {
      const aiParsed = await callAIJson<Partial<UserProfile>>({
        action: "resume_parse",
        system: PARSE_RESUME_SYSTEM,
        prompt: `RESUME TEXT:\n${extractedText.slice(0, 12000)}`,
      });
      parsedProfile = {
        ...EMPTY_PROFILE,
        ...aiParsed,
        skills: Array.isArray(aiParsed.skills) ? aiParsed.skills : [],
        experience: Array.isArray(aiParsed.experience) ? aiParsed.experience : [],
        education: Array.isArray(aiParsed.education) ? aiParsed.education : [],
        projects: Array.isArray(aiParsed.projects) ? aiParsed.projects : [],
        certifications: Array.isArray(aiParsed.certifications) ? aiParsed.certifications : [],
        languages: Array.isArray(aiParsed.languages) ? aiParsed.languages : [],
        rawResumeText: extractedText,
      };
    } catch (err) {
      parseWarning = `AI parsing failed (${err instanceof Error ? err.message : "unknown"}). Raw text was saved so you can review or retry.`;
    }

    // Step 2: Evaluate resume using compact structured profile (avoids duplicating raw text + exceeding local Ollama context)
    let evaluation: ResumeEvaluation | null = null;
    if (!parseWarning) {
      try {
        const compactProfile = {
          fullName: parsedProfile.fullName,
          headline: parsedProfile.headline,
          location: parsedProfile.location,
          summary: parsedProfile.summary?.slice(0, 800),
          skills: parsedProfile.skills.slice(0, 40),
          experience: parsedProfile.experience.slice(0, 6).map((e) => ({
            company: e.company,
            role: e.role,
            dates: `${e.startDate} - ${e.current ? "Present" : e.endDate}`,
            bullets: (e.bullets || []).slice(0, 6),
          })),
          education: parsedProfile.education.slice(0, 3),
          projectsCount: parsedProfile.projects.length,
          projectSample: parsedProfile.projects.slice(0, 5).map((p) => ({
            name: p.name,
            technologies: (p.technologies || []).slice(0, 8),
          })),
          certificationsCount: parsedProfile.certifications.length,
        };
        const aiEval = await callAIJson<Partial<ResumeEvaluation>>({
          action: "resume_evaluate",
          system: EVALUATE_RESUME_SYSTEM,
          prompt: `CANDIDATE PROFILE (JSON):\n${JSON.stringify(compactProfile)}`,
        });
        evaluation = {
          overallScore: Number(aiEval.overallScore ?? 70),
          atsScore: Number(aiEval.atsScore ?? 70),
          impactScore: Number(aiEval.impactScore ?? 70),
          clarityScore: Number(aiEval.clarityScore ?? 75),
          verdict: aiEval.verdict || "Resume parsed and evaluated.",
          strengths: Array.isArray(aiEval.strengths) ? aiEval.strengths : [],
          issues: Array.isArray(aiEval.issues) ? aiEval.issues : [],
          missingSections: Array.isArray(aiEval.missingSections) ? aiEval.missingSections : [],
          suggestedQuestions: Array.isArray(aiEval.suggestedQuestions)
            ? aiEval.suggestedQuestions
            : [],
          evaluatedAt: new Date().toISOString(),
        };
      } catch (err) {
        parseWarning = `Resume parsed, but evaluation failed: ${err instanceof Error ? err.message : "unknown"}`;
      }
    }

    const saved = saveProfile(parsedProfile, evaluation);
    return NextResponse.json({ ...saved, warning: parseWarning || undefined });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to process resume" },
      { status: 500 }
    );
  }
}
