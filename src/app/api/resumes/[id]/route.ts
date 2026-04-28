import { prisma } from "@/lib/db";
import { NextRequest } from "next/server";

// GET /api/resumes/[id]
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const resume = await prisma.resume.findUnique({ where: { id } });
  if (!resume) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json(resume);
}

// PATCH /api/resumes/[id]
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const resume = await prisma.resume.update({
    where: { id },
    data: { name: body.name },
  });
  return Response.json(resume);
}

// DELETE /api/resumes/[id]
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  await prisma.resume.delete({ where: { id } });
  return Response.json({ success: true });
}
