import { NextResponse } from "next/server";
import { listOllamaModels } from "@/lib/ai";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const url = searchParams.get("url") || undefined;
    const models = await listOllamaModels(url);
    return NextResponse.json({ models });
  } catch (err) {
    return NextResponse.json(
      {
        models: [],
        error: err instanceof Error ? err.message : "Ollama not reachable",
      },
      { status: 200 }
    );
  }
}
