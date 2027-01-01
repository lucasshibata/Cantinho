"use client";

import { useEffect } from "react";
import { DrawnCard, ItemCard, ZombieCard } from "./cards";
import { CARD_SHOW_MS, DICE_SHOW_MS, ITEMS, ZOMBIE_CARDS } from "./constants";
import { AttackResult } from "./controller-attack";
import {
  whereText,
  zombieCount,
  type FoundEntry,
  type HouseEntry,
  type NewsEntry,
} from "./controller-logic";
import type { PanelProps } from "./controller-props";
import { atPlace } from "./host-logic";
import type { Layout } from "./map";
import { Action, BIG_CARD, CardOverlay } from "./controller-ui";

const RESULT_MS = 3_500;
const DICE_MS = DICE_SHOW_MS + 2_000;
/** The card turns and there is still time to read it. */
const DRAWN_MS = CARD_SHOW_MS + 1_500;

/** A card I just drew: what I found, or who was inside the house I opened. */
function Drawn({ entry, onClose }: { entry: FoundEntry | HouseEntry; onClose(): void }) {
  const found = entry.type === "searched";
  const kind = found ? entry.items[0] : undefined;
  const title = found ? "Você achou" : ZOMBIE_CARDS[entry.card].name;
  const text = found
    ? kind && ITEMS[kind].name
    : zombieCount(entry.zombies)
      ? `${zombieCount(entry.zombies)} ${atPlace(entry.place)}.`
      : `Ninguém ${atPlace(entry.place)}.`;
  return (
    <CardOverlay
      label={title}
      onBackdrop={onClose}
      card={
        <DrawnCard pile={found ? "items" : "zombies"} width={BIG_CARD}>
          {entry.type === "searched" ? (
            kind && <ItemCard kind={kind} width={BIG_CARD} />
          ) : (
            <ZombieCard card={entry.card} danger={entry.danger} width={BIG_CARD} />
          )}
        </DrawnCard>
      }
    >
      <div aria-live="polite" className="text-center leading-tight">
        <h2 className="text-3xl text-pop-yellow">{title}</h2>
        <p className="text-xl">{text}</p>
      </div>
      {/* The tap reaches the backdrop, which closes. */}
      <Action tone="main" onClick={() => undefined}>
        Ok
      </Action>
    </CardOverlay>
  );
}

/** The first of the queue; closes by itself. Give it the `seq` as key. */
export function News({
  entry,
  nameOf,
  layout,
  onClose,
}: Pick<PanelProps, "nameOf"> & { layout: Layout; entry: NewsEntry; onClose(): void }) {
  const duration =
    entry.type === "attacked" ? DICE_MS : entry.type === "molotov" ? RESULT_MS : DRAWN_MS;
  useEffect(() => {
    const id = setTimeout(onClose, duration);
    return () => clearTimeout(id);
  }, [duration, onClose]);
  if (entry.type === "attacked" || entry.type === "molotov") {
    // Where it hit, seen from where it was done.
    const where = whereText(layout, entry.from, entry.place);
    return <AttackResult entry={entry} nameOf={nameOf} where={where} onClose={onClose} />;
  }
  return <Drawn entry={entry} onClose={onClose} />;
}
