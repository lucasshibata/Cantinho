"use client";

import { ClientMessage, type PlayerSnapshot, type PublicPlayer } from "@party-games/protocol";
import { BigButton, Icon, PlayerAvatar } from "@party-games/ui";
import { useState } from "react";
import type { RoomConnection } from "@/lib/realtime/hooks";
import { strings } from "@/lib/strings";

interface VipTransferProps {
  players: readonly PublicPlayer[];
  me: PublicPlayer;
  send: RoomConnection<PlayerSnapshot>["send"];
}

/** Lets the VIP hand the role over: opens the list of connected people and a tap picks one. */
export function VipTransfer({ players, me, send }: VipTransferProps) {
  const [open, setOpen] = useState(false);
  const candidates = players.filter((p) => p.id !== me.id && !p.isBot && p.connected);
  if (!me.isVip || candidates.length === 0) return null;

  if (!open) {
    return (
      <BigButton variant="secondary" onClick={() => setOpen(true)}>
        <Icon name="crown" /> {strings.controller.passVip}
      </BigButton>
    );
  }
  return (
    <section className="flex flex-col gap-3 rounded-3xl bg-ink-2/85 p-4">
      <h2 className="text-center text-xl text-pop-yellow">{strings.controller.passVipTitle}</h2>
      <ul className="flex flex-col gap-2">
        {candidates.map((player) => (
          <li key={player.id}>
            <button
              type="button"
              onClick={() => {
                send(ClientMessage.TransferVip, { playerId: player.id });
                setOpen(false);
              }}
              className="flex min-h-14 w-full touch-manipulation items-center gap-3 rounded-2xl bg-white/10 px-3 py-2 text-left text-xl ring-1 ring-white/20 focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300"
            >
              <PlayerAvatar player={player} size="sm" />
              <span className="min-w-0 flex-1 truncate">{player.name}</span>
            </button>
          </li>
        ))}
      </ul>
      <BigButton variant="secondary" onClick={() => setOpen(false)}>
        {strings.controller.cancel}
      </BigButton>
    </section>
  );
}
