"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import api from "@/lib/axios";
import { getErrorMessage } from "@/lib/utils/errors";
import { formatCurrency } from "@/lib/utils/calculations";
import { Button } from "@/components/Button";
import PillLink from "@/components/PillLink";
import StatusPill from "@/components/StatusPill";
import { ClientProfileSkeleton } from "@/components/Skeleton";
import type { AddressData, AddressInput } from "@/types";

type ClientProject = {
  id: string;
  name: string;
  description?: string | null;
  currency: string;
  status: string;
  createdAt: string;
};

type ClientInvoice = {
  id: string;
  number: string;
  status: string;
  currency: string;
  total: number | string;
  issueDate: string;
  dueDate?: string | null;
};

type ClientQuotation = {
  id: string;
  number: string;
  status: string;
  currency: string;
  total: number | string;
  createdAt: string;
  validUntil?: string | null;
};

type ClientDetail = {
  id: string;
  name: string;
  companyName?: string | null;
  email?: string | null;
  phoneNumber?: string | null;
  taxId?: string | null;
  address?: AddressInput;
  defaultCurrency?: string;
  Project: ClientProject[];
  Invoice: ClientInvoice[];
  Quotation: ClientQuotation[];
};

type ClientFormState = {
  name: string;
  companyName: string;
  email: string;
  phoneNumber: string;
  taxId: string;
  address: {
    line1: string;
    line2: string;
    line3: string;
    city: string;
    state: string;
    pincode: string;
  };
};

type ActivityTab = "ALL" | "INVOICES" | "QUOTATIONS" | "PROJECTS";

type ActivityItem = {
  id: string;
  kind: "INVOICE" | "QUOTATION" | "PROJECT";
  tag: "INV" | "QUO" | "PRJ";
  title: string;
  subtitle: string;
  status: string;
  amountLabel: string | null;
  href: string;
  sortTime: number;
};

const EMPTY_FORM: ClientFormState = {
  name: "",
  companyName: "",
  email: "",
  phoneNumber: "",
  taxId: "",
  address: {
    line1: "",
    line2: "",
    line3: "",
    city: "",
    state: "",
    pincode: "",
  },
};

function parseAddressToForm(addr: AddressInput): ClientFormState["address"] {
  if (typeof addr === "string") {
    return { ...EMPTY_FORM.address, line1: addr };
  }
  if (addr && typeof addr === "object") {
    const a = addr as AddressData;
    return {
      line1: a.line1 || a.address || a.full || "",
      line2: a.line2 || "",
      line3: a.line3 || "",
      city: a.city || "",
      state: a.state || "",
      pincode: a.pincode || "",
    };
  }
  return { ...EMPTY_FORM.address };
}

