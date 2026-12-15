"use client";

import { useState } from "react";
import { BigButton, Icon } from "@party-games/ui";
import { CardRow } from "./card-row";
import { CardView } from "./card-view";
import { Sheet } from "./sheet";
import type { Input, PlayerView } from "./types";

/** Charity phase: pick exactly `charityCount` cards to give away. Every card can be opened to read it. */
export function Charity({ view, send }: { view: PlayerView; send(input: Input): void }) {
  const [selected, setSelected] = useState<string[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const need = view.charityCount;
  const full = selected.length >= need;
  const toggle = (id: string) =>
    setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : cur.length < need ? [...cur, id] : cur));
  const open = view.hand.find((h) => h.card.id === openId)?.card ?? null;
  const openSelected = open ? selected.includes(open.id) : false;
  const recipients = view.charityTo.map((id) => {
    const p = view.players.find((x) => x.id === id);
    return p ? `${p.name} (nível ${p.level})` : "?";
  });

  return (
    <div className="touch-manipulation flex w-full flex-col gap-3">
      <h2 className="text-2xl font-black">
        Caridade: dê {need} {need === 1 ? "carta" : "cartas"}
      </h2>
      <p className="text-base text-white/80">
        Você tem cartas demais. Escolha exatamente {need} para entregar. Toque no <Icon name="eye" /> para ver a carta.
      </p>
      <p className="rounded-2xl bg-ink-2/85 p-3 text-lg font-black ring-2 ring-white/20" aria-live="polite">
        <Icon name="handshake" />{" "}
        {recipients.length > 0
          ? `Vão para ${recipients.join(" e ")}: quem tem o menor nível recebe${recipients.length > 1 ? ", uma para cada, alternando" : ""}.`
          : "Você é o nível mais baixo: as cartas vão para o descarte."}
      </p>
      <ul className="flex flex-col gap-2">
        {view.hand.map(({ card }) => (
          <li key={card.id} className="flex items-stretch gap-2">
            <div className="min-w-0 flex-1">
              <CardRow card={card} selectable selected={selected.includes(card.id)} onClick={() => toggle(card.id)} />
            </div>
            <button
              type="button"
              onClick={() => setOpenId(card.id)}
              aria-label={`Ver a carta ${card.name}`}
              className="flex min-h-[3.75rem] min-w-14 items-center justify-center rounded-2xl bg-ink-2/85 text-2xl ring-2 ring-white/30 active:scale-95 focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300"
            >
              <Icon name="eye" />
            </button>
          </li>
        ))}
      </ul>
      <BigButton
        disabled={selected.length !== need}
        aria-label="Entregar cartas selecionadas"
        onClick={() => send({ type: "charity", cardIds: selected })}
      >
        Entregar ({selected.length}/{need})
      </BigButton>
      {open && (
        <Sheet title={open.name} onClose={() => setOpenId(null)}>
          <div className="flex justify-center">
            <CardView card={open} size="xl" />
          </div>
          <BigButton
            variant={openSelected ? "secondary" : "primary"}
            disabled={!openSelected && full}
            aria-label={openSelected ? "Tirar da caridade" : "Escolher para dar"}
            onClick={() => {
              toggle(open.id);
              setOpenId(null);
            }}
          >
            {openSelected ? "Tirar da caridade" : full ? `Já escolheu ${need}` : "Escolher para dar"}
          </BigButton>
        </Sheet>
      )}
    </div>
  );
}
