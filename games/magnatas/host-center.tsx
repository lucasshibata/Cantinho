"use client";

import { StillDie, useDiceThrow } from "@party-games/dice";
import type { PublicPlayer } from "@party-games/protocol";
import { cn } from "@party-games/ui";
import { useState } from "react";
import { ART, cardArt, cardFrame, deckBack, eventArt, poseFor, propertyArt } from "./art";
import { isProperty, spaceOn } from "./board";
import { cardAt, cardTone } from "./cards";
import { DICE_SKIN } from "./dice-skin";
import { ClockBar, nameIn, playerOf } from "./host-common";
import { Deed } from "./host-deed";
import { PAWN_MARGIN } from "./host-logic";
import { Art, Mark, Mascot } from "./look";
import { describeEvent, money, waitingText } from "./text";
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
    <div ref={trayRef} className={cn("flex shrink-0 gap-[0.3em] text-[4.8cqw] leading-none", view.phase === "roll" && "opacity-40")}>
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
function CardFace({ card, player }: { card: DrawnCard; player: string }) {
  const drawn = cardAt(card.deck, card.card);
  return (
    <article
      key={card.seq}
      className="flex w-[36cqw] animate-pop-in items-center gap-[1cqw] text-center"
      style={cardFrame(cardTone(drawn), "4.6cqw", "2.6cqw")}
    >
      <Art src={cardArt(card.deck, card.card)} className="size-[10.5cqw]" />
      <div className="min-w-0 flex-1">
        <p className="text-[2cqw] leading-none">
          {DECK_NAME[card.deck]} para {player}
        </p>
        <h3 className="mt-[0.9cqw] text-balance text-[3cqw] leading-none text-pop-yellow">{drawn.title}</h3>
        <p className="mt-[0.9cqw] text-balance text-[2.2cqw] leading-tight">{drawn.text}</p>
      </div>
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

  const buyingSpace = buying ? spaceOn(view.layout, buying.position) : null;
  const waited = playerOf(players, view.actorId);

  let feature: React.ReactNode = null;
  // The drawing next to the feature.
  let picture = eventArt(latest);
  if (card) {
    feature = <CardFace card={card} player={nameOf(card.playerId)} />;
    picture = null;
  } else if (buyingSpace && isProperty(buyingSpace)) {
    feature = (
      <div className="text-[1.45cqw]">
        <Deed key={buyingSpace.id} id={buyingSpace.id} />
      </div>
    );
    picture = propertyArt(buyingSpace);
  } else if (latest) {
    if (view.phase === "trade") picture = ART.deal;
    feature = (
      <p key={latest.seq} className="max-w-[36cqw] animate-pop-in text-balance rounded-[1.4cqw] bg-ink/75 p-[1.4cqw] text-center text-[2.7cqw] leading-tight">
        {describeEvent(latest, nameOf)}
      </p>
    );
  }

  // Two columns: whose turn it is at the left, what happened at the right.
  return (
    <div className="flex size-full gap-[1cqw]" style={{ padding: `${PAWN_MARGIN + 0.5}cqw` }}>
      <div className="flex w-[25.5cqw] shrink-0 flex-col items-center gap-[1cqw] pt-[0.6cqw]">
        <div className="flex items-center gap-[0.8cqw]">
          <Art src={deckBack("manchete")} className="h-[3.2cqw] -rotate-6" />
          {tray}
          <Art src={deckBack("envelope")} className="h-[3.2cqw] rotate-6" />
        </div>
        <p className="flex min-h-[7.2cqw] items-center text-balance text-center text-[2.4cqw] leading-none text-pop-yellow" role="status">
          {phrase}
        </p>
        <ClockBar remainingMs={view.remainingMs} limitMs={view.limitMs} stepSeq={view.stepSeq} className="px-[0.6cqw] text-[2.4cqw]" />
        <Mascot pose={poseFor(busy ? "show" : view.phase, latest, !busy && waited?.connected === false)} className="mt-auto w-[11.5cqw]" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col items-center gap-[0.8cqw]">
        <div className={cn("flex min-h-0 w-full flex-1 items-center justify-center gap-[0.6cqw]", !buyingSpace && "flex-col gap-[1.4cqw]")}>
          {picture && (
            <Art
              key={`${latest?.seq}${picture}`}
              src={picture}
              className={cn("animate-pop-in", buyingSpace ? "order-last w-[12.5cqw]" : "h-[12.5cqw]")}
            />
          )}
          {feature}
        </div>
        {view.options.pot && (
          <p className="shrink-0 rounded-full bg-ink/75 px-[1.4cqw] py-[0.3cqw] text-[1.9cqw] leading-none">
            <Mark src={ART.pot} /> Prêmio da Praça Livre: {money(shown.pot)}
          </p>
        )}
      </div>
    </div>
  );
}
