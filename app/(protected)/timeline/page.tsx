"use client";

import { useEffect, useState } from "react";
import api from "@/lib/axios";
import Link from "next/link";
import { Button } from "@/components/Button";
import SearchTriggerButton from "@/components/SearchTriggerButton";
import { TimelineSkeleton } from "@/components/Skeleton";
import StatusPill from "@/components/StatusPill";

type TimelineActivity = {
  id: string;
  type: "INVOICE_PAID" | "INVOICE_DUE" | "QUOTATION_EXPIRING" | "PROJECT_ACTIVE";
  title: string;
  description: string;
  amount?: string;
  date: string;
  badge: string;
  link: string;
};

type ProjectItem = {
  id: string;
  name: string;
  status: string;
  Client?: { name: string; companyName: string | null } | null;
  _count: { Invoice: number; ProjectItem: number };
};

const formatDate = (dateStr: string) => {
  const d = new Date(dateStr);
  return {
    day: d.toLocaleDateString("en-IN", { day: "numeric" }),
    month: d.toLocaleDateString("en-IN", { month: "short" }).toUpperCase(),
    full: d.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }),
  };
};

type TimelineFilter = "ALL" | "INVOICE" | "PROJECT" | "QUOTATION";

const TIMELINE_FILTERS: { key: TimelineFilter; label: string }[] = [
  { key: "ALL", label: "All Milestones" },
  { key: "INVOICE", label: "Invoices & Payments" },
  { key: "QUOTATION", label: "Quotations" },
  { key: "PROJECT", label: "Active Projects" },
];

export default function TimelinePage() {
  const [activities, setActivities] = useState<TimelineActivity[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [activeFilter, setActiveFilter] = useState<TimelineFilter>("ALL");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTimeline = async () => {
      try {
        setLoading(true);
        const res = await api.get("/timeline");
        setActivities(res.data?.data?.activities || []);
        setProjects(res.data?.data?.activeProjects || []);
      } catch (err) {
        console.error("Failed to load timeline:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchTimeline();
  }, []);

  const filteredActivities = activities.filter((act) => {
    if (activeFilter === "ALL") return true;
    if (activeFilter === "INVOICE") return act.type.startsWith("INVOICE");
    if (activeFilter === "QUOTATION") return act.type.startsWith("QUOTATION");
    if (activeFilter === "PROJECT") return act.type.startsWith("PROJECT");
    return true;
  });

  const overdueCount = activities.filter((a) => a.badge === "Overdue").length;
  const dueSoonCount = activities.filter((a) => a.badge === "Due Soon").length;

  return (
    <main className="w-full overflow-y-auto py-8 px-4 md:px-12">
      <div className="flex flex-col w-full max-w-5xl mx-auto gap-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex flex-col">
            <h1 className="text-4xl font-light -tracking-[4%] text-white">Timeline &amp; Cash Flow</h1>
            <p className="text-neutral-400 text-sm mt-1">
              Chronological schedule of payment due dates, quotation expirations, and active project milestones
            </p>
          </div>
          <SearchTriggerButton />
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-5 rounded-md bg-neutral-950 border border-neutral-800/60 flex flex-col gap-1">
            <span className="text-[10px] uppercase tracking-wider text-neutral-500">Upcoming Bills</span>
            <span className="text-2xl font-light text-white">{dueSoonCount} Due Soon</span>
          </div>
          <div className="p-5 rounded-md bg-neutral-950 border border-neutral-800/60 flex flex-col gap-1">
            <span className="text-[10px] uppercase tracking-wider text-neutral-500">Attention Needed</span>
            <span className={`text-2xl font-light ${overdueCount > 0 ? "text-red-400" : "text-neutral-400"}`}>
              {overdueCount} Overdue
            </span>
          </div>
          <div className="p-5 rounded-md bg-neutral-950 border border-neutral-800/60 flex flex-col gap-1">
            <span className="text-[10px] uppercase tracking-wider text-neutral-500">Active Workflows</span>
            <span className="text-2xl font-light text-white">{projects.length} Active Projects</span>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {TIMELINE_FILTERS.map((tab) => (
            <Button
              key={tab.key}
              variant={activeFilter === tab.key ? "primary" : "secondary"}
              size="sm"
              onClick={() => setActiveFilter(tab.key)}
              className="whitespace-nowrap"
            >
              {tab.label}
            </Button>
          ))}
        </div>

        {/* Timeline Schedule */}
        <div className="flex flex-col gap-4">
          {loading ? (
            <TimelineSkeleton count={4} />
          ) : activeFilter === "PROJECT" ? (
            /* Projects Grid View */
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {projects.length === 0 ? (
                <div className="col-span-2 text-neutral-500 text-sm py-8 text-center font-light">
                  No active projects found
                </div>
              ) : (
                projects.map((proj) => (
                  <Link
                    href={`/projects/${proj.id}`}
                    key={proj.id}
                    className="p-6 rounded-md bg-neutral-950 border border-neutral-800/60 hover:border-neutral-600 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99] active:duration-75 touch-manipulation transition-[transform,border-color,background-color] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] flex flex-col justify-between gap-4 group"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-col">
                        <h3 className="text-lg font-light text-white group-hover:text-neutral-200">
                          {proj.name}
                        </h3>
                        <span className="text-xs text-neutral-500">
                          {proj.Client?.name || proj.Client?.companyName || "Internal Project"}
                        </span>
                      </div>
                      <StatusPill status={proj.status} />
                    </div>

                    <div className="flex items-center gap-4 text-xs text-neutral-500 border-t border-neutral-800/60 pt-3">
                      <span>{proj._count.ProjectItem} deliverables</span>
                      <span>•</span>
                      <span>{proj._count.Invoice} invoices generated</span>
                    </div>
                  </Link>
                ))
              )}
            </div>
          ) : filteredActivities.length === 0 ? (
            <div className="text-neutral-500 text-sm py-12 text-center font-light border border-neutral-800/60 rounded-md p-8">
              No milestones scheduled in this category
            </div>
          ) : (
            /* Chronological Timeline List */
            <div className="relative flex flex-col gap-3">
              {filteredActivities.map((act) => {
                const dateObj = formatDate(act.date);

                return (
                  <Link
                    href={act.link}
                    key={act.id}
                    className="p-5 rounded-md bg-neutral-950 border border-neutral-800/60 hover:border-neutral-600 hover:bg-neutral-900/40 active:scale-[0.992] active:duration-75 touch-manipulation transition-[transform,border-color,background-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] flex items-center justify-between gap-4 group"
                  >
                    {/* Left: Date badge + Details */}
                    <div className="flex items-center gap-5">
                      <div className="flex flex-col items-center justify-center w-12 h-12 rounded-md bg-neutral-900 border border-neutral-800/60 shrink-0">
                        <span className="text-sm font-semibold text-white leading-none">
                          {dateObj.day}
                        </span>
                        <span className="text-[9px] text-neutral-500 tracking-wider mt-0.5">
                          {dateObj.month}
                        </span>
                      </div>

                      <div className="flex flex-col">
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm text-white font-light group-hover:text-neutral-200">
                            {act.title}
                          </h4>
                          <StatusPill status={act.badge} />
                        </div>
                        <span className="text-xs text-neutral-500 mt-0.5">{act.description}</span>
                      </div>
                    </div>

                    {/* Right: Amount & Arrow */}
                    <div className="flex items-center gap-4">
                      {act.amount && (
                        <span className="text-sm text-white font-light">{act.amount}</span>
                      )}
                      <svg
                        className="w-4 h-4 text-neutral-600 group-hover:text-white transition-colors"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                      </svg>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
