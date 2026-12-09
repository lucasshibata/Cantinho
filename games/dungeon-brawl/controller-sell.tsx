"use client";

import { useState } from "react";
import { BigButton, Icon } from "@party-games/ui";
import { CardRow } from "./card-row";
import { goldOf } from "./labels";
import type { Card, Input, PlayerView } from "./types";

export const SELL_THRESHOLD = 1000;

export function SellTab({
  view,
  send,
  equipped,
  initial,
}: {
  view: PlayerView;
  send(input: Input): void;
  equipped: Card[];
  initial: string | null;
}) {
  const [selected, setSelected] = useState<string[]>(initial ? [initial] : []);
  const candidates: Card[] = [...view.hand.map((h) => h.card), ...equipped].filter((c) => goldOf(c) > 0);
  const total = candidates.filter((c) => selected.includes(c.id)).reduce((sum, c) => sum + goldOf(c), 0);
  const gained = Math.floor(total / SELL_THRESHOLD);
  const me = view.players.find((p) => p.id === view.meId);
  const room = me ? Math.max(0, view.maxBuyLevel - me.level) : gained;
  const toggle = (id: string) =>
    setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  if (!view.canSell) {
    return <p className="p-6 text-center text-lg font-bold text-white/70">Só dá para vender na sua vez, fora de combate e abaixo do nível 9.</p>;
  }
  if (candidates.length === 0) {
    return <p className="p-6 text-center text-lg font-bold text-white/70">Você não tem itens ou poções para vender.</p>;
  }
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-2">
        {candidates.map((card) => (
          <li key={card.id}>
            <CardRow
              card={card}
              selectable
              selected={selected.includes(card.id)}
              onClick={() => toggle(card.id)}
              trailing={equipped.some((e) => e.id === card.id) ? "equipado" : undefined}
            />
          </li>
        ))}
      </ul>
      <div className="sticky bottom-0 flex flex-col gap-2 rounded-2xl bg-slate-900 p-3 ring-2 ring-white/20">
        <p className="text-xl font-black" aria-live="polite">
          <Icon name="coins" /> {total} / {SELL_THRESHOLD}
          {gained > 0 && ` · sobe ${Math.min(gained, room)} ${Math.min(gained, room) === 1 ? "nível" : "níveis"}`}
        </p>
        <BigButton
          disabled={total < SELL_THRESHOLD}
          aria-label="Vender cartas selecionadas"
          onClick={() => {
            send({ type: "sell", cardIds: selected });
            setSelected([]);
          }}
        >
          Vender
        </BigButton>
      </div>
    </div>
  );
}
