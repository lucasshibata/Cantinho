"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { Icon, InlineAvatar, cn } from "@party-games/ui";
import { useEffect, useState } from "react";

export const GONE_COLOR = "#9ca3af";

export const playerOf = (players: readonly PublicPlayer[], id: string | null | undefined): PublicPlayer | undefined =>
  players.find((p) => p.id === id);

export const nameIn =
  (players: readonly PublicPlayer[]) =>
  (id: string): string =>
    playerOf(players, id)?.name ?? "Jogador";

/** Avatar of the size of the text around it; a gray disc for who left the room. */
export function Face({ player, className }: { player: PublicPlayer | undefined; className?: string }) {
  if (player) return <InlineAvatar player={player} className={className} />;
  return (
    <span
      className={cn("inline-flex h-[1.4em] w-[1.4em] shrink-0 items-center justify-center rounded-full align-[-0.3em]", className)}
      style={{ background: GONE_COLOR }}
      aria-hidden="true"
    >
      <Icon name="users" className="text-[0.8em] text-ink" />
    </span>
  );
}

/** Counts down locally from the duration the server sent; a new value or `resetKey` restarts it. */
export function useCountdown(remainingMs: number | null, resetKey: number): number | null {
  const [left, setLeft] = useState(remainingMs);
  useEffect(() => {
    setLeft(remainingMs);
    if (remainingMs === null) return;
    const start = performance.now();
    const id = setInterval(() => setLeft(Math.max(0, remainingMs - (performance.now() - start))), 200);
    return () => clearInterval(id);
  }, [remainingMs, resetKey]);
  return remainingMs === null ? null : (left ?? remainingMs);
}

/** Bar and seconds of the current decision. Keeps its room while there is no clock. */
export function ClockBar({
  remainingMs,
  limitMs,
  stepSeq,
  className,
}: {
  remainingMs: number | null;
  limitMs: number;
  stepSeq: number;
  className?: string;
}) {
  const left = useCountdown(remainingMs, stepSeq) ?? 0;
  const seconds = Math.ceil(left / 1000);
  const part = limitMs > 0 ? Math.min(1, left / limitMs) : 0;
  return (
    <div
      className={cn("flex w-full items-center gap-[0.4em]", remainingMs === null && "invisible", className)}
      role="timer"
      aria-label={`${seconds} segundos`}
    >
      <div className="h-[0.5em] flex-1 overflow-hidden rounded-full bg-white/20">
        <div
          className={cn("h-full transition-[width] duration-200 ease-linear", part <= 0.25 ? "bg-rose-500" : "bg-pop-yellow")}
          style={{ width: `${part * 100}%` }}
        />
      </div>
      <span className="w-[1.6em] text-right leading-none tabular-nums">{seconds}</span>
    </div>
  );
}
