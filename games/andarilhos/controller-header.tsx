"use client";

import { Icon } from "@party-games/ui";
import { travelerInfo } from "./config";
import { Coins, Points } from "./controller-ui";
import { FramedPortrait } from "./look";
import type { SeatInfo } from "./types";

/** Who I am, what I have and whose turn it is. */
export function Header({ seat, name, turn, onOpen }: { seat: SeatInfo; name: string; turn: string; onOpen: () => void }) {
  const traveler = travelerInfo(seat.travelerId ?? "");
  return (
    <header className="flex shrink-0 items-center gap-1.5">
      <button type="button" onClick={onOpen} aria-label="Minha viagem" className="flex min-w-0 flex-1 touch-manipulation items-center gap-1.5 text-left">
        <span className="relative grid size-14 shrink-0 place-items-center">
          {traveler ? <FramedPortrait travelerId={traveler.id} className="size-full" /> : <Icon name="question" className="text-2xl leading-tight" />}
          <span className="absolute -bottom-1 -right-1 grid size-5 place-items-center rounded-full text-xs text-white" style={{ background: "#2b2a33" }}>
            <Icon name="backpack" />
          </span>
        </span>
        <span className="min-w-0 flex-1 leading-none">
          <span className="block truncate text-lg opacity-75 leading-tight">{traveler?.name ?? name}</span>
          <span className="line-clamp-2 text-xl leading-tight" aria-live="polite">
            {turn}
          </span>
        </span>
      </button>
      <Coins n={seat.coins} className="text-2xl leading-tight" />
      <Points n={seat.points} className="text-2xl leading-tight" />
    </header>
  );
}
