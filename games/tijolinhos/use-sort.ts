"use client";

import { useCallback, useEffect, useState } from "react";
import { SORT_STORAGE_KEY, parseSortMode, type SortMode } from "./controller-select";

/** Rack order preference, kept in `localStorage` (only this phone sees it). */
export function useSortPref(): [SortMode, (mode: SortMode) => void] {
  const [mode, setMode] = useState<SortMode>("color");
  useEffect(() => {
    try {
      setMode(parseSortMode(window.localStorage.getItem(SORT_STORAGE_KEY)));
    } catch {
      /* no storage: default */
    }
  }, []);
  const update = useCallback((next: SortMode) => {
    setMode(next);
    try {
      window.localStorage.setItem(SORT_STORAGE_KEY, next);
    } catch {
      /* ignore */
    }
  }, []);
  return [mode, update];
}
