import { NextResponse } from "next/server";
import { listEmails } from "@/lib/db";

export async function GET() {
  try {
    return NextResponse.json({ emails: listEmails() });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load emails" },
      { status: 500 }
    );
  }
}
