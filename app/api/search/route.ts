import { withAuth } from "@/lib/api-handler";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getOrganizationIdForUser } from "@/lib/utils/helperFunctions";
import { formatCurrency } from "@/lib/utils/calculations";
import type { SearchApiResponse, SearchIndexItem } from "@/types";

const MAX_ITEMS_PER_ENTITY = 500;

function compactStrings(values: Array<string | null | undefined>): string[] {
  return values
    .map((v) => v?.trim() ?? "")
    .filter((v) => v.length > 0);
}

/** GET /api/search — lightweight org-scoped search index for client-side fuzzy matching. */
export const GET = withAuth(async (_req, user) => {
  const organizationId =
    user.orgId || (await getOrganizationIdForUser(user.userId));

  if (!organizationId) {
    return NextResponse.json(
      { success: false, message: "Organization not found for user" },
      { status: 404 }
    );
  }

  const now = new Date();

  const [invoices, quotations, clients, projects, members] = await Promise.all([
    prisma.invoice.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
      take: MAX_ITEMS_PER_ENTITY,
      select: {
        id: true,
        number: true,
        status: true,
        currency: true,
        issueDate: true,
        dueDate: true,
        total: true,
        clientName: true,
        clientCompany: true,
        clientEmail: true,
        clientPhone: true,
        notes: true,
        createdAt: true,
        Client: { select: { name: true, companyName: true } },
        InvoiceItem: { select: { description: true } },
      },
    }),
    prisma.quotation.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
      take: MAX_ITEMS_PER_ENTITY,
      select: {
        id: true,
        number: true,
        status: true,
        currency: true,
        validUntil: true,
        total: true,
        clientName: true,
        clientCompany: true,
        clientEmail: true,
        clientPhone: true,
        notes: true,
        createdAt: true,
        Client: { select: { name: true, companyName: true } },
        QuotationItem: { select: { description: true } },
      },
    }),
    prisma.client.findMany({
      where: { organizationId },
      orderBy: { name: "asc" },
      take: MAX_ITEMS_PER_ENTITY,
      select: {
        id: true,
        name: true,
        companyName: true,
        email: true,
        phoneNumber: true,
        taxId: true,
      },
    }),
    prisma.project.findMany({
      where: { organizationId },
      orderBy: { updatedAt: "desc" },
      take: MAX_ITEMS_PER_ENTITY,
      select: {
        id: true,
        name: true,
        description: true,
        status: true,
        currency: true,
        createdAt: true,
        updatedAt: true,
        Client: { select: { name: true, companyName: true } },
        ProjectItem: { select: { description: true } },
      },
    }),
    prisma.organizationMember.findMany({
      where: { organizationId },
      orderBy: { id: "asc" },
      select: {
        id: true,
        role: true,
        title: true,
        User: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    }),
  ]);

  const items: SearchIndexItem[] = [];

  for (const inv of invoices) {
    const isOverdue =
      inv.status === "SENT" && Boolean(inv.dueDate && inv.dueDate < now);
    const displayStatus = isOverdue ? "OVERDUE" : inv.status;
    const totalNum = Number(inv.total);
    const amountLabel = formatCurrency(totalNum, inv.currency);
    const clientName = inv.Client?.name || inv.clientName;
    const clientCompany = inv.Client?.companyName || inv.clientCompany;
    const subtitleParts = compactStrings([clientName, clientCompany]);

    items.push({
      id: `invoice:${inv.id}`,
      category: "invoice",
      title: inv.number,
      subtitle: subtitleParts.join(" · ") || "No client",
      href: `/invoices/${inv.id}`,
      status: displayStatus,
      amountLabel,
      date: inv.createdAt.toISOString(),
      searchFields: {
        primary: [inv.number],
        secondary: compactStrings([
          clientName,
          clientCompany,
          inv.clientName,
          inv.clientCompany,
        ]),
        meta: compactStrings([
          displayStatus,
          inv.status,
          String(totalNum),
          amountLabel,
          inv.clientEmail,
          inv.clientPhone,
          inv.currency,
        ]),
        lineItems: compactStrings(inv.InvoiceItem.map((li) => li.description)),
        notes: compactStrings([inv.notes]),
      },
    });
  }

  for (const quo of quotations) {
    const isExpired =
      quo.status === "SENT" && Boolean(quo.validUntil && quo.validUntil < now);
    const displayStatus = isExpired ? "EXPIRED" : quo.status;
    const totalNum = Number(quo.total);
    const amountLabel = formatCurrency(totalNum, quo.currency);
    const clientName = quo.Client?.name || quo.clientName;
    const clientCompany = quo.Client?.companyName || quo.clientCompany;
    const subtitleParts = compactStrings([clientName, clientCompany]);

    items.push({
      id: `quotation:${quo.id}`,
      category: "quotation",
      title: quo.number,
      subtitle: subtitleParts.join(" · ") || "No client",
      href: `/quotations/${quo.id}`,
      status: displayStatus,
      amountLabel,
      date: quo.createdAt.toISOString(),
      searchFields: {
        primary: [quo.number],
        secondary: compactStrings([
          clientName,
          clientCompany,
          quo.clientName,
          quo.clientCompany,
        ]),
        meta: compactStrings([
          displayStatus,
          quo.status,
          String(totalNum),
          amountLabel,
          quo.clientEmail,
          quo.clientPhone,
          quo.currency,
        ]),
        lineItems: compactStrings(quo.QuotationItem.map((li) => li.description)),
        notes: compactStrings([quo.notes]),
      },
    });
  }

  for (const client of clients) {
    const subtitleParts = compactStrings([
      client.companyName,
      client.email,
      client.phoneNumber,
    ]);

    items.push({
      id: `client:${client.id}`,
      category: "client",
      title: client.name,
      subtitle: subtitleParts.slice(0, 2).join(" · ") || "Client",
      href: `/clients/${client.id}`,
      searchFields: {
        primary: [client.name],
        secondary: compactStrings([client.companyName]),
        meta: compactStrings([client.email, client.phoneNumber, client.taxId]),
      },
    });
  }

  for (const project of projects) {
    const subtitleParts = compactStrings([
      project.Client?.name,
      project.Client?.companyName,
    ]);

    items.push({
      id: `project:${project.id}`,
      category: "project",
      title: project.name,
      subtitle: subtitleParts.join(" · ") || "Internal project",
      href: `/projects/${project.id}`,
      status: project.status,
      date: project.updatedAt.toISOString(),
      searchFields: {
        primary: [project.name],
        secondary: compactStrings([
          project.Client?.name,
          project.Client?.companyName,
        ]),
        meta: compactStrings([project.status, project.currency]),
        lineItems: compactStrings(project.ProjectItem.map((li) => li.description)),
        notes: compactStrings([project.description]),
      },
    });
  }

  for (const member of members) {
    const displayName =
      member.User.name?.trim() || member.User.email.split("@")[0];
    const subtitleParts = compactStrings([member.User.email, member.title]);

    items.push({
      id: `team:${member.id}`,
      category: "team",
      title: displayName,
      subtitle: subtitleParts.join(" · "),
      href: "/team",
      badge: member.role,
      searchFields: {
        primary: [displayName],
        secondary: compactStrings([member.title]),
        meta: compactStrings([member.User.email, member.role]),
      },
    });
  }

  const payload: SearchApiResponse = {
    items,
    generatedAt: now.toISOString(),
  };

  return NextResponse.json(
    {
      success: true,
      data: payload,
      message: "Search index fetched successfully",
    },
    { status: 200 }
  );
});
