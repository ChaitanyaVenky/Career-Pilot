import { NextResponse } from "next/server";
import { callAI } from "@/lib/ai";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const reply = await callAI({
      action: "test_ai",
      system: "You are a connectivity test. Reply with exactly: OK",
      prompt: "Say OK",
      temperature: 0,
      settingsOverride: body,
    });
    return NextResponse.json({ ok: true, reply });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "AI connection failed" },
      { status: 400 }
    );
  }
}
