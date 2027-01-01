"use client";

import { useState } from "react";
import { travelerInfo, type TravelerInfo } from "./config";
import { Choice, Coins, PaperButton, Person, Screen, CARD, type Players } from "./controller-ui";
import { TravelerPortrait } from "./look";
import type { Input, PlayerView } from "./types";

export function TravelerCard({ traveler }: { traveler: TravelerInfo }) {
  return (
    <span className="flex flex-col gap-1">
      <span className="flex items-center gap-2">
        <TravelerPortrait travelerId={traveler.id} className="size-14 shrink-0 rounded-xl" />
        <span className="min-w-0 leading-none">
          <span className="block truncate text-3xl leading-tight">{traveler.name}</span>
          <span className="block text-lg opacity-75 leading-tight">{traveler.role}</span>
          <span className="flex items-center gap-1 text-lg leading-tight">
            Começa com <Coins n={traveler.coins} />
          </span>
        </span>
      </span>
      <span className="text-lg leading-tight">{traveler.text}</span>
    </span>
  );
}

export function Pick({ view, meId, players, locked, send }: { view: PlayerView; meId: string; players: Players; locked: boolean; send: (input: Input) => void }) {
  const [selected, setSelected] = useState<string | null>(null);
  const offers = view.offers.flatMap((id) => travelerInfo(id) ?? []);

  if (offers.length === 0) {
    const mine = travelerInfo(view.seats.find((s) => s.playerId === meId)?.travelerId ?? "");
    const missing = view.seats.filter((s) => !s.travelerId && !s.removed);
    return (
      <Screen>
        {mine && (
          <div className="rounded-2xl p-3" style={{ background: CARD }}>
            <TravelerCard traveler={mine} />
          </div>
        )}
        <p className="text-2xl leading-tight">{missing.length > 0 ? "Ainda escolhendo:" : "Todo mundo já escolheu."}</p>
        <ul className="flex flex-col gap-1 text-2xl leading-tight">
          {missing.map((s) => (
            <li key={s.playerId}>
              <Person players={players} id={s.playerId} />
            </li>
          ))}
        </ul>
      </Screen>
    );
  }
  const chosen = offers.find((t) => t.id === selected);
  return (
    <Screen
      footer={
        <PaperButton disabled={!chosen || locked} onClick={() => chosen && send({ type: "pick", travelerId: chosen.id })}>
          {chosen ? `Viajar como ${chosen.name}` : "Toque em um personagem"}
        </PaperButton>
      }
    >
      {offers.map((t) => (
        <Choice key={t.id} selected={selected === t.id} onClick={() => setSelected(t.id)}>
          <TravelerCard traveler={t} />
        </Choice>
      ))}
    </Screen>
  );
}
