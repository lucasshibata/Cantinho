"use client";

import { cn } from "@party-games/ui";
import { useEffect, useState } from "react";
import { frame } from "./art";
import { lossText, toggleChoice } from "./controller-logic";
import { useArmed } from "./controller-hooks";
import { PeekCards } from "./controller-peek";
import { ArtButton, InfluenceCard } from "./look";
import { CHARACTER_NAME } from "./text";
import type { Input, PlayerView } from "./types";

/** Which influence to lose: the cards stay face down (hold to see), chosen by position. */
export function LoseChoice({ view, locked, send }: { view: PlayerView; locked: boolean; send: (input: Input) => void }) {
  const ready = useArmed();
  const [chosen, setChosen] = useState<string | null>(null);
  const cardId = view.hand.some((c) => c.id === chosen) ? chosen : null;
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 overflow-y-auto text-center">
      <p className="text-2xl leading-tight text-pop-yellow">Você perde 1 influência</p>
      {view.loss && <p className="text-lg leading-tight">{lossText(view.loss.reason)}</p>}
      <PeekCards cards={view.hand} width="5rem" selectedIds={cardId ? [cardId] : []} />
      <div className="flex w-full gap-2" role="group" aria-label="Qual carta perder">
        {view.hand.map((card, i) => (
          <button
            key={card.id}
            type="button"
            aria-pressed={cardId === card.id}
            onClick={() => setChosen(card.id)}
            className={cn("min-h-12 flex-1 text-xl", cardId === card.id && "text-ink")}
            style={frame(cardId === card.id ? "yellow" : "dark", "12px")}
          >
            {view.hand.length === 1 ? "Minha carta" : i === 0 ? "Esquerda" : "Direita"}
          </button>
        ))}
      </div>
      <ArtButton look="red" disabled={locked || !cardId} onClick={() => cardId && ready() && send({ type: "lose", cardId })}>
        Perder esta
      </ArtButton>
    </div>
  );
}

/** Espiã. Faces only after "Ver cartas": people sit side by side. */
export function ExchangeChoice({ view, locked, send }: { view: PlayerView; locked: boolean; send: (input: Input) => void }) {
  const ready = useArmed();
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);

  useEffect(() => {
    const hide = () => document.hidden && setOpen(false);
    document.addEventListener("visibilitychange", hide);
    return () => document.removeEventListener("visibilitychange", hide);
  }, []);

  if (!view.exchange) return null;
  const { cards, keep } = view.exchange;
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 overflow-y-auto text-center">
      <p className="text-2xl leading-tight text-pop-yellow">
        Escolha {keep} {keep === 1 ? "carta" : "cartas"} para ficar
      </p>
      {open ? (
        <>
          <div className="flex flex-wrap justify-center gap-2 p-1">
            {cards.map((card) => {
              const on = chosen.includes(card.id);
              return (
                <button
                  key={card.id}
                  type="button"
                  aria-pressed={on}
                  aria-label={CHARACTER_NAME[card.character]}
                  onClick={() => setChosen((c) => toggleChoice(c, card.id, keep))}
                  className="p-1.5"
                >
                  <InfluenceCard character={card.character} width="4rem" selected={on} className={cn("transition-opacity", chosen.length === keep && !on && "opacity-50")} />
                </button>
              );
            })}
          </div>
          <p className="text-base leading-tight">{cards.map((c) => CHARACTER_NAME[c.character]).join(", ")}</p>
          <button type="button" onClick={() => setOpen(false)} className="min-h-11 px-4 text-lg" style={frame("dark", "12px")}>
            Esconder
          </button>
          <ArtButton disabled={locked || chosen.length !== keep} onClick={() => ready() && send({ type: "exchange", keepIds: chosen })}>
            Ficar com estas
          </ArtButton>
        </>
      ) : (
        <>
          <p className="text-lg leading-tight">Vire o celular para você antes de abrir.</p>
          <ArtButton onClick={() => ready() && setOpen(true)}>Ver cartas</ArtButton>
        </>
      )}
    </div>
  );
}
