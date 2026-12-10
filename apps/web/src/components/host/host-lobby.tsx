"use client";

import { ClientMessage, type HostSnapshot } from "@party-games/protocol";
import { Icon, PlayerAvatar, RoomCodeBadge } from "@party-games/ui";
import { QRCodeSVG } from "qrcode.react";
import { BotControls } from "@/components/shared/bot-controls";
import { GamePicker } from "@/components/shared/game-picker";
import { useIsClient } from "@/lib/device/use-is-client";
import type { RoomConnection } from "@/lib/realtime/hooks";
import { buildJoinUrl, displayUrl, isLocalOrigin, resolvePublicUrl } from "@/lib/realtime/urls";
import { strings } from "@/lib/strings";

interface HostLobbyProps {
  snapshot: HostSnapshot;
  send: RoomConnection<HostSnapshot>["send"];
}

export function HostLobby({ snapshot, send }: HostLobbyProps) {
  const isClient = useIsClient();
  const publicUrl = isClient
    ? resolvePublicUrl(process.env.NEXT_PUBLIC_PUBLIC_URL, window.location.origin)
    : null;

  const joinUrl = publicUrl ? buildJoinUrl(publicUrl, snapshot.code) : null;
  const showLocalHint = publicUrl !== null && isLocalOrigin(publicUrl);

  return (
    <div className="grid flex-1 grid-cols-[minmax(0,5fr)_minmax(0,6fr)] gap-[2rem]">
      <section className="flex flex-col items-center gap-[1rem] rounded-[2rem] bg-ink-2/80 p-[1.5rem] ring-4 ring-pop-pink">
        <p className="text-[1.25rem] font-bold uppercase tracking-widest text-white/70">
          {strings.host.roomCode}
        </p>
        <RoomCodeBadge code={snapshot.code} size="xl" />
        {joinUrl && (
          <div className="rounded-[1.25rem] bg-white p-[0.75rem]">
            <QRCodeSVG value={joinUrl} size={256} level="M" className="h-[13rem] w-[13rem]" />
          </div>
        )}
        <div className="text-center">
          <p className="text-[1.25rem] text-white/70">{strings.host.joinAt}</p>
          <p className="break-all text-[1.75rem] font-black text-pop-cyan">
            {publicUrl ? displayUrl(publicUrl) : "…"}
          </p>
          <p className="text-[1.1rem] text-white/60">{strings.host.orScan}</p>
        </div>
        {showLocalHint && (
          <p className="rounded-xl bg-pop-yellow/15 p-[0.75rem] text-center text-[1rem] text-pop-yellow">
            {strings.host.localhostHint}
          </p>
        )}
      </section>

      <div className="flex min-h-0 flex-col gap-[2rem]">
        <section aria-label={strings.host.players}>
          <h2 className="mb-[1rem] text-[1.9rem] font-black">
            {strings.host.players} ({snapshot.players.length})
          </h2>
          {snapshot.players.length === 0 ? (
            <p className="rounded-[1.5rem] bg-white/5 p-[1.5rem] text-[1.5rem] text-white/60">
              {strings.host.waitingPlayers}
            </p>
          ) : (
            <ul className="grid grid-cols-3 gap-[1rem]">
              {snapshot.players.map((player) => (
                <li
                  key={player.id}
                  className="animate-pop-in flex items-center gap-[0.75rem] rounded-[1.25rem] bg-white/10 p-[0.75rem]"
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
                      <p className="text-[0.9rem] text-white/60">{strings.host.disconnected}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => send(ClientMessage.KickPlayer, { playerId: player.id })}
                    aria-label={`${strings.host.kick} ${player.name}`}
                    title={strings.host.kick}
                    className="rounded-lg px-[0.6rem] py-[0.3rem] text-[1.1rem] text-white/50 hover:bg-rose-500 hover:text-white focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300"
                  >
                    <Icon name="close" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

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
