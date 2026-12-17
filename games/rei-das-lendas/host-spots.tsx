"use client";
/**
 * The board (`tabuleiro.webp`): the Olimpo is the big plinth in the middle and the Santuário the
 * small one at the right (used only with two spots). Whoever holds a spot stands on its plinth;
 * the one in the Olimpo wears the crown. Positions in `BOARD_SPOTS` (art.ts).
 */
import type { PublicPlayer } from "@party-games/protocol";
import { InlineAvatar, cn } from "@party-games/ui";
import { ART, BOARD_SPOTS } from "./art";
import { MONSTER_NAMES } from "./constants";
import { CreaturePortrait } from "./monster-badge";
import type { HostView, SeatView, SpotId } from "./types";

const LABEL: Record<SpotId, string> = { olimpo: "Olimpo", santuario: "Santuário" };

function Occupant({
  spot,
  seat,
  player,
}: {
  spot: SpotId;
  seat: SeatView | undefined;
  player: PublicPlayer | undefined;
}) {
  const pos = BOARD_SPOTS[spot];
  const big = spot === "olimpo";
  return (
    <>
      {seat && (
        <div
          className="absolute flex -translate-x-1/2 -translate-y-full flex-col items-center"
          style={{ left: `${pos.x}%`, top: `${pos.y}%`, height: `${pos.height}%` }}
        >
          {big && (
            <img
              src={ART.crown}
              alt=""
              draggable={false}
              className="h-[22%] w-auto shrink-0 drop-shadow-md"
            />
          )}
          <CreaturePortrait monsterIndex={seat.monsterIndex} className="min-h-0 w-auto flex-1" />
        </div>
      )}
      <div
        className={cn(
          "absolute flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-ink-2/85 px-3 py-0.5 font-black text-white ring-2",
          big ? "text-xl ring-amber-300" : "text-base ring-emerald-300",
        )}
        style={{ left: `${pos.x}%`, top: `${pos.y + (big ? 6 : 4)}%` }}
      >
        <span
          className={cn("uppercase tracking-wider", big ? "text-amber-300" : "text-emerald-300")}
        >
          {LABEL[spot]}
        </span>
        {seat ? (
          <>
            <span>{MONSTER_NAMES[seat.monsterIndex % MONSTER_NAMES.length]}</span>
            {player && (
              <span className="inline-flex items-center gap-1 font-semibold text-white/85">
                <InlineAvatar player={player} /> {player.name}
              </span>
            )}
          </>
        ) : (
          <span className="text-white/85">vazio</span>
        )}
      </div>
    </>
  );
}

/** The board with the Olimpo (and the Santuário when there are two spots) and who holds them. */
export function Spots({ view, byId }: { view: HostView; byId: Map<string, PublicPlayer> }) {
  const spots: SpotId[] = view.spotCount === 2 ? ["olimpo", "santuario"] : ["olimpo"];
  return (
    <div
      className="relative shrink-0 overflow-hidden rounded-3xl shadow-xl ring-4 ring-ink-2/85"
      style={{ aspectRatio: "1344 / 756", height: "min(40dvh, 32vw)" }}
    >
      <img src={ART.board} alt="" draggable={false} className="absolute inset-0 h-full w-full" />
      {spots.map((spot) => {
        const id = view.spots[spot];
        const seat = id ? view.seats.find((s) => s.playerId === id) : undefined;
        return (
          <Occupant key={spot} spot={spot} seat={seat} player={id ? byId.get(id) : undefined} />
        );
      })}
    </div>
  );
}
