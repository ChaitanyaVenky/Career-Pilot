import { NextResponse } from "next/server";
import { getPreferences, getProfileState, upsertJob } from "@/lib/db";
import { searchAllSources } from "@/lib/job-discovery";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const prefs = getPreferences();
    const { profile } = getProfileState();

    // Auto-derive best search query from preferences or parsed resume headline/skills
    const derivedQuery =
      prefs.targetRoles[0] ||
      profile.headline ||
      profile.experience[0]?.role ||
      profile.skills.slice(0, 2).join(" ") ||
      "software engineer";

    const query =
      (typeof body.query === "string" && body.query.trim()) || derivedQuery;
    const location =
      typeof body.location === "string" && body.location.trim()
        ? body.location.trim()
        : prefs.locations[0] || "";
    const sources: string[] =
      Array.isArray(body.sources) && body.sources.length > 0
        ? body.sources
        : ["remotive", "arbeitnow", "himalayas", "ats"];
    const limitPerSource = Number(body.limitPerSource || 8);

    const { jobs: discovered, sourceCounts, errors } = await searchAllSources({
      query,
      location,
      sources,
      limitPerSource,
    });

    // Rank discovered jobs by quick skill overlap with user's resume before saving
    const userSkills = new Set(profile.skills.map((s) => s.toLowerCase()));
    const ranked = [...discovered].sort((a, b) => {
      const scoreText = (text: string) => {
        const lower = text.toLowerCase();
        let hits = 0;
        for (const sk of userSkills) {
          if (sk.length >= 2 && lower.includes(sk)) hits++;
        }
        return hits;
      };
      return (
        scoreText(`${b.title} ${b.description}`) -
        scoreText(`${a.title} ${a.description}`)
      );
    });

    let insertedCount = 0;
    const savedJobs = ranked.map((d) => {
      const res = upsertJob(d);
      if (res.inserted) insertedCount++;
      return res.job;
    });

    return NextResponse.json({
      query,
      totalFound: discovered.length,
      insertedCount,
      sourceCounts,
      errors,
      jobs: savedJobs,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Job search failed" },
      { status: 500 }
    );
  }
}
