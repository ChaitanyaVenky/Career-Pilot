import { NextResponse } from "next/server";
import { upsertJob } from "@/lib/db";
import { fetchJobPageText } from "@/lib/job-discovery";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    let title = String(body.title || "").trim();
    const company = String(body.company || "").trim() || "Unknown Company";
    const location = String(body.location || "").trim();
    const workMode = String(body.workMode || "").trim();
    const salary = String(body.salary || "").trim();
    const url = String(body.url || "").trim();
    let applyEmail = String(body.applyEmail || "").trim();
    let description = String(body.description || "").trim();

    if (!description && url) {
      const fetched = await fetchJobPageText(url);
      description = fetched.text;
      if (!title && fetched.title) title = fetched.title;
      if (!applyEmail && fetched.applyEmail) applyEmail = fetched.applyEmail;
    }

    if (!title) title = "Untitled Role";
    if (!description) {
      return NextResponse.json(
        { error: "Please provide a job description or a fetchable job posting URL." },
        { status: 400 }
      );
    }

    const externalId = url
      ? `manual-url:${url}`
      : `manual:${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const { job, inserted } = upsertJob({
      externalId,
      title,
      company,
      location: location || "Not specified",
      workMode: workMode || (/remote/i.test(description) ? "Remote" : "Unspecified"),
      salary,
      url,
      applyEmail,
      source: "manual",
      description,
    });

    return NextResponse.json({ job, inserted });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to add job" },
      { status: 500 }
    );
  }
}
