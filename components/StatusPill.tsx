import React from "react";

const STATUS_STYLE_MAP: Record<string, string> = {
  // Positive / Completed
  PAID: "bg-emerald-500/50 text-emerald-100",
  ACCEPTED: "bg-emerald-500/50 text-emerald-100",
  COMPLETED: "bg-emerald-500/50 text-emerald-100",

  // In-flight / Active
  SENT: "bg-blue-500/50 text-blue-100",
  ACTIVE: "bg-blue-500/50 text-blue-100",
  DUE_SOON: "bg-blue-500/50 text-blue-100",
  PAYMENT_DUE: "bg-blue-500/50 text-blue-100",

  // Attention / Warning
  ON_HOLD: "bg-amber-500/50 text-amber-100",
  EXPIRES: "bg-amber-500/50 text-amber-100",

  // Negative / Urgent
  OVERDUE: "bg-red-500/50 text-red-100",
  REJECTED: "bg-red-500/50 text-red-100",
  EXPIRED: "bg-red-500/50 text-red-100",

  // Draft / Muted
  DRAFT: "bg-neutral-700/50 text-neutral-100",
  CANCELLED: "bg-neutral-800/60 text-neutral-100",
};

const normalizeStatusKey = (status: string): string =>
  status.trim().toUpperCase().replace(/\s+/g, "_");

const formatStatusLabel = (status: string): string =>
  status
    .trim()
    .replace(/[_-]+/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());

type StatusPillProps = {
  status: string;
  label?: string;
  className?: string;
};

export default function StatusPill({
  status,
  label,
  className = "",
}: StatusPillProps) {
  const key = normalizeStatusKey(status);
  const styleClass = STATUS_STYLE_MAP[key] || STATUS_STYLE_MAP.DRAFT;

  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium leading-tight whitespace-nowrap ${styleClass} ${className}`}
    >
      {label ?? formatStatusLabel(status)}
    </span>
  );
}
