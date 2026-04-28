import { prisma } from "@/lib/db";
import { NextRequest } from "next/server";
import { selectBestResume } from "@/lib/services/smart-resume";

export const dynamic = "force-dynamic";

// GET /api/applications — List all applications
export async function GET() {
  const applications = await prisma.application.findMany({
    include: {
      resume: { select: { name: true } },
      timeline: { orderBy: { createdAt: "desc" } },
    },
    orderBy: { appliedDate: "desc" },
  });
  return Response.json(applications);
}

// POST /api/applications — Create an application from a job
export async function POST(request: NextRequest) {
  const body = await request.json();
  const { jobId } = body;

  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job) return Response.json({ error: "Job not found" }, { status: 404 });

  // Smart-select the best resume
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

  let selectedResumeId: string | null = null;
  if (resumes.length > 0) {
    const candidates = resumes.map((r) => ({
      id: r.id,
      name: r.name,
      roleType: r.roleType,
      skills: r.skills ? JSON.parse(r.skills) : [],
      technologies: r.technologies ? JSON.parse(r.technologies) : [],
    }));
    const best = selectBestResume(
      job.title,
      job.description || "",
      candidates
    );
    if (best) selectedResumeId = best.id;
  }

  const application = await prisma.application.create({
    data: {
      jobId: job.id,
      resumeId: selectedResumeId,
      company: job.company,
      role: job.title,
      source: job.source,
      score: job.matchScore,
      jobLink: job.applyLink,
      salary: job.salary,
      status: "Applied",
    },
  });

  // Create initial timeline entry
  await prisma.applicationTimeline.create({
    data: {
      applicationId: application.id,
      status: "Applied",
      note: "Application created",
    },
  });

  // Update job status
  await prisma.job.update({
    where: { id: jobId },
    data: { status: "applied" },
  });

  return Response.json(application);
}
