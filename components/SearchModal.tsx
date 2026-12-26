"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Compass,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  Plus,
  RefreshCw,
  Search,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import api from "@/lib/axios";
import { useAuth } from "@/context/AuthContext";
import StatusPill from "@/components/StatusPill";
import {
  groupSearchResults,
  searchItems,
  type HighlightRange,
  type SearchResult,
} from "@/lib/utils/fuzzySearch";
import type {
  SearchApiResponse,
  SearchCategory,
  SearchFilterTab,
  SearchIndexItem,
} from "@/types";

const CACHE_REVALIDATE_MS = 8_000;
const MAX_RESULTS_PER_GROUP_IN_ALL = 5;

type CacheEntry = {
  items: SearchIndexItem[];
  fetchedAt: number;
};

const searchIndexCache = new Map<string, CacheEntry>();
const inFlightRequests = new Map<string, Promise<SearchIndexItem[]>>();

async function requestSearchIndexWithRetry(
  retries = 1
): Promise<SearchIndexItem[]> {
  try {
    // lib/axios already sets baseURL: "/api"
    const res = await api.get<{ success: boolean; data: SearchApiResponse }>(
      "/search"
    );
    return res.data?.data?.items ?? [];
  } catch (err) {
    if (retries > 0) {
      await new Promise((resolve) => setTimeout(resolve, 600));
      return requestSearchIndexWithRetry(retries - 1);
    }
    throw err;
  }
}

function fetchSearchIndex(
  orgKey: string,
  force = false
): Promise<SearchIndexItem[]> {
  const existing = orgKey ? searchIndexCache.get(orgKey) : undefined;
  if (
    !force &&
    existing &&
    Date.now() - existing.fetchedAt < CACHE_REVALIDATE_MS
  ) {
    return Promise.resolve(existing.items);
  }

  const inflightKey = orgKey || "__default__";
  const ongoing = inFlightRequests.get(inflightKey);
  if (ongoing && !force) {
    return ongoing;
  }

  const promise = requestSearchIndexWithRetry(1)
    .then((fetchedItems) => {
      if (orgKey) {
        searchIndexCache.set(orgKey, {
          items: fetchedItems,
          fetchedAt: Date.now(),
        });
      }
      return fetchedItems;
    })
    .finally(() => {
      inFlightRequests.delete(inflightKey);
    });

  inFlightRequests.set(inflightKey, promise);
  return promise;
}

