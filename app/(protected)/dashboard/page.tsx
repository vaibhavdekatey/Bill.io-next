"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import api from "@/lib/axios";
import Card from "@/components/Card";
import { Button } from "@/components/Button";
import PillLink from "@/components/PillLink";
import SearchTriggerButton from "@/components/SearchTriggerButton";
import StatusPill from "@/components/StatusPill";
import { formatCurrency } from "@/lib/utils/calculations";
import InvoiceLogo from "@/assets/icons/invoice.svg";
import PersonLogo from "@/assets/icons/person.svg";
import FolderLogo from "@/assets/icons/folder.svg";
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  RefreshCw,
} from "lucide-react";

const quickAccess = [
  {
    icon: InvoiceLogo,
    heading: "New Invoice",
    description: "Create a draft or send one immediately.",
    href: "/invoices/new",
  },
  {
    icon: InvoiceLogo,
    heading: "New Quotation",
    description: "Prepare a client estimate in a couple of steps.",
    href: "/quotations/new",
  },
  {
    icon: PersonLogo,
    heading: "Clients",
    description: "Save a new contact or a company profile.",
    href: "/clients",
  },
  {
    icon: FolderLogo,
    heading: "View Projects",
    description: "Your workspace for active work.",
    href: "/projects",
  },
];

interface RecentClient {
  id: string;
  name: string;
  email?: string | null;
  companyName?: string | null;
  invoiceCount: number;
  projectCount: number;
}

interface RecentInvoice {
  id: string;
  number: string;
  status: "DRAFT" | "SENT" | "PAID" | "CANCELLED";
  isOverdue: boolean;
  currency: string;
  total: number;
  issueDate: string;
  dueDate: string | null;
  clientName: string;
  clientCompany: string | null;
}

interface AttentionItem {
  id: string;
  kind: "OVERDUE_INVOICE" | "EXPIRING_QUOTATION";
  title: string;
  subtitle: string;
  amount: number;
  currency: string;
  date: string;
  href: string;
}

interface DashboardStats {
  organization: {
    name: string;
    defaultCurrency: string;
    logoUrl: string | null;
  };
  clients: number;
  invoices: number;
  quotations: number;
  projects: number;
  totalProjects: number;
  breakdowns?: {
    invoices: { paid: number; sent: number; draft: number; cancelled: number };
    quotations: {
      accepted: number;
      sent: number;
      draft: number;
      rejected: number;
    };
    projects: {
      active: number;
      onHold: number;
      completed: number;
      cancelled: number;
    };
  };
  financials: {
    currency: string;
    totalCollected: number;
    outstanding: number;
    overdueAmount: number;
    overdueCount: number;
    openQuotationsTotal: number;
    openQuotationsCount: number;
  };
  recentInvoices: RecentInvoice[];
  attentionItems: AttentionItem[];
  recentClients: RecentClient[];
}

const INITIAL_STATS: DashboardStats = {
  organization: {
    name: "Your Studio",
    defaultCurrency: "INR",
    logoUrl: null,
  },
  clients: 0,
  invoices: 0,
  quotations: 0,
  projects: 0,
  totalProjects: 0,
  breakdowns: {
    invoices: { paid: 0, sent: 0, draft: 0, cancelled: 0 },
    quotations: { accepted: 0, sent: 0, draft: 0, rejected: 0 },
    projects: { active: 0, onHold: 0, completed: 0, cancelled: 0 },
  },
  financials: {
    currency: "INR",
    totalCollected: 0,
    outstanding: 0,
    overdueAmount: 0,
    overdueCount: 0,
    openQuotationsTotal: 0,
    openQuotationsCount: 0,
  },
  recentInvoices: [],
  attentionItems: [],
  recentClients: [],
};

const formatShortDate = (dateStr: string) =>
  new Date(dateStr).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

