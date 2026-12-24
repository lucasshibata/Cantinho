"use client";

import { GAME_CATEGORIES, type GameInfo } from "@party-games/protocol";
import { BigButton, cn } from "@party-games/ui";
import { gameIconUrl } from "@/games/hub-art";
import { startBlockReason } from "@/lib/lobby";
import { strings } from "@/lib/strings";

export interface GamePickerProps {
  games: readonly GameInfo[];
  selectedGameId: string | null;
  playerCount: number;
  /** Players that are not bots (defaults to `playerCount`). */
  humanCount?: number;
  onSelect(gameId: string): void;
  onStart(): void;
  /** Large type for the TV. */
  tv?: boolean;
}

function GameCard({
  game,
  selected,
  tv,
  onSelect,
}: {
  game: GameInfo;
  selected: boolean;
  tv: boolean;
  onSelect(gameId: string): void;
}) {
  const icon = gameIconUrl(game.id);
  return (
    <button
      type="button"
      onClick={() => onSelect(game.id)}
      aria-pressed={selected}
      className={cn(
        "game-card-frame touch-manipulation flex h-full w-full select-none items-center gap-3 rounded-2xl p-1 text-left transition-all",
        "focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-amber-300",
        tv && "[--frame:1.75rem]",
        selected
          ? "scale-[1.02] ring-4 ring-pop-yellow brightness-125"
          : "hover:brightness-115",
      )}
    >
      {icon && (
        // Small static .webp (256 px, ~15 KB): next/image would add nothing here.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={icon}
          alt=""
          draggable={false}
          className={cn("shrink-0 drop-shadow-md", tv ? "size-44" : "size-20")}
        />
      )}
      <span className="flex min-w-0 flex-col items-start">
        <span className={cn("title-pop block", tv ? "text-[1.45rem]" : "text-[min(1rem,calc((100vw-11.5rem)/13))]")}>
          {game.name}
        </span>
        <span className={cn("mt-1 block text-white/80", tv ? "text-xl" : "text-base")}>
          {game.description}
        </span>
        <span className="mt-2 flex flex-wrap gap-2">
          <span
            className={cn(
              "inline-block rounded-full bg-black/30 px-3 py-1 font-bold text-pop-cyan",
              tv ? "text-lg" : "text-sm",
            )}
          >
            {strings.host.playersRange(game.minPlayers, game.maxPlayers)}
          </span>
          {game.supportsBots && (
            <span
              className={cn(
                "inline-block rounded-full bg-pop-yellow/90 px-3 py-1 font-bold text-ink",
                tv ? "text-lg" : "text-sm",
              )}
            >
              {strings.host.withBots}
            </span>
          )}
        </span>
      </span>
    </button>
  );
}

/** Game cards (grouped by category) + start button. Used by the host and by the VIP's phone. */
export function GamePicker({
  games,
  selectedGameId,
  playerCount,
  humanCount,
  onSelect,
  onStart,
  tv = false,
}: GamePickerProps) {
  const selected = games.find((game) => game.id === selectedGameId);
  const reason = startBlockReason(selected, playerCount, humanCount);

  return (
    <section aria-label={strings.host.pickGame} className="flex flex-col gap-4">
      <h2 className={cn("font-black", tv ? "text-3xl" : "text-2xl")}>{strings.host.pickGame}</h2>
      {GAME_CATEGORIES.map((category) => {
        // A server older than the web app may omit the category: treat it as classic.
        const inCategory = games.filter((game) => (game.category ?? "classic") === category);
        if (inCategory.length === 0) return null;
        const labels = strings.host.gameCategories[category];
        return (
          <div key={category} className="flex flex-col gap-2">
            <div className="flex flex-wrap items-baseline gap-x-3">
              <h3 className={cn("font-black text-pop-cyan", tv ? "text-2xl" : "text-lg")}>
                {labels.title}
              </h3>
              <span className={cn("text-white/80", tv ? "text-lg" : "text-sm")}>{labels.hint}</span>
            </div>
            <ul className={cn("grid gap-3", tv ? "grid-cols-3" : "grid-cols-1")}>
              {inCategory.map((game) => (
                <li key={game.id}>
                  <GameCard
                    game={game}
                    selected={game.id === selectedGameId}
                    tv={tv}
                    onSelect={onSelect}
                  />
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      {/* On phones the start button stays visible while the game list scrolls. */}
      <div
        className={cn(
          "flex flex-col gap-2",
          !tv &&
            "sticky bottom-0 -mx-5 px-5 pb-3 pt-4",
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
