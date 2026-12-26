import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export type CardSegment = {
  label: string;
  count: number;
  barClass: string;
  dotClass: string;
};

export type CardAccent = "blue" | "violet" | "emerald";

type CardProps = {
  className?: string;
  num?: number | string;
  heading?: string;
  description?: string;
  hrefTitle?: string;
  href?: string;
  isLoading?: boolean;
  accent?: CardAccent;
  segments?: CardSegment[];
};

const ACCENT_TOKENS: Record<
  CardAccent,
  {
    glow: string;
    topLine: string;
  }
> = {
  blue: {
    glow: "from-[#0060BF]/25 via-[#0060BF]/5 to-transparent",
    topLine: "via-[#3B82F6]/45",
  },
  violet: {
    glow: "from-[#6D28D9]/25 via-[#5916A4]/5 to-transparent",
    topLine: "via-violet-400/45",
  },
  emerald: {
    glow: "from-[#006F59]/30 via-[#059669]/5 to-transparent",
    topLine: "via-emerald-400/45",
  },
};

const Card = ({
  className = "",
  num = 0,
  heading = "Active Clients",
  description = "Clients with invoices, quotations, and projects",
  hrefTitle = "View All",
  href = "#",
  isLoading = false,
  accent = "blue",
  segments = [],
}: CardProps) => {
  const theme = ACCENT_TOKENS[accent];
  const totalSegments = segments.reduce((sum, seg) => sum + seg.count, 0);
  const nonZeroSegments = segments.filter((seg) => seg.count > 0);

  return (
    <Link
      href={href}
      aria-label={`${heading} — ${hrefTitle}`}
      className={`group relative overflow-hidden flex flex-col justify-between rounded-md bg-neutral-950 border border-neutral-800/60 hover:border-white/50 hover:-translate-y-0.5 hover:shadow-[0_12px_32px_rgba(0,0,0,0.55)] active:translate-y-0 active:scale-[0.99] active:duration-75 select-none touch-manipulation min-h-[13.5rem] w-full p-6 transition-[transform,border-color,box-shadow,background-color] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${className}`}
    >
      {/* Subtle atmospheric top-right glow */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -top-16 -right-16 h-48 w-48 rounded-full bg-radial ${theme.glow} blur-2xl opacity-65 group-hover:opacity-100 transition-opacity duration-500`}
      />

      {/* Specular top edge hairline */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent ${theme.topLine} to-transparent opacity-50 group-hover:opacity-100 transition-opacity duration-300`}
      />

      {/* Top row: Hero number + corner arrow (matching quick access cards above) */}
      <div className="relative flex items-start justify-between gap-3">
        {isLoading ? (
          <div className="h-12 w-16 bg-neutral-800/80 rounded-md animate-pulse" />
        ) : (
          <p className="text-5xl font-extralight -tracking-[4%] tabular-nums text-white leading-none">
            {num}
          </p>
        )}

        <ArrowUpRight className="w-4 h-4 text-neutral-600 group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-[color,transform] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] shrink-0" />
      </div>

      {/* Middle: Heading + description matching quick access typography */}
      <div className="relative mt-5">
        <span className="font-light text-2xl -tracking-[4%] text-white block">
          {heading}
        </span>
        <p className="text-sm text-neutral-400 group-hover:text-neutral-300 transition-colors leading-tight mt-1.5">
          {description}
        </p>
      </div>

      {/* Bottom breakdown bar + legend */}
      <div className="relative mt-4 pt-3 border-t border-neutral-800/60 flex flex-col gap-2">
        {isLoading ? (
          <>
            <div className="h-1 w-full rounded-full bg-neutral-900 overflow-hidden animate-pulse" />
            <div className="h-3 w-36 rounded bg-neutral-800/60 animate-pulse" />
          </>
        ) : (
          <>
            <div className="h-1 w-full rounded-full bg-neutral-900 overflow-hidden flex gap-0.5">
              {totalSegments > 0 ? (
                nonZeroSegments.map((seg) => (
                  <div
                    key={seg.label}
                    style={{ width: `${(seg.count / totalSegments) * 100}%` }}
                    className={`h-full ${seg.barClass} transition-all duration-500`}
                  />
                ))
              ) : (
                <div className="h-full w-full bg-neutral-800/50" />
              )}
            </div>

            <div className="flex items-center justify-between gap-2 text-xs text-neutral-400 tabular-nums">
              <div className="flex items-center flex-wrap gap-x-3 gap-y-1">
                {nonZeroSegments.length > 0 ? (
                  nonZeroSegments.map((seg) => (
                    <span key={seg.label} className="inline-flex items-center gap-1.5">
                      <span className={`h-1.5 w-1.5 rounded-full ${seg.dotClass}`} />
                      <span className="text-neutral-300">{seg.count}</span>
                      <span className="text-neutral-500">{seg.label}</span>
                    </span>
                  ))
                ) : (
                  <span className="text-neutral-500">No activity yet</span>
                )}
              </div>
              <span className="text-neutral-500 group-hover:text-neutral-300 transition-colors shrink-0">
                {hrefTitle}
              </span>
            </div>
          </>
        )}
      </div>
    </Link>
  );
};

export default Card;
