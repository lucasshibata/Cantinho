"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { Icon, InlineAvatar, cn } from "@party-games/ui";
import { BoardView } from "./board-view";
import type { SeatDisplay } from "./host-replay";
import type { SeatView } from "./types";

/** One player's board on the TV, with name, state badges and (during tiling) the floor penalty. */
export function SeatCard({
  seat,
  player,
  display,
  onTurn,
  tiling,
}: {
  seat: SeatView;
  player: PublicPlayer | undefined;
  display: SeatDisplay;
  onTurn: boolean;
  tiling: boolean;
}) {
  return (
    <div
      className={cn(
        "relative flex flex-col items-center rounded-3xl bg-ink-2/85 ring-2 transition-shadow",
        onTurn ? "ring-4 ring-amber-300" : "ring-white/25",
        seat.removed && "opacity-45",
      )}
      style={{ padding: "calc(var(--stone) * 0.3)", gap: "calc(var(--stone) * 0.2)" }}
    >
      <div
        className="flex w-full items-center justify-between gap-2 font-black text-white"
        style={{ fontSize: "calc(var(--stone) * 0.6)" }}
      >
        <span className="flex min-w-0 items-center gap-2">
          {player && <InlineAvatar player={player} />}
          <span className="truncate">{player?.name ?? "Jogador"}</span>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          {seat.isStart && (
            <span className="inline-flex items-center gap-1 rounded-full bg-violet-500 px-2" style={{ fontSize: "0.7em" }}>
              <Icon name="flag" label="Começa a rodada" /> começa
            </span>
          )}
          {seat.autopilot && <Icon name="robot" label="Piloto automático" />}
          {seat.removed && <span style={{ fontSize: "0.7em" }}>saiu</span>}
          {onTurn && (
            <span className="rounded-full bg-amber-300 px-2 text-ink" style={{ fontSize: "0.7em" }}>
              vez
            </span>
          )}
        </span>
      </div>
      <BoardView board={display.board} flash={display.flash} scoreOverride={display.score} />
      {tiling && display.penaltyApplied && display.floorPenalty < 0 && (
        <span
          className="cal-pop absolute bottom-[18%] right-[8%] rounded-full bg-rose-500 px-[0.5em] font-black text-white"
          style={{ fontSize: "calc(var(--stone) * 0.7)" }}
        >
          Entulho {display.floorPenalty}
        </span>
      )}
    </div>
  );
}
