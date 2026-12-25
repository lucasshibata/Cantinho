"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { useEffect, useState } from "react";
import { Hourglass } from "./host-effects";
import type { YieldView } from "./types";

/** Counts down locally from the last `remainingMs` the server sent. */
export function useCountdown(remainingMs: number | null): number | null {
  const [left, setLeft] = useState<number | null>(remainingMs);
  useEffect(() => {
    if (remainingMs === null) {
      setLeft(null);
      return;
    }
    const end = Date.now() + remainingMs;
    setLeft(remainingMs);
    const timer = window.setInterval(() => setLeft(Math.max(0, end - Date.now())), 250);
    return () => window.clearInterval(timer);
  }, [remainingMs]);
  return left;
}

function names(ids: string[], byId: Map<string, PublicPlayer>): string {
  return ids.map((id) => byId.get(id)?.name ?? "Jogador").join(" e ");
}

/** Suspense banner while monsters in a spot secretly choose to leave or stay. */
export function YieldBanner({
  pending,
  byId,
}: {
  pending: YieldView;
  byId: Map<string, PublicPlayer>;
}) {
  const left = useCountdown(pending.remainingMs);
  const waiting = pending.askedIds.filter((id) => !pending.answeredIds.includes(id));
  return (
    <div
      className="rdl-scroll relative flex flex-col items-center gap-[0.2cqw] px-[4cqw] py-[3.1cqw] text-center text-[#3a2412] [--frame:3cqw]"
      role="status"
    >
      <span className="text-[2cqw] font-black leading-tight">
        <Hourglass className="h-[1.6em] align-middle" />{" "}
        {names(waiting.length > 0 ? waiting : pending.askedIds, byId)}{" "}
        {(waiting.length || pending.askedIds.length) > 1 ? "estão decidindo" : "está decidindo"}:
        fugir ou ficar?
      </span>
      <span className="text-[1.6cqw] font-bold">
        Atacante: {byId.get(pending.attackerId)?.name ?? "Jogador"}
        {left !== null && <span className="ml-4 tabular-nums">{Math.ceil(left / 1000)} s</span>}
      </span>
      <span className="text-[1.4cqw] font-semibold">
        Responderam {pending.answeredIds.length} de {pending.askedIds.length}
      </span>
    </div>
  );
}
