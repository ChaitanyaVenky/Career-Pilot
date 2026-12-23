import { NextResponse } from "next/server";
import {
  createEmailLog,
  getDb,
  savePreferences,
  saveProfile,
  upsertApplication,
  upsertJob,
} from "@/lib/db";
import type {
  ApplicationRecord,
  EmailLogRecord,
  JobPreferences,
  JobRecord,
  ResumeEvaluation,
  UserProfile,
} from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      profile?: UserProfile | null;
      evaluation?: ResumeEvaluation | null;
      preferences?: JobPreferences | null;
      jobs?: JobRecord[];
      applications?: ApplicationRecord[];
      emails?: EmailLogRecord[];
    };

    if (body.profile) {
      saveProfile(body.profile, body.evaluation ?? undefined);
    }
    if (body.preferences) {
      savePreferences(body.preferences);
    }

    const db = getDb();
    let jobsRestored = 0;
    const jobIdMap = new Map<number, number>();

    if (Array.isArray(body.jobs)) {
      for (const j of body.jobs) {
        const externalId = j.externalId || `cloud:${j.company}:${j.title}:${j.id}`;
        const { job: saved } = upsertJob({
          externalId,
          title: j.title,
          company: j.company,
          location: j.location,
          workMode: j.workMode,
          salary: j.salary,
          url: j.url,
          applyEmail: j.applyEmail,
          source: j.source,
          description: j.description,
          postedAt: j.postedAt,
        });
        jobIdMap.set(j.id, saved.id);
        db.prepare(
          `UPDATE jobs SET fit_score = ?, tier_rating = ?, evaluation_json = ?, status = ? WHERE id = ?`
        ).run(
          j.fitScore,
          j.tierRating,
          j.evaluation ? JSON.stringify(j.evaluation) : null,
          j.status || "discovered",
          saved.id
        );
        jobsRestored++;
      }
    }

    let appsRestored = 0;
    if (Array.isArray(body.applications)) {
      for (const a of body.applications) {
        const mappedJobId = jobIdMap.get(a.jobId);
        if (!mappedJobId) continue;
        upsertApplication(mappedJobId, {
          tailoredResume: a.tailoredResume,
          atsReport: a.atsReport,
          reviewerCritique: a.reviewerCritique,
          coverLetter: a.coverLetter,
          applicationEmailSubject: a.applicationEmailSubject,
          applicationEmailBody: a.applicationEmailBody,
          applyGuide: a.applyGuide,
          chatHistory: a.chatHistory,
          templateId: a.templateId,
          appliedAt: a.appliedAt,
          notes: a.notes,
        });
        appsRestored++;
      }
    }

    let emailsRestored = 0;
    if (Array.isArray(body.emails) && body.emails.length > 0) {
      const existingCount = Number(
        (db.prepare("SELECT COUNT(*) as c FROM emails").get() as { c: number })?.c || 0
      );
      if (existingCount === 0) {
        for (const em of body.emails) {
          createEmailLog({
            jobId: em.jobId ? jobIdMap.get(em.jobId) ?? null : null,
            direction: em.direction,
            fromEmail: em.fromEmail,
            toEmail: em.toEmail,
            subject: em.subject,
            body: em.body,
            classification: em.classification,
            suggestedStatus: em.suggestedStatus,
            nextSteps: em.nextSteps || [],
            draftedReply: em.draftedReply || "",
          });
          emailsRestored++;
        }
      }
    }

    return NextResponse.json({
      ok: true,
      jobsRestored,
      appsRestored,
      emailsRestored,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to restore cloud snapshot" },
      { status: 500 }
    );
  }
}