const STATIC_NAVIGATION_ITEMS: SearchIndexItem[] = [
  {
    id: "action:new-invoice",
    category: "page",
    title: "New Invoice",
    subtitle: "Create a draft or send an invoice to a client",
    href: "/invoices/new",
    badge: "Action",
    searchFields: {
      primary: ["New Invoice", "Create Invoice"],
      secondary: ["bill", "charge", "add invoice"],
      meta: ["action", "quick action"],
    },
  },
  {
    id: "action:new-quotation",
    category: "page",
    title: "New Quotation",
    subtitle: "Prepare an itemized estimate or proposal",
    href: "/quotations/new",
    badge: "Action",
    searchFields: {
      primary: ["New Quotation", "Create Quotation", "New Quote"],
      secondary: ["estimate", "proposal", "add quote"],
      meta: ["action", "quick action"],
    },
  },
  {
    id: "page:dashboard",
    category: "page",
    title: "Dashboard",
    subtitle: "Studio overview, revenue pulse & attention items",
    href: "/dashboard",
    badge: "Page",
    searchFields: {
      primary: ["Dashboard"],
      secondary: ["home", "overview", "revenue", "stats", "summary"],
      meta: ["page"],
    },
  },
  {
    id: "page:invoices",
    category: "page",
    title: "Invoices",
    subtitle: "Track all invoices, payments & due dates",
    href: "/invoices",
    badge: "Page",
    searchFields: {
      primary: ["Invoices"],
      secondary: ["bills", "payments", "receivables"],
      meta: ["page"],
    },
  },
  {
    id: "page:quotations",
    category: "page",
    title: "Quotations",
    subtitle: "Manage client estimates and convert to projects",
    href: "/quotations",
    badge: "Page",
    searchFields: {
      primary: ["Quotations", "Quotes"],
      secondary: ["estimates", "proposals"],
      meta: ["page"],
    },
  },
  {
    id: "page:clients",
    category: "page",
    title: "Clients",
    subtitle: "Manage client contacts, companies & billing addresses",
    href: "/clients",
    badge: "Page",
    searchFields: {
      primary: ["Clients"],
      secondary: ["customers", "contacts", "directory", "add client"],
      meta: ["page"],
    },
  },
  {
    id: "page:projects",
    category: "page",
    title: "Projects",
    subtitle: "Track deliverables and project-linked invoices",
    href: "/projects",
    badge: "Page",
    searchFields: {
      primary: ["Projects"],
      secondary: ["workspaces", "deliverables"],
      meta: ["page"],
    },
  },
  {
    id: "page:timeline",
    category: "page",
    title: "Timeline",
    subtitle: "Chronological billing milestones & active schedule",
    href: "/timeline",
    badge: "Page",
    searchFields: {
      primary: ["Timeline"],
      secondary: ["schedule", "calendar", "milestones", "activity"],
      meta: ["page"],
    },
  },
  {
    id: "page:team",
    category: "page",
    title: "Team",
    subtitle: "Manage workspace members, roles & invites",
    href: "/team",
    badge: "Page",
    searchFields: {
      primary: ["Team"],
      secondary: ["members", "invite", "roles", "staff", "collaborators"],
      meta: ["page"],
    },
  },
  {
    id: "page:settings",
    category: "page",
    title: "Settings",
    subtitle: "Currency, tax defaults, bank details & document prefixes",
    href: "/settings",
    badge: "Page",
    searchFields: {
      primary: ["Settings", "Billing Settings"],
      secondary: ["currency", "tax", "bank details", "upi", "prefix", "terms", "preferences"],
      meta: ["page"],
    },
  },
  {
    id: "page:profile",
    category: "page",
    title: "Profile",
    subtitle: "Personal details, organization branding & logo",
    href: "/profile",
    badge: "Page",
    searchFields: {
      primary: ["Profile"],
      secondary: ["account", "organization", "logo", "branding", "user"],
      meta: ["page"],
    },
  },
];

const QUICK_ACTION_IDS = new Set([
  "action:new-invoice",
  "action:new-quotation",
  "page:clients",
  "page:timeline",
  "page:settings",
]);

const FILTER_TABS: { key: SearchFilterTab; label: string }[] = [
  { key: "all", label: "All" },
  { key: "invoice", label: "Invoices" },
  { key: "quotation", label: "Quotations" },
  { key: "client", label: "Clients" },
  { key: "project", label: "Projects" },
  { key: "team", label: "Team" },
  { key: "page", label: "Pages" },
];

const CATEGORY_LABELS: Record<SearchCategory, string> = {
  invoice: "Invoices",
  quotation: "Quotations",
  client: "Clients",
  project: "Projects",
  team: "Team",
  page: "Pages & Actions",
};

function HighlightedText({
  text,
  ranges,
}: {
  text: string;
  ranges: HighlightRange[];
}) {
  if (!ranges.length) return <>{text}</>;

  const parts: React.ReactNode[] = [];
  let cursor = 0;

  for (const [start, end] of ranges) {
    if (start > cursor) {
      parts.push(
        <React.Fragment key={`t-${cursor}`}>
          {text.slice(cursor, start)}
        </React.Fragment>
      );
    }
    parts.push(
      <mark
        key={`m-${start}`}
        className="bg-white/15 text-white rounded-[3px] px-0.5 font-normal"
      >
        {text.slice(start, end)}
      </mark>
    );
    cursor = end;
  }

  if (cursor < text.length) {
    parts.push(
      <React.Fragment key={`t-${cursor}`}>{text.slice(cursor)}</React.Fragment>
    );
  }

  return <>{parts}</>;
}

