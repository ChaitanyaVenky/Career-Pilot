import type { AtsReport, TailoredResume, UserProfile } from "./types";

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "your", "will", "have",
  "are", "our", "you", "not", "but", "all", "can", "has", "was", "were", "been",
  "their", "they", "them", "who", "what", "when", "where", "which", "how", "why",
  "into", "over", "under", "more", "most", "such", "also", "other", "about",
  "through", "across", "within", "between", "including", "using", "based", "work",
  "working", "team", "teams", "role", "position", "company", "experience", "years",
  "strong", "ability", "skills", "knowledge", "preferred", "required", "requirements",
  "responsibilities", "qualifications", "benefits", "salary", "remote", "hybrid",
  "onsite", "full", "time", "part", "looking", "join", "help", "build", "building",
  "develop", "developing", "design", "manage", "support", "new", "high", "well",
  "good", "great", "best", "make", "take", "ensure", "drive", "lead", "collaborate",
  "communication", "environment", "opportunity", "equal", "employer", "apply",
]);

function extractKeywords(text: string): string[] {
  const cleaned = text
    .replace(/<[^>]+>/g, " ")
    .replace(/[^a-zA-Z0-9+#.\-\/\s]/g, " ");

  const freq = new Map<string, number>();
  const tokens = cleaned.split(/\s+/);

  for (const raw of tokens) {
    const token = raw.replace(/^[.,\-/]+|[.,\-/]+$/g, "");
    const lower = token.toLowerCase();
    if (lower.length < 2 || STOP_WORDS.has(lower)) continue;
    if (/^\d+$/.test(lower)) continue;
    // Prefer technical/domain tokens (uppercase acronyms, camelCase, symbols like C++, Node.js, or longer words)
    const isTechLike =
      /[+#.]/.test(token) ||
      /[A-Z]{2,}/.test(token) ||
      /[a-z][A-Z]/.test(token) ||
      lower.length >= 4;
    if (!isTechLike) continue;
    freq.set(lower, (freq.get(lower) || 0) + 1);
  }

  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 35)
    .map(([word]) => word);
}

export function flattenTailoredResume(resume: TailoredResume): string {
  const parts: string[] = [
    resume.fullName,
    resume.headline,
    resume.summary,
    ...resume.skills.flatMap((s) => [s.category, ...s.items]),
    ...resume.experience.flatMap((e) => [e.company, e.role, e.location, e.dates, ...e.bullets]),
    ...resume.projects.flatMap((p) => [p.name, p.technologies, ...p.bullets]),
    ...resume.education.flatMap((ed) => [ed.institution, ed.degree, ed.dates, ed.details || ""]),
    ...resume.certifications,
  ];
  return parts.filter(Boolean).join("\n");
}

export function runDeterministicAtsCheck(
  jobDescription: string,
  tailoredResume: TailoredResume,
  sourceProfile: UserProfile
): AtsReport {
  const jdKeywords = extractKeywords(jobDescription);
  const resumeText = flattenTailoredResume(tailoredResume).toLowerCase();

  const matchedKeywords: string[] = [];
  const missingKeywords: string[] = [];

  for (const kw of jdKeywords) {
    if (resumeText.includes(kw)) {
      matchedKeywords.push(kw);
    } else {
      missingKeywords.push(kw);
    }
  }

  const keywordCoveragePercent =
    jdKeywords.length > 0 ? Math.round((matchedKeywords.length / jdKeywords.length) * 100) : 100;

  // Fact-verification inspired by career-ops verify-cv-facts.mjs & dossier verified-facts guardrail:
  // Ensure every company and education institution in the tailored resume actually exists in sourceProfile.
  const warnings: string[] = [];
  const sourceCompanies = new Set(
    sourceProfile.experience.map((e) => e.company.trim().toLowerCase()).filter(Boolean)
  );
  const sourceSchools = new Set(
    sourceProfile.education.map((e) => e.institution.trim().toLowerCase()).filter(Boolean)
  );

  for (const exp of tailoredResume.experience) {
    const c = exp.company.trim().toLowerCase();
    if (sourceCompanies.size > 0 && c && !sourceCompanies.has(c)) {
      const partialMatch = [...sourceCompanies].some((sc) => sc.includes(c) || c.includes(sc));
      if (!partialMatch) {
        warnings.push(
          `Company "${exp.company}" was not found in your verified profile. Please verify it was not fabricated.`
        );
      }
    }
  }

  for (const ed of tailoredResume.education) {
    const inst = ed.institution.trim().toLowerCase();
    if (sourceSchools.size > 0 && inst && !sourceSchools.has(inst)) {
      const partialMatch = [...sourceSchools].some((ss) => ss.includes(inst) || inst.includes(ss));
      if (!partialMatch) {
        warnings.push(
          `Institution "${ed.institution}" was not found in your verified profile.`
        );
      }
    }
  }

  return {
    keywordCoveragePercent,
    matchedKeywords: matchedKeywords.slice(0, 20),
    missingKeywords: missingKeywords.slice(0, 15),
    factCheckPassed: warnings.length === 0,
    factCheckWarnings: warnings,
  };
}

export function resumeToMarkdown(resume: TailoredResume): string {
  const lines: string[] = [];
  lines.push(`# ${resume.fullName}`);
  if (resume.headline) lines.push(`**${resume.headline}**`);
  if (resume.contactLine) lines.push(resume.contactLine);
  lines.push("");

  if (resume.summary) {
    lines.push("## Professional Summary");
    lines.push(resume.summary);
    lines.push("");
  }

  if (resume.skills.length > 0) {
    lines.push("## Skills");
    for (const group of resume.skills) {
      lines.push(`- **${group.category}:** ${group.items.join(", ")}`);
    }
    lines.push("");
  }

  if (resume.experience.length > 0) {
    lines.push("## Experience");
    for (const exp of resume.experience) {
      lines.push(`### ${exp.role} — ${exp.company}`);
      lines.push(`*${exp.dates}${exp.location ? ` | ${exp.location}` : ""}*`);
      for (const b of exp.bullets) {
        lines.push(`- ${b}`);
      }
      lines.push("");
    }
  }

  if (resume.projects.length > 0) {
    lines.push("## Projects");
    for (const p of resume.projects) {
      lines.push(`### ${p.name}${p.technologies ? ` (${p.technologies})` : ""}`);
      if (p.link) lines.push(p.link);
      for (const b of p.bullets) {
        lines.push(`- ${b}`);
      }
      lines.push("");
    }
  }

  if (resume.education.length > 0) {
    lines.push("## Education");
    for (const ed of resume.education) {
      lines.push(`- **${ed.degree}**, ${ed.institution} (${ed.dates})${ed.details ? ` — ${ed.details}` : ""}`);
    }
    lines.push("");
  }

  if (resume.certifications.length > 0) {
    lines.push("## Certifications");
    for (const c of resume.certifications) {
      lines.push(`- ${c}`);
    }
    lines.push("");
  }

  return lines.join("\n");
}
