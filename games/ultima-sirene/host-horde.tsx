"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { Icon } from "@party-games/ui";
import { useEffect, useState } from "react";
import { pointStyle } from "./city-art";
import { ZombieGlyph } from "./glyphs";
import { Face, playerOf } from "./host-common";
import type { Box, Layout, PlaceId } from "./map";
import { ZOMBIE_COLORS } from "./theme";
import type { LogEntry } from "./types";

const NOWHERE: Box = [0, 0, 0, 0];

function center(layout: Layout, place: PlaceId) {
  const [left, top, right, bottom] = layout.areas[place] ?? NOWHERE;
  return pointStyle(layout, (left + right) / 2, (top + bottom) / 2);
}

/** Middle of the top border: badges there leave the pieces visible. Kept off the ends of the map. */
function edge(layout: Layout, place: PlaceId) {
  const box = layout.areas[place] ?? NOWHERE;
  const x = Math.min(Math.max((box[0] + box[2]) / 2, 0.3), layout.columns - 0.3);
  return pointStyle(layout, x, Math.max(box[1], 0.02));
}

type Moved = Extract<LogEntry, { type: "zombies_moved" }>;

/** The group sliding from one place to the other. */
function Traveller({ move, layout }: { move: Moved; layout: Layout }) {
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => setGone(true)));
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <span
      className="absolute z-20 flex -translate-x-1/2 -translate-y-1/2 items-center gap-[0.3rem] rounded-full bg-ink px-[0.7rem] py-[0.3rem] text-[1.8rem] leading-none ring-4 ring-rose-500 motion-reduce:hidden"
      style={{
        ...center(layout, gone ? move.to : move.from),
        opacity: gone ? 0 : 1,
        transition: "left 1.8s ease-in-out, top 1.8s ease-in-out, opacity 0.4s linear 2.2s",
      }}
    >
      <ZombieGlyph kind={move.kind} className="size-[2.4rem]" />
      <span style={{ color: ZOMBIE_COLORS[move.kind] }}>{move.count}</span>
    </span>
  );
}

interface OverlayProps {
  events: readonly LogEntry[];
  layout: Layout;
  players: readonly PublicPlayer[];
}

/** Drawn over the map during the horde: travelling groups and bites. */
export function HordeOverlay({ events, layout, players }: OverlayProps) {
  const bites = new Map<string, { playerId: string; place: PlaceId; damage: number }>();
  for (const e of events) {
    if (e.type !== "bitten") continue;
    const bite = bites.get(e.playerId) ?? { playerId: e.playerId, place: e.place, damage: 0 };
    bites.set(e.playerId, { ...bite, damage: bite.damage + e.damage });
  }
  const bitePlaces = [...new Set([...bites.values()].map((b) => b.place))];
  return (
    <div className="pointer-events-none absolute inset-0">
      {events.map((e) =>
        e.type === "zombies_moved" ? <Traveller key={e.seq} move={e} layout={layout} /> : null,
      )}
      {bitePlaces.map((place) => (
        <div
          key={`bite-${place}`}
          className="absolute z-20 flex w-[13rem] -translate-x-1/2 animate-pop-in flex-wrap justify-center gap-[0.2rem]"
          style={edge(layout, place)}
        >
          {[...bites.values()]
            .filter((b) => b.place === place)
            .map((b) => (
              <span
                key={b.playerId}
                className="flex items-center gap-[0.4rem] rounded-full bg-rose-600 px-[0.4rem] text-[1.4rem] leading-tight"
              >
                <Face player={playerOf(players, b.playerId)} />
                {b.damage > 0 ? `-${b.damage}` : <Icon name="armor" label="Colete" />}
              </span>
            ))}
        </div>
      ))}
    </div>
  );
}
