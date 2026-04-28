import { prisma } from "@/lib/db";
import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

// GET /api/settings — Get user settings
export async function GET() {
  let settings = await prisma.settings.findUnique({
    where: { id: "default" },
  });

  if (!settings) {
    settings = await prisma.settings.create({
      data: { id: "default" },
    });
  }

  return Response.json(settings);
}

// PUT /api/settings — Update user settings
export async function PUT(request: NextRequest) {
  const body = await request.json();

  const settings = await prisma.settings.upsert({
    where: { id: "default" },
    update: {
      name: body.name || null,
      email: body.email || null,
      phone: body.phone || null,
      linkedinUrl: body.linkedinUrl || null,
      githubUrl: body.githubUrl || null,
      portfolioUrl: body.portfolioUrl || null,
      yearsOfExperience: body.yearsOfExperience || null,
      expectedSalary: body.expectedSalary || null,
      preferredLocations: body.preferredLocations || null,
      noticePeriod: body.noticePeriod || null,
      coverLetterTemplate: body.coverLetterTemplate || null,
      whyCompanyAnswer: body.whyCompanyAnswer || null,
      strengthsAnswer: body.strengthsAnswer || null,
      perplexityApiKey: body.perplexityApiKey || null,
    },
    create: {
      id: "default",
      name: body.name || null,
      email: body.email || null,
      phone: body.phone || null,
      linkedinUrl: body.linkedinUrl || null,
      githubUrl: body.githubUrl || null,
      portfolioUrl: body.portfolioUrl || null,
      yearsOfExperience: body.yearsOfExperience || null,
      expectedSalary: body.expectedSalary || null,
      preferredLocations: body.preferredLocations || null,
      noticePeriod: body.noticePeriod || null,
      coverLetterTemplate: body.coverLetterTemplate || null,
      whyCompanyAnswer: body.whyCompanyAnswer || null,
      strengthsAnswer: body.strengthsAnswer || null,
      perplexityApiKey: body.perplexityApiKey || null,
    },
  });

  return Response.json(settings);
}
