import { NextResponse } from "next/server";
import { listApplications, listJobs } from "@/lib/db";

export async function GET() {
  try {
    const jobs = listJobs();
    const applications = listApplications();
    return NextResponse.json({ jobs, applications });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load jobs" },
      { status: 500 }
    );
  }
}
