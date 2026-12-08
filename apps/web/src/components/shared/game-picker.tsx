"use client";

import type { GameInfo } from "@party-games/protocol";
import { BigButton, cn } from "@party-games/ui";
import { startBlockReason } from "@/lib/lobby";
import { strings } from "@/lib/strings";

export interface GamePickerProps {
  games: readonly GameInfo[];
  selectedGameId: string | null;
  playerCount: number;
  onSelect(gameId: string): void;
  onStart(): void;
  /** Large type for the TV. */
  tv?: boolean;
}

/** Game cards + start button. Used by the host and by the VIP's phone. */
export function GamePicker({
  games,
  selectedGameId,
  playerCount,
  onSelect,
  onStart,
  tv = false,
}: GamePickerProps) {
  const selected = games.find((game) => game.id === selectedGameId);
  const reason = startBlockReason(selected, playerCount);

  return (
    <section aria-label={strings.host.pickGame} className="flex flex-col gap-4">
      <h2 className={cn("font-black", tv ? "text-3xl" : "text-2xl")}>{strings.host.pickGame}</h2>
      <ul className={cn("grid gap-3", tv ? "grid-cols-2" : "grid-cols-1")}>
        {games.map((game) => {
          const isSelected = game.id === selectedGameId;
          return (
            <li key={game.id}>
              <button
                type="button"
                onClick={() => onSelect(game.id)}
                aria-pressed={isSelected}
                className={cn(
                  "touch-manipulation flex h-full w-full select-none flex-col items-start justify-start rounded-3xl p-4 text-left transition-all",
                  "focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-amber-300",
                  isSelected
                    ? "scale-[1.02] bg-pop-violet ring-4 ring-pop-yellow"
                    : "bg-white/10 ring-2 ring-white/10 hover:bg-white/15",
                )}
              >
                <span className={cn("block font-black", tv ? "text-3xl" : "text-xl")}>
                  {game.name}
                </span>
                <span className={cn("mt-1 block text-white/80", tv ? "text-xl" : "text-base")}>
                  {game.description}
                </span>
                <span
                  className={cn(
                    "mt-2 inline-block rounded-full bg-black/30 px-3 py-1 font-bold text-pop-cyan",
                    tv ? "text-lg" : "text-sm",
                  )}
                >
                  {strings.host.playersRange(game.minPlayers, game.maxPlayers)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {/* On phones the start button stays visible while the game list scrolls. */}
      <div
        className={cn(
          "flex flex-col gap-2",
          !tv &&
            "sticky bottom-0 -mx-5 bg-gradient-to-t from-ink via-ink/90 to-transparent px-5 pb-3 pt-4",
        )}
      >
        <BigButton
          onClick={onStart}
          disabled={reason !== null}
          aria-describedby="start-reason"
          className={tv ? "text-3xl" : ""}
        >
          {strings.host.start}
        </BigButton>
        {reason && (
          <p
            id="start-reason"
            className={cn("text-center font-bold text-pop-yellow", tv ? "text-xl" : "text-base")}
          >
            {reason}
          </p>
        )}
      </div>
    </section>
  );
}
