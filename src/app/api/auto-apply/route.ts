import { prisma } from "@/lib/db";
import { NextRequest } from "next/server";
import { autoApply } from "@/lib/services/auto-apply";
import { searchJobs, type JobListing } from "@/lib/services/job-providers";
import { matchJobWithResume } from "@/lib/services/perplexity";
import { selectBestResume } from "@/lib/services/smart-resume";

// Increase timeout for auto-apply (Vercel Pro: 60s, Hobby: 10s)
export const maxDuration = 60;

type ParsedResume = {
  id: string;
  name: string;
  roleType: string | null;
  skills: string[];
  technologies: string[];
  fileData: Uint8Array;
};

const AUTO_APPLY_BLOCKED_SOURCES = new Set(["adzuna", "adzuna-discovery"]);
const TRACKABLE_AUTO_APPLY_STATUSES = new Set([
  "submitted",
  "submitted_unconfirmed",
  "prefilled",
]);

function parseJsonList(value: string | null): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function getSettingsAndResumes() {
  const [settings, resumes] = await Promise.all([
    prisma.settings.findUnique({ where: { id: "default" } }),
    prisma.resume.findMany({
      where: { parsedAt: { not: null } },
      select: {
        id: true,
        name: true,
        roleType: true,
        skills: true,
        technologies: true,
        fileData: true,
      },
    }),
  ]);

  return {
    settings,
    resumes: resumes.map((resume) => ({
      ...resume,
      skills: parseJsonList(resume.skills),
      technologies: parseJsonList(resume.technologies),
    })),
  };
}

async function chooseResume(
  job: Pick<JobListing, "title" | "description">,
  resumes: ParsedResume[]
) {
  return selectBestResume(job.title, job.description, resumes);
}

async function scoreJob(
  job: Pick<JobListing, "description">,
  resume: ParsedResume | null
) {
  if (!resume) return null;
  try {
    const match = await matchJobWithResume(
      job.description,
      resume.skills,
      resume.technologies,
      resume.roleType || "fullstack",
      resume.id
    );
    return match.score;
  } catch {
    return null;
  }
}

// POST /api/auto-apply — Trigger a single apply or a real job-search agent batch
export async function POST(request: NextRequest) {
  const body = await request.json();
  const { jobId, query, location, sources, maxApplications = 5, minMatchScore = 0 } = body;

  if (!jobId && query) {
    return runAutoApplyAgent({
      query,
      location,
      sources,
      maxApplications: Math.max(1, Math.min(Number(maxApplications) || 5, 10)),
      minMatchScore: Math.max(0, Math.min(Number(minMatchScore) || 0, 100)),
    });
  }

  if (!jobId) {
    return Response.json(
      { error: "jobId or query is required" },
      { status: 400 }
    );
  }

  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job || !job.applyLink) {
    return Response.json(
      { error: "Job not found or no apply link" },
      { status: 404 }
    );
  }

  const sourceRoot = job.source.split(":")[0].toLowerCase();
  if (AUTO_APPLY_BLOCKED_SOURCES.has(sourceRoot)) {
    return Response.json({
      success: true,
      status: "blocked",
      message:
        "This source commonly blocks automated apply traffic. Use it for discovery, then apply in your normal browser.",
      logs: [
        `Skipped auto-apply for ${job.source} because it is marked discovery-only.`,
      ],
      finalUrl: job.applyLink,
    });
  }

  const { settings, resumes } = await getSettingsAndResumes();
  const selectedResume = await chooseResume(
    {
      title: job.title,
      description: job.description || "",
    },
    resumes
  );
  const resumeBuffer = selectedResume
    ? Buffer.from(selectedResume.fileData)
    : undefined;

  // Run auto-apply
  const result = await autoApply(
    job.applyLink,
    {
      name: settings?.name || undefined,
      email: settings?.email || undefined,
      phone: settings?.phone || undefined,
      linkedinUrl: settings?.linkedinUrl || undefined,
      githubUrl: settings?.githubUrl || undefined,
      portfolioUrl: settings?.portfolioUrl || undefined,
      yearsOfExperience: settings?.yearsOfExperience || undefined,
      coverLetterTemplate: settings?.coverLetterTemplate || undefined,
    },
    resumeBuffer
  );

  // Only confirmed submissions become Applied. Clicked-but-unconfirmed submits
  // are tracked as Pending Confirmation so the UI does not overstate success.
  if (TRACKABLE_AUTO_APPLY_STATUSES.has(result.status)) {
    const existingApp = await prisma.application.findFirst({
      where: { jobId },
    });

    const applicationStatus =
      result.status === "submitted"
        ? "Applied"
        : result.status === "submitted_unconfirmed"
          ? "Pending Confirmation"
          : "Saved";

    if (!existingApp) {
      const app = await prisma.application.create({
        data: {
          jobId: job.id,
          resumeId: selectedResume?.id || null,
          company: job.company,
          role: job.title,
          source: job.source,
          score: job.matchScore,
          jobLink: job.applyLink,
          salary: job.salary,
          status: applicationStatus,
          notes: result.logs.join("\n"),
        },
      });

      await prisma.applicationTimeline.create({
        data: {
          applicationId: app.id,
          status: applicationStatus,
          note: `Auto-apply: ${result.message}`,
        },
      });
    }

    await prisma.job.update({
      where: { id: jobId },
      data: {
        status:
          result.status === "submitted"
            ? "applied"
            : result.status === "submitted_unconfirmed"
              ? "pending_confirmation"
              : "saved",
      },
    });
  }

  return Response.json(result);
}

