import { getSettings } from "./db";

export interface DiscoveredJob {
  externalId: string;
  title: string;
  company: string;
  location: string;
  workMode: string;
  salary: string;
  url: string;
  applyEmail: string;
  source: string;
  description: string;
  postedAt: string;
}

export interface SearchJobsParams {
  query: string;
  location?: string;
  sources: string[]; // 'remotive' | 'arbeitnow' | 'himalayas' | 'ats' | 'jsearch' | 'adzuna'
  limitPerSource?: number;
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6])>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function matchesQuery(title: string, companyOrSlug: string, desc: string, terms: string[]): boolean {
  if (terms.length === 0) return true;
  const titleLower = title.toLowerCase();
  const fullLower = `${title} ${companyOrSlug} ${desc}`.toLowerCase();
  // Require at least one query term in the job TITLE, or ALL terms across the posting.
  const hasTitleMatch = terms.some((t) => titleLower.includes(t));
  if (hasTitleMatch) return true;
  return terms.every((t) => fullLower.includes(t));
}

function extractEmail(text: string): string {
  const match = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  return match ? match[0] : "";
}

async function searchRemotive(query: string, limit: number): Promise<DiscoveredJob[]> {
  const url = `https://remotive.com/api/remote-jobs?search=${encodeURIComponent(query)}&limit=${limit}`;
  const res = await fetch(url, { headers: { "User-Agent": "CareerPilot/1.0" } });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    jobs?: {
      id: number;
      title: string;
      company_name: string;
      candidate_required_location: string;
      salary: string;
      url: string;
      description: string;
      publication_date: string;
    }[];
  };
  return (data.jobs || []).slice(0, limit).map((j) => {
    const desc = stripHtml(j.description || "");
    return {
      externalId: `remotive:${j.id}`,
      title: j.title,
      company: j.company_name,
      location: j.candidate_required_location || "Remote",
      workMode: "Remote",
      salary: j.salary || "",
      url: j.url,
      applyEmail: extractEmail(desc),
      source: "remotive",
      description: desc,
      postedAt: j.publication_date || new Date().toISOString(),
    };
  });
}

async function searchArbeitnow(query: string, limit: number): Promise<DiscoveredJob[]> {
  const res = await fetch("https://www.arbeitnow.com/api/job-board-api", {
    headers: { "User-Agent": "CareerPilot/1.0" },
  });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    data?: {
      slug: string;
      company_name: string;
      title: string;
      description: string;
      remote: boolean;
      url: string;
      location: string;
      created_at: number;
    }[];
  };
  const terms = query
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length > 1);

  const filtered = (data.data || []).filter((j) =>
    matchesQuery(j.title, j.company_name, j.description || "", terms)
  );

  return filtered.slice(0, limit).map((j) => {
    const desc = stripHtml(j.description || "");
    return {
      externalId: `arbeitnow:${j.slug}`,
      title: j.title,
      company: j.company_name,
      location: j.location || (j.remote ? "Remote" : ""),
      workMode: j.remote ? "Remote" : "Onsite/Hybrid",
      salary: "",
      url: j.url,
      applyEmail: extractEmail(desc),
      source: "arbeitnow",
      description: desc,
      postedAt: j.created_at
        ? new Date(j.created_at * 1000).toISOString()
        : new Date().toISOString(),
    };
  });
}

