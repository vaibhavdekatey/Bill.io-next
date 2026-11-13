import { withAuth } from "@/lib/api-handler";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { getOrganizationIdForUser, isOrgAdminOrOwner } from "@/lib/utils/helperFunctions";

// GET /api/organization — fetch current org data
export const GET = withAuth(async (_req, user) => {
  const organizationId = user.orgId || await getOrganizationIdForUser(user.userId);

  const org = await prisma.organization.findUnique({
    where: { id: organizationId },
  });

  if (!org) {
    return NextResponse.json(
      { success: false, message: "Organization not found" },
      { status: 404 }
    );
  }

  return NextResponse.json(
    { success: true, data: org, message: "Organization fetched successfully" },
    { status: 200 }
  );
});

// PATCH /api/organization — update org details
export const PATCH = withAuth(async (req, user) => {
  const organizationId = user.orgId || await getOrganizationIdForUser(user.userId);

  const isAdmin = await isOrgAdminOrOwner(user.userId, organizationId, user.orgRole);
  if (!isAdmin) {
    return NextResponse.json(
      { success: false, message: "Only organization Owners or Admins can update organization settings" },
      { status: 403 }
    );
  }
  const body = await req.json();

  const normalizeField = (v: unknown) =>
    typeof v === "string" ? v.trim() || null : undefined;

  const name = normalizeField(body.name);
  const email = normalizeField(body.email);
  const phone = normalizeField(body.phone);
  const website = normalizeField(body.website);
  const taxId = normalizeField(body.taxId);

  const defaultCurrency = normalizeField(body.defaultCurrency);
  const defaultPaymentTerms = normalizeField(body.defaultPaymentTerms);
  const defaultNotes = typeof body.defaultNotes === "string" ? body.defaultNotes : undefined;
  const defaultTerms = typeof body.defaultTerms === "string" ? body.defaultTerms : undefined;
  const invoicePrefix = normalizeField(body.invoicePrefix);
  const quotationPrefix = normalizeField(body.quotationPrefix);

  const data: Prisma.OrganizationUpdateInput = {};
  if (name !== undefined) {
    if (!name) {
      return NextResponse.json(
        { success: false, message: "Organization name cannot be empty" },
        { status: 400 }
      );
    }
    data.name = name;
  }
  if (email !== undefined) data.email = email;
  if (phone !== undefined) data.phone = phone;
  if (website !== undefined) data.website = website;
  if (taxId !== undefined) data.taxId = taxId;

  if (defaultCurrency !== undefined && defaultCurrency !== null) {
    data.defaultCurrency = defaultCurrency;
  }
  if (body.defaultTaxRate !== undefined) data.defaultTaxRate = Number(body.defaultTaxRate) || 0;
  if (defaultPaymentTerms !== undefined && defaultPaymentTerms !== null) {
    data.defaultPaymentTerms = defaultPaymentTerms;
  }
  if (defaultNotes !== undefined) data.defaultNotes = defaultNotes;
  if (defaultTerms !== undefined) data.defaultTerms = defaultTerms;
  if (invoicePrefix !== undefined && invoicePrefix !== null) {
    data.invoicePrefix = invoicePrefix;
  }
  if (quotationPrefix !== undefined && quotationPrefix !== null) {
    data.quotationPrefix = quotationPrefix;
  }

  if (body.bankDetails !== undefined) {
    data.bankDetails = body.bankDetails;
  }

  // Address: accept structured object
  if (body.address !== undefined) {
    data.address = body.address;
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json(
      { success: false, message: "No fields to update" },
      { status: 400 }
    );
  }

  const updated = await prisma.organization.update({
    where: { id: organizationId },
    data,
  });

  return NextResponse.json(
    { success: true, data: updated, message: "Organization updated successfully" },
    { status: 200 }
  );
});
