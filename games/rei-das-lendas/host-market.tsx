"use client";
/**
 * The cards for sale, in a column at the side of the board. Lying cards (picture at the left,
 * text at the right) instead of the framed ones: three framed cards on top of each other would
 * be too small to read from the couch.
 */
import { cn } from "@party-games/ui";
import { ART, cardArtUrl } from "./art";
import { getCardDef } from "./cards";
import { Token } from "./token";
import type { HostView, MarketSlotView } from "./types";

function MarketCard({ slot }: { slot: MarketSlotView }) {
  const def = getCardDef(slot.cardId);
  const keep = def.timing === "keep";
  return (
    <li
      className={cn(
        "animate-pop-in relative flex min-h-0 flex-1 flex-col gap-[0.3rem] px-[1.5rem] py-[1.3rem] text-[#3a2412] [--frame:1.7rem]",
        keep ? "rdl-cardKeep" : "rdl-cardNow",
      )}
    >
      <div className="flex min-h-0 flex-1 items-center gap-[0.8rem]">
        <img
          src={cardArtUrl(slot.cardId)}
          alt=""
          draggable={false}
          className="h-full max-h-[9rem] w-[7rem] shrink-0 object-contain"
        />
        <div className="flex min-w-0 flex-1 flex-col items-start gap-[0.4rem]">
          <span className="text-[1.6rem] leading-none">{def.name}</span>
          <span className="flex flex-wrap items-center gap-[0.5rem] text-[1.5rem] leading-none">
            <span className="tabular-nums">
              <Token kind="energy" /> {slot.cost}
            </span>
            <span
              className={cn(
                "rounded-full px-[0.6rem] py-[0.15rem] text-[1.1rem] text-white",
                keep ? "bg-slate-600" : "bg-amber-800",
              )}
            >
              {keep ? "Fixo" : "Já"}
            </span>
          </span>
        </div>
      </div>
      <p className="text-[1.3rem] leading-[1.1]">{def.text}</p>
    </li>
  );
}

export function Market({ view }: { view: HostView }) {
  return (
    <aside className="flex min-h-0 w-[20rem] shrink-0 flex-col gap-[0.8rem]" aria-label="Vitrine">
      <p className="flex items-center justify-between rdl-sign relative px-[1.5rem] py-[0.7rem] text-[1.4rem] text-[#3a2412] [--frame:1rem]">
        <span>Rodada {view.round}</span>
        <span className="inline-flex items-center gap-[0.5rem]">
          <img src={ART.cardBack} alt="" className="h-[2.2rem] w-auto" /> Baralho {view.deckCount}
        </span>
      </p>
      <ul className="flex min-h-0 flex-1 flex-col gap-[0.8rem]">
        {view.market.map((slot, i) =>
          slot ? (
            <MarketCard key={`${i}-${slot.cardId}`} slot={slot} />
          ) : (
            <li key={`${i}-empty`} className="min-h-0 flex-1 rounded-[1rem] bg-ink-2/60" />
          ),
        )}
      </ul>
    </aside>
  );
}