async function searchHimalayas(query: string, limit: number): Promise<DiscoveredJob[]> {
  const url = `https://himalayas.app/jobs/api?limit=30`;
  const res = await fetch(url, { headers: { "User-Agent": "CareerPilot/1.0" } });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    jobs?: {
      guid?: string;
      title: string;
      companyName: string;
      locationRestrictions?: string[];
      minSalary?: number;
      maxSalary?: number;
      currency?: string;
      applicationLink?: string;
      description?: string;
      pubDate?: number;
    }[];
  };
  const terms = query
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length > 1);

  const filtered = (data.jobs || []).filter((j) =>
    matchesQuery(j.title, j.companyName, j.description || "", terms)
  );

  return filtered.slice(0, limit).map((j, idx) => {
    const desc = stripHtml(j.description || "");
    const salary =
      j.minSalary || j.maxSalary
        ? `${j.currency || "USD"} ${j.minSalary || ""}${j.maxSalary ? ` - ${j.maxSalary}` : ""}`.trim()
        : "";
    return {
      externalId: `himalayas:${j.guid || `${j.companyName}-${j.title}-${idx}`}`,
      title: j.title,
      company: j.companyName,
      location: j.locationRestrictions?.join(", ") || "Remote Worldwide",
      workMode: "Remote",
      salary,
      url: j.applicationLink || "",
      applyEmail: extractEmail(desc),
      source: "himalayas",
      description: desc,
      postedAt: j.pubDate ? new Date(j.pubDate * 1000).toISOString() : new Date().toISOString(),
    };
  });
}

// Public ATS boards (Greenhouse, Lever, Ashby) — inspired by career-ops scan.mjs!
async function searchPublicAtsBoards(query: string, limit: number): Promise<DiscoveredJob[]> {
  const settings = getSettings();
  const entries = (settings.atsCompanyBoards || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const terms = query
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length > 1);

  const results: DiscoveredJob[] = [];

  await Promise.allSettled(
    entries.map(async (entry) => {
      const [ats, slug] = entry.split(":").map((s) => s.trim().toLowerCase());
      if (!ats || !slug) return;

      if (ats === "greenhouse") {
        const res = await fetch(
          `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(slug)}/jobs?content=true`
        );
        if (!res.ok) return;
        const data = (await res.json()) as {
          jobs?: {
            id: number;
            title: string;
            absolute_url: string;
            location?: { name?: string };
            content?: string;
            updated_at?: string;
          }[];
        };
        for (const j of data.jobs || []) {
          const desc = stripHtml(j.content || "");
          if (matchesQuery(j.title, slug, desc, terms)) {
            results.push({
              externalId: `greenhouse:${slug}:${j.id}`,
              title: j.title,
              company: slug.charAt(0).toUpperCase() + slug.slice(1),
              location: j.location?.name || "",
              workMode: /remote/i.test(j.location?.name || "") ? "Remote" : "Hybrid/Onsite",
              salary: "",
              url: j.absolute_url,
              applyEmail: extractEmail(desc),
              source: `greenhouse:${slug}`,
              description: desc,
              postedAt: j.updated_at || new Date().toISOString(),
            });
          }
        }
      } else if (ats === "lever") {
        const res = await fetch(
          `https://api.lever.co/v0/postings/${encodeURIComponent(slug)}?mode=json`
        );
        if (!res.ok) return;
        const list = (await res.json()) as {
          id: string;
          text: string;
          hostedUrl: string;
          categories?: { location?: string };
          descriptionPlain?: string;
          createdAt?: number;
        }[];
        for (const j of list || []) {
          const desc = j.descriptionPlain || "";
          if (matchesQuery(j.text, slug, desc, terms)) {
            results.push({
              externalId: `lever:${slug}:${j.id}`,
              title: j.text,
              company: slug.charAt(0).toUpperCase() + slug.slice(1),
              location: j.categories?.location || "",
              workMode: /remote/i.test(j.categories?.location || "") ? "Remote" : "Hybrid/Onsite",
              salary: "",
              url: j.hostedUrl,
              applyEmail: extractEmail(desc),
              source: `lever:${slug}`,
              description: desc,
              postedAt: j.createdAt
                ? new Date(j.createdAt).toISOString()
                : new Date().toISOString(),
            });
          }
        }
      } else if (ats === "ashby") {
        const res = await fetch(
          `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(slug)}`
        );
        if (!res.ok) return;
        const data = (await res.json()) as {
          jobs?: {
            id: string;
            title: string;
            location?: string;
            isRemote?: boolean;
            jobUrl?: string;
            descriptionPlain?: string;
            publishedAt?: string;
          }[];
        };
        for (const j of data.jobs || []) {
          const desc = j.descriptionPlain || "";
          if (matchesQuery(j.title, slug, desc, terms)) {
            results.push({
              externalId: `ashby:${slug}:${j.id}`,
              title: j.title,
              company: slug.charAt(0).toUpperCase() + slug.slice(1),
              location: j.location || (j.isRemote ? "Remote" : ""),
              workMode: j.isRemote ? "Remote" : "Hybrid/Onsite",
              salary: "",
              url: j.jobUrl || "",
              applyEmail: extractEmail(desc),
              source: `ashby:${slug}`,
              description: desc,
              postedAt: j.publishedAt || new Date().toISOString(),
            });
          }
        }
      }
    })
  );

  return results.slice(0, limit * 2);
}

