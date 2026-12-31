import { useEffect, useRef, useState } from "react";
import { freshEntries } from "./host-logic";
import type { GameEvent, LogEntry } from "./types";

export interface Transient<T> {
  /** Sequence of the event, to restart animations. */
  key: number;
  value: T;
  until: number;
}

/**
 * What `pick` takes from new log events, kept for `ms` under its slot (a newer one replaces it).
 * What was in the log when the TV opened is never shown again.
 */
export function useTransients<T>(
  log: readonly LogEntry[],
  pick: (event: GameEvent) => { slot: string; value: T } | null,
  ms: number,
): ReadonlyMap<string, Transient<T>> {
  const seen = useRef(log.at(-1)?.seq ?? 0);
  const [items, setItems] = useState<ReadonlyMap<string, Transient<T>>>(new Map());

  useEffect(() => {
    const fresh = freshEntries(log, seen.current);
    seen.current = log.at(-1)?.seq ?? 0;
    const found = fresh.flatMap(({ seq, event }) => {
      const picked = pick(event);
      return picked ? [{ ...picked, key: seq }] : [];
    });
    if (found.length === 0) return;
    const until = performance.now() + ms;
    setItems((old) => {
      const next = new Map(old);
      for (const { slot, key, value } of found) next.set(slot, { key, value, until });
      return next;
    });
  }, [log, pick, ms]);

  useEffect(() => {
    if (items.size === 0) return;
    const first = Math.min(...[...items.values()].map((i) => i.until));
    const timer = setTimeout(
      () => setItems((old) => new Map([...old].filter(([, i]) => i.until > first))),
      Math.max(0, first - performance.now()),
    );
    return () => clearTimeout(timer);
  }, [items]);

  return items;
}

/** Counts down locally from the duration the server sent; `resetKey` restarts it. */
export function useCountdown(ms: number | null, resetKey: string | number): number | null {
  const [left, setLeft] = useState(ms);
  useEffect(() => {
    setLeft(ms);
    if (ms === null) return;
    const start = performance.now();
    const id = setInterval(() => setLeft(Math.max(0, ms - (performance.now() - start))), 200);
    return () => clearInterval(id);
  }, [ms, resetKey]);
  return left;
}
