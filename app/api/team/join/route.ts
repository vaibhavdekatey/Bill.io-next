import { withAuth } from "@/lib/api-handler";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// POST /api/team/join — accept invite token and join organization
export const POST = withAuth(async (req, user) => {
    const body = await req.json();
    const token = typeof body.token === "string" ? body.token.trim() : "";

    if (!token) {
      return NextResponse.json(
        { success: false, message: "Invitation token is required" },
        { status: 400 }
      );
    }

    const invite = await prisma.organizationInvite.findUnique({
      where: { token },
      include: { Organization: true },
    });

    if (!invite) {
      return NextResponse.json(
        { success: false, message: "Invalid or expired invitation link" },
        { status: 404 }
      );
    }

    if (new Date(invite.expiresAt) < new Date()) {
      await prisma.organizationInvite.delete({ where: { token } });
      return NextResponse.json(
        { success: false, message: "This invitation link has expired" },
        { status: 410 }
      );
    }

    const currentUser = await prisma.user.findUnique({
      where: { id: user.userId },
      select: { email: true },
    });

    if (
      !currentUser?.email ||
      currentUser.email.trim().toLowerCase() !== invite.email.trim().toLowerCase()
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "This invitation was sent to a different email address",
        },
        { status: 403 }
      );
    }

    // Check if the user is already a member of this organization
    const existingMember = await prisma.organizationMember.findFirst({
      where: { userId: user.userId, organizationId: invite.organizationId },
    });

    if (existingMember) {
      await prisma.organizationInvite.delete({ where: { token } });
      return NextResponse.json(
        {
          success: true,
          data: { organization: invite.Organization },
          message: "You are already a member of this organization",
        },
        { status: 200 }
      );
    }

    const otherMembership = await prisma.organizationMember.findFirst({
      where: {
        userId: user.userId,
        organizationId: { not: invite.organizationId },
      },
      select: { id: true },
    });

    if (otherMembership) {
      return NextResponse.json(
        {
          success: false,
          message:
            "You already belong to an organization. Leave your current organization before joining another.",
        },
        { status: 409 }
      );
    }

    // Add user as OrganizationMember and consume invite atomically
    const newMember = await prisma.$transaction(async (tx) => {
      const member = await tx.organizationMember.create({
        data: {
          userId: user.userId,
          organizationId: invite.organizationId,
          role: invite.role,
          title: invite.title,
        },
      });

      await tx.organizationInvite.delete({ where: { token } });
      return member;
    });

    return NextResponse.json(
      {
        success: true,
        data: {
          member: newMember,
          organization: invite.Organization,
        },
        message: `Successfully joined ${invite.Organization.name}!`,
      },
      { status: 200 }
    );
  });
