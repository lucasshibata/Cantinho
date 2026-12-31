"use client";

import { ItemCard } from "./cards";
import { ITEMS } from "./constants";
import { itemName, mySurvivor } from "./controller-logic";
import { CardButton } from "./controller-hand";
import type { PanelProps } from "./controller-props";
import { Action, BIG_CARD, CardOverlay } from "./controller-ui";
import { ActionIcon } from "./glyphs";
import type { PlayerView } from "./types";

/** The two cards of the flashlight, side by side and face up. */
const OPTION_CARD = "min(44vw, 18rem, calc((100dvh - 4.5rem) * 5 / 7))";

/** Takes the place of the turn until it is answered. */
export function PendingPanel({
  view,
  me,
  send,
  locked,
  onItem,
}: PanelProps & { onItem(id: number): void }) {
  const pending = view.pending;
  if (!pending) return null;
  if (pending.type === "search") {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Lanterna"
        className="fixed inset-0 z-30 flex touch-manipulation flex-col items-center justify-center gap-2 bg-ink p-2 text-white"
      >
        <h2 className="text-center text-2xl leading-tight text-pop-yellow">
          Lanterna: toque na carta que fica com você
        </h2>
        <div className="flex justify-center gap-3">
          {pending.options.map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={locked}
              aria-label={`Ficar com ${ITEMS[item.kind].name}`}
              onClick={() => send({ type: "keep", item: item.id })}
              className="touch-manipulation select-none rounded-xl active:brightness-75 disabled:opacity-50"
            >
              <ItemCard kind={item.kind} charges={item.charges} width={OPTION_CARD} />
            </button>
          ))}
        </div>
      </div>
    );
  }
  const items = mySurvivor(view, me.id)?.items ?? [];
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-1">
      <div className="shrink-0 rounded-xl bg-ink-2 px-2 py-1 text-center">
        <h2 className="text-2xl leading-tight text-pop-yellow">Inventário cheio</h2>
        <p className="text-lg leading-tight">Toque na carta que vai ficar no chão.</p>
      </div>
      <div className="flex flex-wrap justify-center gap-1.5">
        {items.map((item) => (
          <CardButton
            key={item.id}
            item={item}
            width="clamp(4rem, 14vw, 7rem)"
            onClick={() => onItem(item.id)}
          />
        ))}
      </div>
    </div>
  );
}

type OfferToMe = PlayerView["offersToMe"][number];

/** Over everything, also when it is not my turn. */
export function OfferSheet({ offer, nameOf, send, locked }: PanelProps & { offer: OfferToMe }) {
  return (
    <CardOverlay
      label="Oferta de item"
      card={<ItemCard kind={offer.item.kind} charges={offer.item.charges} width={BIG_CARD} />}
    >
      <p className="text-center text-2xl leading-tight">
        {nameOf(offer.fromId)} quer dar {itemName(offer.item)} para você.
      </p>
      <Action
        tone="good"
        locked={locked}
        onClick={() => send({ type: "answer", offer: offer.id, accept: true })}
      >
        <span>
          <ActionIcon id="check" /> Aceitar
        </span>
      </Action>
      <Action
        tone="bad"
        locked={locked}
        onClick={() => send({ type: "answer", offer: offer.id, accept: false })}
      >
        <span>
          <ActionIcon id="cancel" /> Recusar
        </span>
      </Action>
    </CardOverlay>
  );
}
