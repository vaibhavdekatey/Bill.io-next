"use client";

import { useRouter } from "next/navigation";
import PillLink from "@/components/PillLink";
import SearchTriggerButton from "@/components/SearchTriggerButton";
import { Button } from "@/components/Button";
import StatusPill from "@/components/StatusPill";
import { StatusSelect, type StatusSelectOption } from "@/components/StatusSelect";
import { useEffect, useState } from "react";
import api from "@/lib/axios";
import type { ProjectSummary } from "@/types";

const QUOTATION_STATUS_OPTIONS: StatusSelectOption[] = [
  { value: "DRAFT", label: "Draft" },
  { value: "SENT", label: "Sent" },
  { value: "ACCEPTED", label: "Accepted" },
  { value: "REJECTED", label: "Rejected" },
];

type QuotationStatus = "DRAFT" | "SENT" | "ACCEPTED" | "REJECTED";

type Quotation = {
  id: string;
  number: string;
  status: QuotationStatus;
  currency: string;
  createdAt: string;
  validUntil: string | null;
  total: number;
  clientName: string;
  clientCompany: string | null;
  Client: {
    id: string;
    name: string;
    companyName: string | null;
  } | null;
  Project?: ProjectSummary[];
};

type Pagination = {
  page: number;
  limit: number;
  totalCount: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
};

const STATUS_FILTERS = [
  "All",
  "Sent",
  "Accepted",
  "Draft",
  "Rejected",
] as const;

const getInitials = (name: string) =>
  name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

const formatDate = (dateStr: string) =>
  new Date(dateStr).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

const isRejected = (quotation: Quotation) => quotation.status === "REJECTED";

