import { NextResponse } from "next/server";
import { getPreferences, savePreferences } from "@/lib/db";

export async function GET() {
  try {
    return NextResponse.json({ preferences: getPreferences() });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load preferences" },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const updated = savePreferences(body.preferences ?? body);
    return NextResponse.json({ preferences: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save preferences" },
      { status: 500 }
    );
  }
}