async function runAutoApplyAgent({
  query,
  location,
  sources,
  maxApplications,
  minMatchScore,
}: {
  query: string;
  location?: string;
  sources?: string[];
  maxApplications: number;
  minMatchScore: number;
}) {
  const { settings, resumes } = await getSettingsAndResumes();
  const apiKey = settings?.perplexityApiKey || process.env.PERPLEXITY_API_KEY;

  const { jobs, providerResults } = await searchJobs(
    query,
    location,
    sources,
    apiKey || undefined
  );
  const runLog: Array<{
    title: string;
    company: string;
    status: string;
    message: string;
    matchScore: number | null;
  }> = [];

  let attempted = 0;

  for (const job of jobs) {
    if (attempted >= maxApplications) break;
    if (!job.applyLink) continue;

    const sourceRoot = job.source.split(":")[0].toLowerCase();
    if (AUTO_APPLY_BLOCKED_SOURCES.has(sourceRoot)) {
      runLog.push({
        title: job.title,
        company: job.company,
        status: "blocked",
        message:
          "Skipped auto-apply because this source commonly blocks automated apply traffic. Use it for discovery, then apply in your browser.",
        matchScore: null,
      });
      continue;
    }

    const selectedResume = await chooseResume(job, resumes);
    const matchScore = await scoreJob(job, selectedResume);
    if (matchScore !== null && matchScore < minMatchScore) {
      runLog.push({
        title: job.title,
        company: job.company,
        status: "skipped",
        message: `Match score ${matchScore} is below ${minMatchScore}`,
        matchScore,
      });
      continue;
    }

    const savedJob = await prisma.job.upsert({
      where: {
        id:
          (
            await prisma.job.findFirst({
              where: {
                title: job.title,
                company: job.company,
                applyLink: job.applyLink,
              },
              select: { id: true },
            })
          )?.id || "__new_job__",
      },
      update: {
        location: job.location || null,
        salary: job.salary || null,
        source: job.source,
        description: job.description || null,
        postedDate: job.postedDate,
        matchScore,
      },
      create: {
        title: job.title,
        company: job.company,
        location: job.location || null,
        salary: job.salary || null,
        source: job.source,
        description: job.description || null,
        applyLink: job.applyLink,
        postedDate: job.postedDate,
        matchScore,
        status: "saved",
      },
    });

    attempted += 1;
    const result = await autoApply(
      job.applyLink,
      {
        name: settings?.name || undefined,
        email: settings?.email || undefined,
        phone: settings?.phone || undefined,
        linkedinUrl: settings?.linkedinUrl || undefined,
        githubUrl: settings?.githubUrl || undefined,
        portfolioUrl: settings?.portfolioUrl || undefined,
        yearsOfExperience: settings?.yearsOfExperience || undefined,
        coverLetterTemplate: settings?.coverLetterTemplate || undefined,
      },
      selectedResume ? Buffer.from(selectedResume.fileData) : undefined
    );

    if (TRACKABLE_AUTO_APPLY_STATUSES.has(result.status)) {
      const existingApp = await prisma.application.findFirst({
        where: { jobId: savedJob.id },
      });

      const applicationStatus =
        result.status === "submitted"
          ? "Applied"
          : result.status === "submitted_unconfirmed"
            ? "Pending Confirmation"
            : "Saved";

      if (!existingApp) {
        const app = await prisma.application.create({
          data: {
            jobId: savedJob.id,
            resumeId: selectedResume?.id || null,
            company: savedJob.company,
            role: savedJob.title,
            source: savedJob.source,
            score: matchScore,
            jobLink: savedJob.applyLink,
            salary: savedJob.salary,
            status: applicationStatus,
            notes: result.logs.join("\n"),
          },
        });

        await prisma.applicationTimeline.create({
          data: {
            applicationId: app.id,
            status: applicationStatus,
            note: `Agent auto-apply: ${result.message}`,
          },
        });
      }

      await prisma.job.update({
        where: { id: savedJob.id },
        data: {
          status:
            result.status === "submitted"
              ? "applied"
              : result.status === "submitted_unconfirmed"
                ? "pending_confirmation"
                : "saved",
        },
      });
    }

    runLog.push({
      title: job.title,
      company: job.company,
      status: result.status,
      message: result.message,
      matchScore,
    });
  }

  return Response.json({
    searched: jobs.length,
    attempted,
    providers: providerResults.map((provider) => ({
      source: provider.source,
      count: provider.jobs.length,
      error: provider.error,
    })),
    results: runLog,
  });
}
