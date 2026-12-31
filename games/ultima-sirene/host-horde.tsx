"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { Icon } from "@party-games/ui";
import { pointStyle } from "./city-art";
import { WALK_MS } from "./constants";
import { Burst, ZombieGlyph } from "./glyphs";
import { Face, playerOf } from "./host-common";
import type { Box, Layout, PlaceId } from "./map";
import type { LogEntry } from "./types";

const NOWHERE: Box = [0, 0, 0, 0];

/** Middle of the top border: badges there leave the pieces visible. Kept off the ends of the map. */
function edge(layout: Layout, place: PlaceId) {
  const box = layout.areas[place] ?? NOWHERE;
  const x = Math.min(Math.max((box[0] + box[2]) / 2, 0.3), layout.columns - 0.3);
  return pointStyle(layout, x, Math.max(box[1], 0.02));
}

interface OverlayProps {
  events: readonly LogEntry[];
  layout: Layout;
  players: readonly PublicPlayer[];
}

/** The middle of a place. */
function middle(layout: Layout, place: PlaceId) {
  const [left, top, right, bottom] = layout.areas[place] ?? NOWHERE;
  return pointStyle(layout, (left + right) / 2, (top + bottom) / 2);
}

/** Drawn over the map during the horde: the bites, and the traps that go off when the zombies get there. */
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
        e.type === "trapped" ? (
          <div
            key={e.seq}
            className="absolute z-20 -translate-x-1/2 -translate-y-1/2"
            style={middle(layout, e.place)}
          >
            <div
              className="flex animate-pop-in flex-col items-center"
              style={{ animationDelay: `${WALK_MS.zombies}ms`, animationFillMode: "both" }}
            >
              <Burst className="size-[5rem]" />
              <span className="-mt-[1.6rem] flex items-center gap-[0.3rem] whitespace-nowrap rounded-full bg-orange-700 px-[0.6rem] text-[1.4rem] leading-tight">
                {e.kills.length === 0
                  ? "Feriu"
                  : [...new Set(e.kills)].map((kind) => <ZombieGlyph key={kind} kind={kind} className="size-[1.7rem]" />)}
                {e.kills.length > 0 && `${e.kills.length} ${e.kills.length === 1 ? "eliminado" : "eliminados"}`}
              </span>
            </div>
          </div>
        ) : null,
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
