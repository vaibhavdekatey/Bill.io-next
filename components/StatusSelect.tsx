"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";

export type StatusSelectOption = {
  value: string;
  label: string;
  dotClass?: string;
};

const DEFAULT_DOT_MAP: Record<string, string> = {
  PAID: "bg-emerald-400",
  ACCEPTED: "bg-emerald-400",
  SENT: "bg-blue-400",
  REJECTED: "bg-red-400",
  OVERDUE: "bg-red-400",
  DRAFT: "bg-neutral-400",
  CANCELLED: "bg-neutral-500",
};

type StatusSelectProps = {
  value: string;
  options: StatusSelectOption[];
  onChange: (value: string) => void;
  ariaLabel?: string;
  disabled?: boolean;
};

/** Compact custom dropdown control for updating document status inline. */
export function StatusSelect({
  value,
  options,
  onChange,
  ariaLabel = "Change status",
  disabled = false,
}: StatusSelectProps) {
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{
    top: number;
    right: number;
    minWidth: number;
    openUpward: boolean;
  } | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selectedOption =
    options.find((opt) => opt.value === value) ?? options[0];

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const estimatedHeight = options.length * 32 + 12;
    const openUpward =
      rect.bottom + estimatedHeight > window.innerHeight - 12 &&
      rect.top > estimatedHeight;

    setMenuPos({
      top: openUpward ? rect.top - estimatedHeight - 4 : rect.bottom + 4,
      right: window.innerWidth - rect.right,
      minWidth: Math.max(rect.width, 140),
      openUpward,
    });
  }, [options.length]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    const handleReposition = () => updatePosition();

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleReposition, true);
    window.addEventListener("resize", handleReposition);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleReposition, true);
      window.removeEventListener("resize", handleReposition);
    };
  }, [open, updatePosition]);

  const toggleOpen = () => {
    if (disabled) return;
    if (!open) {
      updatePosition();
      setOpen(true);
    } else {
      setOpen(false);
    }
  };

  const getDotClass = (opt: StatusSelectOption) =>
    opt.dotClass || DEFAULT_DOT_MAP[opt.value] || "bg-neutral-400";

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={toggleOpen}
        className={`h-8 min-w-[116px] px-3 rounded-full bg-neutral-900 border text-xs font-light text-neutral-200 inline-flex items-center justify-between gap-2 select-none touch-manipulation transition-[color,background-color,border-color,box-shadow,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] active:duration-75 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white/30 disabled:opacity-40 disabled:pointer-events-none ${
          open
            ? "border-neutral-600 text-white shadow-[0_3px_12px_rgba(0,0,0,0.45)]"
            : "border-neutral-800/60 hover:border-neutral-600 hover:text-white"
        }`}
      >
        <span className="inline-flex items-center gap-2 truncate">
          <span
            className={`w-1.5 h-1.5 rounded-full shrink-0 transition-transform duration-200 ${getDotClass(selectedOption)}`}
          />
          <span className="truncate">{selectedOption?.label ?? value}</span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-neutral-500 shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] ${
            open ? "rotate-180 text-neutral-300" : ""
          }`}
        />
      </button>

      {open &&
        menuPos &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            aria-label={ariaLabel}
            style={{
              position: "fixed",
              top: menuPos.top,
              right: menuPos.right,
              minWidth: menuPos.minWidth,
            }}
            className={`${
              menuPos.openUpward
                ? "motion-popover-up-in origin-bottom-right"
                : "motion-popover-in origin-top-right"
            } bg-neutral-950 border border-neutral-800/60 rounded-lg p-1 z-50 shadow-[0_12px_32px_rgba(0,0,0,0.65)] flex flex-col gap-0.5`}
          >
            {options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    setOpen(false);
                    if (opt.value !== value) {
                      onChange(opt.value);
                    }
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-2.5 py-1.5 rounded-md text-xs font-light select-none touch-manipulation transition-[color,background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] active:duration-75 cursor-pointer text-left ${
                    isSelected
                      ? "bg-neutral-900 text-white"
                      : "text-neutral-300 hover:bg-neutral-900/70 hover:text-white"
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${getDotClass(opt)}`}
                    />
                    <span>{opt.label}</span>
                  </span>
                  {isSelected && (
                    <Check className="w-3.5 h-3.5 text-neutral-300 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </>
  );
}
