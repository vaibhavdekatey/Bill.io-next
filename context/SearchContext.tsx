"use client";

import React, { createContext, useContext } from "react";

interface SearchContextValue {
  openSearch: () => void;
  closeSearch: () => void;
  isSearchOpen: boolean;
}

const SearchContext = createContext<SearchContextValue>({
  openSearch: () => {},
  closeSearch: () => {},
  isSearchOpen: false,
});

export function SearchProvider({
  value,
  children,
}: {
  value: SearchContextValue;
  children: React.ReactNode;
}) {
  return (
    <SearchContext.Provider value={value}>{children}</SearchContext.Provider>
  );
}

export function useSearchModal() {
  return useContext(SearchContext);
}
