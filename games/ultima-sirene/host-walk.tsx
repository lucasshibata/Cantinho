"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { pointStyle } from "./city-art";
import { WALK_MS } from "./constants";
import { ZombieGlyph } from "./glyphs";
import { Face, playerOf } from "./host-common";
import type { Layout, PlaceId } from "./map";
import { ZOMBIE_COLORS } from "./theme";
import type { LogEntry } from "./types";
import type { PlayerWalk, ZombieWalk } from "./walks";

const stillMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The newest events of this type, for `ms`; then none. Read during the render, so the standing pieces
 * never show at the destination first. What was in the log on mount is not played.
 */
export function useWalking(
  log: readonly LogEntry[],
  type: LogEntry["type"],
  ms: number,
): { seq: number; events: readonly LogEntry[] } {
  const last = log.findLast((e) => e.type === type)?.seq ?? 0;
  const [batch, setBatch] = useState({ after: last, last });
  const [landed, setLanded] = useState(last);
  if (batch.last !== last) setBatch({ after: batch.last, last });
  useEffect(() => {
    const timer = setTimeout(() => setLanded(last), ms);
    return () => clearTimeout(timer);
  }, [last, ms]);
  const walking = landed !== last && !stillMotion();
  return {
    seq: last,
    events: walking ? log.filter((e) => e.type === type && e.seq > batch.after) : [],
  };
}

/** Goes through the middle of each place of the way, with small hops. */
function Walker({
  layout,
  path,
  ms,
  children,
}: {
  layout: Layout;
  path: readonly PlaceId[];
  ms: number;
  children: ReactNode;
}) {
  const outer = useRef<HTMLSpanElement>(null);
  const inner = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const points = path.map((place) => {
      const [left, top, right, bottom] = layout.areas[place] ?? [0, 0, 0, 0];
      return pointStyle(layout, (left + right) / 2, (top + bottom) / 2);
    });
    const walk = outer.current?.animate(points, { duration: ms, easing: "ease-in-out", fill: "both" });
    const hop = inner.current?.animate(
      [
        { transform: "translateY(0) rotate(0)" },
        { transform: "translateY(-18%) rotate(-5deg)" },
        { transform: "translateY(0) rotate(0)" },
        { transform: "translateY(-18%) rotate(5deg)" },
        { transform: "translateY(0) rotate(0)" },
      ],
      { duration: ms },
    );
    return () => {
      walk?.cancel();
      hop?.cancel();
    };
    // The way of a walk never changes: another one is another component.
  }, []);
  return (
    <span ref={outer} className="absolute z-20 -translate-x-1/2 -translate-y-1/2">
      <span ref={inner} className="flex">
        {children}
      </span>
    </span>
  );
}

interface LayerProps {
  /** Tells one batch of walks from the next. */
  zombieSeq: number;
  playerSeq: number;
  zombies: readonly ZombieWalk[];
  survivors: readonly PlayerWalk[];
  layout: Layout;
  players: readonly PublicPlayer[];
}

/** Who is walking now, over the map. Their standing pieces are hidden meanwhile. */
export function WalkLayer({ zombieSeq, playerSeq, zombies, survivors, layout, players }: LayerProps) {
  return (
    <div className="pointer-events-none absolute inset-0 text-white">
      {zombies.map(({ kind, ids, path }) => (
        <Walker key={`${zombieSeq}-${kind}-${path.join()}`} layout={layout} path={path} ms={WALK_MS.zombies}>
          <span className="flex items-center gap-[calc(0.3*var(--u))] rounded-full bg-ink px-[calc(0.6*var(--u))] py-[calc(0.25*var(--u))] text-[length:calc(1.25*var(--u))] leading-none ring-4 ring-rose-500">
            <ZombieGlyph kind={kind} className="size-[calc(1.75*var(--u))]" />
            <span style={{ color: ZOMBIE_COLORS[kind] }}>{ids.length}</span>
          </span>
        </Walker>
      ))}
      {survivors.map(({ playerId, path }) => (
        <Walker key={`${playerSeq}-${playerId}`} layout={layout} path={path} ms={WALK_MS.player}>
          <span className="inline-flex rounded-full text-[length:calc(1.43*var(--u))] leading-none outline outline-[0.3rem] outline-pop-yellow">
            <Face player={playerOf(players, playerId)} />
          </span>
        </Walker>
      ))}
    </div>
  );
}
