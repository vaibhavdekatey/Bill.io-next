import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import type { AddressInput, LineItemInput } from "@/types";
import { ApiError } from "./ApiError";
import crypto from "crypto";

import { normalize } from "./calculations";

export interface ResolveClientBody {
  clientId?: string | null;
  saveClient?: boolean;
  clientName?: string | null;
  clientCompany?: string | null;
  clientEmail?: string | null;
  clientPhone?: string | null;
  clientTaxId?: string | null;
  clientAddress?: AddressInput;
}

export * from "./calculations";

export const generateShareToken = (): string => {
  return crypto.randomBytes(16).toString("hex");
};

const formatDocumentNumber = (
  prefix: string,
  sequenceNumber: number
): string => `${prefix}-${String(sequenceNumber).padStart(3, "0")}`;

export const previewNextNumber = async (
  organizationId: string,
  str: "INV" | "QUO",
  customPrefix?: string
): Promise<string> => {
  const isInvoice = str === "INV";
  const org = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: {
      invoicePrefix: true,
      quotationPrefix: true,
      nextInvoiceSeq: true,
      nextQuotationSeq: true,
    },
  });

  const prefix =
    (customPrefix && customPrefix.trim()) ||
    (isInvoice ? org?.invoicePrefix : org?.quotationPrefix)?.trim() ||
    (isInvoice ? "INV" : "QUO");

  const nextSeq = isInvoice
    ? (org?.nextInvoiceSeq ?? 1)
    : (org?.nextQuotationSeq ?? 1);

  return formatDocumentNumber(prefix, nextSeq);
};

export const allocateNextNumber = async (
  tx: Prisma.TransactionClient,
  organizationId: string,
  str: "INV" | "QUO",
  customPrefix?: string
): Promise<string> => {
  const isInvoice = str === "INV";
  const updatedOrg = await tx.organization.update({
    where: { id: organizationId },
    data: isInvoice
      ? { nextInvoiceSeq: { increment: 1 } }
      : { nextQuotationSeq: { increment: 1 } },
    select: {
      invoicePrefix: true,
      quotationPrefix: true,
      nextInvoiceSeq: true,
      nextQuotationSeq: true,
    },
  });

  const prefix =
    (customPrefix && customPrefix.trim()) ||
    (isInvoice ? updatedOrg.invoicePrefix : updatedOrg.quotationPrefix)?.trim() ||
    (isInvoice ? "INV" : "QUO");

  const allocatedSeq =
    (isInvoice ? updatedOrg.nextInvoiceSeq : updatedOrg.nextQuotationSeq) - 1;

  return formatDocumentNumber(prefix, allocatedSeq);
};

export const getOrganizationIdForUser = async (userId: string, cachedOrgId?: string) => {
  if (cachedOrgId) return cachedOrgId;

  const membership = await prisma.organizationMember.findFirst({
    where: { userId },
    select: { organizationId: true },
  });

  if (!membership) {
    throw new ApiError(404, "No organization membership found");
  }

  return membership.organizationId;
};

export const getUserRoleInOrg = async (userId: string, organizationId: string): Promise<string> => {
  const member = await prisma.organizationMember.findFirst({
    where: { userId, organizationId },
    select: { role: true },
  });
  return member?.role?.toUpperCase() || "MEMBER";
};

export const isOrgAdminOrOwner = async (
  userId: string,
  organizationId: string,
  cachedRole?: string,
): Promise<boolean> => {
  if (cachedRole !== undefined && cachedRole !== null) {
    const roleUpper = cachedRole.toUpperCase();
    return roleUpper === "OWNER" || roleUpper === "ADMIN";
  }
  const role = await getUserRoleInOrg(userId, organizationId);
  return ["OWNER", "ADMIN"].includes(role);
};

export const resolveClient = async (
  organizationId: string,
  body: ResolveClientBody
) => {
  if (body.clientId) {
    const existingClient = await prisma.client.findFirst({
      where: {
        id: body.clientId,
        organizationId,
      },
    });

    if (!existingClient) {
      throw new ApiError(404, "Client not found");
    }

    return existingClient;
  }

  if (!body.saveClient) {
    return null;
  }

  const clientName = normalize(body.clientName);
  const companyName = normalize(body.clientCompany);
  const email = normalize(body.clientEmail);
  const phoneNumber = normalize(body.clientPhone);
  const taxId = normalize(body.clientTaxId);

  if (!clientName) {
    throw new ApiError(400, "Client name is required");
  }

  let existingClient = null;

  if (email) {
    existingClient = await prisma.client.findFirst({
      where: {
        organizationId,
        email,
      },
    });
  }

  if (!existingClient && taxId) {
    existingClient = await prisma.client.findFirst({
      where: {
        organizationId,
        taxId,
      },
    });
  }

  if (!existingClient) {
    existingClient = await prisma.client.findFirst({
      where: {
        organizationId,
        name: clientName,
      },
    });
  }

  if (existingClient) {
    return existingClient;
  }

  return prisma.client.create({
    data: {
      organizationId,
      name: clientName,
      companyName,
      email,
      phoneNumber,
      taxId,
      address: (body.clientAddress ?? undefined) as
        | Prisma.InputJsonValue
        | undefined,
    },
  });
};

export const formatAddress = (addr: AddressInput) => {
  if (!addr) return "-";
  if (typeof addr === "string") return addr;
  if (typeof addr === "object") {
    // Handle old format
    if (addr.full) return addr.full;
    if (addr.address) return addr.address;

    const lines = [addr.line1, addr.line2, addr.line3].filter(Boolean);
    const cityStateZip = [addr.city, addr.state, addr.pincode]
      .filter(Boolean)
      .join(", ");
    if (cityStateZip) lines.push(cityStateZip);

    return lines.join("\n");
  }
  return "-";
};

export const mapLineItemsForCreate = (items: LineItemInput[]) =>
  items.map((item) => {
    const quantity = Number(item.quantity);
    const unitPrice = Number(item.unitPrice ?? item.rate ?? 0);
    return {
      description: item.description.trim(),
      quantity,
      unitPrice,
      taxPercent: Number(item.taxPercent) || 0,
      total: quantity * unitPrice,
    };
  });
