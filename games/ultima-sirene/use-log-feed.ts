"use client";

import { useEffect, useRef } from "react";
import type { LogEntry } from "./types";

/** Calls `onFresh` with the entries that arrived since the last view. Nothing is replayed on mount. */
export function useLogFeed(log: readonly LogEntry[], onFresh: (fresh: LogEntry[]) => void): void {
  const seen = useRef<number | null>(null);
  const callback = useRef(onFresh);
  callback.current = onFresh;
  useEffect(() => {
    const last = log.at(-1)?.seq ?? 0;
    const from = seen.current;
    seen.current = last;
    if (from === null) return;
    // A smaller seq means another match.
    const fresh = log.filter((e) => e.seq > (last < from ? 0 : from));
    if (fresh.length > 0) callback.current(fresh);
  }, [log]);
}
