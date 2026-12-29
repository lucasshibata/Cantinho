"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { Icon, InlineAvatar, cn, type IconName } from "@party-games/ui";
import { useEffect, useState } from "react";
import type { NameOf } from "./host-logic";

export const playerOf = (players: readonly PublicPlayer[], id: string): PublicPlayer | undefined =>
  players.find((p) => p.id === id);

export const nameIn =
  (players: readonly PublicPlayer[]): NameOf =>
  (id) =>
    playerOf(players, id)?.name ?? "Jogador";

/** Avatar of the size of the text around it; a gray disc for who left the room. */
export function Face({
  player,
  className,
}: {
  player: PublicPlayer | undefined;
  className?: string;
}) {
  if (player) return <InlineAvatar player={player} className={className} />;
  return (
    <span
      className={cn(
        "inline-flex h-[1.4em] w-[1.4em] shrink-0 items-center justify-center rounded-full bg-gray-400",
        className,
      )}
    >
      <Icon name="users" className="text-[0.8em] text-ink" />
    </span>
  );
}

export const dieIcon = (value: number): IconName =>
  `die${Math.min(6, Math.max(1, Math.round(value))) as 1 | 2 | 3 | 4 | 5 | 6}`;

/** Counts down locally from the duration the server sent; a new value or `resetKey` restarts it. */
export function useCountdown(remainingMs: number | null, resetKey: number): number | null {
  const [left, setLeft] = useState(remainingMs);
  useEffect(() => {
    setLeft(remainingMs);
    if (remainingMs === null) return;
    const start = performance.now();
    const id = setInterval(
      () => setLeft(Math.max(0, remainingMs - (performance.now() - start))),
      200,
    );
    return () => clearInterval(id);
  }, [remainingMs, resetKey]);
  return remainingMs === null ? null : (left ?? remainingMs);
}
