"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { Icon } from "@party-games/ui";
import { useEffect, useState } from "react";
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
      className="flex flex-col items-center gap-2 rounded-3xl bg-violet-600 px-8 py-4 text-center text-white"
      role="status"
    >
      <span className="text-4xl font-black">
        <Icon name="hourglass" /> {names(waiting.length > 0 ? waiting : pending.askedIds, byId)}{" "}
        {(waiting.length || pending.askedIds.length) > 1 ? "estão decidindo" : "está decidindo"}:
        fugir ou ficar?
      </span>
      <span className="text-2xl font-bold">
        Atacante: {byId.get(pending.attackerId)?.name ?? "Jogador"}
        {left !== null && <span className="ml-4 tabular-nums">{Math.ceil(left / 1000)} s</span>}
      </span>
      <span className="text-xl font-semibold text-white/90">
        Responderam {pending.answeredIds.length} de {pending.askedIds.length}
      </span>
    </div>
  );
}
