"use client";

import { MAX_BOTS_PER_ROOM, type GameInfo, type PublicPlayer } from "@party-games/protocol";
import { Icon, cn } from "@party-games/ui";
import { strings } from "@/lib/strings";

interface BotControlsProps {
  players: readonly PublicPlayer[];
  /** Selected game (bots only help when it supports them). */
  game: GameInfo | undefined;
  onAdd(): void;
  /** Removes the last bot added. */
  onRemove(botId: string): void;
  tv?: boolean;
}

/** "Add bot / remove bot" buttons for the lobby, plus a hint about playing alone. */
export function BotControls({ players, game, onAdd, onRemove, tv = false }: BotControlsProps) {
  const bots = players.filter((p) => p.isBot);
  const lastBot = bots[bots.length - 1];
  const canAdd = bots.length < MAX_BOTS_PER_ROOM;
  const button = cn(
    "touch-manipulation inline-flex items-center gap-2 rounded-full bg-ink-2/85 px-4 py-2 font-bold ring-2 ring-white/20",
    "hover:bg-white/20 disabled:opacity-40 disabled:hover:bg-ink-2/85",
    "focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300",
    tv ? "text-xl" : "text-base",
  );
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={button} onClick={onAdd} disabled={!canAdd}>
          <Icon name="bot" />
          {strings.host.addBot}
        </button>
        {lastBot && (
          <button type="button" className={button} onClick={() => onRemove(lastBot.id)}>
            <Icon name="close" />
            {strings.host.removeBot}
          </button>
        )}
      </div>
      {game && !game.supportsBots && bots.length > 0 && (
        <p className={cn("text-white/80", tv ? "text-lg" : "text-sm")}>
          {strings.host.noBotsInGame(game.name)}
        </p>
      )}
    </div>
  );
}
