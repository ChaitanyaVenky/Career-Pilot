import { NextResponse } from "next/server";
import {
  createEmailLog,
  getSettings,
  updateJobFields,
  upsertApplication,
} from "@/lib/db";
import { sendApplicationEmail } from "@/lib/mailer";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const jobId = body.jobId ? Number(body.jobId) : null;
    const to = String(body.to || "").trim();
    const subject = String(body.subject || "").trim();
    const emailBody = String(body.body || "").trim();

    if (!to || !subject || !emailBody) {
      return NextResponse.json(
        { error: "Recipient email (to), subject, and body are required." },
        { status: 400 }
      );
    }

    const { messageId } = await sendApplicationEmail({ to, subject, body: emailBody });
    const settings = getSettings();

    const log = createEmailLog({
      jobId,
      direction: "outbound",
      fromEmail: settings.smtpFrom || settings.smtpUser || "",
      toEmail: to,
      subject,
      body: emailBody,
      classification: "Sent Application Email",
      suggestedStatus: "applied",
      nextSteps: ["Wait 5-7 business days and send a polite follow-up if no reply."],
      draftedReply: "",
    });

    let updatedJob = null;
    if (jobId) {
      updatedJob = updateJobFields(jobId, { status: "applied", applyEmail: to });
      upsertApplication(jobId, { appliedAt: new Date().toISOString() });
    }

    return NextResponse.json({ ok: true, messageId, email: log, job: updatedJob });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to send email" },
      { status: 400 }
    );
  }
}
