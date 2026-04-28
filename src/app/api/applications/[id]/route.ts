import { prisma } from "@/lib/db";
import { NextRequest } from "next/server";

// GET /api/applications/[id]
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const application = await prisma.application.findUnique({
    where: { id },
    include: {
      job: true,
      resume: { select: { name: true } },
      timeline: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!application) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json(application);
}

// PATCH /api/applications/[id]
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();

  // If status changed, add timeline entry
  if (body.status) {
    const current = await prisma.application.findUnique({ where: { id } });
    if (current && current.status !== body.status) {
      await prisma.applicationTimeline.create({
        data: {
          applicationId: id,
          status: body.status,
          note: body.statusNote || `Status changed to ${body.status}`,
        },
      });
    }
  }

  const application = await prisma.application.update({
    where: { id },
    data: {
      ...(body.status && { status: body.status }),
      ...(body.notes !== undefined && { notes: body.notes }),
      ...(body.recruiterReply !== undefined && { recruiterReply: body.recruiterReply }),
      ...(body.interviewUpdates !== undefined && { interviewUpdates: body.interviewUpdates }),
      ...(body.offerUpdates !== undefined && { offerUpdates: body.offerUpdates }),
    },
  });

  return Response.json(application);
}

// DELETE /api/applications/[id]
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  await prisma.application.delete({ where: { id } });
  return Response.json({ success: true });
}