async function searchJSearch(
  query: string,
  location: string | undefined,
  limit: number
): Promise<DiscoveredJob[]> {
  const settings = getSettings();
  if (!settings.jsearchApiKey) return [];
  const fullQuery = location ? `${query} in ${location}` : query;
  const isOpenWebNinja = settings.jsearchHost === "openwebninja";
  const url = isOpenWebNinja
    ? `https://api.openwebninja.com/jsearch/search?query=${encodeURIComponent(fullQuery)}&num_pages=1`
    : `https://jsearch.p.rapidapi.com/search?query=${encodeURIComponent(fullQuery)}&num_pages=1`;

  const headers: Record<string, string> = isOpenWebNinja
    ? { "x-api-key": settings.jsearchApiKey }
    : {
        "x-rapidapi-key": settings.jsearchApiKey,
        "x-rapidapi-host": "jsearch.p.rapidapi.com",
      };

  const res = await fetch(url, { headers });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    data?: {
      job_id: string;
      job_title: string;
      employer_name: string;
      job_city?: string;
      job_country?: string;
      job_is_remote?: boolean;
      job_apply_link?: string;
      job_description?: string;
      job_posted_at_datetime_utc?: string;
      job_min_salary?: number;
      job_max_salary?: number;
      job_salary_currency?: string;
    }[];
  };

  return (data.data || []).slice(0, limit).map((j) => {
    const desc = j.job_description || "";
    const salary =
      j.job_min_salary || j.job_max_salary
        ? `${j.job_salary_currency || "USD"} ${j.job_min_salary || ""}-${j.job_max_salary || ""}`
        : "";
    return {
      externalId: `jsearch:${j.job_id}`,
      title: j.job_title,
      company: j.employer_name,
      location: [j.job_city, j.job_country].filter(Boolean).join(", ") || "Remote",
      workMode: j.job_is_remote ? "Remote" : "Onsite/Hybrid",
      salary,
      url: j.job_apply_link || "",
      applyEmail: extractEmail(desc),
      source: "jsearch",
      description: desc,
      postedAt: j.job_posted_at_datetime_utc || new Date().toISOString(),
    };
  });
}

async function searchAdzuna(
  query: string,
  location: string | undefined,
  limit: number
): Promise<DiscoveredJob[]> {
  const settings = getSettings();
  if (!settings.adzunaAppId || !settings.adzunaAppKey) return [];
  const country = settings.adzunaCountry || "us";
  const url = `https://api.adzuna.com/v1/api/jobs/${encodeURIComponent(
    country
  )}/search/1?app_id=${encodeURIComponent(settings.adzunaAppId)}&app_key=${encodeURIComponent(
    settings.adzunaAppKey
  )}&what=${encodeURIComponent(query)}${
    location ? `&where=${encodeURIComponent(location)}` : ""
  }&results_per_page=${limit}`;

  const res = await fetch(url);
  if (!res.ok) return [];
  const data = (await res.json()) as {
    results?: {
      id: string;
      title: string;
      company?: { display_name?: string };
      location?: { display_name?: string };
      salary_min?: number;
      salary_max?: number;
      redirect_url?: string;
      description?: string;
      created?: string;
    }[];
  };

  return (data.results || []).slice(0, limit).map((j) => {
    const desc = j.description || "";
    const salary =
      j.salary_min || j.salary_max ? `${j.salary_min || ""}-${j.salary_max || ""}` : "";
    return {
      externalId: `adzuna:${j.id}`,
      title: j.title,
      company: j.company?.display_name || "Unknown Company",
      location: j.location?.display_name || "",
      workMode: /remote/i.test(`${j.title} ${desc}`) ? "Remote" : "Onsite/Hybrid",
      salary,
      url: j.redirect_url || "",
      applyEmail: extractEmail(desc),
      source: "adzuna",
      description: desc,
      postedAt: j.created || new Date().toISOString(),
    };
  });
}

