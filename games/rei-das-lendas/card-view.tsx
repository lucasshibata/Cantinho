"use client";
/**
 * A market/owned card. Full: the illustrated frame ("Já" bronze, "Fixo" silver) with the art in
 * the window and the name, cost, type and rules written on top (sizes in `cqw`, so the card
 * scales with its width). Compact: a row with the art thumbnail and the name (owned cards).
 */
import { cn } from "@party-games/ui";
import type { CSSProperties } from "react";
import { ART, CARD_FRAME, cardArtUrl } from "./art";
import { getCardDef } from "./cards";

export interface CardViewProps {
  cardId: string;
  /** Price to show (e.g. discounted); defaults to the card's base cost. */
  cost?: number;
  compact?: boolean;
  affordable?: boolean;
  onClick?: () => void;
}

interface Area {
  left: number;
  top: number;
  width: number;
  height: number;
}

function areaStyle(a: Area): CSSProperties {
  return { left: `${a.left}%`, top: `${a.top}%`, width: `${a.width}%`, height: `${a.height}%` };
}

/** Flat fill behind the art (the window is cut out of the frame). */
const WINDOW_FILL = { now: "#ecd6b0", keep: "#d3dbe6" } as const;
const INK = "#3a2412";

function FullCard({ cardId, price }: { cardId: string; price: number }) {
  const def = getCardDef(cardId);
  const keep = def.timing === "keep";
  const { title, coin, window: win, strip, plaque } = CARD_FRAME;
  return (
    <span
      className="relative block w-full select-none [container-type:inline-size]"
      style={{ aspectRatio: CARD_FRAME.aspect, color: INK }}
    >
      <span
        className="absolute"
        style={{ ...areaStyle(win), backgroundColor: WINDOW_FILL[def.timing] }}
      />
      <img
        src={cardArtUrl(cardId)}
        alt=""
        draggable={false}
        className="absolute object-contain p-[4%]"
        style={areaStyle(win)}
      />
      <img
        src={keep ? ART.frameKeep : ART.frameNow}
        alt=""
        draggable={false}
        className="absolute inset-0 h-full w-full"
      />
      <span
        className="absolute flex items-center justify-center px-[2%] text-center font-black leading-none [overflow-wrap:anywhere]"
        style={{ ...areaStyle(title), fontSize: "5.8cqw" }}
        lang="pt-BR"
      >
        {def.name}
      </span>
      <span
        className="absolute flex items-center justify-center font-black tabular-nums"
        style={{
          left: `${coin.x - coin.size / 2}%`,
          top: `calc(${coin.y}% - ${coin.size / 2}cqw)`,
          width: `${coin.size}%`,
          height: `${coin.size}cqw`,
          fontSize: "9cqw",
        }}
      >
        {price}
      </span>
      <span
        className="absolute flex items-center justify-center font-black uppercase tracking-wider"
        style={{ ...areaStyle(strip), fontSize: "5cqw" }}
      >
        {keep ? "Fixo" : "Já"}
      </span>
      <span
        className="absolute flex items-center justify-center overflow-hidden px-[3%] text-center font-bold leading-tight"
        style={{ ...areaStyle(plaque), fontSize: "5.4cqw" }}
        lang="pt-BR"
      >
        {def.text}
      </span>
    </span>
  );
}

function CompactCard({ cardId }: { cardId: string }) {
  const def = getCardDef(cardId);
  const keep = def.timing === "keep";
  return (
    <span
      className={cn(
        "flex min-h-11 w-full min-w-0 items-center gap-1.5 rounded-lg p-1 pr-2 ring-2",
        keep ? "bg-[#d3dbe6] ring-slate-400" : "bg-[#ecd6b0] ring-amber-700",
      )}
      style={{ color: INK }}
    >
      <img
        src={cardArtUrl(cardId)}
        alt=""
        draggable={false}
        className="h-9 w-9 shrink-0 object-contain"
      />
      <span
        className="min-w-0 hyphens-auto text-sm font-black leading-tight [overflow-wrap:anywhere]"
        lang="pt-BR"
      >
        {def.name}
      </span>
    </span>
  );
}

export function CardView({
  cardId,
  cost,
  compact = false,
  affordable = true,
  onClick,
}: CardViewProps) {
  const def = getCardDef(cardId);
  const price = cost ?? def.cost;
  const content = compact ? (
    <CompactCard cardId={cardId} />
  ) : (
    <FullCard cardId={cardId} price={price} />
  );
  const base = cn("block w-full min-w-0 text-left drop-shadow-md", !affordable && "opacity-50");

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={cn(base, "min-h-11 touch-manipulation")}
        aria-label={`${def.name}, custo ${price}${affordable ? "" : ", sem energia suficiente"}`}
      >
        {content}
      </button>
    );
  }
  return <div className={base}>{content}</div>;
}
