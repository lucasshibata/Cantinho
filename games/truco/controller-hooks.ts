import { useCallback, useEffect, useRef, useState } from "react";
import type { Input } from "./types";

/** Counts down from a duration sent by the server; `resetKey` (the view) restarts it on every sync. */
export function useCountdown(ms: number | null, resetKey: unknown): number | null {
  const [left, setLeft] = useState(ms);
  useEffect(() => {
    setLeft(ms);
    if (ms === null || ms <= 0) return;
    const start = performance.now();
    const id = setInterval(() => setLeft(Math.max(0, ms - (performance.now() - start))), 200);
    return () => clearInterval(id);
  }, [ms, resetKey]);
  return left;
}

/** Ignores a second send until the server moves on (`key` changes) or a second goes by. */
export function useSendOnce(sendInput: (input: Input) => void, key: string) {
  const last = useRef<{ key: string; at: number } | null>(null);
  return useCallback(
    (input: Input) => {
      const now = Date.now();
      if (last.current && last.current.key === key && now - last.current.at < 1000) return false;
      last.current = { key, at: now };
      sendInput(input);
      return true;
    },
    [sendInput, key],
  );
}
