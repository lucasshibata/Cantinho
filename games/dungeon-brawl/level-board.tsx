"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { Icon, cn } from "@party-games/ui";
import { TV_ART } from "./tv-art";
import type { PublicPlayerInfo } from "./types";

/** Board art (apps/web/public): the parchment map with tiles 1..10, transparent background. */
export const MAP_IMAGE = "/dungeon-brawl/dungeon-map.webp";
export const MAP_WIDTH = 707;
export const MAP_HEIGHT = 1079;

/**
 * Where pawns stand on the art, in pixels of the 707x1079 image. The y is below the printed
 * number so the number stays readable.
 */
export const TILE_SPOT: Record<number, { x: number; y: number }> = {
  1: { x: 150, y: 985 },
  2: { x: 354, y: 985 },
  3: { x: 557, y: 985 },
  4: { x: 557, y: 740 },
  5: { x: 354, y: 740 },
  6: { x: 150, y: 740 },
  7: { x: 150, y: 492 },
  8: { x: 354, y: 492 },
  9: { x: 557, y: 492 },
  10: { x: 467, y: 238 },
};

function Pawn({ info, human, active }: { info: PublicPlayerInfo; human: PublicPlayer | undefined; active: boolean }) {
  return (
    <span
      // Re-mounts (and pops) every time the level changes.
      key={`${info.id}:${info.level}`}
      title={`${info.name} · nível ${info.level}`}
      className={cn(
        "db-pop flex h-[7.5cqw] w-[7.5cqw] items-center justify-center rounded-full border-[0.5cqw] border-white text-[4.8cqw] leading-none shadow-md",
        active && "ring-[0.9cqw] ring-pop-yellow",
        info.dead && "grayscale",
      )}
      style={{ backgroundColor: human?.color ?? "#475569" }}
    >
      {human ? <span aria-hidden>{human.avatar}</span> : <Icon name="bot" />}
      <span className="sr-only">
        {info.name}, nível {info.level}
      </span>
    </span>
  );
}

export interface LevelBoardProps {
  players: PublicPlayerInfo[];
  byId: Map<string, PublicPlayer>;
  activeId: string;
  className?: string;
}

/** The board: the 10-tile map. Each player's pawn stands on the tile of their level. */
export function LevelBoard({ players, byId, activeId, className }: LevelBoardProps) {
  const topLevel = Math.max(...players.map((p) => p.level));
  return (
    <section
      aria-label="Mapa de níveis"
      className={cn("relative max-h-full max-w-full [container-type:inline-size]", className)}
      style={{ aspectRatio: `${MAP_WIDTH} / ${MAP_HEIGHT}` }}
    >
      <img src={MAP_IMAGE} alt="" draggable={false} className="absolute inset-0 h-full w-full select-none" />
      {Object.entries(TILE_SPOT).map(([key, spot]) => {
        const level = Number(key);
        const here = players.filter((p) => p.level === level);
        if (here.length === 0) return null;
        return (
          <span
            key={level}
            className="absolute flex w-[26cqw] -translate-x-1/2 -translate-y-1/2 flex-wrap items-center justify-center gap-[0.6cqw]"
            style={{ left: `${(spot.x / MAP_WIDTH) * 100}%`, top: `${(spot.y / MAP_HEIGHT) * 100}%` }}
          >
            {here.map((info) => (
              <span key={info.id} className="relative">
                {info.level === topLevel && info.level > 1 && (
                  <span aria-hidden className="absolute -top-[4.6cqw] left-1/2 z-10 w-[7cqw] -translate-x-1/2">
                    <img src={TV_ART.crown} alt="" draggable={false} className="w-full" />
                  </span>
                )}
                <Pawn info={info} human={byId.get(info.id)} active={info.id === activeId} />
              </span>
            ))}
          </span>
        );
      })}
    </section>
  );
}
