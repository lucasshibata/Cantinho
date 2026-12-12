"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { Icon, cn } from "@party-games/ui";
import { MonsterBadge } from "./monster-badge";
import type { HostView, SeatView, SpotId } from "./types";

function Spot({
  label,
  seat,
  player,
  big,
}: {
  label: string;
  seat: SeatView | undefined;
  player: PublicPlayer | undefined;
  big: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-2 rounded-3xl bg-ink-3/90 p-4 ring-4 ring-emerald-400",
        big ? "min-w-[18rem]" : "min-w-[13rem]",
      )}
    >
      <span className="inline-flex items-center gap-2 text-2xl font-black uppercase tracking-wider text-emerald-300">
        <Icon name="crown" /> {label}
      </span>
      {seat ? (
        <MonsterBadge player={player} monsterIndex={seat.monsterIndex} size={big ? "lg" : "md"} />
      ) : (
        <span className="py-4 text-xl font-bold text-white/85">Vazia</span>
      )}
    </div>
  );
}

/** The Praça (and the Avenida when there are two spots) with whoever holds them. */
export function Spots({ view, byId }: { view: HostView; byId: Map<string, PublicPlayer> }) {
  const lookup = (id: string | null) => {
    const seat = id ? view.seats.find((s) => s.playerId === id) : undefined;
    return { seat, player: id ? byId.get(id) : undefined };
  };
  const ids: { id: SpotId; label: string }[] =
    view.spotCount === 2
      ? [
          { id: "praca", label: "Praça" },
          { id: "avenida", label: "Avenida" },
        ]
      : [{ id: "praca", label: "Praça" }];
  return (
    <div className="flex items-stretch justify-center gap-4">
      {ids.map(({ id, label }) => {
        const { seat, player } = lookup(view.spots[id]);
        return <Spot key={id} label={label} seat={seat} player={player} big={id === "praca"} />;
      })}
    </div>
  );
}
