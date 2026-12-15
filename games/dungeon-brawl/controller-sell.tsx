"use client";

import { useState } from "react";
import { BigButton, Icon } from "@party-games/ui";
import { CardRow } from "./card-row";
import { SELL_GOLD_PER_LEVEL } from "./constants";
import { goldOf } from "./labels";
import type { Card, Input, PlayerView } from "./types";

/** Camelô and friends: the class/race ability that multiplies the sale (preview only; the server decides). */
function sellMultiplier(view: PlayerView): number {
  const me = view.players.find((p) => p.id === view.meId);
  const cards = [me?.classCard, me?.raceCard];
  const bonus = cards.some((c) => (c?.kind === "class" || c?.kind === "race") && c.abilities.includes("sell_bonus"));
  return bonus ? 1.5 : 1;
}

function PiggyBank({ savings }: { savings: number }) {
  const pct = Math.min(100, (savings / SELL_GOLD_PER_LEVEL) * 100);
  return (
    <section aria-label="Cofrinho" className="flex flex-col gap-2 rounded-2xl bg-ink-2/85 p-3 ring-2 ring-white/20">
      <p className="flex items-center justify-between text-lg font-black">
        <span>
          <Icon name="coins" /> Cofrinho
        </span>
        <span className="tabular-nums">
          {savings} / {SELL_GOLD_PER_LEVEL}
        </span>
      </p>
      <div className="h-3 overflow-hidden rounded-full bg-white/15" aria-hidden>
        <div className="h-full rounded-full bg-pop-yellow" style={{ width: `${pct}%` }} />
      </div>
      <p className="text-base font-bold text-white/80">
        Venda o que quiser: o ouro fica guardado e cada {SELL_GOLD_PER_LEVEL} vira 1 nível. Morrer não esvazia o cofrinho.
      </p>
    </section>
  );
}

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
  const gold = Math.floor(
    candidates.filter((c) => selected.includes(c.id)).reduce((sum, c) => sum + goldOf(c), 0) * sellMultiplier(view),
  );
  const me = view.players.find((p) => p.id === view.meId);
  const room = me ? Math.max(0, view.maxBuyLevel - me.level) : 0;
  const pot = view.savings + gold;
  const levels = Math.min(Math.floor(pot / SELL_GOLD_PER_LEVEL), room);
  const left = pot - levels * SELL_GOLD_PER_LEVEL;
  const toggle = (id: string) =>
    setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  if (!view.canSell) {
    return (
      <div className="flex flex-col gap-3">
        <PiggyBank savings={view.savings} />
        <p className="p-4 text-center text-lg font-bold text-white/85">
          Só dá para vender na sua vez, fora de combate e abaixo do nível 9.
        </p>
      </div>
    );
  }
  if (candidates.length === 0) {
    return (
      <div className="flex flex-col gap-3">
        <PiggyBank savings={view.savings} />
        <p className="p-4 text-center text-lg font-bold text-white/85">Você não tem itens ou poções para vender.</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <PiggyBank savings={view.savings} />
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
          <Icon name="coins" /> +{gold}
          {levels > 0
            ? ` · sobe ${levels} ${levels === 1 ? "nível" : "níveis"} · guarda ${left}`
            : gold > 0
              ? ` · vai para o cofrinho (${pot})`
              : ""}
        </p>
        <BigButton
          disabled={selected.length === 0}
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
