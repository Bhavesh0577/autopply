import { prisma } from "@/lib/db";
import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

// GET /api/resumes — List all resumes (without file data)
export async function GET() {
  const resumes = await prisma.resume.findMany({
    select: {
      id: true,
      name: true,
      fileName: true,
      fileType: true,
      roleType: true,
      skills: true,
      technologies: true,
      parsedAt: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
  });
  return Response.json(resumes);
}

// POST /api/resumes — Upload a new resume
export async function POST(request: NextRequest) {
  const formData = await request.formData();
  const file = formData.get("file") as File | null;
  const name = formData.get("name") as string | null;

  if (!file || !name) {
    return Response.json({ error: "File and name are required" }, { status: 400 });
  }

  const fileType = file.name.endsWith(".pdf")
    ? "pdf"
    : file.name.endsWith(".docx")
      ? "docx"
      : null;

  if (!fileType) {
    return Response.json({ error: "Only PDF and DOCX files are supported" }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  const resume = await prisma.resume.create({
    data: {
      name,
      fileName: file.name,
      fileType,
      fileData: buffer,
    },
  });

  return Response.json({
    id: resume.id,
    name: resume.name,
    fileName: resume.fileName,
  });
}
