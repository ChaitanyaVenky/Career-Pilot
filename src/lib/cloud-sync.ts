"use client";

import { doc, getDoc, setDoc } from "firebase/firestore";
import { getFirebaseDb, type User } from "./firebase";
import type {
  ApplicationRecord,
  EmailLogRecord,
  JobPreferences,
  JobRecord,
  ResumeEvaluation,
  UserProfile,
} from "./types";

export interface CareerPilotCloudSnapshot {
  profile: UserProfile | null;
  evaluation: ResumeEvaluation | null;
  preferences: JobPreferences | null;
  jobs: JobRecord[];
  applications: ApplicationRecord[];
  emails: EmailLogRecord[];
  updatedAt?: number;
}

const MAX_PROFILE_JSON = 240_000;
const MAX_EVAL_JSON = 48_000;
const MAX_PREFS_JSON = 24_000;
const MAX_STATE_JSON = 880_000;

function safeStringify(value: unknown, maxLen: number): string {
  const raw = JSON.stringify(value ?? null);
  return raw.length <= maxLen ? raw : raw.slice(0, maxLen);
}

export async function saveCloudSnapshot(
  user: User,
  snapshot: CareerPilotCloudSnapshot
): Promise<{ ok: boolean; savedAt: number }> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase Firestore is not configured.");

  const now = Date.now();
  const rootRef = doc(db, "careerpilot_users", user.uid);

  const profilePayload = snapshot.profile
    ? { ...snapshot.profile, rawResumeText: (snapshot.profile.rawResumeText || "").slice(0, 40_000) }
    : null;

  const rootPayload: Record<string, unknown> = {
    email: user.email || null,
    displayName: user.displayName || null,
    photoURL: user.photoURL || null,
    updatedAt: now,
  };
  if (profilePayload) {
    rootPayload.profileJson = safeStringify(profilePayload, MAX_PROFILE_JSON);
  }
  if (snapshot.evaluation) {
    rootPayload.evaluationJson = safeStringify(snapshot.evaluation, MAX_EVAL_JSON);
  }
  if (snapshot.preferences) {
    rootPayload.preferencesJson = safeStringify(snapshot.preferences, MAX_PREFS_JSON);
  }

  await setDoc(rootRef, rootPayload, { merge: true });

  // Save jobs/applications/emails as compact bounded snapshot docs (only 3 writes total — Spark plan friendly!)
  await Promise.all([
    setDoc(doc(db, "careerpilot_users", user.uid, "state", "jobs"), {
      json: safeStringify(snapshot.jobs.slice(0, 200), MAX_STATE_JSON),
      count: snapshot.jobs.length,
      updatedAt: now,
    }),
    setDoc(doc(db, "careerpilot_users", user.uid, "state", "applications"), {
      json: safeStringify(snapshot.applications.slice(0, 100), MAX_STATE_JSON),
      count: snapshot.applications.length,
      updatedAt: now,
    }),
    setDoc(doc(db, "careerpilot_users", user.uid, "state", "emails"), {
      json: safeStringify(snapshot.emails.slice(0, 200), MAX_STATE_JSON),
      count: snapshot.emails.length,
      updatedAt: now,
    }),
  ]);

  return { ok: true, savedAt: now };
}

export async function loadCloudSnapshot(
  user: User
): Promise<CareerPilotCloudSnapshot | null> {
  const db = getFirebaseDb();
  if (!db) return null;

  const [rootSnap, jobsSnap, appsSnap, emailsSnap] = await Promise.all([
    getDoc(doc(db, "careerpilot_users", user.uid)),
    getDoc(doc(db, "careerpilot_users", user.uid, "state", "jobs")),
    getDoc(doc(db, "careerpilot_users", user.uid, "state", "applications")),
    getDoc(doc(db, "careerpilot_users", user.uid, "state", "emails")),
  ]);

  if (!rootSnap.exists() && !jobsSnap.exists() && !appsSnap.exists() && !emailsSnap.exists()) {
    return null;
  }

  const root = rootSnap.data() || {};
  const parseJson = <T,>(raw: unknown, fallback: T): T => {
    if (typeof raw !== "string" || !raw) return fallback;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  };

  return {
    profile: parseJson<UserProfile | null>(root.profileJson, null),
    evaluation: parseJson<ResumeEvaluation | null>(root.evaluationJson, null),
    preferences: parseJson<JobPreferences | null>(root.preferencesJson, null),
    jobs: parseJson<JobRecord[]>(jobsSnap.data()?.json, []),
    applications: parseJson<ApplicationRecord[]>(appsSnap.data()?.json, []),
    emails: parseJson<EmailLogRecord[]>(emailsSnap.data()?.json, []),
    updatedAt: typeof root.updatedAt === "number" ? root.updatedAt : undefined,
  };
}
