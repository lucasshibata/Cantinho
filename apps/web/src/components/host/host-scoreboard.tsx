"use client";

import { ClientMessage, type HostSnapshot } from "@party-games/protocol";
import { BigButton, Scoreboard } from "@party-games/ui";
import type { RoomConnection } from "@/lib/realtime/hooks";
import { strings } from "@/lib/strings";

interface HostScoreboardProps {
  snapshot: HostSnapshot;
  send: RoomConnection<HostSnapshot>["send"];
}

export function HostScoreboard({ snapshot, send }: HostScoreboardProps) {
  const results = snapshot.lastResults ?? [];
  const canReplay = snapshot.selectedGameId !== null;

  return (
    <div className="mx-auto flex w-full max-w-[60rem] flex-1 flex-col items-center gap-[2rem]">
      <h2 className="title-pop text-[4rem] text-pop-yellow">{strings.host.scoreboard}</h2>
      <Scoreboard
        key={snapshot.selectedGameId ?? "none"}
        players={snapshot.players}
        results={results}
        labels={{ points: strings.host.points, gained: strings.host.gained }}
      />
      <div className="mt-auto grid w-full max-w-[40rem] grid-cols-2 gap-[1.5rem]">
        <BigButton variant="secondary" onClick={() => send(ClientMessage.ReturnToLobby, {})}>
          {strings.host.backToLobby}
        </BigButton>
        {canReplay && (
          <BigButton onClick={() => send(ClientMessage.StartGame, {})}>
            {strings.host.playAgain}
          </BigButton>
        )}
      </div>
    </div>
  );
}
