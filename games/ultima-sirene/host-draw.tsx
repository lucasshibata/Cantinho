"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { DrawnCard, EventCard, ItemCard, ZombieCard } from "./cards";
import { nameIn } from "./host-common";
import { drawCaption, roundEventText, type CardDraw } from "./host-logic";
import type { PlaceId } from "./map";

type Arrival = Extract<CardDraw, { type: "zombie_card" }>;

/** One draw: who, what came out and the card itself, turning over. */
function Draw({
  draw,
  players,
  entrances,
  count,
}: {
  draw: CardDraw;
  players: readonly PublicPlayer[];
  entrances: readonly PlaceId[];
  count?: string;
}) {
  const { title, detail } = drawCaption(draw, nameIn(players), entrances);
  return (
    <div className="flex flex-col items-center gap-[0.5rem]">
      <div className="max-w-[36rem] rounded-2xl bg-ink px-[1rem] py-[0.3rem] text-center ring-4 ring-pop-yellow">
        <p className="text-[1.8rem] leading-tight">{title}</p>
        {/* What came shows up only after the card turned over. */}
        {detail && (
          <p
            className="animate-pop-in text-[2rem] leading-tight text-pop-yellow motion-reduce:animate-none"
            style={{ animationDelay: "900ms" }}
          >
            {detail}
          </p>
        )}
        {count && <p className="text-[1.3rem] leading-tight text-white/70">{count}</p>}
      </div>
      <div className="flex gap-[1rem]">
        {draw.type === "zombie_card" ? (
          <DrawnCard pile="zombies" width="20rem">
            <ZombieCard card={draw.card} danger={draw.danger} width="20rem" />
          </DrawnCard>
        ) : draw.type === "event" ? (
          <DrawnCard pile="events" width="20rem">
            <EventCard event={draw.event} text={roundEventText(draw.event, draw.place, entrances)} width="20rem" />
          </DrawnCard>
        ) : (
          draw.items.map((kind, i) => (
            <DrawnCard key={i} pile="items" width="20rem" delayMs={i * 250}>
              <ItemCard kind={kind} width="20rem" />
            </DrawnCard>
          ))
        )}
      </div>
    </div>
  );
}

interface CardDrawsProps {
  /** The card of a survivor on the screen. */
  draw: CardDraw | null;
  /** The card of the group arriving now. */
  arrival: Arrival | null;
  arrivalCount: { index: number; total: number };
  entrances: readonly PlaceId[];
  players: readonly PublicPlayer[];
}

/** Over the middle of the map, big enough to read from the sofa. Never blocks anything. */
export function CardDraws({ draw, arrival, arrivalCount, entrances, players }: CardDrawsProps) {
  if (!draw && !arrival) return null;
  const { index, total } = arrivalCount;
  return (
    <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center gap-[1.5rem]">
      {/* Side by side when the card of the last action meets the first group. */}
      {draw && <Draw key={draw.seq} draw={draw} players={players} entrances={entrances} />}
      {arrival && (
        <Draw
          key={arrival.seq}
          draw={arrival}
          players={players}
          entrances={entrances}
          count={total > 1 ? `Grupo ${index + 1} de ${total}` : undefined}
        />
      )}
    </div>
  );
}