function formatAddressLines(addr: AddressInput): string[] {
  if (!addr) return [];
  if (typeof addr === "string") {
    return addr.trim() ? [addr.trim()] : [];
  }
  if (typeof addr === "object") {
    const a = addr as AddressData;
    if (a.full?.trim()) return [a.full.trim()];
    if (a.address?.trim()) return [a.address.trim()];

    const lines = [a.line1, a.line2, a.line3]
      .map((part) => part?.trim())
      .filter((part): part is string => Boolean(part));

    const cityState = [a.city, a.state]
      .map((part) => part?.trim())
      .filter((part): part is string => Boolean(part))
      .join(", ");
    const pincode = a.pincode?.trim();
    const locationLine = [cityState, pincode].filter(Boolean).join(" - ");

    if (locationLine) lines.push(locationLine);
    return lines;
  }
  return [];
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "CL";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatShortDate(value?: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getEffectiveInvoiceStatus(inv: ClientInvoice, nowMs: number): string {
  const upper = inv.status.toUpperCase();
  if (upper === "SENT" && inv.dueDate) {
    const dueMs = new Date(inv.dueDate).getTime();
    if (!Number.isNaN(dueMs) && dueMs < nowMs) return "OVERDUE";
  }
  return upper;
}

function getEffectiveQuotationStatus(
  quo: ClientQuotation,
  nowMs: number,
): string {
  const upper = quo.status.toUpperCase();
  if (upper === "SENT" && quo.validUntil) {
    const validMs = new Date(quo.validUntil).getTime();
    if (!Number.isNaN(validMs) && validMs < nowMs) return "EXPIRED";
  }
  return upper;
}

export default function ClientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [client, setClient] = useState<ClientDetail | null>(null);
  const [snapshotNowMs, setSnapshotNowMs] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [activeTab, setActiveTab] = useState<ActivityTab>("ALL");
  const [copiedTaxId, setCopiedTaxId] = useState(false);

  // Edit modal state
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [form, setForm] = useState<ClientFormState>(EMPTY_FORM);

  // Delete modal state
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    if (!id) return;
    let cancelled = false;

    const loadClient = async () => {
      try {
        setLoading(true);
        const res = await api.get(`/clients/${id}`);
        if (cancelled) return;
        const data: ClientDetail = res.data.data;
        setSnapshotNowMs(Date.now());
        setClient(data);
        setForm({
          name: data.name || "",
          companyName: data.companyName || "",
          email: data.email || "",
          phoneNumber: data.phoneNumber || "",
          taxId: data.taxId || "",
          address: parseAddressToForm(data.address),
        });
        setError("");
      } catch (err: unknown) {
        if (cancelled) return;
        setError(getErrorMessage(err, "Failed to load client profile"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadClient();
    return () => {
      cancelled = true;
    };
  }, [id, reloadKey]);

  const metrics = useMemo(() => {
    if (!client) {
      return {
        primaryCurrency: "INR",
        collectedTotal: 0,
        paidCount: 0,
        outstandingTotal: 0,
        sentCount: 0,
        overdueCount: 0,
        activeProjectsCount: 0,
        totalProjectsCount: 0,
        acceptedQuotationsCount: 0,
        totalQuotationsCount: 0,
      };
    }

    const nowMs = snapshotNowMs;
    const invoices = client.Invoice || [];
    const quotations = client.Quotation || [];
    const projects = client.Project || [];

    const primaryCurrency =
      client.defaultCurrency ||
      invoices[0]?.currency ||
      quotations[0]?.currency ||
      "INR";

    let collectedTotal = 0;
    let paidCount = 0;
    let outstandingTotal = 0;
    let sentCount = 0;
    let overdueCount = 0;

    for (const inv of invoices) {
      const amount = Number(inv.total) || 0;
      const effective = getEffectiveInvoiceStatus(inv, nowMs);
      if (effective === "PAID") {
        collectedTotal += amount;
        paidCount += 1;
      } else if (effective === "SENT" || effective === "OVERDUE") {
        outstandingTotal += amount;
        sentCount += 1;
        if (effective === "OVERDUE") overdueCount += 1;
      }
    }

    const activeProjectsCount = projects.filter(
      (p) => p.status.toUpperCase() === "ACTIVE",
    ).length;

    const acceptedQuotationsCount = quotations.filter(
      (q) => q.status.toUpperCase() === "ACCEPTED",
    ).length;

    return {
      primaryCurrency,
      collectedTotal,
      paidCount,
      outstandingTotal,
      sentCount,
      overdueCount,
      activeProjectsCount,
      totalProjectsCount: projects.length,
      acceptedQuotationsCount,
      totalQuotationsCount: quotations.length,
    };
  }, [client, snapshotNowMs]);

  const activityItems = useMemo<ActivityItem[]>(() => {
    if (!client) return [];
    const nowMs = snapshotNowMs;
    const fallbackCurrency = metrics.primaryCurrency;

    const invoiceItems: ActivityItem[] = (client.Invoice || []).map((inv) => {
      const effective = getEffectiveInvoiceStatus(inv, nowMs);
      const issued = formatShortDate(inv.issueDate);
      const due = formatShortDate(inv.dueDate);
      const parts = [
        issued ? `Issued ${issued}` : null,
        due ? `Due ${due}` : null,
      ].filter(Boolean);

      return {
        id: `inv-${inv.id}`,
        kind: "INVOICE",
        tag: "INV",
        title: inv.number,
        subtitle: parts.join(" · ") || "Invoice",
        status: effective,
        amountLabel: formatCurrency(
          Number(inv.total) || 0,
          inv.currency || fallbackCurrency,
        ),
        href: `/invoices/${inv.id}`,
        sortTime: inv.issueDate ? new Date(inv.issueDate).getTime() : 0,
      };
    });

    const quotationItems: ActivityItem[] = (client.Quotation || []).map(
      (quo) => {
        const effective = getEffectiveQuotationStatus(quo, nowMs);
        const created = formatShortDate(quo.createdAt);
        const valid = formatShortDate(quo.validUntil);
        const parts = [
          created ? `Created ${created}` : null,
          valid ? `Valid until ${valid}` : null,
        ].filter(Boolean);

        return {
          id: `quo-${quo.id}`,
          kind: "QUOTATION",
          tag: "QUO",
          title: quo.number,
          subtitle: parts.join(" · ") || "Quotation",
          status: effective,
          amountLabel: formatCurrency(
            Number(quo.total) || 0,
            quo.currency || fallbackCurrency,
          ),
          href: `/quotations/${quo.id}`,
          sortTime: quo.createdAt ? new Date(quo.createdAt).getTime() : 0,
        };
      },
    );

    const projectItems: ActivityItem[] = (client.Project || []).map((proj) => {
      const created = formatShortDate(proj.createdAt);
      return {
        id: `prj-${proj.id}`,
        kind: "PROJECT",
        tag: "PRJ",
        title: proj.name,
        subtitle: created ? `Created ${created}` : "Project workspace",
        status: proj.status,
        amountLabel: null,
        href: `/projects/${proj.id}`,
        sortTime: proj.createdAt ? new Date(proj.createdAt).getTime() : 0,
      };
    });

    const combined = [...invoiceItems, ...quotationItems, ...projectItems].sort(
      (a, b) => b.sortTime - a.sortTime,
    );

    if (activeTab === "INVOICES") {
      return combined.filter((item) => item.kind === "INVOICE");
    }
    if (activeTab === "QUOTATIONS") {
      return combined.filter((item) => item.kind === "QUOTATION");
    }
    if (activeTab === "PROJECTS") {
      return combined.filter((item) => item.kind === "PROJECT");
    }
    return combined;
  }, [client, metrics.primaryCurrency, activeTab, snapshotNowMs]);

  const addressLines = useMemo(
    () => formatAddressLines(client?.address),
    [client?.address],
  );

  const handleOpenEdit = () => {
    if (!client) return;
    setForm({
      name: client.name || "",
      companyName: client.companyName || "",
      email: client.email || "",
      phoneNumber: client.phoneNumber || "",
      taxId: client.taxId || "",
      address: parseAddressToForm(client.address),
    });
    setFormError("");
    setIsEditOpen(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setFormError("Client name is required");
      return;
    }

    try {
      setSubmitting(true);
      setFormError("");
      await api.put(`/clients/${id}`, {
        name: form.name.trim(),
        companyName: form.companyName.trim(),
        email: form.email.trim(),
        phoneNumber: form.phoneNumber.trim(),
        taxId: form.taxId.trim(),
        address: form.address,
      });
      setIsEditOpen(false);
      setReloadKey((k) => k + 1);
    } catch (err: unknown) {
      setFormError(getErrorMessage(err, "Failed to update client"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenDelete = () => {
    setDeleteError("");
    setIsDeleteOpen(true);
  };

  const handleDelete = async () => {
    try {
      setDeleting(true);
      setDeleteError("");
      await api.delete(`/clients/${id}`);
      router.push("/clients");
    } catch (err: unknown) {
      setDeleteError(
        getErrorMessage(err, "Failed to delete client. Admin access required."),
      );
      setDeleting(false);
    }
  };

  const handleCopyTaxId = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedTaxId(true);
      setTimeout(() => setCopiedTaxId(false), 1800);
    } catch {
      // Clipboard unavailable in insecure context
    }
  };

  if (loading) {
    return <ClientProfileSkeleton />;
  }

  if (error || !client) {
    return (
      <div className="w-full py-10 px-4 md:px-12">
        <div className="p-8 rounded-xl bg-neutral-950 border border-neutral-800/60 text-center flex flex-col items-center gap-4">
          <p className="text-red-400 text-sm">{error || "Client not found"}</p>
          <PillLink href="/clients" hrefTitle="Back to Clients" varient="main" />
        </div>
      </div>
    );
  }

  const totalDocsCount =
    (client.Invoice?.length || 0) +
    (client.Quotation?.length || 0) +
    (client.Project?.length || 0);

  const tabs: { key: ActivityTab; label: string; count: number }[] = [
    { key: "ALL", label: "All", count: totalDocsCount },
    { key: "INVOICES", label: "Invoices", count: client.Invoice?.length || 0 },
    {
      key: "QUOTATIONS",
      label: "Quotations",
      count: client.Quotation?.length || 0,
    },
    { key: "PROJECTS", label: "Projects", count: client.Project?.length || 0 },
  ];

  return (
    <div className="w-full py-8 px-4 md:px-12 flex flex-col gap-6">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <Link
          href="/clients"
          className="inline-flex items-center gap-2 text-sm text-neutral-400 hover:text-neutral-100 transition-colors w-fit"
        >
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M15 19l-7-7 7-7"
            />
          </svg>
          Back to Clients
        </Link>

        <div className="flex flex-wrap items-center gap-2.5">
          <PillLink
            href={`/quotations/new?clientId=${client.id}`}
            hrefTitle="New Quotation"
            varient="main"
            arrow={false}
            plus={true}
          />
          <PillLink
            href={`/invoices/new?clientId=${client.id}`}
            hrefTitle="New Invoice"
            arrow={false}
            plus={true}
          />
          <Button variant="secondary" onClick={handleOpenEdit}>
            Edit
          </Button>
          <Button variant="danger" onClick={handleOpenDelete}>
            Delete
          </Button>
        </div>
      </div>

      {/* Client Hero Header */}
      <div className="p-6 md:p-8 rounded-xl bg-neutral-950 border border-neutral-800/60 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-start sm:items-center gap-4 md:gap-5">
          <div className="w-14 h-14 md:w-16 md:h-16 rounded-lg bg-neutral-900 border border-neutral-800/60 flex items-center justify-center text-lg md:text-xl font-medium text-neutral-200 tracking-tight shrink-0">
            {getInitials(client.name)}
          </div>
          <div className="flex flex-col gap-1.5 min-w-0">
            <h1 className="text-2xl md:text-4xl font-light -tracking-[0.04em] text-neutral-100 leading-tight truncate">
              {client.name}
            </h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-neutral-400">
              <span>{client.companyName || "Independent Client"}</span>
              {client.taxId && (
                <>
                  <span className="text-neutral-700">·</span>
                  <span className="font-mono text-xs text-neutral-300">
                    GSTIN / Tax ID: {client.taxId}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {client.email && (
            <a
              href={`mailto:${client.email}`}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-neutral-900/60 border border-neutral-800/60 text-xs text-neutral-300 hover:text-white hover:border-neutral-600 transition-colors"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
              {client.email}
            </a>
          )}
          {client.phoneNumber && (
            <a
              href={`tel:${client.phoneNumber}`}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-neutral-900/60 border border-neutral-800/60 text-xs text-neutral-300 hover:text-white hover:border-neutral-600 transition-colors"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              {client.phoneNumber}
            </a>
          )}
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl bg-neutral-950 border border-neutral-800/60 flex flex-col justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            <span className="text-[11px] uppercase tracking-[0.14em] text-neutral-400 font-medium">
              Collected
            </span>
          </div>
          <div className="text-2xl md:text-3xl font-light -tracking-[0.04em] text-neutral-100 tabular-nums">
            {formatCurrency(metrics.collectedTotal, metrics.primaryCurrency)}
          </div>
          <p className="text-xs text-neutral-500">
            {metrics.paidCount === 1
              ? "1 paid invoice"
              : `${metrics.paidCount} paid invoices`}
          </p>
        </div>

        <div className="p-5 rounded-xl bg-neutral-950 border border-neutral-800/60 flex flex-col justify-between gap-3">
          <div className="flex items-center gap-2">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                metrics.overdueCount > 0 ? "bg-red-400" : "bg-blue-400"
              }`}
            />
            <span className="text-[11px] uppercase tracking-[0.14em] text-neutral-400 font-medium">
              Outstanding
            </span>
          </div>
          <div className="text-2xl md:text-3xl font-light -tracking-[0.04em] text-neutral-100 tabular-nums">
            {formatCurrency(metrics.outstandingTotal, metrics.primaryCurrency)}
          </div>
          <p className="text-xs text-neutral-500">
            {metrics.overdueCount > 0 ? (
              <span className="text-red-400">
                {metrics.overdueCount} overdue of {metrics.sentCount} open
              </span>
            ) : metrics.sentCount === 0 ? (
              "No open invoices"
            ) : (
              `${metrics.sentCount} awaiting payment`
            )}
          </p>
        </div>

        <div className="p-5 rounded-xl bg-neutral-950 border border-neutral-800/60 flex flex-col justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-purple-400" />
            <span className="text-[11px] uppercase tracking-[0.14em] text-neutral-400 font-medium">
              Quotations
            </span>
          </div>
          <div className="text-2xl md:text-3xl font-light -tracking-[0.04em] text-neutral-100 tabular-nums">
            {metrics.totalQuotationsCount}
          </div>
          <p className="text-xs text-neutral-500">
            {metrics.acceptedQuotationsCount} accepted estimate
            {metrics.acceptedQuotationsCount === 1 ? "" : "s"}
          </p>
        </div>

        <div className="p-5 rounded-xl bg-neutral-950 border border-neutral-800/60 flex flex-col justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-teal-400" />
            <span className="text-[11px] uppercase tracking-[0.14em] text-neutral-400 font-medium">
              Projects
            </span>
          </div>
          <div className="text-2xl md:text-3xl font-light -tracking-[0.04em] text-neutral-100 tabular-nums">
            {metrics.activeProjectsCount}
            <span className="text-base text-neutral-500 ml-1.5">
              / {metrics.totalProjectsCount}
            </span>
          </div>
          <p className="text-xs text-neutral-500">
            {metrics.activeProjectsCount === 1
              ? "1 active workspace"
              : `${metrics.activeProjectsCount} active workspaces`}
          </p>
        </div>
      </div>

      {/* Main Content Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 8 cols: Activity & Documents Ledger */}
        <div className="lg:col-span-8 rounded-xl bg-neutral-950 border border-neutral-800/60 overflow-hidden">
          <div className="p-5 md:p-6 border-b border-neutral-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <h2 className="text-base font-medium text-neutral-100">
                Activity & Documents
              </h2>
              <span className="text-xs text-neutral-400 bg-neutral-900 border border-neutral-800/60 px-2 py-0.5 rounded-full tabular-nums">
                {activityItems.length}
              </span>
            </div>

            {/* Segmented Tab Filter */}
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-full bg-neutral-900/70 border border-neutral-800/60 w-fit">
              {tabs.map((tab) => {
                const isActive = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
                      isActive
                        ? "bg-neutral-100 text-neutral-950"
                        : "text-neutral-400 hover:text-neutral-200"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`text-[10px] tabular-nums ${
                        isActive ? "text-neutral-700" : "text-neutral-500"
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {activityItems.length === 0 ? (
            <div className="p-10 text-center flex flex-col items-center gap-4">
              <p className="text-sm text-neutral-400">
                {activeTab === "ALL" && "No invoices, quotations, or projects yet for this client."}
                {activeTab === "INVOICES" && "No invoices generated for this client yet."}
                {activeTab === "QUOTATIONS" && "No quotations created for this client yet."}
                {activeTab === "PROJECTS" && "No projects linked to this client yet."}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                {activeTab !== "PROJECTS" && (
                  <Link
                    href={
                      activeTab === "QUOTATIONS"
                        ? `/quotations/new?clientId=${client.id}`
                        : `/invoices/new?clientId=${client.id}`
                    }
                    className="px-4 py-2 rounded-full text-xs font-medium bg-neutral-900 border border-neutral-800/60 text-neutral-200 hover:border-neutral-600 transition-colors"
                  >
                    +{" "}
                    {activeTab === "QUOTATIONS"
                      ? "Create Quotation"
                      : "Create Invoice"}
                  </Link>
                )}
              </div>
            </div>
          ) : (
            <div className="divide-y divide-neutral-800/60">
              {activityItems.map((item) => (
                <Link
                  key={item.id}
                  href={item.href}
                  className="px-5 md:px-6 py-4 flex items-center justify-between gap-4 hover:bg-neutral-900/40 transition-colors group"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span className="px-2 py-1 rounded-md bg-neutral-900 border border-neutral-800/60 text-[10px] font-medium tracking-wider text-neutral-400 shrink-0">
                      {item.tag}
                    </span>
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="text-sm font-medium text-neutral-200 group-hover:text-white transition-colors truncate">
                        {item.title}
                      </span>
                      <span className="text-xs text-neutral-500 truncate">
                        {item.subtitle}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {item.amountLabel && (
                      <span className="text-sm font-medium text-neutral-100 tabular-nums hidden sm:inline">
                        {item.amountLabel}
                      </span>
                    )}
                    <StatusPill status={item.status} />
                    <svg
                      className="w-4 h-4 text-neutral-600 group-hover:text-neutral-300 group-hover:translate-x-0.5 transition-all hidden sm:block"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M9 5l7 7-7 7"
                      />
                    </svg>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Right 4 cols: Client Profile Details */}
        <div className="lg:col-span-4 p-6 rounded-xl bg-neutral-950 border border-neutral-800/60 flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-medium text-neutral-100">
                Contact & Billing
              </h2>
              <button
                type="button"
                onClick={handleOpenEdit}
                className="text-xs text-neutral-400 hover:text-neutral-100 transition-colors cursor-pointer"
              >
                Edit details
              </button>
            </div>

            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <span className="text-[11px] uppercase tracking-[0.14em] text-neutral-500">
                  Email Address
                </span>
                {client.email ? (
                  <a
                    href={`mailto:${client.email}`}
                    className="text-sm text-neutral-200 hover:text-white transition-colors break-all"
                  >
                    {client.email}
                  </a>
                ) : (
                  <span className="text-sm text-neutral-500">—</span>
                )}
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-[11px] uppercase tracking-[0.14em] text-neutral-500">
                  Phone Number
                </span>
                {client.phoneNumber ? (
                  <a
                    href={`tel:${client.phoneNumber}`}
                    className="text-sm text-neutral-200 hover:text-white transition-colors"
                  >
                    {client.phoneNumber}
                  </a>
                ) : (
                  <span className="text-sm text-neutral-500">—</span>
                )}
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-[11px] uppercase tracking-[0.14em] text-neutral-500">
                  Tax ID / GSTIN
                </span>
                {client.taxId ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-mono text-neutral-200 break-all">
                      {client.taxId}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyTaxId(client.taxId || "")}
                      className="text-xs text-neutral-400 hover:text-neutral-100 px-2 py-0.5 rounded-md bg-neutral-900 border border-neutral-800/60 transition-colors cursor-pointer shrink-0"
                    >
                      {copiedTaxId ? "Copied" : "Copy"}
                    </button>
                  </div>
                ) : (
                  <span className="text-sm text-neutral-500">—</span>
                )}
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-[11px] uppercase tracking-[0.14em] text-neutral-500">
                  Billing Address
                </span>
                {addressLines.length > 0 ? (
                  <div className="text-sm text-neutral-300 leading-relaxed flex flex-col">
                    {addressLines.map((line, index) => (
                      <span key={index}>{line}</span>
                    ))}
                  </div>
                ) : (
                  <span className="text-sm text-neutral-500">—</span>
                )}
              </div>
            </div>
        </div>
      </div>

      {/* Edit Client Modal */}
      {isEditOpen && (
        <div className="motion-backdrop-in fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="motion-modal-in bg-neutral-950 border border-neutral-800/60 rounded-xl p-6 md:p-8 max-w-md w-full flex flex-col gap-5 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-medium text-white">Edit Client</h3>
              <button
                type="button"
                onClick={() => setIsEditOpen(false)}
                className="text-neutral-400 hover:text-white transition-colors cursor-pointer"
                aria-label="Close edit dialog"
              >
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            {formError && (
              <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm px-4 py-3 rounded-lg">
                {formError}
              </div>
            )}

            <form onSubmit={handleEditSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs uppercase tracking-wider text-neutral-400 font-medium">
                  Name <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Priyesh Shah"
                  className="bg-neutral-900 border border-neutral-800/60 text-white focus:outline-none focus:border-neutral-600 rounded-lg px-4 py-3 text-sm transition-colors"
                  required
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs uppercase tracking-wider text-neutral-400 font-medium">
                  Company Name
                </label>
                <input
                  type="text"
                  value={form.companyName}
                  onChange={(e) =>
                    setForm({ ...form, companyName: e.target.value })
                  }
                  placeholder="e.g. Acme Labs"
                  className="bg-neutral-900 border border-neutral-800/60 text-white focus:outline-none focus:border-neutral-600 rounded-lg px-4 py-3 text-sm transition-colors"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs uppercase tracking-wider text-neutral-400 font-medium">
                  Email Address
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="e.g. priyesh@acme.com"
                  className="bg-neutral-900 border border-neutral-800/60 text-white focus:outline-none focus:border-neutral-600 rounded-lg px-4 py-3 text-sm transition-colors"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs uppercase tracking-wider text-neutral-400 font-medium">
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={form.phoneNumber}
                  onChange={(e) =>
                    setForm({ ...form, phoneNumber: e.target.value })
                  }
                  placeholder="e.g. +91 98765 43210"
                  className="bg-neutral-900 border border-neutral-800/60 text-white focus:outline-none focus:border-neutral-600 rounded-lg px-4 py-3 text-sm transition-colors"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs uppercase tracking-wider text-neutral-400 font-medium">
                  Tax ID / GSTIN
                </label>
                <input
                  type="text"
                  value={form.taxId}
                  onChange={(e) => setForm({ ...form, taxId: e.target.value })}
                  placeholder="e.g. 27ABCDE1234F1Z5"
                  className="bg-neutral-900 border border-neutral-800/60 text-white focus:outline-none focus:border-neutral-600 rounded-lg px-4 py-3 text-sm transition-colors"
                />
              </div>

              <div className="flex flex-col gap-3">
                <label className="text-xs uppercase tracking-wider text-neutral-400 font-medium">
                  Billing Address
                </label>
                <input
                  type="text"
                  value={form.address.line1}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      address: { ...form.address, line1: e.target.value },
                    })
                  }
                  placeholder="Address Line 1 (Street, Building)"
                  className="bg-neutral-900 border border-neutral-800/60 text-white focus:outline-none focus:border-neutral-600 rounded-lg px-4 py-3 text-sm transition-colors"
                />
                <input
                  type="text"
                  value={form.address.line2}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      address: { ...form.address, line2: e.target.value },
                    })
                  }
                  placeholder="Address Line 2 (Suite, Floor)"
                  className="bg-neutral-900 border border-neutral-800/60 text-white focus:outline-none focus:border-neutral-600 rounded-lg px-4 py-3 text-sm transition-colors"
                />
                <input
                  type="text"
                  value={form.address.line3}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      address: { ...form.address, line3: e.target.value },
                    })
                  }
                  placeholder="Address Line 3 (Landmark, Area)"
                  className="bg-neutral-900 border border-neutral-800/60 text-white focus:outline-none focus:border-neutral-600 rounded-lg px-4 py-3 text-sm transition-colors"
                />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={form.address.city}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        address: { ...form.address, city: e.target.value },
                      })
                    }
                    placeholder="City"
                    className="bg-neutral-900 border border-neutral-800/60 text-white focus:outline-none focus:border-neutral-600 rounded-lg px-4 py-3 text-sm transition-colors"
                  />
                  <input
                    type="text"
                    value={form.address.state}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        address: { ...form.address, state: e.target.value },
                      })
                    }
                    placeholder="State"
                    className="bg-neutral-900 border border-neutral-800/60 text-white focus:outline-none focus:border-neutral-600 rounded-lg px-4 py-3 text-sm transition-colors"
                  />
                  <input
                    type="text"
                    value={form.address.pincode}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        address: { ...form.address, pincode: e.target.value },
                      })
                    }
                    placeholder="Pincode"
                    className="bg-neutral-900 border border-neutral-800/60 text-white focus:outline-none focus:border-neutral-600 rounded-lg px-4 py-3 text-sm transition-colors"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-neutral-800/60">
                <Button
                  variant="secondary"
                  onClick={() => setIsEditOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={submitting}
                >
                  {submitting ? "Saving..." : "Save Changes"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {isDeleteOpen && (
        <div className="motion-backdrop-in fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="motion-modal-in bg-neutral-950 border border-neutral-800/60 rounded-xl p-6 max-w-sm w-full flex flex-col gap-4 shadow-2xl">
            <h3 className="text-lg font-medium text-white">Delete Client?</h3>
            <p className="text-sm text-neutral-400 leading-relaxed">
              Are you sure you want to delete{" "}
              <span className="text-white font-medium">{client.name}</span>?
              This action cannot be undone.
            </p>
            {deleteError && (
              <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-xs px-3.5 py-2.5 rounded-lg">
                {deleteError}
              </div>
            )}
            <div className="flex justify-end gap-3 mt-2">
              <Button
                variant="secondary"
                onClick={() => setIsDeleteOpen(false)}
              >
                Cancel
              </Button>
              <Button
                variant="dangerSolid"
                onClick={handleDelete}
                disabled={deleting}
              >
                {deleting ? "Deleting..." : "Confirm Delete"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
