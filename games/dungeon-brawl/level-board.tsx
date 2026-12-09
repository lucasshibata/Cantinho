"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { Icon, cn } from "@party-games/ui";
import type { PublicPlayerInfo } from "./types";

const TILES = 10;
const PER_ROW = 5;

/** Serpentine path: 1→5 on the top row (left to right), 6→10 on the bottom row (right to left). */
function tileOrder(): number[][] {
  const first = [1, 2, 3, 4, 5];
  const second = [10, 9, 8, 7, 6]; // 6 sits under 5, 10 ends at the bottom-left
  return [first, second];
}

const TILE_LOOK: Record<number, string> = {
  1: "from-emerald-500 to-emerald-700",
  10: "from-yellow-300 to-amber-500 text-slate-950",
};

function tileTone(level: number): string {
  if (TILE_LOOK[level]) return TILE_LOOK[level] as string;
  return level <= 4
    ? "from-indigo-500 to-indigo-700"
    : level <= 7
      ? "from-fuchsia-500 to-purple-700"
      : "from-rose-500 to-red-700";
}

function Pawn({
  info,
  human,
  active,
  compact,
}: {
  info: PublicPlayerInfo;
  human: PublicPlayer | undefined;
  active: boolean;
  compact: boolean;
}) {
  return (
    <span
      // Re-mounts (and pops) every time the level changes.
      key={`${info.id}:${info.level}`}
      title={`${info.name} · nível ${info.level}`}
      className={cn(
        "db-pop flex items-center justify-center rounded-full border-2 leading-none shadow-md",
        compact ? "h-[1.6rem] w-[1.6rem] text-[1rem]" : "h-[2.6rem] w-[2.6rem] text-[1.7rem]",
        active && "ring-4 ring-pop-yellow",
        info.dead && "grayscale",
      )}
      style={{ backgroundColor: human?.color ?? "#475569", borderColor: "#ffffff" }}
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
  /** Small version for phones. */
  compact?: boolean;
}

/** The board: a 10-tile path. Each player's pawn stands on the tile of their level. */
export function LevelBoard({ players, byId, activeId, compact = false }: LevelBoardProps) {
  const topLevel = Math.max(...players.map((p) => p.level));
  const rows = tileOrder();
  return (
    <section
      aria-label="Tabuleiro de níveis"
      className={cn(
        "rounded-[1.25rem] bg-black/30",
        compact ? "p-2" : "p-[0.75rem]",
      )}
    >
      {rows.map((row, rowIndex) => (
        <ol
          key={rowIndex}
          className={cn("grid gap-[0.4rem]", rowIndex === 1 && (compact ? "mt-1.5" : "mt-[0.5rem]"))}
          style={{ gridTemplateColumns: `repeat(${PER_ROW}, minmax(0, 1fr))` }}
        >
          {row.map((level) => {
            const here = players.filter((p) => p.level === level);
            const goal = level === TILES;
            return (
              <li
                key={level}
                className={cn(
                  "relative flex flex-col items-center justify-between rounded-[0.9rem] bg-gradient-to-br px-[0.2rem] pb-[0.2rem] pt-[0.1rem] ring-2 ring-white/20",
                  tileTone(level),
                  compact ? "min-h-[3.4rem]" : "min-h-[5.4rem]",
                  goal && "ring-4 ring-pop-yellow",
                )}
              >
                <span
                  className={cn(
                    "self-start font-black leading-none",
                    compact ? "text-[0.8rem]" : "text-[1.2rem]",
                  )}
                >
                  {goal ? (
                    <>
                      <Icon name="trophy" /> 10
                    </>
                  ) : level === 1 ? (
                    <>
                      <Icon name="doorGate" /> 1
                    </>
                  ) : (
                    level
                  )}
                </span>
                <span className="flex flex-wrap items-center justify-center gap-[0.15rem]">
                  {here.map((info) => (
                    <span key={info.id} className="relative">
                      {info.level === topLevel && info.level > 1 && (
                        <span aria-hidden className="absolute -top-[0.7rem] left-1/2 -translate-x-1/2 text-[0.9rem]">
                          <Icon name="crown" className="text-yellow-300" />
                        </span>
                      )}
                      <Pawn
                        info={info}
                        human={byId.get(info.id)}
                        active={info.id === activeId}
                        compact={compact}
                      />
                    </span>
                  ))}
                </span>
              </li>
            );
          })}
        </ol>
      ))}
    </section>
  );
}