function CategoryIcon({
  category,
  isAction,
}: {
  category: SearchCategory;
  isAction?: boolean;
}) {
  const cls = "w-4 h-4 text-neutral-400 shrink-0";
  switch (category) {
    case "invoice":
      return <FileText className={cls} />;
    case "quotation":
      return <FileSpreadsheet className={cls} />;
    case "client":
      return <Users className={cls} />;
    case "project":
      return <FolderKanban className={cls} />;
    case "team":
      return <UserCheck className={cls} />;
    case "page":
      return isAction ? <Plus className={cls} /> : <Compass className={cls} />;
  }
}

function RoleBadge({ role }: { role: string }) {
  const upper = role.toUpperCase();
  const tone =
    upper === "OWNER"
      ? "bg-amber-500/50 text-amber-100"
      : upper === "ADMIN"
        ? "bg-blue-500/50 text-blue-100"
        : "bg-neutral-700/50 text-neutral-100";

  return (
    <span
      className={`px-2 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap ${tone}`}
    >
      {upper}
    </span>
  );
}

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function SearchModal({ isOpen, onClose }: SearchModalProps) {
  const { user, organization } = useAuth();
  const orgKey = organization?.organizationId || user?.id || "";

  // Clear cached org indices on logout; prewarm cache in background once authenticated
  useEffect(() => {
    if (!user) {
      searchIndexCache.clear();
      inFlightRequests.clear();
      return;
    }

    if (!orgKey || searchIndexCache.has(orgKey)) return;

    const timer = window.setTimeout(() => {
      fetchSearchIndex(orgKey).catch(() => {
        // Silent prewarm failure; modal will retry visibly when opened
      });
    }, 1200);

    return () => window.clearTimeout(timer);
  }, [user, orgKey]);

  if (!isOpen) return null;

  return <SearchModalDialog key={orgKey} orgKey={orgKey} onClose={onClose} />;
}

interface DisplaySection {
  id: string;
  label: string;
  category?: SearchCategory;
  totalInGroup?: number;
  rows: SearchResult[];
}

