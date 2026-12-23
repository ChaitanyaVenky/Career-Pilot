export interface ExperienceItem {
  id: string;
  company: string;
  role: string;
  location: string;
  startDate: string;
  endDate: string;
  current?: boolean;
  bullets: string[];
}

export interface EducationItem {
  id: string;
  institution: string;
  degree: string;
  field: string;
  startDate: string;
  endDate: string;
  gpa?: string;
}

export interface ProjectItem {
  id: string;
  name: string;
  description: string;
  technologies: string[];
  link?: string;
  bullets: string[];
}

export interface CertificationItem {
  id: string;
  name: string;
  issuer: string;
  date: string;
}

export interface UserProfile {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  github: string;
  portfolio: string;
  summary: string;
  skills: string[];
  experience: ExperienceItem[];
  education: EducationItem[];
  projects: ProjectItem[];
  certifications: CertificationItem[];
  languages: string[];
  rawResumeText?: string;
  updatedAt?: string;
}

export interface ResumeEvaluation {
  overallScore: number;
  atsScore: number;
  impactScore: number;
  clarityScore: number;
  verdict: string;
  strengths: string[];
  issues: {
    severity: "high" | "medium" | "low";
    section: string;
    issue: string;
    fix: string;
  }[];
  missingSections: string[];
  suggestedQuestions: string[];
  evaluatedAt: string;
}

export interface JobPreferences {
  targetRoles: string[];
  seniority: "intern" | "entry" | "mid" | "senior" | "staff" | "lead" | "executive";
  workMode: "any" | "remote" | "hybrid" | "onsite";
  locations: string[];
  minSalary: string;
  currency: string;
  industries: string[];
  companySize: "any" | "startup" | "midsize" | "enterprise";
  mustHaves: string[];
  dealbreakers: string[];
  visaSponsorship: "not_needed" | "needed" | "preferred";
  noticePeriod: string;
  additionalNotes: string;
  updatedAt?: string;
}

export type AIProviderType = "ollama" | "gemini" | "openai" | "anthropic" | "openrouter";

export interface AppSettings {
  aiProvider: AIProviderType;
  ollamaUrl: string;
  ollamaModel: string;
  geminiApiKey: string;
  geminiModel: string;
  openaiApiKey: string;
  openaiBaseUrl: string;
  openaiModel: string;
  anthropicApiKey: string;
  anthropicModel: string;
  openrouterApiKey: string;
  openrouterModel: string;
  jsearchApiKey: string;
  jsearchHost: "rapidapi" | "openwebninja";
  adzunaAppId: string;
  adzunaAppKey: string;
  adzunaCountry: string;
  atsCompanyBoards: string;
  smtpHost: string;
  smtpPort: string;
  smtpUser: string;
  smtpPass: string;
  smtpFrom: string;
}

export type JobStatus =
  | "discovered"
  | "evaluated"
  | "tailored"
  | "ready_to_apply"
  | "applied"
  | "interview"
  | "offer"
  | "rejected"
  | "skipped";

export interface JobEvaluation {
  tierScore: number;
  matchPercent: number;
  recommendation: "Apply Now" | "Tailor & Apply" | "Worth Considering" | "Skip";
  summary: string;
  matchedSkills: string[];
  missingSkills: string[];
  pros: string[];
  cons: string[];
  legitimacyNotes: string;
  evaluatedAt: string;
}

export interface JobRecord {
  id: number;
  externalId: string;
  title: string;
  company: string;
  location: string;
  workMode: string;
  salary: string;
  url: string;
  applyEmail: string;
  source: string;
  description: string;
  postedAt: string;
  fitScore: number | null;
  tierRating: number | null;
  evaluation: JobEvaluation | null;
  status: JobStatus;
  createdAt: string;
  updatedAt: string;
}

export interface TailoredResume {
  fullName: string;
  headline: string;
  contactLine: string;
  summary: string;
  skills: { category: string; items: string[] }[];
  experience: {
    company: string;
    role: string;
    location: string;
    dates: string;
    bullets: string[];
  }[];
  projects: {
    name: string;
    technologies: string;
    link?: string;
    bullets: string[];
  }[];
  education: {
    institution: string;
    degree: string;
    dates: string;
    details?: string;
  }[];
  certifications: string[];
}

export interface AtsReport {
  keywordCoveragePercent: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  factCheckPassed: boolean;
  factCheckWarnings: string[];
}

export interface ReviewerCritique {
  score: number;
  verdict: string;
  strengths: string[];
  improvements: string[];
  redFlags: string[];
}

export interface ApplyGuide {
  canApplyByEmail: boolean;
  applyMethod: "direct_email" | "ats_portal" | "manual_outreach";
  portalName: string;
  steps: string[];
  screeningAnswers: { question: string; answer: string }[];
  recruiterOutreach: string;
  tipsToStandOut: string[];
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

export interface ApplicationRecord {
  id: number;
  jobId: number;
  tailoredResume: TailoredResume | null;
  atsReport: AtsReport | null;
  reviewerCritique: ReviewerCritique | null;
  coverLetter: string;
  applicationEmailSubject: string;
  applicationEmailBody: string;
  applyGuide: ApplyGuide | null;
  chatHistory: ChatMessage[];
  templateId: "classic-ats" | "modern-clean" | "technical-compact";
  appliedAt: string | null;
  notes: string;
  updatedAt: string;
}

export interface EmailLogRecord {
  id: number;
  jobId: number | null;
  direction: "inbound" | "outbound";
  fromEmail: string;
  toEmail: string;
  subject: string;
  body: string;
  classification: string;
  suggestedStatus: string;
  nextSteps: string[];
  draftedReply: string;
  createdAt: string;
}

export interface TokenUsageRecord {
  id: number;
  action: string;
  provider: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  isFreeLocal: boolean;
  durationMs: number;
  createdAt: string;
}

export interface TokenUsageSummary {
  totalCalls: number;
  totalTokens: number;
  todayTokens: number;
  totalCostUsd: number;
  todayCostUsd: number;
  recentLogs: TokenUsageRecord[];
}

export interface SystemStatus {
  runtimeMode: "cloud_vercel" | "local_pc";
  storage: {
    dataDir: string;
    dbPath: string;
    isPersistent: boolean;
  };
  hardware: {
    totalRamGb: number;
    freeRamGb: number;
    cpuCores: number;
    cpuModel: string;
    arch: string;
    platform: string;
    ollamaSuitable: boolean;
    recommendedModel: string;
    suitabilityReason: string;
  };
  lanUrls: string[];
  ollama: {
    reachable: boolean;
    url: string;
    installedModels: string[];
    hasSuitableModel: boolean;
  };
  activeProvider: AIProviderType;
  aiReady: boolean;
  needsOnboarding: boolean;
  tokenUsage: TokenUsageSummary;
  tokenEstimates: {
    action: string;
    label: string;
    estimatedTokens: number;
    estimatedTimeLocal: string;
    estimatedTimeCloud: string;
  }[];
  jobBoardCapacity: {
    source: string;
    auth: string;
    rateLimit: string;
    tenUserNotes: string;
  }[];
}
