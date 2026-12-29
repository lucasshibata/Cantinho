"use client";

import { StillDie, useDiceThrow } from "@party-games/dice";
import type { PublicPlayer } from "@party-games/protocol";
import { Icon, cn } from "@party-games/ui";
import { useState } from "react";
import { spaceOn } from "./board";
import { cardAt, cardTone } from "./cards";
import { ClockBar, nameIn } from "./host-common";
import { Deed } from "./host-deed";
import { PAWN_MARGIN } from "./host-logic";
import { describeEvent, money, waitingText } from "./text";
import { DICE_SKIN } from "./theme";
import type { DrawnCard, HostView } from "./types";

/** The two dice of the match, thrown in 3D at every roll. The tray stays mounted during the match. */
export function useDice(view: HostView) {
  const dice = view.dice;
  const { trayRef, flying } = useDiceThrow({
    rollKey: view.rollSeq || null,
    dice: dice ? dice.map((face, slot) => ({ slot, face: String(face) })) : [],
    skin: DICE_SKIN,
  });
  const tray = (
    <div ref={trayRef} className={cn("flex shrink-0 gap-[0.3em] text-[5.6cqw] leading-none", view.phase === "roll" && "opacity-40")}>
      {[0, 1].map((slot) => (
        <StillDie key={slot} skin={DICE_SKIN} face={dice?.[slot] ?? 1} slot={slot} hidden={flying} />
      ))}
    </div>
  );
  return { tray, flying };
}

/**
 * The card of the deck while its own wait lasts: from the first moment it is new and the pawn has
 * landed until the match moves to another step.
 */
export function useShownCard(view: HostView, walking: boolean): DrawnCard | null {
  const { card, stepSeq } = view;
  const seq = card?.seq ?? 0;
  const [seen, setSeen] = useState({ seq: 0, stepSeq: 0 });
  if (!walking && seq !== seen.seq) setSeen({ seq, stepSeq });
  const fresh = seq !== seen.seq || seen.stepSeq === stepSeq;
  return !walking && view.phase === "show" && fresh ? card : null;
}

const DECK_NAME = { manchete: "Manchete", envelope: "Envelope" } as const;
/** Red takes, blue gives, purple only moves the pawn. */
const TONE_COLOR = { bad: "#b91c1c", good: "#1d4ed8", move: "#6d28d9" } as const;

function CardFace({ card, player }: { card: DrawnCard; player: string }) {
  const drawn = cardAt(card.deck, card.card);
  const { title, text } = drawn;
  return (
    <article
      key={card.seq}
      className="w-[41.8cqw] animate-pop-in rounded-[1.4cqw] border-[0.6cqw] border-white p-[1.8cqw] text-center"
      style={{ background: TONE_COLOR[cardTone(drawn)] }}
    >
      <p className="text-[2.2cqw] leading-none">
        <Icon name={card.deck === "manchete" ? "scroll" : "cards"} /> {DECK_NAME[card.deck]} para {player}
      </p>
      <h3 className="mt-[1.1cqw] text-balance text-[4cqw] leading-none">{title}</h3>
      <p className="mt-[1.1cqw] text-balance text-[2.6cqw] leading-tight">{text}</p>
    </article>
  );
}

export function Center({
  view,
  shown,
  card,
  players,
  tray,
  busy,
}: {
  view: HostView;
  /** The view without the results of the animation still running. */
  shown: HostView;
  card: DrawnCard | null;
  players: readonly PublicPlayer[];
  tray: React.ReactNode;
  busy: boolean;
}) {
  const nameOf = nameIn(players);
  const phrase = busy ? "" : waitingText(view, nameOf);
  const latest = shown.log.at(-1);
  const buying = !busy && view.phase === "buy" ? view.seats.find((s) => s.playerId === view.actorId) : undefined;

  let feature: React.ReactNode = null;
  if (card) feature = <CardFace card={card} player={nameOf(card.playerId)} />;
  else if (buying) {
    feature = (
      <div className="text-[1.6cqw]">
        <Deed key={buying.position} id={spaceOn(view.layout, buying.position).id} />
      </div>
    );
  } else if (latest) {
    feature = (
      <div className="flex max-w-[46.1cqw] flex-col items-center gap-[1.4cqw]">
        {view.phase === "trade" && <Icon name="handshake" className="text-[10.1cqw] text-pop-yellow" />}
        {view.phase !== "trade" && (
          <p key={latest.seq} className="animate-pop-in text-balance rounded-[1.4cqw] bg-ink/75 p-[1.8cqw] text-center text-[3cqw] leading-tight">
            {describeEvent(latest, nameOf)}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="flex size-full flex-col items-center gap-[0.9cqw]" style={{ padding: `${PAWN_MARGIN}cqw` }}>
      {tray}
      <p className="flex min-h-[5.4cqw] items-center text-balance text-center text-[2.7cqw] leading-none text-pop-yellow" role="status">
        {phrase}
      </p>
      <ClockBar remainingMs={view.remainingMs} limitMs={view.limitMs} stepSeq={view.stepSeq} className="max-w-[36cqw] text-[2.4cqw]" />
      <div className="flex min-h-0 flex-1 items-center justify-center">{feature}</div>
      {view.options.pot && (
        <p className="shrink-0 rounded-full bg-ink/75 px-[1.4cqw] py-[0.3cqw] text-[2.2cqw] leading-none">
          <Icon name="coins" /> Prêmio da Praça Livre: {money(shown.pot)}
        </p>
      )}
    </div>
  );
}
