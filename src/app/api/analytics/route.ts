import { prisma } from "@/lib/db";
import { NextRequest } from "next/server";
import { startOfWeek, subWeeks, format } from "date-fns";

export const dynamic = "force-dynamic";

// GET /api/analytics — Computed analytics data
export async function GET(request: NextRequest) {
  const detailed = request.nextUrl.searchParams.get("detailed") === "true";

  const [
    totalApplied,
    interviews,
    offers,
    rejected,
    viewed,
    recentApplications,
    resumeCount,
    savedJobs,
  ] = await Promise.all([
    prisma.application.count(),
    prisma.application.count({ where: { status: "Interview" } }),
    prisma.application.count({ where: { status: { in: ["Offer", "Accepted"] } } }),
    prisma.application.count({ where: { status: "Rejected" } }),
    prisma.application.count({ where: { status: "Viewed" } }),
    prisma.application.findMany({
      select: {
        id: true,
        company: true,
        role: true,
        status: true,
        score: true,
        appliedDate: true,
      },
      orderBy: { appliedDate: "desc" },
      take: 5,
    }),
    prisma.resume.count(),
    prisma.job.count({ where: { status: "saved" } }),
  ]);

  const responseRate =
    totalApplied > 0
      ? Math.round(((interviews + offers + viewed) / totalApplied) * 100)
      : 0;
  const interviewRate =
    totalApplied > 0 ? Math.round((interviews / totalApplied) * 100) : 0;
  const rejectionRate =
    totalApplied > 0 ? Math.round((rejected / totalApplied) * 100) : 0;

  const base = {
    totalApplied,
    interviews,
    offers,
    responseRate,
    interviewRate,
    rejectionRate,
    recentApplications,
    resumeCount,
    savedJobs,
  };

  if (!detailed) return Response.json(base);

  // Detailed analytics
  const allApplications = await prisma.application.findMany({
    include: { resume: { select: { name: true } } },
  });

  // Resume performance
  const resumeMap = new Map<string, { applications: number; interviews: number }>();
  for (const app of allApplications) {
    const name = app.resume?.name || "No Resume";
    if (!resumeMap.has(name)) resumeMap.set(name, { applications: 0, interviews: 0 });
    const stats = resumeMap.get(name)!;
    stats.applications++;
    if (app.status === "Interview" || app.status === "Offer" || app.status === "Accepted") {
      stats.interviews++;
    }
  }
  const resumePerformance = Array.from(resumeMap.entries()).map(([name, stats]) => ({
    name,
    ...stats,
  }));

  // Source breakdown
  const sourceMap = new Map<string, number>();
  for (const app of allApplications) {
    sourceMap.set(app.source, (sourceMap.get(app.source) || 0) + 1);
  }
  const sourceBreakdown = Array.from(sourceMap.entries()).map(([name, value]) => ({
    name,
    value,
  }));

  // Status distribution
  const statusMap = new Map<string, number>();
  for (const app of allApplications) {
    statusMap.set(app.status, (statusMap.get(app.status) || 0) + 1);
  }
  const statusDistribution = Array.from(statusMap.entries()).map(([name, value]) => ({
    name,
    value,
  }));

  // Weekly trend (last 8 weeks)
  const weeklyTrend = [];
  for (let i = 7; i >= 0; i--) {
    const weekStart = startOfWeek(subWeeks(new Date(), i));
    const weekEnd = startOfWeek(subWeeks(new Date(), i - 1));
    const count = allApplications.filter((app) => {
      const d = new Date(app.appliedDate);
      return d >= weekStart && d < weekEnd;
    }).length;
    weeklyTrend.push({
      week: format(weekStart, "MMM d"),
      applications: count,
    });
  }

  return Response.json({
    ...base,
    resumePerformance,
    sourceBreakdown,
    statusDistribution,
    weeklyTrend,
  });
}
