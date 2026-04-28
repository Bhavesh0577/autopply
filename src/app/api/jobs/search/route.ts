import { NextRequest } from "next/server";
import { searchJobs } from "@/lib/services/job-providers";
import { prisma } from "@/lib/db";
import { matchJobWithResume } from "@/lib/services/perplexity";
import { selectBestResume } from "@/lib/services/smart-resume";

export const dynamic = "force-dynamic";

// POST /api/jobs/search — Search across real job providers
export async function POST(request: NextRequest) {
  const body = await request.json();
  const { query, location, sources, useAiScoring = false } = body;

  if (!query) {
    return Response.json({ error: "Query is required" }, { status: 400 });
  }

  // Get API key from settings or env for optional AI scoring only
  const settings = await prisma.settings.findUnique({
    where: { id: "default" },
  });
  const apiKey = settings?.perplexityApiKey || process.env.PERPLEXITY_API_KEY;

  const { jobs: results, providerResults } = await searchJobs(
    query,
    location,
    sources,
    apiKey || undefined
  );

  // Get resumes for matching
  const resumes = await prisma.resume.findMany({
    where: { parsedAt: { not: null } },
    select: {
      id: true,
      name: true,
      roleType: true,
      skills: true,
      technologies: true,
    },
  });

  const resumeCandidates = resumes.map((r) => ({
    id: r.id,
    name: r.name,
    roleType: r.roleType,
    skills: r.skills ? JSON.parse(r.skills) : [],
    technologies: r.technologies ? JSON.parse(r.technologies) : [],
  }));

  // Score jobs locally by default. Perplexity is expensive/rate-limited, so only
  // use it when explicitly requested and then only for the first few results.
  const jobsWithScores = [];
  for (let index = 0; index < results.length; index += 1) {
    const job = results[index];
    if (resumeCandidates.length === 0) {
      jobsWithScores.push({ ...job, matchScore: undefined });
      continue;
    }

    const bestResume = selectBestResume(
      job.title,
      job.description,
      resumeCandidates
    );

    if (!bestResume) {
      jobsWithScores.push({ ...job, matchScore: undefined });
      continue;
    }

    try {
      const match = await matchJobWithResume(
        job.description,
        bestResume.skills,
        bestResume.technologies,
        bestResume.roleType || "fullstack",
        bestResume.id,
        useAiScoring && index < 3 ? apiKey || undefined : undefined
      );
      jobsWithScores.push({ ...job, matchScore: match.score });
    } catch {
      jobsWithScores.push({ ...job, matchScore: undefined });
    }
  }

  // Sort by match score if available
  jobsWithScores.sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0));

  return Response.json({
    jobs: jobsWithScores,
    total: jobsWithScores.length,
    source: "real_providers",
    scoring: useAiScoring ? "ai_limited_top_3" : "local",
    providers: providerResults.map((provider) => ({
      source: provider.source,
      count: provider.jobs.length,
      error: provider.error,
    })),
  });
}
