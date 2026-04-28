import { prisma } from "@/lib/db";
import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

// GET /api/jobs — List jobs with filters
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const q = searchParams.get("q");
  const source = searchParams.get("source");
  const sort = searchParams.get("sort") || "date";

  const where: Record<string, unknown> = {};
  if (q) {
    where.OR = [
      { title: { contains: q, mode: "insensitive" } },
      { company: { contains: q, mode: "insensitive" } },
      { description: { contains: q, mode: "insensitive" } },
    ];
  }
  if (source) {
    where.source =
      source === "perplexity"
        ? { startsWith: "perplexity", mode: "insensitive" }
        : source === "adzuna"
          ? { startsWith: "adzuna", mode: "insensitive" }
        : source;
  }

  const orderBy =
    sort === "score"
      ? { matchScore: "desc" as const }
      : sort === "company"
        ? { company: "asc" as const }
        : { createdAt: "desc" as const };

  const jobs = await prisma.job.findMany({
    where,
    orderBy,
    take: 100,
  });

  return Response.json(jobs);
}

// POST /api/jobs — Save a job from search results
export async function POST(request: NextRequest) {
  const body = await request.json();
  const job = await prisma.job.create({
    data: {
      title: body.title,
      company: body.company,
      location: body.location || null,
      salary: body.salary || null,
      source: body.source,
      description: body.description || null,
      applyLink: body.applyLink || null,
      postedDate: body.postedDate ? new Date(body.postedDate) : null,
      matchScore: body.matchScore || null,
      status: "saved",
    },
  });
  return Response.json(job);
}
