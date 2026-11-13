import { withAuth } from "@/lib/api-handler";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOrganizationIdForUser } from "@/lib/utils/helperFunctions";

export const GET = withAuth(async (_req, user) => {
  const organizationId = user.orgId || await getOrganizationIdForUser(user.userId);
  if (!organizationId) {
    return NextResponse.json(
      { success: false, message: "Organization not found for user" },
      { status: 404 }
    );
  }

  const now = new Date();
  const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const [
    organization,
    clientsCount,
    invoiceGroups,
    quotationGroups,
    projectGroups,
    paidAgg,
    outstandingAgg,
    overdueAgg,
    openQuotationsAgg,
    recentInvoicesRaw,
    overdueInvoices,
    expiringQuotations,
    recentClientsRaw,
  ] = await Promise.all([
    prisma.organization.findUnique({
      where: { id: organizationId },
      select: { name: true, defaultCurrency: true, logoUrl: true },
    }),
    prisma.client.count({ where: { organizationId } }),
    prisma.invoice.groupBy({
      by: ["status"],
      where: { organizationId },
      _count: { id: true },
    }),
    prisma.quotation.groupBy({
      by: ["status"],
      where: { organizationId },
      _count: { id: true },
    }),
    prisma.project.groupBy({
      by: ["status"],
      where: { organizationId },
      _count: { id: true },
    }),
    prisma.invoice.aggregate({
      where: { organizationId, status: "PAID" },
      _sum: { total: true },
    }),
    prisma.invoice.aggregate({
      where: {
        organizationId,
        status: "SENT",
        OR: [{ dueDate: null }, { dueDate: { gte: now } }],
      },
      _sum: { total: true },
    }),
    prisma.invoice.aggregate({
      where: {
        organizationId,
        status: "SENT",
        dueDate: { lt: now },
      },
      _sum: { total: true },
      _count: { id: true },
    }),
    prisma.quotation.aggregate({
      where: {
        organizationId,
        status: { in: ["DRAFT", "SENT"] },
      },
      _sum: { total: true },
      _count: { id: true },
    }),
    prisma.invoice.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        number: true,
        status: true,
        currency: true,
        total: true,
        issueDate: true,
        dueDate: true,
        clientName: true,
        clientCompany: true,
      },
    }),
    prisma.invoice.findMany({
      where: {
        organizationId,
        status: "SENT",
        dueDate: { lt: now },
      },
      orderBy: { dueDate: "asc" },
      take: 4,
      select: {
        id: true,
        number: true,
        clientName: true,
        total: true,
        currency: true,
        dueDate: true,
      },
    }),
    prisma.quotation.findMany({
      where: {
        organizationId,
        status: { in: ["DRAFT", "SENT"] },
        validUntil: { gte: now, lte: sevenDaysFromNow },
      },
      orderBy: { validUntil: "asc" },
      take: 3,
      select: {
        id: true,
        number: true,
        clientName: true,
        total: true,
        currency: true,
        validUntil: true,
      },
    }),
    prisma.client.findMany({
      where: { organizationId },
      take: 5,
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        email: true,
        companyName: true,
        _count: {
          select: {
            Invoice: true,
            Project: true,
          },
        },
      },
    }),
  ]);

  const defaultCurrency = organization?.defaultCurrency || "INR";

  const recentInvoices = recentInvoicesRaw.map((inv) => ({
    id: inv.id,
    number: inv.number,
    status: inv.status,
    isOverdue: inv.status === "SENT" && !!inv.dueDate && inv.dueDate < now,
    currency: inv.currency,
    total: Number(inv.total),
    issueDate: inv.issueDate,
    dueDate: inv.dueDate,
    clientName: inv.clientName,
    clientCompany: inv.clientCompany,
  }));

  const attentionItems = [
    ...overdueInvoices
      .filter((inv): inv is typeof inv & { dueDate: Date } => inv.dueDate !== null)
      .map((inv) => ({
        id: `inv-${inv.id}`,
        kind: "OVERDUE_INVOICE" as const,
        title: inv.number,
        subtitle: `${inv.clientName} · Overdue`,
        amount: Number(inv.total),
        currency: inv.currency,
        date: inv.dueDate,
        href: `/invoices/${inv.id}`,
      })),
    ...expiringQuotations
      .filter((quo): quo is typeof quo & { validUntil: Date } => quo.validUntil !== null)
      .map((quo) => ({
        id: `quo-${quo.id}`,
        kind: "EXPIRING_QUOTATION" as const,
        title: quo.number,
        subtitle: `${quo.clientName} · Expiring soon`,
        amount: Number(quo.total),
        currency: quo.currency,
        date: quo.validUntil,
        href: `/quotations/${quo.id}`,
      })),
  ].slice(0, 5);

  const recentClients = recentClientsRaw.map((client) => ({
    id: client.id,
    name: client.name,
    email: client.email,
    companyName: client.companyName,
    invoiceCount: client._count.Invoice,
    projectCount: client._count.Project,
  }));

  const toStatusMap = <T extends string>(
    groups: Array<{ status: T; _count: { id: number } }>
  ): Record<string, number> =>
    groups.reduce<Record<string, number>>((acc, g) => {
      acc[g.status] = g._count.id;
      return acc;
    }, {});

  const invoiceBreakdown = toStatusMap(invoiceGroups);
  const quotationBreakdown = toStatusMap(quotationGroups);
  const projectBreakdown = toStatusMap(projectGroups);

  const invoicesCount =
    (invoiceBreakdown.PAID ?? 0) +
    (invoiceBreakdown.SENT ?? 0) +
    (invoiceBreakdown.DRAFT ?? 0) +
    (invoiceBreakdown.CANCELLED ?? 0);
  const quotationsCount =
    (quotationBreakdown.ACCEPTED ?? 0) +
    (quotationBreakdown.SENT ?? 0) +
    (quotationBreakdown.DRAFT ?? 0) +
    (quotationBreakdown.REJECTED ?? 0);
  const activeProjectsCount = projectBreakdown.ACTIVE ?? 0;
  const totalProjectsCount =
    activeProjectsCount +
    (projectBreakdown.ON_HOLD ?? 0) +
    (projectBreakdown.COMPLETED ?? 0) +
    (projectBreakdown.CANCELLED ?? 0);

  return NextResponse.json(
    {
      statusCode: 200,
      data: {
        organization: {
          name: organization?.name || "Your Studio",
          defaultCurrency,
          logoUrl: organization?.logoUrl || null,
        },
        clients: clientsCount,
        invoices: invoicesCount,
        quotations: quotationsCount,
        projects: activeProjectsCount,
        totalProjects: totalProjectsCount,
        breakdowns: {
          invoices: {
            paid: invoiceBreakdown.PAID ?? 0,
            sent: invoiceBreakdown.SENT ?? 0,
            draft: invoiceBreakdown.DRAFT ?? 0,
            cancelled: invoiceBreakdown.CANCELLED ?? 0,
          },
          quotations: {
            accepted: quotationBreakdown.ACCEPTED ?? 0,
            sent: quotationBreakdown.SENT ?? 0,
            draft: quotationBreakdown.DRAFT ?? 0,
            rejected: quotationBreakdown.REJECTED ?? 0,
          },
          projects: {
            active: activeProjectsCount,
            onHold: projectBreakdown.ON_HOLD ?? 0,
            completed: projectBreakdown.COMPLETED ?? 0,
            cancelled: projectBreakdown.CANCELLED ?? 0,
          },
        },
        financials: {
          currency: defaultCurrency,
          totalCollected: Number(paidAgg._sum.total ?? 0),
          outstanding: Number(outstandingAgg._sum.total ?? 0),
          overdueAmount: Number(overdueAgg._sum.total ?? 0),
          overdueCount: overdueAgg._count.id,
          openQuotationsTotal: Number(openQuotationsAgg._sum.total ?? 0),
          openQuotationsCount: openQuotationsAgg._count.id,
        },
        recentInvoices,
        attentionItems,
        recentClients,
      },
      message: "Dashboard stats fetched successfully",
      success: true,
    },
    { status: 200 }
  );
});
