"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { MoreHorizontal } from "lucide-react";
import { Button } from "@/components/Button";

export type ActionMenuItem = {
  label: string;
  onClick?: () => void;
  href?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
  variant?: "default" | "danger";
  dividerBefore?: boolean;
};

type ActionMenuProps = {
  items: ActionMenuItem[];
  label?: string;
};

/** Compact overflow menu for secondary and destructive document actions. */
export function ActionMenu({ items, label = "More actions" }: ActionMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  if (items.length === 0) return null;

  return (
    <div ref={containerRef} className="relative">
      <Button
        variant="secondary"
        size="icon"
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((prev) => !prev)}
      >
        <MoreHorizontal className="w-4 h-4" />
      </Button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-52 bg-neutral-950 border border-neutral-800/60 rounded-xl p-1.5 z-40 shadow-lg flex flex-col gap-0.5"
        >
          {items.map((item, idx) => {
            const toneClass =
              item.variant === "danger"
                ? "text-red-400 hover:bg-red-500/15 hover:text-red-300"
                : "text-neutral-300 hover:bg-neutral-900 hover:text-white";
            const itemClass = `w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-light transition-colors text-left cursor-pointer disabled:opacity-40 disabled:pointer-events-none ${toneClass}`;

            return (
              <React.Fragment key={item.label}>
                {item.dividerBefore && idx > 0 && (
                  <div className="my-1 border-t border-neutral-800/60" />
                )}
                {item.href ? (
                  <Link
                    href={item.href}
                    role="menuitem"
                    onClick={() => setOpen(false)}
                    className={itemClass}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </Link>
                ) : (
                  <button
                    type="button"
                    role="menuitem"
                    disabled={item.disabled}
                    onClick={() => {
                      setOpen(false);
                      item.onClick?.();
                    }}
                    className={itemClass}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                )}
              </React.Fragment>
            );
          })}
        </div>
      )}
    </div>
  );
}
