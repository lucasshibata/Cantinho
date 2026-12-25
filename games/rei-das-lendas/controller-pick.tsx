"use client";
/** Phone screen of the creature pick: six big targets; the ones already taken are locked. */
import type { PublicPlayer } from "@party-games/protocol";
import { Icon, cn } from "@party-games/ui";
import { useEffect, useState } from "react";
import { MONSTER_NAMES } from "./constants";
import { playerOf } from "./controller-parts";
import { useCountdown } from "./host-yield";
import { CreaturePortrait } from "./monster-badge";
import type { PickView, PlayerView } from "./types";

/** A tap waits this long for the server before another one is allowed (a lost message). */
const TAP_LOCK_MS = 1_500;

function title(view: PlayerView, pick: PickView): string {
  if (view.spectator || !view.me) return "Os jogadores estão escolhendo";
  if (pick.drawnIds.includes(view.me.playerId)) return `Sorteada: ${view.me.monsterName}`;
  if (pick.pickedIds.includes(view.me.playerId)) return `Você é: ${view.me.monsterName}`;
  return pick.stage === "ready" ? "Prepare-se para escolher!" : "Toque na sua lenda!";
}

export function PickPanel({
  view,
  pick,
  players,
  refusal,
  onPick,
}: {
  view: PlayerView;
  pick: PickView;
  players: readonly PublicPlayer[];
  /** Changes when the server refuses a tap (somebody was faster): another tap is allowed. */
  refusal: number | null;
  onPick: (monster: number) => void;
}) {
  const left = useCountdown(pick.remainingMs);
  const [tapped, setTapped] = useState<number | null>(null);
  useEffect(() => setTapped(null), [refusal]);
  useEffect(() => {
    if (tapped === null) return;
    const timer = setTimeout(() => setTapped(null), TAP_LOCK_MS);
    return () => clearTimeout(timer);
  }, [tapped]);

  return (
    <div className="flex min-h-0 flex-1 touch-manipulation flex-col gap-2 p-1 text-white">
      <h2
        className="flex shrink-0 items-center justify-center gap-4 text-center text-2xl leading-none"
        role="status"
      >
        {title(view, pick)}
        {pick.stage !== "done" && (
          <span className="flex items-center gap-1 tabular-nums text-amber-300">
            <Icon name="hourglass" /> {Math.ceil((left ?? 0) / 1000)}
          </span>
        )}
      </h2>
      <div className="grid min-h-0 flex-1 grid-cols-3 grid-rows-[repeat(2,minmax(0,1fr))] gap-2 portrait:grid-cols-2 portrait:grid-rows-[repeat(3,minmax(0,1fr))]">
        {MONSTER_NAMES.map((name, i) => {
          const seat = view.seats.find(
            (s) => s.monsterIndex === i && pick.pickedIds.includes(s.playerId),
          );
          const mine = seat !== undefined && seat.playerId === view.me?.playerId;
          const owner = seat ? playerOf(players, seat.playerId) : undefined;
          const locked = seat !== undefined && !mine;
          return (
            <button
              key={name}
              type="button"
              disabled={!view.canPick || seat !== undefined || tapped !== null}
              onClick={() => {
                setTapped(i);
                onPick(i);
              }}
              aria-label={locked ? `${name}, já escolhida por ${owner?.name ?? "outro"}` : name}
              className={cn(
                "relative flex min-h-0 min-w-0 touch-manipulation items-center gap-1 px-3 py-2 text-left portrait:flex-col portrait:text-center transition-transform [--frame:1.1rem] active:scale-95",
                "focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300",
                mine || tapped === i ? "rdl-plateTurn" : "rdl-plate",
              )}
            >
              <CreaturePortrait
                monsterIndex={i}
                pose={mine ? "ataca" : null}
                className={cn(
                  "h-full min-h-0 w-1/2 object-contain portrait:h-auto portrait:w-full portrait:flex-1",
                  locked && "opacity-50 grayscale",
                  mine && "animate-pop-in",
                )}
              />
              <span className="flex min-w-0 flex-1 flex-col gap-1 leading-none portrait:max-w-full portrait:flex-none portrait:items-center portrait:pb-2">
                <span
                  className={cn(
                    "text-[clamp(0.95rem,2.9vw,1.75rem)] portrait:text-xl",
                    locked && "text-white/85",
                  )}
                >
                  {name}
                </span>
                {mine && <span className="text-base text-amber-300">É sua!</span>}
                {locked && (
                  <span className="flex min-w-0 items-center gap-1 text-base text-rose-300">
                    <Icon name="lock" className="shrink-0" />
                    <span className="truncate">{owner?.name ?? "Ocupada"}</span>
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