const Quotations = () => {
  const router = useRouter();

  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  // const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState("All");
  const [page, setPage] = useState(1);

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const handleStatusChange = async (id: string, status: string) => {
    try {
      await api.patch(`/quotations/${id}`, { status });
      setRefreshKey((k) => k + 1);
    } catch (err: unknown) {
      console.error("Failed to update status", err);
    }
  };

  const openDeleteModal = (id: string) => {
    setDeleteTargetId(id);
    setIsDeleteModalOpen(true);
  };

  const handleDelete = async () => {
    if (!deleteTargetId) return;
    try {
      setDeleting(true);
      await api.delete(`/quotations/${deleteTargetId}`);
      setIsDeleteModalOpen(false);
      setDeleteTargetId(null);
      setRefreshKey((k) => k + 1);
    } catch (err: unknown) {
      console.error("Failed to delete quotation: ", err);
    } finally {
      setDeleting(false);
    }
  };

  useEffect(() => {
    const fetchQuotations = async () => {
      try {
        setLoading(true);
        const res = await api.get("/quotations", {
          params: {
            page,
            limit: 6,
            search: search || undefined,
            status:
              activeFilter === "All" ? undefined : activeFilter.toUpperCase(),
          },
        });
        console.log(res.data.data);
        setQuotations(res.data.data.quotations);
        setPagination(res.data.data.pagination);
      } catch (err) {
        console.error("Failed to fetch quotations:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchQuotations();
  }, [page, search, activeFilter, refreshKey]);

  return (
    <div>
      <main className="w-full overflow-x-clip py-8 px-4 md:px-12">
        <div className="flex flex-col w-full h-full gap-8">
          {/* Header */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center w-full justify-between gap-4">
            <div className="flex flex-col">
              <h1 className="text-4xl font-light -tracking-[4%]">Quotations</h1>
              {/*<p className="text-neutral-400 text-base">
              {pagination?.totalCount ?? 0} invoices · ₹
              {(stats?.totalBilled ?? 0).toLocaleString("en-IN")} billed this
              month
            </p>*/}
            </div>
            <div className="flex items-center gap-2.5 sm:gap-3">
              <SearchTriggerButton />
              <PillLink
                href="/quotations/new"
                hrefTitle="New Quotation"
                arrow={false}
                plus={true}
              />
            </div>
          </div>
          {/* Filters + Search */}
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 w-full">
            <div className="flex items-center gap-1 bg-neutral-950 border border-neutral-800/60 rounded-full p-1 overflow-x-auto w-full md:w-auto scrollbar-hide">
              {STATUS_FILTERS.map((filter) => (
                <button
                  key={filter}
                  onClick={() => {
                    setActiveFilter(filter);
                    setPage(1);
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-sm select-none touch-manipulation transition-[color,background-color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.95] active:duration-75 cursor-pointer ${
                    activeFilter === filter
                      ? "bg-white text-black font-medium"
                      : "text-neutral-400 hover:text-white"
                  }`}
                >
                  {filter}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search Quotations..."
              className="bg-neutral-950 border border-neutral-800/60 rounded-full px-4 py-2 text-sm text-white placeholder:text-neutral-600 focus:outline-none focus:border-neutral-600 w-full md:w-64"
            />
          </div>
          <div className="bg-neutral-950 border border-neutral-800/60 rounded-md overflow-x-auto">
            <table className="w-full min-w-[800px]">
              <thead>
                <tr className="border-b border-neutral-800/60">
                  {[
                    "Quotation",
                    "Client",
                    "Created at",
                    "Valid till",
                    "Status",
                    "Amount",
                    "Actions",
                  ].map((col) => (
                    <th
                      key={col}
                      className={`px-5 py-3.5 text-xs uppercase tracking-widest text-neutral-500 font-medium ${
                        col === "Amount" || col === "Actions"
                          ? "text-right"
                          : "text-left"
                      }`}
                    >
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-neutral-800/60">
                {loading ? (
                  Array.from({ length: 8 }).map((_, i) => (
                    <tr key={i}>
                      {Array.from({ length: 7 }).map((_, j) => (
                        <td key={j} className="px-5 py-4">
                          <div className="h-4 bg-neutral-800 rounded animate-pulse w-3/4" />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : quotations.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-5 py-16 text-center text-neutral-500 text-sm"
                    >
                      No quotations found
                    </td>
                  </tr>
                ) : (
                  quotations.map((quotation) => {
                    const rejected = isRejected(quotation);
                    const displayStatus = rejected
                      ? "REJECTED"
                      : quotation.status;
                    const displayName =
                      quotation.Client?.name ?? quotation.clientName;
                    const displayCompany =
                      quotation.Client?.companyName ?? quotation.clientCompany;
                    const initials = getInitials(displayCompany ?? displayName);

                    return (
                      <tr
                        key={quotation.id}
                        className="hover:bg-neutral-900/40 transition-colors duration-150 cursor-pointer"
                        onClick={() => router.push(`/quotations/${quotation.id}`)}
                      >
                        <td className="px-5 py-4 text-sm font-medium text-white">
                          <div className="flex items-center gap-2">
                            {quotation.number}
                            {quotation.Project && quotation.Project.length > 0 && (
                              <span className="bg-indigo-500/50 text-indigo-100 text-[10px] px-2 py-0.5 rounded leading-none">
                                PROJ
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-neutral-800 flex items-center justify-center text-xs font-medium text-neutral-300 shrink-0">
                              {initials}
                            </div>
                            <div className="flex flex-col leading-tight">
                              <span className="text-sm text-white">
                                {displayName}
                              </span>
                              {displayCompany && (
                                <span className="text-xs text-neutral-500">
                                  {displayCompany}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="px-5 py-4 text-sm text-neutral-400">
                          {formatDate(quotation.createdAt)}
                        </td>

                        <td className="px-5 py-4 text-sm">
                          <span
                            className={
                              rejected ? "text-red-400" : "text-neutral-400"
                            }
                          >
                            {quotation.validUntil
                              ? formatDate(quotation.validUntil)
                              : "—"}
                            {/*{overdue && " ⚠"}*/}
                          </span>
                        </td>

                        <td className="px-5 py-4">
                          <StatusPill status={displayStatus} />
                        </td>

                        <td className="px-5 py-4 text-sm font-medium text-white text-right tabular-nums">
                          ₹{Number(quotation.total).toLocaleString("en-IN")}
                        </td>

                        <td
                          className="px-5 py-4 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-end gap-2">
                            <StatusSelect
                              value={quotation.status}
                              options={QUOTATION_STATUS_OPTIONS}
                              ariaLabel={`Change status for ${quotation.number}`}
                              onChange={(nextStatus) =>
                                handleStatusChange(quotation.id, nextStatus)
                              }
                            />

                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() =>
                                router.push(`/quotations/${quotation.id}`)
                              }
                            >
                              View
                            </Button>

                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() => openDeleteModal(quotation.id)}
                            >
                              Delete
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>

            {/* Pagination */}
            {pagination && pagination.totalPages > 0 && (
              <div className="px-5 py-4 border-t border-neutral-800/60 flex items-center justify-between">
                <p className="text-xs text-neutral-500">
                  Showing {(pagination.page - 1) * pagination.limit + 1}–
                  {Math.min(
                    pagination.page * pagination.limit,
                    pagination.totalCount,
                  )}{" "}
                  of {pagination.totalCount} quotations
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={!pagination.hasPrevPage}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    <svg
                      className="rotate-180"
                      xmlns="http://www.w3.org/2000/svg"
                      width="1.2em"
                      height="1.2em"
                      viewBox="0 0 24 24"
                    >
                      <path d="M0 0h24v24H0z" fill="none" />
                      <path
                        fill="currentColor"
                        d="M4 12h12.25L11 6.75l.66-.75l6.5 6.5l-6.5 6.5l-.66-.75L16.25 13H4z"
                      />
                    </svg>
                    Prev
                  </Button>
                  <span className="text-xs text-neutral-500 tabular-nums">
                    {pagination.page} / {pagination.totalPages}
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={!pagination.hasNextPage}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="1.2em"
                      height="1.2em"
                      viewBox="0 0 24 24"
                    >
                      <path d="M0 0h24v24H0z" fill="none" />
                      <path
                        fill="currentColor"
                        d="M4 12h12.25L11 6.75l.66-.75l6.5 6.5l-6.5 6.5l-.66-.75L16.25 13H4z"
                      />
                    </svg>
                  </Button>
                </div>
              </div>
            )}

            {/* Delete Modal */}
            {isDeleteModalOpen && (
              <div className="motion-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
                <div className="motion-modal-in bg-neutral-950 border border-neutral-800/60 rounded-md w-full max-w-sm p-6 md:p-8 flex flex-col items-center text-center gap-6 shadow-2xl">
                  <div className="w-12 h-12 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-500">
                    <svg
                      className="w-6 h-6"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                      />
                    </svg>
                  </div>
                  <div className="flex flex-col gap-2">
                    <h3 className="text-2xl font-light text-white">
                      Delete Quotation?
                    </h3>
                    <p className="text-sm text-neutral-400">
                      This will permanently delete the Quotation and all its
                      items.
                    </p>
                  </div>
                  <div className="flex w-full gap-3 mt-2">
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setIsDeleteModalOpen(false);
                        setDeleteTargetId(null);
                      }}
                      className="flex-1"
                    >
                      Cancel
                    </Button>
                    <Button
                      variant="dangerSolid"
                      onClick={handleDelete}
                      disabled={deleting}
                      className="flex-1"
                    >
                      {deleting ? "Deleting..." : "Delete"}
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default Quotations;