function SearchModalDialog({
  orgKey,
  onClose,
}: {
  orgKey: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const cached = orgKey ? searchIndexCache.get(orgKey) : undefined;

  const [query, setQuery] = useState("");
  const [activeTab, setActiveTab] = useState<SearchFilterTab>("all");
  const [activeIndex, setActiveIndex] = useState(0);
  const [remoteItems, setRemoteItems] = useState<SearchIndexItem[]>(
    () => cached?.items ?? []
  );
  const [loading, setLoading] = useState<boolean>(() => !cached);
  const [retrying, setRetrying] = useState<boolean>(false);
  const [fetchError, setFetchError] = useState<string>("");

  const inputRef = useRef<HTMLInputElement>(null);
  const rowRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const handleRetry = useCallback(() => {
    setRetrying(true);
    setFetchError("");
    if (remoteItems.length === 0) {
      setLoading(true);
    }

    fetchSearchIndex(orgKey, true)
      .then((fetchedItems) => {
        if (!mountedRef.current) return;
        setRemoteItems(fetchedItems);
        setFetchError("");
        setLoading(false);
        setRetrying(false);
      })
      .catch(() => {
        if (!mountedRef.current) return;
        setFetchError("Could not load workspace records.");
        setLoading(false);
        setRetrying(false);
      });
  }, [orgKey, remoteItems.length]);

  // Focus input on mount and stale-while-revalidate the search index
  useEffect(() => {
    inputRef.current?.focus();

    let cancelled = false;
    const existing = orgKey ? searchIndexCache.get(orgKey) : undefined;
    const isFresh =
      existing && Date.now() - existing.fetchedAt < CACHE_REVALIDATE_MS;

    if (isFresh) return;

    fetchSearchIndex(orgKey)
      .then((fetchedItems) => {
        if (cancelled) return;
        setRemoteItems(fetchedItems);
        setFetchError("");
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        if (!existing) {
          setFetchError("Could not load workspace records.");
        }
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [orgKey]);

  const allItems = useMemo(
    () => [...remoteItems, ...STATIC_NAVIGATION_ITEMS],
    [remoteItems]
  );

  const trimmedQuery = query.trim();

  const allQueryMatches = useMemo(
    () => (trimmedQuery ? searchItems(allItems, trimmedQuery, "all") : []),
    [allItems, trimmedQuery]
  );

  const tabCounts = useMemo(() => {
    const counts: Record<SearchFilterTab, number> = {
      all: allQueryMatches.length,
      invoice: 0,
      quotation: 0,
      client: 0,
      project: 0,
      team: 0,
      page: 0,
    };
    for (const match of allQueryMatches) {
      counts[match.item.category] += 1;
    }
    return counts;
  }, [allQueryMatches]);

  const sections: DisplaySection[] = useMemo(() => {
    const toPlainResult = (item: SearchIndexItem): SearchResult => ({
      item,
      score: 0,
      titleRanges: [],
      subtitleRanges: [],
    });

    if (!trimmedQuery) {
      if (activeTab === "all") {
        const recent = remoteItems
          .filter((item) => Boolean(item.date))
          .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))
          .slice(0, 5)
          .map(toPlainResult);

        const quickActions = STATIC_NAVIGATION_ITEMS.filter((item) =>
          QUICK_ACTION_IDS.has(item.id)
        ).map(toPlainResult);

        const emptySections: DisplaySection[] = [];
        if (recent.length > 0) {
          emptySections.push({ id: "recent", label: "Recent", rows: recent });
        }
        emptySections.push({
          id: "quick-actions",
          label: "Quick Actions",
          rows: quickActions,
        });
        return emptySections;
      }

      const categoryItems = allItems
        .filter((item) => item.category === activeTab)
        .slice(0, 12)
        .map(toPlainResult);

      return categoryItems.length > 0
        ? [
            {
              id: activeTab,
              label: CATEGORY_LABELS[activeTab],
              category: activeTab,
              rows: categoryItems,
            },
          ]
        : [];
    }

    if (activeTab === "all") {
      const grouped = groupSearchResults(
        allQueryMatches,
        MAX_RESULTS_PER_GROUP_IN_ALL
      );
      return grouped.map((g) => ({
        id: g.category,
        label: CATEGORY_LABELS[g.category],
        category: g.category,
        totalInGroup: g.totalInGroup,
        rows: g.items,
      }));
    }

    const filtered = allQueryMatches.filter(
      (match) => match.item.category === activeTab
    );
    return filtered.length > 0
      ? [
          {
            id: activeTab,
            label: CATEGORY_LABELS[activeTab],
            category: activeTab,
            totalInGroup: filtered.length,
            rows: filtered,
          },
        ]
      : [];
  }, [trimmedQuery, activeTab, remoteItems, allItems, allQueryMatches]);

  const flatRows = useMemo(
    () => sections.flatMap((section) => section.rows),
    [sections]
  );

  const clampedActiveIndex =
    flatRows.length === 0
      ? -1
      : Math.min(Math.max(activeIndex, 0), flatRows.length - 1);

  const handleSelect = (item: SearchIndexItem) => {
    onClose();
    router.push(item.href);
  };

  // Scroll keyboard-selected item smoothly into view
  useEffect(() => {
    if (clampedActiveIndex >= 0) {
      rowRefs.current[clampedActiveIndex]?.scrollIntoView({ block: "nearest" });
    }
  }, [clampedActiveIndex]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
      return;
    }

    if (flatRows.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % flatRows.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + flatRows.length) % flatRows.length);
    } else if (e.key === "Enter" && clampedActiveIndex >= 0) {
      e.preventDefault();
      handleSelect(flatRows[clampedActiveIndex].item);
    }
  };

  let runningRowIndex = 0;

  return (
    <div
      className="motion-backdrop-in fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-start justify-center pt-[8vh] sm:pt-[11vh] px-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      onKeyDown={handleKeyDown}
      role="dialog"
      aria-modal="true"
      aria-label="Search workspace"
    >
      <div className="motion-modal-in w-full max-w-2xl bg-neutral-950 border border-neutral-800/60 rounded-xl overflow-hidden flex flex-col max-h-[78vh] shadow-[0_24px_64px_rgba(0,0,0,0.75)]">
        {/* Search Input Header */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-neutral-800/60">
          <Search className="w-4 h-4 text-neutral-500 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Search invoices, quotations, clients, projects, items..."
            className="flex-1 bg-transparent text-sm font-light text-white placeholder:text-neutral-500 focus:outline-none min-w-0"
            autoComplete="off"
            spellCheck={false}
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setActiveIndex(0);
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="p-1 rounded-md text-neutral-500 hover:text-white hover:bg-neutral-900 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded border border-neutral-800/60 text-[10px] text-neutral-500 hover:text-neutral-300 transition-colors cursor-pointer"
          >
            Esc
          </button>
        </div>

        {/* Category Filter Chips */}
        <div className="flex items-center gap-1.5 px-4 py-2.5 border-b border-neutral-800/60 overflow-x-auto">
          {FILTER_TABS.map((tab) => {
            const isActive = activeTab === tab.key;
            const count = trimmedQuery ? tabCounts[tab.key] : null;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setActiveTab(tab.key);
                  setActiveIndex(0);
                  inputRef.current?.focus();
                }}
                className={`inline-flex items-center gap-1.5 h-7 px-3 rounded-full text-xs font-light whitespace-nowrap select-none touch-manipulation transition-[color,background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.95] active:duration-75 cursor-pointer ${
                  isActive
                    ? "bg-white text-black"
                    : "bg-neutral-900/70 border border-neutral-800/60 text-neutral-400 hover:text-white hover:border-neutral-600"
                }`}
              >
                <span>{tab.label}</span>
                {count !== null && (
                  <span
                    className={`text-[10px] tabular-nums ${
                      isActive ? "text-black/60" : "text-neutral-500"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Results Viewport */}
        <div className="flex-1 overflow-y-auto p-2 flex flex-col gap-3">
          {fetchError && (
            <div className="mx-2 mt-1 px-3 py-2 rounded-md bg-red-500/50 text-red-100 text-xs flex items-center justify-between gap-3">
              <span>{fetchError}</span>
              <button
                type="button"
                onClick={handleRetry}
                disabled={retrying}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs transition-colors cursor-pointer disabled:opacity-50 shrink-0"
              >
                <RefreshCw
                  className={`w-3 h-3 ${retrying ? "animate-spin" : ""}`}
                />
                {retrying ? "Retrying..." : "Retry"}
              </button>
            </div>
          )}

          {loading && remoteItems.length === 0 ? (
            <div className="p-2 flex flex-col gap-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className="h-12 rounded-md bg-neutral-900/60 animate-pulse"
                />
              ))}
            </div>
          ) : sections.length === 0 ? (
            <div className="py-12 px-4 text-center flex flex-col items-center gap-2">
              <p className="text-sm text-neutral-400 font-light">
                {trimmedQuery
                  ? `No matches found for "${trimmedQuery}"`
                  : "No items in this category yet"}
              </p>
              {activeTab !== "all" && trimmedQuery && tabCounts.all > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("all");
                    setActiveIndex(0);
                  }}
                  className="text-xs text-neutral-300 hover:text-white underline cursor-pointer"
                >
                  Search across all categories ({tabCounts.all})
                </button>
              )}
            </div>
          ) : (
            sections.map((section) => {
              const showAllButton =
                activeTab === "all" &&
                section.category &&
                section.totalInGroup !== undefined &&
                section.totalInGroup > section.rows.length;

              return (
                <div key={section.id} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between px-2.5 pt-1 pb-0.5">
                    <span className="text-[11px] uppercase tracking-widest text-neutral-500 font-normal">
                      {section.label}
                    </span>
                    {showAllButton && section.category && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab(section.category!);
                          setActiveIndex(0);
                          inputRef.current?.focus();
                        }}
                        className="inline-flex items-center gap-1 text-[11px] text-neutral-400 hover:text-white transition-colors cursor-pointer"
                      >
                        Show all {section.totalInGroup}
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  <div className="flex flex-col gap-0.5">
                    {section.rows.map((result) => {
                      const rowIdx = runningRowIndex++;
                      const isSelected = rowIdx === clampedActiveIndex;
                      const { item } = result;
                      const isAction = item.badge === "Action";

                      return (
                        <button
                          key={item.id}
                          ref={(el) => {
                            rowRefs.current[rowIdx] = el;
                          }}
                          type="button"
                          onMouseEnter={() => setActiveIndex(rowIdx)}
                          onClick={() => handleSelect(item)}
                          className={`w-full flex items-center justify-between gap-3 px-2.5 py-2.5 rounded-md text-left select-none touch-manipulation transition-[color,background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.99] active:duration-75 cursor-pointer ${
                            isSelected
                              ? "bg-neutral-900 text-white"
                              : "text-neutral-200 hover:bg-neutral-900/60"
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <div
                              className={`w-8 h-8 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                                isSelected
                                  ? "bg-neutral-800 border-neutral-700"
                                  : "bg-neutral-900/70 border-neutral-800/60"
                              }`}
                            >
                              <CategoryIcon
                                category={item.category}
                                isAction={isAction}
                              />
                            </div>

                            <div className="flex flex-col min-w-0 flex-1">
                              <span className="text-sm font-light text-white truncate">
                                <HighlightedText
                                  text={item.title}
                                  ranges={result.titleRanges}
                                />
                              </span>
                              <span className="text-xs text-neutral-500 truncate mt-0.5">
                                <HighlightedText
                                  text={item.subtitle}
                                  ranges={result.subtitleRanges}
                                />
                              </span>
                              {result.matchedLineItem && (
                                <span className="text-[11px] text-neutral-400 truncate mt-1">
                                  <span className="text-neutral-500">Item: </span>
                                  <HighlightedText
                                    text={result.matchedLineItem.text}
                                    ranges={result.matchedLineItem.ranges}
                                  />
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5 shrink-0">
                            {item.amountLabel && (
                              <span className="text-xs text-neutral-300 tabular-nums hidden sm:inline">
                                {item.amountLabel}
                              </span>
                            )}
                            {item.status && (
                              <StatusPill
                                status={item.status}
                                className="text-[11px] px-2 py-0.5"
                              />
                            )}
                            {item.category === "team" && item.badge && (
                              <RoleBadge role={item.badge} />
                            )}
                            {item.category === "page" && isAction && (
                              <span className="text-[11px] text-neutral-400 px-2 py-0.5 rounded-full border border-neutral-800/60">
                                Quick Action
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Keyboard Navigation Hints Footer */}
        <div className="hidden sm:flex items-center justify-between px-4 py-2.5 border-t border-neutral-800/60 text-[11px] text-neutral-500">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 rounded bg-neutral-900 border border-neutral-800/60 text-neutral-400">
                ↑↓
              </kbd>
              Navigate
            </span>
            <span className="inline-flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 rounded bg-neutral-900 border border-neutral-800/60 text-neutral-400">
                ↵
              </kbd>
              Open
            </span>
            <span className="inline-flex items-center gap-1.5">
              <kbd className="px-1.5 py-0.5 rounded bg-neutral-900 border border-neutral-800/60 text-neutral-400">
                Esc
              </kbd>
              Close
            </span>
          </div>
          {trimmedQuery && (
            <span className="tabular-nums">
              {tabCounts[activeTab]} result{tabCounts[activeTab] === 1 ? "" : "s"}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