const getInitials = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const Dashboard = () => {
  const [stats, setStats] = useState<DashboardStats>(INITIAL_STATS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    const fetchStats = async () => {
      try {
        const response = await api.get("/dashboard");
        if (!active) return;
        if (response.data?.success) {
          setStats(response.data.data);
          setError(null);
        } else {
          setError("Could not load dashboard metrics.");
        }
      } catch (err) {
        if (!active) return;
        console.error("Failed to fetch dashboard stats", err);
        setError("Failed to fetch dashboard stats. Please try again.");
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchStats();

    return () => {
      active = false;
    };
  }, [reloadKey]);

  const handleRetry = () => {
    setError(null);
    setLoading(true);
    setReloadKey((prev) => prev + 1);
  };

  const currency =
    stats.financials.currency || stats.organization.defaultCurrency || "INR";

  return (
    <div className="bg-black text-white font-lexend font-light min-h-screen relative overflow-x-clip">
      <main className="w-full overflow-x-clip py-8 px-4 md:px-12">
        <div className="flex flex-col w-full h-full gap-8">
          {/* Header */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center w-full justify-between gap-4">
            <div className="flex flex-col">
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-4xl font-light -tracking-[4%]">
                  Dashboard
                </h1>
                {!loading && stats.financials.overdueCount > 0 && (
                  <Link
                    href="/timeline"
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-red-500/50 text-red-100 hover:bg-red-500/60 transition-colors"
                  >
                    <AlertCircle className="w-3.5 h-3.5" />
                    {stats.financials.overdueCount} overdue{" "}
                    {stats.financials.overdueCount === 1
                      ? "invoice"
                      : "invoices"}
                  </Link>
                )}
              </div>
              <p className="text-neutral-400 text-base mt-1">
                {loading
                  ? "Your studio at a glance"
                  : `${stats.organization.name} · Your studio at a glance`}
              </p>
            </div>
            <div className="flex items-center gap-2.5 sm:gap-3">
              <SearchTriggerButton />
              <PillLink
                href="/timeline"
                hrefTitle="Timeline"
                arrow={true}
                varient="main"
              />
              <PillLink
                href="/invoices/new"
                hrefTitle="New Invoice"
                arrow={false}
                plus={true}
              />
            </div>
          </div>

          {error && (
            <div className="flex items-center justify-between gap-4 p-4 rounded-md bg-red-500/50 text-red-100 text-sm">
              <div className="flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 text-red-100 shrink-0" />
                <span>{error}</span>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleRetry}
                className="shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Retry
              </Button>
            </div>
          )}

          {/* Financial Pulse */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="bg-neutral-950 border border-neutral-800/60 rounded-md px-5 py-4 animate-pulse"
                >
                  <div className="h-3 w-24 bg-neutral-800 rounded mb-3" />
                  <div className="h-7 w-32 bg-neutral-800/80 rounded mb-2" />
                  <div className="h-3 w-20 bg-neutral-800/50 rounded" />
                </div>
              ))
            ) : (
              <>
                <div className="bg-neutral-950 border border-neutral-800/60 rounded-md px-5 py-4">
                  <p className="text-xs uppercase tracking-widest text-neutral-500 mb-1">
                    Collected
                  </p>
                  <p className="text-2xl font-light tabular-nums text-emerald-400">
                    {formatCurrency(stats.financials.totalCollected, currency)}
                  </p>
                  <p className="text-xs text-neutral-500 mt-1">Paid invoices</p>
                </div>

                <div className="bg-neutral-950 border border-neutral-800/60 rounded-md px-5 py-4">
                  <p className="text-xs uppercase tracking-widest text-neutral-500 mb-1">
                    Outstanding
                  </p>
                  <p className="text-2xl font-light tabular-nums text-white">
                    {formatCurrency(stats.financials.outstanding, currency)}
                  </p>
                  <p className="text-xs text-neutral-500 mt-1">
                    Sent &amp; within due date
                  </p>
                </div>

                <div className="bg-neutral-950 border border-neutral-800/60 rounded-md px-5 py-4">
                  <p className="text-xs uppercase tracking-widest text-neutral-500 mb-1">
                    Overdue
                  </p>
                  <p
                    className={`text-2xl font-light tabular-nums ${
                      stats.financials.overdueCount > 0
                        ? "text-red-400"
                        : "text-white"
                    }`}
                  >
                    {formatCurrency(stats.financials.overdueAmount, currency)}
                  </p>
                  <p className="text-xs text-neutral-500 mt-1">
                    {stats.financials.overdueCount === 0
                      ? "All invoices on track"
                      : `${stats.financials.overdueCount} past due`}
                  </p>
                </div>

                <div className="bg-neutral-950 border border-neutral-800/60 rounded-md px-5 py-4">
                  <p className="text-xs uppercase tracking-widest text-neutral-500 mb-1">
                    Open Quotations
                  </p>
                  <p className="text-2xl font-light tabular-nums text-white">
                    {formatCurrency(
                      stats.financials.openQuotationsTotal,
                      currency,
                    )}
                  </p>
                  <p className="text-xs text-neutral-500 mt-1">
                    {stats.financials.openQuotationsCount}{" "}
                    {stats.financials.openQuotationsCount === 1
                      ? "estimate"
                      : "estimates"}{" "}
                    pending
                  </p>
                </div>
              </>
            )}
          </div>

          {/* Quick Access */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 w-full gap-4">
            {quickAccess.map((quick) => {
              const Icon = quick.icon;
              return (
                <Link
                  href={quick.href}
                  className="flex flex-col justify-between w-full h-48 p-6 border border-neutral-800/60 hover:border-white/60 bg-neutral-950 hover:bg-neutral-50 hover:text-black hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(0,0,0,0.5)] active:translate-y-0 active:scale-[0.985] active:duration-75 select-none touch-manipulation group rounded-md transition-[transform,color,background-color,border-color,box-shadow] duration-250 ease-[cubic-bezier(0.16,1,0.3,1)] cursor-pointer"
                  key={quick.heading}
                >
                  <div className="flex items-start justify-between">
                    <Icon className="w-12 h-12 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105" />
                    <ArrowUpRight className="w-4 h-4 text-neutral-600 group-hover:text-black group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-[color,transform] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]" />
                  </div>
                  <div>
                    <span className="font-light text-2xl -tracking-[4%]">
                      {quick.heading}
                    </span>
                    <p className="text-sm text-neutral-400 group-hover:text-neutral-700 duration-300 leading-tight mt-1.5">
                      {quick.description}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>

          {/* Volume Overview */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card
              num={stats.invoices}
              isLoading={loading}
              heading="Total Invoices"
              description="All generated invoices"
              href="/invoices"
              hrefTitle="View Invoices"
              accent="blue"
              segments={[
                {
                  label: "Paid",
                  count: stats.breakdowns?.invoices.paid ?? 0,
                  barClass: "bg-emerald-400",
                  dotClass: "bg-emerald-400",
                },
                {
                  label: "Sent",
                  count: stats.breakdowns?.invoices.sent ?? 0,
                  barClass: "bg-blue-400",
                  dotClass: "bg-blue-400",
                },
                {
                  label: "Draft",
                  count: stats.breakdowns?.invoices.draft ?? 0,
                  barClass: "bg-neutral-500",
                  dotClass: "bg-neutral-500",
                },
                {
                  label: "Cancelled",
                  count: stats.breakdowns?.invoices.cancelled ?? 0,
                  barClass: "bg-neutral-700",
                  dotClass: "bg-neutral-700",
                },
              ]}
            />
            <Card
              num={stats.quotations}
              isLoading={loading}
              heading="Quotations"
              description="All estimates & quotes"
              href="/quotations"
              hrefTitle="View Quotations"
              accent="violet"
              segments={[
                {
                  label: "Accepted",
                  count: stats.breakdowns?.quotations.accepted ?? 0,
                  barClass: "bg-emerald-400",
                  dotClass: "bg-emerald-400",
                },
                {
                  label: "Sent",
                  count: stats.breakdowns?.quotations.sent ?? 0,
                  barClass: "bg-violet-400",
                  dotClass: "bg-violet-400",
                },
                {
                  label: "Draft",
                  count: stats.breakdowns?.quotations.draft ?? 0,
                  barClass: "bg-neutral-500",
                  dotClass: "bg-neutral-500",
                },
                {
                  label: "Rejected",
                  count: stats.breakdowns?.quotations.rejected ?? 0,
                  barClass: "bg-red-400/80",
                  dotClass: "bg-red-400/80",
                },
              ]}
            />
            <Card
              num={stats.projects}
              isLoading={loading}
              heading="Active Projects"
              description={
                stats.totalProjects > stats.projects
                  ? `Ongoing (${stats.totalProjects} total workspaces)`
                  : "Ongoing workspaces"
              }
              href="/projects"
              hrefTitle="View Projects"
              accent="emerald"
              segments={[
                {
                  label: "Active",
                  count: stats.breakdowns?.projects.active ?? 0,
                  barClass: "bg-emerald-400",
                  dotClass: "bg-emerald-400",
                },
                {
                  label: "On Hold",
                  count: stats.breakdowns?.projects.onHold ?? 0,
                  barClass: "bg-amber-400",
                  dotClass: "bg-amber-400",
                },
                {
                  label: "Completed",
                  count: stats.breakdowns?.projects.completed ?? 0,
                  barClass: "bg-blue-400",
                  dotClass: "bg-blue-400",
                },
                {
                  label: "Cancelled",
                  count: stats.breakdowns?.projects.cancelled ?? 0,
                  barClass: "bg-neutral-700",
                  dotClass: "bg-neutral-700",
                },
              ]}
            />
          </div>

          {/* Activity & Studio Details */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            {/* Recent Invoices */}
            <div className="xl:col-span-7 bg-neutral-950 border border-neutral-800/60 rounded-md p-6 flex flex-col">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="text-xl font-light tracking-tight">
                    Recent Invoices
                  </h2>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    Latest billing activity across your organization
                  </p>
                </div>
                <Link
                  href="/invoices"
                  className="group inline-flex items-center gap-1 text-xs text-neutral-400 hover:text-white transition-colors"
                >
                  View all
                  <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-0.5" />
                </Link>
              </div>

              {loading ? (
                <div className="divide-y divide-neutral-800/60">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div
                      key={i}
                      className="py-3.5 flex items-center justify-between animate-pulse"
                    >
                      <div className="flex flex-col gap-2">
                        <div className="h-4 w-32 bg-neutral-800 rounded" />
                        <div className="h-3 w-44 bg-neutral-800/60 rounded" />
                      </div>
                      <div className="h-5 w-20 bg-neutral-800 rounded-full" />
                    </div>
                  ))}
                </div>
              ) : stats.recentInvoices.length === 0 ? (
                <div className="py-10 text-center text-neutral-400 text-sm border border-dashed border-neutral-800/60 rounded-md">
                  No invoices created yet.{" "}
                  <Link
                    href="/invoices/new"
                    className="inline-flex items-center gap-1 text-white hover:underline ml-1"
                  >
                    Create your first invoice
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ) : (
                <div className="divide-y divide-neutral-800/60">
                  {stats.recentInvoices.map((inv) => {
                    const displayStatus = inv.isOverdue
                      ? "OVERDUE"
                      : inv.status;
                    return (
                      <Link
                        key={inv.id}
                        href={`/invoices/${inv.id}`}
                        className="py-3.5 px-2 -mx-2 rounded-md hover:bg-neutral-900/70 active:scale-[0.992] active:duration-75 touch-manipulation transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] flex items-center justify-between gap-4 group"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <span className="text-sm font-normal text-white group-hover:text-blue-200 transition-colors">
                              {inv.number}
                            </span>
                            <StatusPill status={displayStatus} />
                          </div>
                          <p className="text-xs text-neutral-400 truncate mt-1">
                            {inv.clientName}
                            {inv.clientCompany ? ` · ${inv.clientCompany}` : ""}
                            {inv.dueDate
                              ? ` · Due ${formatShortDate(inv.dueDate)}`
                              : ` · Issued ${formatShortDate(inv.issueDate)}`}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-sm font-normal tabular-nums text-white">
                            {formatCurrency(inv.total, inv.currency)}
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right Column: Needs Attention & Clients */}
            <div className="xl:col-span-5 flex flex-col gap-6">
              {/* Needs Attention */}
              <div className="bg-neutral-950 border border-neutral-800/60 rounded-md p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-light tracking-tight">
                    Needs Attention
                  </h2>
                  <Link
                    href="/timeline"
                    className="group inline-flex items-center gap-1 text-xs text-neutral-400 hover:text-white transition-colors"
                  >
                    Timeline
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-0.5" />
                  </Link>
                </div>

                {loading ? (
                  <div className="flex flex-col gap-3">
                    {Array.from({ length: 2 }).map((_, i) => (
                      <div
                        key={i}
                        className="h-14 rounded-md bg-neutral-900 animate-pulse"
                      />
                    ))}
                  </div>
                ) : stats.attentionItems.length === 0 ? (
                  <div className="flex items-center gap-3 p-4 rounded-md bg-emerald-500/50 text-emerald-100 text-sm font-medium">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      All clear - no overdue invoices or expiring quotes.
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2.5">
                    {stats.attentionItems.map((item) => {
                      const isOverdue = item.kind === "OVERDUE_INVOICE";
                      return (
                        <Link
                          key={item.id}
                          href={item.href}
                          className="p-3.5 rounded-md border border-neutral-800/60 hover:border-neutral-600 bg-neutral-900/40 hover:bg-neutral-900 active:scale-[0.99] active:duration-75 touch-manipulation transition-[background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            {isOverdue ? (
                              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                            ) : (
                              <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                            )}
                            <div className="min-w-0">
                              <p className="text-sm font-normal text-white truncate">
                                {item.title}
                              </p>
                              <p className="text-xs text-neutral-400 truncate">
                                {item.subtitle} · {formatShortDate(item.date)}
                              </p>
                            </div>
                          </div>
                          <span
                            className={`text-sm tabular-nums shrink-0 ${
                              isOverdue ? "text-red-300" : "text-amber-300"
                            }`}
                          >
                            {formatCurrency(item.amount, item.currency)}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Clients */}
              <div className="bg-neutral-950 border border-neutral-800/60 rounded-md p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-light tracking-tight">
                    Clients {!loading && `(${stats.clients})`}
                  </h2>
                  <Link
                    href="/clients"
                    className="group inline-flex items-center gap-1 text-xs text-neutral-400 hover:text-white transition-colors"
                  >
                    View all
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-0.5" />
                  </Link>
                </div>

                {loading ? (
                  <div className="flex flex-col gap-3">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <div
                        key={i}
                        className="h-14 rounded-md bg-neutral-900 animate-pulse"
                      />
                    ))}
                  </div>
                ) : !stats.recentClients || stats.recentClients.length === 0 ? (
                  <div className="p-6 text-center border border-dashed border-neutral-800/60 rounded-md text-neutral-400 text-sm">
                    No clients yet.
                    <Link
                      href="/clients"
                      className="inline-flex items-center gap-1 ml-2 text-white hover:underline"
                    >
                      Add your first client
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2.5">
                    {stats.recentClients.map((client) => (
                      <Link
                        href={`/clients/${client.id}`}
                        key={client.id}
                        className="group p-3 border border-neutral-800/60 hover:border-neutral-600 bg-neutral-900/30 hover:bg-neutral-900/70 active:scale-[0.99] active:duration-75 touch-manipulation rounded-md transition-[background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] flex items-center gap-3.5"
                      >
                        <div className="w-9 h-9 rounded-full bg-neutral-900 border border-neutral-800/60 group-hover:bg-white group-hover:text-black group-hover:border-white text-neutral-300 flex items-center justify-center text-xs font-normal tracking-wider shrink-0 transition-all duration-300">
                          {getInitials(client.name)}
                        </div>
                        <div className="flex flex-col truncate min-w-0 flex-1">
                          <span className="text-sm font-normal text-white truncate transition-colors">
                            {client.name}
                          </span>
                          <span className="text-xs text-neutral-400 truncate">
                            {client.companyName ||
                              client.email ||
                              "No contact info"}
                          </span>
                        </div>
                        <span className="text-[11px] text-neutral-500 shrink-0 tabular-nums">
                          {client.invoiceCount} inv · {client.projectCount} proj
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Dashboard;
