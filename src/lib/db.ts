import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import type {
  AppSettings,
  ApplicationRecord,
  EmailLogRecord,
  JobEvaluation,
  JobPreferences,
  JobRecord,
  JobStatus,
  ResumeEvaluation,
  TokenUsageRecord,
  TokenUsageSummary,
  UserProfile,
} from "./types";

const DATA_DIR =
  process.env.CAREERPILOT_DATA_DIR ||
  (process.env.VERCEL ? "/tmp/careerpilot-data" : path.join(process.cwd(), "data"));
const DB_PATH = path.join(DATA_DIR, "careerpilot.db");

export function getStorageInfo() {
  return {
    dataDir: DATA_DIR,
    dbPath: DB_PATH,
    isPersistent: !process.env.VERCEL,
  };
}

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const db = new DatabaseSync(DB_PATH);
  db.exec(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS profile_store (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      profile_json TEXT NOT NULL,
      raw_resume_text TEXT NOT NULL DEFAULT '',
      evaluation_json TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS preferences_store (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      preferences_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS jobs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      external_id TEXT UNIQUE,
      title TEXT NOT NULL,
      company TEXT NOT NULL,
      location TEXT NOT NULL DEFAULT '',
      work_mode TEXT NOT NULL DEFAULT '',
      salary TEXT NOT NULL DEFAULT '',
      url TEXT NOT NULL DEFAULT '',
      apply_email TEXT NOT NULL DEFAULT '',
      source TEXT NOT NULL DEFAULT 'manual',
      description TEXT NOT NULL DEFAULT '',
      posted_at TEXT NOT NULL DEFAULT '',
      fit_score INTEGER,
      tier_rating REAL,
      evaluation_json TEXT,
      status TEXT NOT NULL DEFAULT 'discovered',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS applications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      job_id INTEGER UNIQUE NOT NULL,
      tailored_resume_json TEXT,
      ats_report_json TEXT,
      reviewer_critique_json TEXT,
      cover_letter TEXT NOT NULL DEFAULT '',
      application_email_subject TEXT NOT NULL DEFAULT '',
      application_email_body TEXT NOT NULL DEFAULT '',
      apply_guide_json TEXT,
      chat_history_json TEXT NOT NULL DEFAULT '[]',
      template_id TEXT NOT NULL DEFAULT 'classic-ats',
      applied_at TEXT,
      notes TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL,
      FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS emails (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      job_id INTEGER,
      direction TEXT NOT NULL DEFAULT 'inbound',
      from_email TEXT NOT NULL DEFAULT '',
      to_email TEXT NOT NULL DEFAULT '',
      subject TEXT NOT NULL DEFAULT '',
      body TEXT NOT NULL DEFAULT '',
      classification TEXT NOT NULL DEFAULT '',
      suggested_status TEXT NOT NULL DEFAULT '',
      next_steps_json TEXT NOT NULL DEFAULT '[]',
      drafted_reply TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS token_usage (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      action TEXT NOT NULL,
      provider TEXT NOT NULL,
      model TEXT NOT NULL,
      prompt_tokens INTEGER NOT NULL DEFAULT 0,
      completion_tokens INTEGER NOT NULL DEFAULT 0,
      total_tokens INTEGER NOT NULL DEFAULT 0,
      estimated_cost_usd REAL NOT NULL DEFAULT 0,
      is_free_local INTEGER NOT NULL DEFAULT 0,
      duration_ms INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
  `);

  dbInstance = db;
  return db;
}

export const DEFAULT_SETTINGS: AppSettings = {
  aiProvider:
    (process.env.AI_PROVIDER as AppSettings["aiProvider"]) ||
    (process.env.VERCEL ? "gemini" : "ollama"),
  ollamaUrl: process.env.OLLAMA_URL || "http://localhost:11434",
  ollamaModel: process.env.OLLAMA_MODEL || "llama3.1:latest",
  geminiApiKey: process.env.GEMINI_API_KEY || "",
  geminiModel: process.env.GEMINI_MODEL || "gemini-2.5-flash",
  openaiApiKey: process.env.OPENAI_API_KEY || "",
  openaiBaseUrl: process.env.OPENAI_BASE_URL || "https://api.openai.com/v1",
  openaiModel: process.env.OPENAI_MODEL || "gpt-4o-mini",
  anthropicApiKey: process.env.ANTHROPIC_API_KEY || "",
  anthropicModel: process.env.ANTHROPIC_MODEL || "claude-3-5-sonnet-latest",
  openrouterApiKey: process.env.OPENROUTER_API_KEY || "",
  openrouterModel: process.env.OPENROUTER_MODEL || "anthropic/claude-3.5-sonnet",
  jsearchApiKey: process.env.JSEARCH_API_KEY || "",
  jsearchHost: (process.env.JSEARCH_HOST as "rapidapi" | "openwebninja") || "rapidapi",
  adzunaAppId: process.env.ADZUNA_APP_ID || "",
  adzunaAppKey: process.env.ADZUNA_APP_KEY || "",
  adzunaCountry: process.env.ADZUNA_COUNTRY || "us",
  atsCompanyBoards:
    process.env.ATS_COMPANY_BOARDS ||
    "greenhouse:stripe,greenhouse:figma,greenhouse:airbnb,lever:netflix,ashby:linear,ashby:openai",
  smtpHost: process.env.SMTP_HOST || "",
  smtpPort: process.env.SMTP_PORT || "587",
  smtpUser: process.env.SMTP_USER || "",
  smtpPass: process.env.SMTP_PASS || "",
  smtpFrom: process.env.SMTP_FROM || "",
};

export const EMPTY_PROFILE: UserProfile = {
  fullName: "",
  headline: "",
  email: "",
  phone: "",
  location: "",
  linkedin: "",
  github: "",
  portfolio: "",
  summary: "",
  skills: [],
  experience: [],
  education: [],
  projects: [],
  certifications: [],
  languages: [],
  rawResumeText: "",
};

export const DEFAULT_PREFERENCES: JobPreferences = {
  targetRoles: [],
  seniority: "mid",
  workMode: "remote",
  locations: ["Remote"],
  minSalary: "",
  currency: "USD",
  industries: [],
  companySize: "any",
  mustHaves: [],
  dealbreakers: [],
  visaSponsorship: "not_needed",
  noticePeriod: "Immediate / 2 weeks",
  additionalNotes: "",
};

export function getSettings(): AppSettings {
  const db = getDb();
  const rows = db.prepare("SELECT key, value FROM settings").all() as {
    key: string;
    value: string;
  }[];
  const map: Record<string, string> = {};
  for (const r of rows) {
    map[r.key] = r.value;
  }
  return {
    ...DEFAULT_SETTINGS,
    ...map,
  } as AppSettings;
}

export function saveSettings(partial: Partial<AppSettings>): AppSettings {
  const db = getDb();
  const stmt = db.prepare(
    "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
  );
  for (const [k, v] of Object.entries(partial)) {
    if (v !== undefined && v !== null) {
      stmt.run(k, String(v));
    }
  }
  return getSettings();
}

export function getProfileState(): {
  profile: UserProfile;
  evaluation: ResumeEvaluation | null;
} {
  const db = getDb();
  const row = db
    .prepare("SELECT profile_json, raw_resume_text, evaluation_json, updated_at FROM profile_store WHERE id = 1")
    .get() as
    | {
        profile_json: string;
        raw_resume_text: string;
        evaluation_json: string | null;
        updated_at: string;
      }
    | undefined;

  if (!row) {
    return { profile: EMPTY_PROFILE, evaluation: null };
  }
  const parsed = JSON.parse(row.profile_json) as UserProfile;
  parsed.rawResumeText = row.raw_resume_text || parsed.rawResumeText || "";
  parsed.updatedAt = row.updated_at;
  return {
    profile: { ...EMPTY_PROFILE, ...parsed },
    evaluation: row.evaluation_json ? (JSON.parse(row.evaluation_json) as ResumeEvaluation) : null,
  };
}

export function saveProfile(
  profile: UserProfile,
  evaluation?: ResumeEvaluation | null
): { profile: UserProfile; evaluation: ResumeEvaluation | null } {
  const db = getDb();
  const now = new Date().toISOString();
  const existing = getProfileState();
  const evalToStore = evaluation === undefined ? existing.evaluation : evaluation;
  const rawText = profile.rawResumeText ?? existing.profile.rawResumeText ?? "";

  db.prepare(
    `INSERT INTO profile_store (id, profile_json, raw_resume_text, evaluation_json, updated_at)
     VALUES (1, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       profile_json = excluded.profile_json,
       raw_resume_text = excluded.raw_resume_text,
       evaluation_json = excluded.evaluation_json,
       updated_at = excluded.updated_at`
  ).run(
    JSON.stringify({ ...profile, rawResumeText: rawText, updatedAt: now }),
    rawText,
    evalToStore ? JSON.stringify(evalToStore) : null,
    now
  );

  return getProfileState();
}

export function getPreferences(): JobPreferences {
  const db = getDb();
  const row = db
    .prepare("SELECT preferences_json, updated_at FROM preferences_store WHERE id = 1")
    .get() as { preferences_json: string; updated_at: string } | undefined;
  if (!row) return DEFAULT_PREFERENCES;
  return {
    ...DEFAULT_PREFERENCES,
    ...(JSON.parse(row.preferences_json) as JobPreferences),
    updatedAt: row.updated_at,
  };
}

export function savePreferences(prefs: JobPreferences): JobPreferences {
  const db = getDb();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO preferences_store (id, preferences_json, updated_at)
     VALUES (1, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       preferences_json = excluded.preferences_json,
       updated_at = excluded.updated_at`
  ).run(JSON.stringify({ ...prefs, updatedAt: now }), now);
  return getPreferences();
}

function mapJobRow(row: Record<string, unknown>): JobRecord {
  return {
    id: Number(row.id),
    externalId: String(row.external_id || ""),
    title: String(row.title || ""),
    company: String(row.company || ""),
    location: String(row.location || ""),
    workMode: String(row.work_mode || ""),
    salary: String(row.salary || ""),
    url: String(row.url || ""),
    applyEmail: String(row.apply_email || ""),
    source: String(row.source || "manual"),
    description: String(row.description || ""),
    postedAt: String(row.posted_at || ""),
    fitScore: row.fit_score === null || row.fit_score === undefined ? null : Number(row.fit_score),
    tierRating: row.tier_rating === null || row.tier_rating === undefined ? null : Number(row.tier_rating),
    evaluation: row.evaluation_json ? (JSON.parse(String(row.evaluation_json)) as JobEvaluation) : null,
    status: String(row.status || "discovered") as JobStatus,
    createdAt: String(row.created_at || ""),
    updatedAt: String(row.updated_at || ""),
  };
}

export function listJobs(): JobRecord[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM jobs ORDER BY COALESCE(fit_score, -1) DESC, id DESC")
    .all() as Record<string, unknown>[];
  return rows.map(mapJobRow);
}

export function getJobById(id: number): JobRecord | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM jobs WHERE id = ?").get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? mapJobRow(row) : null;
}

export function upsertJob(job: {
  externalId: string;
  title: string;
  company: string;
  location?: string;
  workMode?: string;
  salary?: string;
  url?: string;
  applyEmail?: string;
  source?: string;
  description?: string;
  postedAt?: string;
}): { job: JobRecord; inserted: boolean } {
  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM jobs WHERE external_id = ?")
    .get(job.externalId) as Record<string, unknown> | undefined;

  if (existing) {
    return { job: mapJobRow(existing), inserted: false };
  }

  const now = new Date().toISOString();
  const info = db
    .prepare(
      `INSERT INTO jobs (external_id, title, company, location, work_mode, salary, url, apply_email, source, description, posted_at, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'discovered', ?, ?)`
    )
    .run(
      job.externalId,
      job.title,
      job.company,
      job.location || "",
      job.workMode || "",
      job.salary || "",
      job.url || "",
      job.applyEmail || "",
      job.source || "manual",
      job.description || "",
      job.postedAt || now,
      now,
      now
    );

  const created = getJobById(Number(info.lastInsertRowid))!;
  return { job: created, inserted: true };
}

export function updateJobEvaluation(id: number, evaluation: JobEvaluation): JobRecord | null {
  const db = getDb();
  const now = new Date().toISOString();
  const job = getJobById(id);
  if (!job) return null;
  const nextStatus: JobStatus =
    job.status === "discovered"
      ? evaluation.recommendation === "Skip"
        ? "skipped"
        : "evaluated"
      : job.status;

  db.prepare(
    `UPDATE jobs SET fit_score = ?, tier_rating = ?, evaluation_json = ?, status = ?, updated_at = ? WHERE id = ?`
  ).run(evaluation.matchPercent, evaluation.tierScore, JSON.stringify(evaluation), nextStatus, now, id);
  return getJobById(id);
}

export function updateJobFields(
  id: number,
  fields: Partial<{ status: JobStatus; applyEmail: string; url: string; salary: string }>
): JobRecord | null {
  const db = getDb();
  const job = getJobById(id);
  if (!job) return null;
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE jobs SET status = ?, apply_email = ?, url = ?, salary = ?, updated_at = ? WHERE id = ?`
  ).run(
    fields.status ?? job.status,
    fields.applyEmail ?? job.applyEmail,
    fields.url ?? job.url,
    fields.salary ?? job.salary,
    now,
    id
  );
  return getJobById(id);
}

export function deleteJob(id: number): boolean {
  const db = getDb();
  const res = db.prepare("DELETE FROM jobs WHERE id = ?").run(id);
  return Number(res.changes) > 0;
}

function mapApplicationRow(row: Record<string, unknown>): ApplicationRecord {
  return {
    id: Number(row.id),
    jobId: Number(row.job_id),
    tailoredResume: row.tailored_resume_json
      ? JSON.parse(String(row.tailored_resume_json))
      : null,
    atsReport: row.ats_report_json ? JSON.parse(String(row.ats_report_json)) : null,
    reviewerCritique: row.reviewer_critique_json
      ? JSON.parse(String(row.reviewer_critique_json))
      : null,
    coverLetter: String(row.cover_letter || ""),
    applicationEmailSubject: String(row.application_email_subject || ""),
    applicationEmailBody: String(row.application_email_body || ""),
    applyGuide: row.apply_guide_json ? JSON.parse(String(row.apply_guide_json)) : null,
    chatHistory: row.chat_history_json ? JSON.parse(String(row.chat_history_json)) : [],
    templateId: (String(row.template_id || "classic-ats") as ApplicationRecord["templateId"]),
    appliedAt: row.applied_at ? String(row.applied_at) : null,
    notes: String(row.notes || ""),
    updatedAt: String(row.updated_at || ""),
  };
}

export function getApplicationByJobId(jobId: number): ApplicationRecord | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM applications WHERE job_id = ?").get(jobId) as
    | Record<string, unknown>
    | undefined;
  return row ? mapApplicationRow(row) : null;
}

export function listApplications(): ApplicationRecord[] {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM applications ORDER BY updated_at DESC").all() as Record<
    string,
    unknown
  >[];
  return rows.map(mapApplicationRow);
}

export function upsertApplication(
  jobId: number,
  data: Partial<Omit<ApplicationRecord, "id" | "jobId" | "updatedAt">>
): ApplicationRecord {
  const db = getDb();
  const existing = getApplicationByJobId(jobId);
  const now = new Date().toISOString();

  const merged = {
    tailoredResume:
      data.tailoredResume !== undefined ? data.tailoredResume : existing?.tailoredResume ?? null,
    atsReport: data.atsReport !== undefined ? data.atsReport : existing?.atsReport ?? null,
    reviewerCritique:
      data.reviewerCritique !== undefined
        ? data.reviewerCritique
        : existing?.reviewerCritique ?? null,
    coverLetter: data.coverLetter !== undefined ? data.coverLetter : existing?.coverLetter ?? "",
    applicationEmailSubject:
      data.applicationEmailSubject !== undefined
        ? data.applicationEmailSubject
        : existing?.applicationEmailSubject ?? "",
    applicationEmailBody:
      data.applicationEmailBody !== undefined
        ? data.applicationEmailBody
        : existing?.applicationEmailBody ?? "",
    applyGuide: data.applyGuide !== undefined ? data.applyGuide : existing?.applyGuide ?? null,
    chatHistory: data.chatHistory !== undefined ? data.chatHistory : existing?.chatHistory ?? [],
    templateId:
      data.templateId !== undefined ? data.templateId : existing?.templateId ?? "classic-ats",
    appliedAt: data.appliedAt !== undefined ? data.appliedAt : existing?.appliedAt ?? null,
    notes: data.notes !== undefined ? data.notes : existing?.notes ?? "",
  };

  db.prepare(
    `INSERT INTO applications (
      job_id, tailored_resume_json, ats_report_json, reviewer_critique_json,
      cover_letter, application_email_subject, application_email_body,
      apply_guide_json, chat_history_json, template_id, applied_at, notes, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(job_id) DO UPDATE SET
      tailored_resume_json = excluded.tailored_resume_json,
      ats_report_json = excluded.ats_report_json,
      reviewer_critique_json = excluded.reviewer_critique_json,
      cover_letter = excluded.cover_letter,
      application_email_subject = excluded.application_email_subject,
      application_email_body = excluded.application_email_body,
      apply_guide_json = excluded.apply_guide_json,
      chat_history_json = excluded.chat_history_json,
      template_id = excluded.template_id,
      applied_at = excluded.applied_at,
      notes = excluded.notes,
      updated_at = excluded.updated_at`
  ).run(
    jobId,
    merged.tailoredResume ? JSON.stringify(merged.tailoredResume) : null,
    merged.atsReport ? JSON.stringify(merged.atsReport) : null,
    merged.reviewerCritique ? JSON.stringify(merged.reviewerCritique) : null,
    merged.coverLetter,
    merged.applicationEmailSubject,
    merged.applicationEmailBody,
    merged.applyGuide ? JSON.stringify(merged.applyGuide) : null,
    JSON.stringify(merged.chatHistory),
    merged.templateId,
    merged.appliedAt,
    merged.notes,
    now
  );

  return getApplicationByJobId(jobId)!;
}

export function listEmails(): EmailLogRecord[] {
  const db = getDb();
  const rows = db.prepare("SELECT * FROM emails ORDER BY id DESC").all() as Record<
    string,
    unknown
  >[];
  return rows.map((row) => ({
    id: Number(row.id),
    jobId: row.job_id === null || row.job_id === undefined ? null : Number(row.job_id),
    direction: String(row.direction || "inbound") as "inbound" | "outbound",
    fromEmail: String(row.from_email || ""),
    toEmail: String(row.to_email || ""),
    subject: String(row.subject || ""),
    body: String(row.body || ""),
    classification: String(row.classification || ""),
    suggestedStatus: String(row.suggested_status || ""),
    nextSteps: row.next_steps_json ? JSON.parse(String(row.next_steps_json)) : [],
    draftedReply: String(row.drafted_reply || ""),
    createdAt: String(row.created_at || ""),
  }));
}

export function createEmailLog(entry: Omit<EmailLogRecord, "id" | "createdAt">): EmailLogRecord {
  const db = getDb();
  const now = new Date().toISOString();
  const res = db
    .prepare(
      `INSERT INTO emails (job_id, direction, from_email, to_email, subject, body, classification, suggested_status, next_steps_json, drafted_reply, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      entry.jobId,
      entry.direction,
      entry.fromEmail,
      entry.toEmail,
      entry.subject,
      entry.body,
      entry.classification,
      entry.suggestedStatus,
      JSON.stringify(entry.nextSteps || []),
      entry.draftedReply,
      now
    );

  return {
    ...entry,
    id: Number(res.lastInsertRowid),
    createdAt: now,
  };
}

export function logTokenUsage(entry: Omit<TokenUsageRecord, "id" | "createdAt">): void {
  const db = getDb();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO token_usage (action, provider, model, prompt_tokens, completion_tokens, total_tokens, estimated_cost_usd, is_free_local, duration_ms, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    entry.action,
    entry.provider,
    entry.model,
    entry.promptTokens,
    entry.completionTokens,
    entry.totalTokens,
    entry.estimatedCostUsd,
    entry.isFreeLocal ? 1 : 0,
    entry.durationMs,
    now
  );
}

export function getTokenUsageSummary(): TokenUsageSummary {
  const db = getDb();
  const todayPrefix = new Date().toISOString().slice(0, 10);

  const totals = db
    .prepare(
      "SELECT COUNT(*) as calls, COALESCE(SUM(total_tokens), 0) as tokens, COALESCE(SUM(estimated_cost_usd), 0) as cost FROM token_usage"
    )
    .get() as { calls: number; tokens: number; cost: number };

  const today = db
    .prepare(
      "SELECT COALESCE(SUM(total_tokens), 0) as tokens, COALESCE(SUM(estimated_cost_usd), 0) as cost FROM token_usage WHERE created_at LIKE ?"
    )
    .get(`${todayPrefix}%`) as { tokens: number; cost: number };

  const rows = db
    .prepare("SELECT * FROM token_usage ORDER BY id DESC LIMIT 12")
    .all() as Record<string, unknown>[];

  return {
    totalCalls: Number(totals?.calls || 0),
    totalTokens: Number(totals?.tokens || 0),
    todayTokens: Number(today?.tokens || 0),
    totalCostUsd: Number(Number(totals?.cost || 0).toFixed(5)),
    todayCostUsd: Number(Number(today?.cost || 0).toFixed(5)),
    recentLogs: rows.map((r) => ({
      id: Number(r.id),
      action: String(r.action),
      provider: String(r.provider),
      model: String(r.model),
      promptTokens: Number(r.prompt_tokens),
      completionTokens: Number(r.completion_tokens),
      totalTokens: Number(r.total_tokens),
      estimatedCostUsd: Number(r.estimated_cost_usd),
      isFreeLocal: Number(r.is_free_local) === 1,
      durationMs: Number(r.duration_ms),
      createdAt: String(r.created_at),
    })),
  };
}
