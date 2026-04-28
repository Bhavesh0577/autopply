import { prisma } from "@/lib/db";
import { NextRequest } from "next/server";

// GET /api/jobs/[id]
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const job = await prisma.job.findUnique({ where: { id } });
  if (!job) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json(job);
}

// PATCH /api/jobs/[id]
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const job = await prisma.job.update({
    where: { id },
    data: body,
  });
  return Response.json(job);
}
