import { withAuth } from "@/lib/api-handler";
import { ProjectStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOrganizationIdForUser } from "@/lib/utils/helperFunctions";

const VALID_PROJECT_STATUSES = Object.values(ProjectStatus) as string[];

export const PUT = withAuth<{ id: string }>(async (req, user, context) => {
  const organizationId = user.orgId || await getOrganizationIdForUser(user.userId);
  if (!organizationId) {
    return NextResponse.json({ message: "Organization not found" }, { status: 401 });
  }

  const id = (await context.params).id;
  const body = await req.json().catch(() => ({}));
  const { status } = body;

  if (typeof status !== "string" || !VALID_PROJECT_STATUSES.includes(status)) {
    return NextResponse.json(
      {
        success: false,
        message: `Invalid project status. Must be one of: ${VALID_PROJECT_STATUSES.join(", ")}`,
      },
      { status: 400 }
    );
  }

  const project = await prisma.project.updateMany({
    where: { id, organizationId },
    data: { status: status as ProjectStatus },
  });

  if (project.count === 0) {
    return NextResponse.json({ message: "Project not found" }, { status: 404 });
  }

  return NextResponse.json({ statusCode: 200, data: null, message: "Status updated successfully", success: true }, { status: 200 });
});
