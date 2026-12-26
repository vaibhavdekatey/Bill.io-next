"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import ProtectedRoute from "@/components/ProtectedRoute";
import MobileHeader from "@/components/MobileHeader";
import SearchModal from "@/components/SearchModal";
import { SearchProvider } from "@/context/SearchContext";

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsSidebarOpen(false);
        setIsSearchOpen((prev) => !prev);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const openSearch = useCallback(() => {
    setIsSidebarOpen(false);
    setIsSearchOpen(true);
  }, []);

  const closeSearch = useCallback(() => {
    setIsSearchOpen(false);
  }, []);

  const searchContextValue = useMemo(
    () => ({ openSearch, closeSearch, isSearchOpen }),
    [openSearch, closeSearch, isSearchOpen]
  );

  return (
    <ProtectedRoute>
      <SearchProvider value={searchContextValue}>
        <div className="bg-black text-white font-lexend font-light min-h-screen flex flex-col lg:flex-row relative overflow-x-clip">
          <MobileHeader
            onMenuClick={() => setIsSidebarOpen(true)}
            onSearchClick={openSearch}
          />
          <Sidebar
            isOpen={isSidebarOpen}
            onClose={() => setIsSidebarOpen(false)}
          />
          <main className="flex-1 min-w-0 min-h-screen overflow-x-hidden w-full lg:max-w-[calc(100vw-300px)]">
            <div key={pathname} className="motion-page-in">
              {children}
            </div>
          </main>
          <SearchModal isOpen={isSearchOpen} onClose={closeSearch} />
        </div>
      </SearchProvider>
    </ProtectedRoute>
  );
}