const SEARCH_CACHE = new Map<
  string,
  { expiresAt: number; data: { jobs: DiscoveredJob[]; sourceCounts: Record<string, number>; errors: string[] } }
>();
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes — protects rate limits for 10+ concurrent users

export async function searchAllSources(params: SearchJobsParams): Promise<{
  jobs: DiscoveredJob[];
  sourceCounts: Record<string, number>;
  errors: string[];
  cached?: boolean;
}> {
  const cacheKey = JSON.stringify({
    q: params.query.trim().toLowerCase(),
    l: (params.location || "").trim().toLowerCase(),
    s: [...params.sources].sort(),
    n: params.limitPerSource ?? 10,
  });
  const hit = SEARCH_CACHE.get(cacheKey);
  if (hit && hit.expiresAt > Date.now()) {
    return { ...hit.data, cached: true };
  }

  const limit = params.limitPerSource ?? 10;
  const jobs: DiscoveredJob[] = [];
  const sourceCounts: Record<string, number> = {};
  const errors: string[] = [];

  const tasks: { name: string; fn: () => Promise<DiscoveredJob[]> }[] = [];
  if (params.sources.includes("remotive")) {
    tasks.push({ name: "remotive", fn: () => searchRemotive(params.query, limit) });
  }
  if (params.sources.includes("arbeitnow")) {
    tasks.push({ name: "arbeitnow", fn: () => searchArbeitnow(params.query, limit) });
  }
  if (params.sources.includes("himalayas")) {
    tasks.push({ name: "himalayas", fn: () => searchHimalayas(params.query, limit) });
  }
  if (params.sources.includes("ats")) {
    tasks.push({ name: "ats", fn: () => searchPublicAtsBoards(params.query, limit) });
  }
  if (params.sources.includes("jsearch")) {
    tasks.push({ name: "jsearch", fn: () => searchJSearch(params.query, params.location, limit) });
  }
  if (params.sources.includes("adzuna")) {
    tasks.push({ name: "adzuna", fn: () => searchAdzuna(params.query, params.location, limit) });
  }

  const settled = await Promise.allSettled(tasks.map((t) => t.fn()));
  settled.forEach((result, i) => {
    const name = tasks[i].name;
    if (result.status === "fulfilled") {
      sourceCounts[name] = result.value.length;
      jobs.push(...result.value);
    } else {
      sourceCounts[name] = 0;
      errors.push(`${name}: ${result.reason instanceof Error ? result.reason.message : String(result.reason)}`);
    }
  });

  const result = { jobs, sourceCounts, errors };
  if (jobs.length > 0) {
    SEARCH_CACHE.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, data: result });
  }
  return { ...result, cached: false };
}

export async function fetchJobPageText(url: string): Promise<{ title: string; text: string; applyEmail: string }> {
  const res = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; CareerPilot/1.0)",
      Accept: "text/html,application/xhtml+xml,text/plain",
    },
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch URL (${res.status}). Please paste the job description directly.`);
  }
  const html = await res.text();
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? stripHtml(titleMatch[1]).slice(0, 140) : "";
  const text = stripHtml(html).slice(0, 15000);
  return { title, text, applyEmail: extractEmail(text) };
}
