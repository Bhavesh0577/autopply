import { prisma } from "@/lib/db";
import { NextRequest } from "next/server";
import { extractTextFromFile } from "@/lib/services/resume-parser";
import { parseResume } from "@/lib/services/perplexity";

// POST /api/resumes/[id]/parse — Parse resume with AI
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const resume = await prisma.resume.findUnique({ where: { id } });
  if (!resume) return Response.json({ error: "Not found" }, { status: 404 });

  try {
    // Extract text from file
    const text = await extractTextFromFile(
      Buffer.from(resume.fileData),
      resume.fileType
    );

    // Get API key from settings
    const settings = await prisma.settings.findUnique({
      where: { id: "default" },
    });
    const apiKey = settings?.perplexityApiKey || process.env.PERPLEXITY_API_KEY;

    // Parse with AI (or fallback)
    const parsed = await parseResume(text, apiKey || undefined);

    // Save results
    const updated = await prisma.resume.update({
      where: { id },
      data: {
        rawText: text,
        skills: JSON.stringify(parsed.skills),
        experience: JSON.stringify(parsed.experience),
        roleType: parsed.roleType,
        technologies: JSON.stringify(parsed.technologies),
        parsedAt: new Date(),
      },
    });

    return Response.json({
      success: true,
      skills: parsed.skills,
      roleType: parsed.roleType,
      technologies: parsed.technologies,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Parsing failed";
    return Response.json({ error: message }, { status: 500 });
  }
}
