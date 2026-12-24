"use client";

import { ClientMessage, type HostSnapshot } from "@party-games/protocol";
import { Icon, PlayerAvatar } from "@party-games/ui";
import { BotControls } from "@/components/shared/bot-controls";
import { GamePicker } from "@/components/shared/game-picker";
import { Standings } from "@/components/shared/standings";
import type { RoomConnection } from "@/lib/realtime/hooks";
import { strings } from "@/lib/strings";

interface HostLobbyProps {
  snapshot: HostSnapshot;
  send: RoomConnection<HostSnapshot>["send"];
}

export function HostLobby({ snapshot, send }: HostLobbyProps) {
  return (
    <div className="mx-auto flex w-full max-w-[104rem] flex-1 flex-col gap-[2rem]">
      <div className="flex min-h-0 flex-col gap-[2rem]">
        <section aria-label={strings.host.players}>
          <h2 className="mb-[1rem] text-[1.9rem] font-black">
            {strings.host.players} ({snapshot.players.length})
          </h2>
          {snapshot.players.length === 0 ? (
            <p className="rounded-[1.5rem] bg-ink-2/75 p-[1.5rem] text-[1.5rem] text-white/80">
              {strings.host.waitingPlayers}
            </p>
          ) : (
            <ul className="grid grid-cols-3 gap-[1rem]">
              {snapshot.players.map((player) => (
                <li
                  key={player.id}
                  className="animate-pop-in flex items-center gap-[0.75rem] rounded-[1.25rem] bg-ink-2/85 p-[0.75rem]"
                >
                  <PlayerAvatar player={player} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[1.4rem] font-extrabold">
                      {player.name}
                      {player.isBot && (
                        <span className="ml-2 rounded-full bg-pop-cyan px-2 py-0.5 align-middle text-[0.8rem] font-black text-ink">
                          {strings.host.botTag}
                        </span>
                      )}
                      {player.isVip && (
                        <span className="ml-2 rounded-full bg-pop-yellow px-2 py-0.5 align-middle text-[0.8rem] font-black text-ink">
                          {strings.host.vip}
                        </span>
                      )}
                    </p>
                    {!player.connected && (
                      <p className="text-[0.9rem] text-white/80">{strings.host.disconnected}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => send(ClientMessage.KickPlayer, { playerId: player.id })}
                    aria-label={`${strings.host.kick} ${player.name}`}
                    title={strings.host.kick}
                    className="rounded-lg px-[0.6rem] py-[0.3rem] text-[1.1rem] text-white/80 hover:bg-rose-500 hover:text-white focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300"
                  >
                    <Icon name="close" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <Standings tv players={snapshot.players} />

        <BotControls
          tv
          players={snapshot.players}
          game={snapshot.availableGames.find((g) => g.id === snapshot.selectedGameId)}
          onAdd={() => send(ClientMessage.AddBot, {})}
          onRemove={(playerId) => send(ClientMessage.RemoveBot, { playerId })}
        />

        <GamePicker
          tv
          games={snapshot.availableGames}
          selectedGameId={snapshot.selectedGameId}
          playerCount={snapshot.players.length}
          humanCount={snapshot.players.filter((p) => !p.isBot).length}
          onSelect={(gameId) => send(ClientMessage.SelectGame, { gameId })}
          onStart={() => send(ClientMessage.StartGame, {})}
        />
      </div>
    </div>
  );
}
