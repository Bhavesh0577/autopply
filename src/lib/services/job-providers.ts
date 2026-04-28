export interface JobListing {
  title: string;
  company: string;
  location: string;
  salary: string;
  source: string;
  description: string;
  applyLink: string;
  postedDate: Date;
}

interface ProviderContext {
  query: string;
  location?: string;
  signal?: AbortSignal;
  apiKey?: string;
}

interface ProviderResult {
  source: string;
  jobs: JobListing[];
  error?: string;
}

type Provider = (context: ProviderContext) => Promise<ProviderResult>;

const MAX_PROVIDER_JOBS = 40;
const PERPLEXITY_PROVIDER_COOLDOWN_MS = 60_000;

let perplexityProviderCooldownUntil = 0;

function textMatches(value: string | undefined, query: string): boolean {
  if (!value) return false;
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .some((term) => value.toLowerCase().includes(term));
}

function locationMatches(jobLocation: string | undefined, location?: string) {
  if (!location) return true;
  if (!jobLocation) return false;
  const normalized = jobLocation.toLowerCase();
  return normalized.includes(location.toLowerCase()) || normalized.includes("remote");
}

function htmlToText(html: string | undefined): string {
  if (!html) return "";
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeDate(value: unknown): Date {
  if (typeof value === "number") {
    return new Date(value > 10_000_000_000 ? value : value * 1000);
  }
  if (typeof value === "string" && value.trim()) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

function dedupeJobs(jobs: JobListing[]): JobListing[] {
  const seen = new Set<string>();
  return jobs.filter((job) => {
    const key = `${job.company}|${job.title}|${job.applyLink}`.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return Boolean(job.title && job.company && job.applyLink);
  });
}

function parseJsonArray<T>(content: string): T[] {
  const cleaned = content
    .replace(/```json\n?/g, "")
    .replace(/```\n?/g, "")
    .trim();
  const start = cleaned.indexOf("[");
  const end = cleaned.lastIndexOf("]");
  if (start === -1 || end === -1) return [];
  return JSON.parse(cleaned.slice(start, end + 1)) as T[];
}

async function fetchJson<T>(url: string, signal?: AbortSignal, headers?: HeadersInit): Promise<T> {
  const response = await fetch(url, {
    headers: {
      Accept: "application/json",
      "User-Agent": "Autopply/1.0 job-search-agent",
      ...headers,
    },
    signal,
  });

  if (!response.ok) {
    throw new Error(`${response.status} ${response.statusText}`);
  }

  return response.json() as Promise<T>;
}

const remotiveProvider: Provider = async ({ query, location, signal }) => {
  const url = new URL("https://remotive.com/api/remote-jobs");
  url.searchParams.set("search", query);

  const data = await fetchJson<{
    jobs?: Array<{
      title?: string;
      company_name?: string;
      candidate_required_location?: string;
      salary?: string;
      description?: string;
      url?: string;
      publication_date?: string;
    }>;
  }>(url.toString(), signal);

  const jobs = (data.jobs || [])
    .filter((job) => locationMatches(job.candidate_required_location, location))
    .slice(0, MAX_PROVIDER_JOBS)
    .map((job) => ({
      title: job.title || "",
      company: job.company_name || "",
      location: job.candidate_required_location || "Remote",
      salary: job.salary || "Not listed",
      source: "remotive",
      description: htmlToText(job.description).slice(0, 900),
      applyLink: job.url || "",
      postedDate: normalizeDate(job.publication_date),
    }));

  return { source: "remotive", jobs };
};

const perplexityProvider: Provider = async ({ query, location, signal, apiKey }) => {
  if (!apiKey) return { source: "perplexity", jobs: [] };
  if (Date.now() < perplexityProviderCooldownUntil) {
    return {
      source: "perplexity",
      jobs: [],
      error: "Cooling down after Perplexity rate limit",
    };
  }

  const locationClause = location ? ` in ${location}` : "";
  const prompt = `Find current open job listings for "${query}"${locationClause}.

Use web search and return direct application links whenever possible. Prefer company career pages, Greenhouse, Lever, Ashby, Workday, SmartRecruiters, and job board apply links that lead to an application page.

Return ONLY a JSON array. Each item must match:
{
  "title": "job title",
  "company": "company name",
  "location": "location or Remote",
  "salary": "salary range or Not listed",
  "source": "site or ATS source",
  "description": "short factual summary",
  "applyLink": "direct URL for the application",
  "postedDate": "ISO date if available"
}

Rules:
- Include only jobs that appear open now.
- Do not invent links.
- Do not return search-result pages.
- Include up to 25 jobs.`;

  const response = await fetch("https://api.perplexity.ai/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "sonar",
      messages: [
        {
          role: "system",
          content:
            "You are a job discovery assistant. Return valid JSON arrays only. Use direct source links and do not invent jobs.",
        },
        { role: "user", content: prompt },
      ],
      max_tokens: 5000,
      temperature: 0.1,
    }),
    signal,
  });

  if (!response.ok) {
    if (response.status === 429) {
      perplexityProviderCooldownUntil = Date.now() + PERPLEXITY_PROVIDER_COOLDOWN_MS;
    }
    throw new Error(`${response.status} ${response.statusText}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content || "";
  const parsed = parseJsonArray<{
    title?: string;
    company?: string;
    location?: string;
    salary?: string;
    source?: string;
    description?: string;
    applyLink?: string;
    postedDate?: string;
  }>(content);

  const jobs = parsed
    .filter((job) => locationMatches(job.location, location))
    .slice(0, 25)
    .map((job) => ({
      title: job.title || "",
      company: job.company || "",
      location: job.location || "Remote",
      salary: job.salary || "Not listed",
      source: job.source ? `perplexity:${job.source}` : "perplexity",
      description: htmlToText(job.description).slice(0, 900),
      applyLink: job.applyLink || "",
      postedDate: normalizeDate(job.postedDate),
    }));

  return { source: "perplexity", jobs };
};

const remoteOkProvider: Provider = async ({ query, location, signal }) => {
  const data = await fetchJson<
    Array<{
      position?: string;
      company?: string;
      location?: string;
      salary_min?: number;
      salary_max?: number;
      description?: string;
      url?: string;
      date?: string;
      tags?: string[];
    }>
  >("https://remoteok.com/api", signal);

  const jobs = data
    .slice(1)
    .filter((job) => {
      const searchable = `${job.position || ""} ${job.company || ""} ${
        job.description || ""
      } ${(job.tags || []).join(" ")}`;
      return textMatches(searchable, query) && locationMatches(job.location || "Remote", location);
    })
    .slice(0, MAX_PROVIDER_JOBS)
    .map((job) => ({
      title: job.position || "",
      company: job.company || "",
      location: job.location || "Remote",
      salary:
        job.salary_min || job.salary_max
          ? `$${job.salary_min || 0} - $${job.salary_max || 0}`
          : "Not listed",
      source: "remoteok",
      description: htmlToText(job.description).slice(0, 900),
      applyLink: job.url || "",
      postedDate: normalizeDate(job.date),
    }));

  return { source: "remoteok", jobs };
};

const arbeitnowProvider: Provider = async ({ query, location, signal }) => {
  const data = await fetchJson<{
    data?: Array<{
      title?: string;
      company_name?: string;
      location?: string;
      remote?: boolean;
      description?: string;
      url?: string;
      created_at?: number;
      tags?: string[];
    }>;
  }>("https://www.arbeitnow.com/api/job-board-api", signal);

  const jobs = (data.data || [])
    .filter((job) => {
      const searchable = `${job.title || ""} ${job.company_name || ""} ${
        job.description || ""
      } ${(job.tags || []).join(" ")}`;
      return textMatches(searchable, query) && locationMatches(job.location, location);
    })
    .slice(0, MAX_PROVIDER_JOBS)
    .map((job) => ({
      title: job.title || "",
      company: job.company_name || "",
      location: job.remote ? `${job.location || "Europe"} (Remote)` : job.location || "",
      salary: "Not listed",
      source: "arbeitnow",
      description: htmlToText(job.description).slice(0, 900),
      applyLink: job.url || "",
      postedDate: normalizeDate(job.created_at),
    }));

  return { source: "arbeitnow", jobs };
};

const adzunaProvider: Provider = async ({ query, location, signal }) => {
  const appId = process.env.ADZUNA_APP_ID;
  const appKey = process.env.ADZUNA_APP_KEY;
  if (!appId || !appKey) return { source: "adzuna", jobs: [] };

  const country = process.env.ADZUNA_COUNTRY || "us";
  const url = new URL(`https://api.adzuna.com/v1/api/jobs/${country}/search/1`);
  url.searchParams.set("app_id", appId);
  url.searchParams.set("app_key", appKey);
  url.searchParams.set("results_per_page", "40");
  url.searchParams.set("what", query);
  if (location) url.searchParams.set("where", location);

  const data = await fetchJson<{
    results?: Array<{
      title?: string;
      company?: { display_name?: string };
      location?: { display_name?: string };
      salary_min?: number;
      salary_max?: number;
      description?: string;
      redirect_url?: string;
      created?: string;
    }>;
  }>(url.toString(), signal);

  const jobs = (data.results || []).map((job) => ({
    title: job.title || "",
    company: job.company?.display_name || "",
    location: job.location?.display_name || "",
    salary:
      job.salary_min || job.salary_max
        ? `$${Math.round(job.salary_min || 0)} - $${Math.round(job.salary_max || 0)}`
        : "Not listed",
    source: "adzuna-discovery",
    description: htmlToText(job.description).slice(0, 900),
    applyLink: job.redirect_url || "",
    postedDate: normalizeDate(job.created),
  }));

  return { source: "adzuna", jobs };
};

const findworkProvider: Provider = async ({ query, location, signal }) => {
  const token = process.env.FINDWORK_API_KEY;
  if (!token) return { source: "findwork", jobs: [] };

  const url = new URL("https://findwork.dev/api/jobs/");
  url.searchParams.set("search", query);
  if (location) url.searchParams.set("location", location);

  const data = await fetchJson<{
    results?: Array<{
      role?: string;
      company_name?: string;
      location?: string;
      remote?: boolean;
      text?: string;
      url?: string;
      date_posted?: string;
    }>;
  }>(url.toString(), signal, { Authorization: `Token ${token}` });

  const jobs = (data.results || []).map((job) => ({
    title: job.role || "",
    company: job.company_name || "",
    location: job.remote ? `${job.location || "Remote"} (Remote)` : job.location || "",
    salary: "Not listed",
    source: "findwork",
    description: htmlToText(job.text).slice(0, 900),
    applyLink: job.url || "",
    postedDate: normalizeDate(job.date_posted),
  }));

  return { source: "findwork", jobs };
};

async function getGreenhouseBoardJobs(boardToken: string, signal?: AbortSignal) {
  const data = await fetchJson<{
    jobs?: Array<{
      title?: string;
      location?: { name?: string };
      absolute_url?: string;
      updated_at?: string;
      content?: string;
      departments?: Array<{ name?: string }>;
    }>;
  }>(`https://boards-api.greenhouse.io/v1/boards/${boardToken}/jobs?content=true`, signal);

  return (data.jobs || []).map((job) => ({
    title: job.title || "",
    company: boardToken,
    location: job.location?.name || "",
    salary: "Not listed",
    source: "greenhouse",
    description: htmlToText(job.content).slice(0, 900),
    applyLink: job.absolute_url || "",
    postedDate: normalizeDate(job.updated_at),
  }));
}

const greenhouseProvider: Provider = async ({ query, location, signal }) => {
  const boardTokens = (process.env.GREENHOUSE_BOARD_TOKENS || "")
    .split(",")
    .map((token) => token.trim())
    .filter(Boolean);

  if (boardTokens.length === 0) return { source: "greenhouse", jobs: [] };

  const batches = await Promise.allSettled(
    boardTokens.map((token) => getGreenhouseBoardJobs(token, signal))
  );

  const jobs = batches
    .flatMap((batch) => (batch.status === "fulfilled" ? batch.value : []))
    .filter((job) => {
      const searchable = `${job.title} ${job.company} ${job.description}`;
      return textMatches(searchable, query) && locationMatches(job.location, location);
    })
    .slice(0, MAX_PROVIDER_JOBS);

  return { source: "greenhouse", jobs };
};

async function getLeverBoardJobs(companySlug: string, signal?: AbortSignal) {
  const data = await fetchJson<
    Array<{
      text?: string;
      hostedUrl?: string;
      createdAt?: number;
      categories?: {
        location?: string;
        commitment?: string;
        team?: string;
      };
      descriptionPlain?: string;
    }>
  >(`https://api.lever.co/v0/postings/${companySlug}?mode=json`, signal);

  return data.map((job) => ({
    title: job.text || "",
    company: companySlug,
    location: job.categories?.location || "",
    salary: "Not listed",
    source: "lever",
    description: htmlToText(job.descriptionPlain).slice(0, 900),
    applyLink: job.hostedUrl || "",
    postedDate: normalizeDate(job.createdAt),
  }));
}

const leverProvider: Provider = async ({ query, location, signal }) => {
  const companySlugs = (process.env.LEVER_COMPANY_SLUGS || "")
    .split(",")
    .map((slug) => slug.trim())
    .filter(Boolean);

  if (companySlugs.length === 0) return { source: "lever", jobs: [] };

  const batches = await Promise.allSettled(
    companySlugs.map((slug) => getLeverBoardJobs(slug, signal))
  );

  const jobs = batches
    .flatMap((batch) => (batch.status === "fulfilled" ? batch.value : []))
    .filter((job) => {
      const searchable = `${job.title} ${job.company} ${job.description}`;
      return textMatches(searchable, query) && locationMatches(job.location, location);
    })
    .slice(0, MAX_PROVIDER_JOBS);

  return { source: "lever", jobs };
};

const providers: Record<string, Provider> = {
  perplexity: perplexityProvider,
  remotive: remotiveProvider,
  remoteok: remoteOkProvider,
  arbeitnow: arbeitnowProvider,
  adzuna: adzunaProvider,
  findwork: findworkProvider,
  greenhouse: greenhouseProvider,
  lever: leverProvider,
};

export async function searchJobs(
  query: string,
  location?: string,
  sources?: string[],
  apiKey?: string
): Promise<{ jobs: JobListing[]; providerResults: ProviderResult[] }> {
  const selectedSources =
    sources && sources.length > 0 ? sources : Object.keys(providers);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 18_000);

  try {
    const settled = await Promise.allSettled(
      selectedSources
        .filter((source) => providers[source])
        .map(async (source) => {
          try {
            return await providers[source]({
              query,
              location,
              signal: controller.signal,
              apiKey,
            });
          } catch (error) {
            return {
              source,
              jobs: [],
              error: error instanceof Error ? error.message : String(error),
            };
          }
        })
    );

    const providerResults = settled.map((result) =>
      result.status === "fulfilled"
        ? result.value
        : { source: "unknown", jobs: [], error: result.reason?.message || "Failed" }
    );

    const jobs = dedupeJobs(providerResults.flatMap((result) => result.jobs)).sort(
      (a, b) => b.postedDate.getTime() - a.postedDate.getTime()
    );

    return { jobs, providerResults };
  } finally {
    clearTimeout(timeout);
  }
}

export function getAllSources(): string[] {
  return Object.keys(providers);
}
