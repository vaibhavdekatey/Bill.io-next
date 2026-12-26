"use client";

import React from "react";
import { Search } from "lucide-react";
import { useSearchModal } from "@/context/SearchContext";

/** Header search trigger: compact icon button on mobile, search + keybind pill on desktop. */
export default function SearchTriggerButton({
  className = "",
}: {
  className?: string;
}) {
  const { openSearch } = useSearchModal();

  return (
    <button
      type="button"
      onClick={openSearch}
      aria-label="Search workspace"
      title="Search (Ctrl+K)"
      className={`group inline-flex items-center justify-center gap-2 h-9 w-9 sm:w-auto sm:px-3.5 rounded-full border border-neutral-800/60 bg-neutral-950 shadow-[0_1px_0_0_rgba(255,255,255,0.04)_inset] text-neutral-300 hover:bg-neutral-900 hover:border-neutral-600 hover:text-white hover:shadow-[0_3px_12px_rgba(0,0,0,0.45)] active:scale-[0.97] active:duration-75 active:shadow-none select-none touch-manipulation text-sm font-light transition-[color,background-color,border-color,box-shadow,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 ${className}`}
    >
      <Search className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-neutral-400 group-hover:text-white transition-colors duration-200 shrink-0" />
      <span className="hidden sm:inline">Search</span>
      <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-full bg-neutral-900 border border-neutral-800/60 group-hover:border-neutral-700 group-hover:text-neutral-300 text-[10px] text-neutral-500 font-sans leading-none transition-colors duration-200">
        Ctrl K
      </kbd>
    </button>
  );
}
