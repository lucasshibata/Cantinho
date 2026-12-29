"use client";

import { ITEMS } from "./constants";
import { itemName, mySurvivor } from "./controller-logic";
import type { PanelProps } from "./controller-props";
import { Action, SheetFrame, WeaponFacts, chargesText, useCountdown } from "./controller-ui";
import { ItemGlyph } from "./glyphs";
import { PLACES } from "./map";
import type { Item, PlayerView } from "./types";

function ItemChoice({
  item,
  label,
  locked,
  onClick,
}: {
  item: Item;
  label: string;
  locked: boolean;
  onClick(): void;
}) {
  const charges = chargesText(item);
  return (
    <Action locked={locked} onClick={onClick}>
      <span className="flex items-center gap-2">
        <ItemGlyph kind={item.kind} className="size-9 text-2xl" />
        {label} {ITEMS[item.kind].name}
      </span>
      <span className="text-base leading-tight text-white/75">{ITEMS[item.kind].text}</span>
      <WeaponFacts kind={item.kind} />
      {charges && <span className="text-base leading-tight">{charges}</span>}
    </Action>
  );
}

/** Takes the place of everything else until it is answered. */
export function PendingPanel({ view, me, send, locked }: PanelProps) {
  const pending = view.pending;
  if (!pending) return null;
  const items = mySurvivor(view, me.id)?.items ?? [];
  return (
    <div className="flex flex-col gap-2 p-1">
      <div className="rounded-xl bg-ink-2 px-2 py-1 text-center">
        <h2 className="text-2xl leading-tight text-pop-yellow">
          {pending.type === "overflow"
            ? "Inventário cheio"
            : `Vasculhando: ${PLACES[pending.place].name}`}
        </h2>
        <p className="text-lg leading-tight">
          {pending.type === "overflow"
            ? "Escolha o que fica no chão."
            : "Escolha um item. O outro volta ao estoque."}
        </p>
      </div>
      {pending.type === "overflow"
        ? items.map((item) => (
            <ItemChoice
              key={item.id}
              item={item}
              label="Largar"
              locked={locked}
              onClick={() => send({ type: "drop", item: item.id })}
            />
          ))
        : pending.options.map((item) => (
            <ItemChoice
              key={item.id}
              item={item}
              label="Ficar com"
              locked={locked}
              onClick={() => send({ type: "keep", item: item.id })}
            />
          ))}
    </div>
  );
}

type OfferToMe = PlayerView["offersToMe"][number];

/** Over everything, also when the player is ready. */
export function OfferSheet({ offer, nameOf, send, locked }: PanelProps & { offer: OfferToMe }) {
  const left = useCountdown(offer.remainingMs, offer.id);
  return (
    <SheetFrame title="Oferta de item">
      <p className="text-center text-xl leading-tight">
        {nameOf(offer.fromId)} quer dar {itemName(offer.item)} para você.
      </p>
      <div className="flex items-center justify-center gap-3">
        <ItemGlyph kind={offer.item.kind} className="size-14 text-4xl" />
        <span role="timer" className="text-3xl tabular-nums text-pop-yellow">
          {Math.ceil(left / 1000)} s
        </span>
      </div>
      <p className="text-center text-base leading-tight text-white/75">
        {ITEMS[offer.item.kind].text}
      </p>
      <WeaponFacts kind={offer.item.kind} />
      <Action
        tone="good"
        locked={locked}
        onClick={() => send({ type: "answer", offer: offer.id, accept: true })}
      >
        Aceitar
      </Action>
      <Action
        tone="bad"
        locked={locked}
        onClick={() => send({ type: "answer", offer: offer.id, accept: false })}
      >
        Recusar
      </Action>
    </SheetFrame>
  );
}
