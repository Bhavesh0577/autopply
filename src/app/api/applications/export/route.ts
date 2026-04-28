import { prisma } from "@/lib/db";
import { format } from "date-fns";

export const dynamic = "force-dynamic";

// GET /api/applications/export — Export as CSV
export async function GET() {
  const applications = await prisma.application.findMany({
    include: { resume: { select: { name: true } } },
    orderBy: { appliedDate: "desc" },
  });

  const headers = [
    "Company",
    "Role",
    "Source",
    "Status",
    "Score",
    "Applied Date",
    "Resume",
    "Salary",
    "Job Link",
    "Notes",
  ];

  const rows = applications.map((app) => [
    app.company,
    app.role,
    app.source,
    app.status,
    app.score?.toString() || "",
    format(new Date(app.appliedDate), "yyyy-MM-dd"),
    app.resume?.name || "",
    app.salary || "",
    app.jobLink || "",
    (app.notes || "").replace(/"/g, '""'),
  ]);

  const csv = [
    headers.join(","),
    ...rows.map((row) => row.map((cell) => `"${cell}"`).join(",")),
  ].join("\n");

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": `attachment; filename="applications-${format(new Date(), "yyyy-MM-dd")}.csv"`,
    },
  });
}
