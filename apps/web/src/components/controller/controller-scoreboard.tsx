"use client";

import { ClientMessage, type PlayerSnapshot, type PublicPlayer } from "@party-games/protocol";
import { BigButton, Scoreboard } from "@party-games/ui";
import type { RoomConnection } from "@/lib/realtime/hooks";
import { strings } from "@/lib/strings";
import { FullscreenButton } from "./fullscreen-button";
import { LeaveButton } from "./leave-button";
import { VipTransfer } from "./vip-transfer";

interface ControllerScoreboardProps {
  snapshot: PlayerSnapshot;
  me: PublicPlayer;
  send: RoomConnection<PlayerSnapshot>["send"];
  onLeave(): void;
}

export function ControllerScoreboard({ snapshot, me, send, onLeave }: ControllerScoreboardProps) {
  const results = snapshot.lastResults ?? [];
  const mine = results.find((entry) => entry.playerId === me.id);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-2">
        <LeaveButton onLeave={onLeave} />
        <FullscreenButton />
      </div>
      <section className="rounded-3xl bg-pop-violet/40 p-6 text-center ring-4 ring-pop-yellow">
        <p className="text-sm font-bold uppercase tracking-widest text-white/85">
          {strings.controller.yourRank}
        </p>
        <p className="title-pop text-4xl">
          {mine ? strings.controller.rank(mine.rank) : "—"}
        </p>
        {mine && (
          <p className="mt-2 text-xl font-bold">
            {strings.host.gained(mine.gained)} · {strings.controller.totalPoints} {mine.total}{" "}
            {strings.host.points}
          </p>
        )}
      </section>

      <Scoreboard
        size="phone"
        players={snapshot.players}
        results={results}
        highlightId={me.id}
        labels={{ points: strings.host.points, gained: strings.host.gained }}
      />

      {me.isVip && (
        <div className="grid gap-3">
          <BigButton
            onClick={() => send(ClientMessage.StartGame, {})}
            disabled={snapshot.selectedGameId === null}
          >
            {strings.controller.playAgainVip}
          </BigButton>
          <BigButton variant="secondary" onClick={() => send(ClientMessage.ReturnToLobby, {})}>
            {strings.controller.backToLobbyVip}
          </BigButton>
          <VipTransfer players={snapshot.players} me={me} send={send} />
        </div>
      )}
    </div>
  );
}
