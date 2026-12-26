import React from "react";
import Link from "next/link";
import { Search } from "lucide-react";

interface MobileHeaderProps {
  onMenuClick: () => void;
  onSearchClick: () => void;
}

const MobileHeader: React.FC<MobileHeaderProps> = ({
  onMenuClick,
  onSearchClick,
}) => {
  return (
    <div className="lg:hidden flex items-center justify-between px-4 py-3 bg-neutral-950 border-b border-neutral-800/60 sticky top-0 z-40">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Open navigation menu"
          className="text-neutral-400 hover:text-white hover:bg-neutral-900 active:scale-[0.92] active:duration-75 touch-manipulation rounded-md transition-[color,background-color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] p-1.5 cursor-pointer"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="3" y1="12" x2="21" y2="12"></line>
            <line x1="3" y1="6" x2="21" y2="6"></line>
            <line x1="3" y1="18" x2="21" y2="18"></line>
          </svg>
        </button>
        <Link
          href="/dashboard"
          className="h-6 transition-[opacity,transform] duration-200 hover:opacity-90 active:scale-[0.97]"
        >
          <img src="/bill.io_ico.svg" alt="Bill.io" className="h-full w-auto" />
        </Link>
      </div>

      <button
        type="button"
        onClick={onSearchClick}
        aria-label="Search workspace"
        className="text-neutral-400 hover:text-white hover:bg-neutral-900 active:scale-[0.92] active:duration-75 touch-manipulation rounded-md transition-[color,background-color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] p-1.5 cursor-pointer"
      >
        <Search className="w-5 h-5" />
      </button>
    </div>
  );
};

export default MobileHeader;
