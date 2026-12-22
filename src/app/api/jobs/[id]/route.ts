import { NextResponse } from "next/server";
import {
  deleteJob,
  getApplicationByJobId,
  getJobById,
  updateJobFields,
  upsertApplication,
} from "@/lib/db";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const jobId = Number(id);
  const job = getJobById(jobId);
  if (!job) {
    return NextResponse.json({ error: "Job not found" }, { status: 404 });
  }
  const application = getApplicationByJobId(jobId);
  return NextResponse.json({ job, application });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const jobId = Number(id);
    const body = await request.json();

    const updated = updateJobFields(jobId, {
      status: body.status,
      applyEmail: body.applyEmail,
      url: body.url,
      salary: body.salary,
    });
    if (!updated) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    if (
      body.templateId ||
      body.notes !== undefined ||
      body.status === "applied" ||
      body.coverLetter !== undefined
    ) {
      upsertApplication(jobId, {
        templateId: body.templateId,
        notes: body.notes,
        coverLetter: body.coverLetter,
        appliedAt: body.status === "applied" ? new Date().toISOString() : undefined,
      });
    }

    return NextResponse.json({
      job: updated,
      application: getApplicationByJobId(jobId),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update job" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const ok = deleteJob(Number(id));
  return NextResponse.json({ ok });
}
