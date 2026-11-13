import { withAuth } from "@/lib/api-handler";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import {
  allocateNextNumber,
  generateShareToken,
  getOrganizationIdForUser,
} from "@/lib/utils/helperFunctions";

export const POST = withAuth<{ id: string }>(async (_req, user, context) => {
  const organizationId = user.orgId || await getOrganizationIdForUser(user.userId);
  if (!organizationId) {
    return NextResponse.json({ message: "Organization not found" }, { status: 401 });
  }

  const projectId = (await context.params).id;

  const project = await prisma.project.findFirst({
    where: { id: projectId, organizationId },
    include: { ProjectItem: true, Client: true, Organization: true },
  });

  if (!project) {
    return NextResponse.json({ message: "Project not found" }, { status: 404 });
  }
  if (project.ProjectItem.length === 0) {
    return NextResponse.json({ message: "Project has no items to invoice" }, { status: 400 });
  }

  const subtotal = project.ProjectItem.reduce(
    (sum, item) => sum + Number(item.total),
    0,
  );
  const taxTotal = 0;
  const discount = 0;
  const total = subtotal + taxTotal - discount;

  const issueDate = new Date();
  const dueDate = new Date();
  dueDate.setDate(dueDate.getDate() + 14);

  const invoice = await prisma.$transaction(async (tx) => {
    const nextNumber = await allocateNextNumber(
      tx,
      organizationId,
      "INV",
      project.Organization?.invoicePrefix || "INV"
    );

    return tx.invoice.create({
      data: {
        organizationId,
        projectId: project.id,
        clientId: project.clientId,
        number: nextNumber,
        shareToken: generateShareToken(),
        status: "DRAFT",
        currency: project.currency || "USD",
        issueDate,
        dueDate,
        subtotal,
        taxTotal,
        discount,
        total,
        updatedAt: new Date(),
        issuerName: project.Organization?.name || "Organization",
        issuerCompany: project.Organization?.name || "",
        issuerAddress:
          (project.Organization?.address as Prisma.InputJsonValue | null) || {},
        clientName: project.Client?.name || "",
        clientCompany: project.Client?.companyName || "",
        clientAddress:
          (project.Client?.address as Prisma.InputJsonValue | null) || {},
        InvoiceItem: {
          create: project.ProjectItem.map((item) => ({
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            total: item.total,
          })),
        },
      },
    });
  });

  return NextResponse.json({ statusCode: 201, data: invoice, message: "Invoice generated", success: true }, { status: 201 });
});
