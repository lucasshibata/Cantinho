"use client";
/** A market/owned card. The final art replaces only this file. */
import { Icon, cn } from "@party-games/ui";
import { getCardDef } from "./cards";

export interface CardViewProps {
  cardId: string;
  /** Price to show (e.g. discounted); defaults to the card's base cost. */
  cost?: number;
  compact?: boolean;
  affordable?: boolean;
  onClick?: () => void;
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
  const keep = def.timing === "keep";
  const tone = keep ? "bg-violet-700 text-white" : "bg-amber-200 text-ink";
  const base = cn(
    "flex h-full w-full min-w-0 flex-col rounded-xl border-2 text-left shadow-md",
    keep ? "border-violet-300" : "border-amber-500",
    tone,
    !affordable && "opacity-50",
  );

  const header = (
    <span className="flex flex-wrap items-start justify-between gap-1">
      <span
        className={cn(
          "min-w-0 hyphens-auto font-black leading-tight [overflow-wrap:anywhere]",
          compact ? "text-sm" : "text-base",
        )}
        lang="pt-BR"
      >
        {def.name}
      </span>
      <span
        className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-ink px-2 py-0.5 text-sm font-black text-amber-300"
        aria-label={`Custo ${price}`}
      >
        <Icon name="zap" /> {price}
      </span>
    </span>
  );

  const content = compact ? (
    <span className="flex flex-col gap-1 p-1.5">{header}</span>
  ) : (
    <span className="flex flex-col gap-1.5 p-2.5">
      {header}
      <span
        className={cn(
          "self-start rounded-full px-2 py-0.5 text-xs font-black uppercase tracking-wider",
          keep ? "bg-violet-300 text-ink" : "bg-amber-500 text-ink",
        )}
      >
        {keep ? "Fixo" : "Já"}
      </span>
      <span className="text-sm font-semibold leading-snug [overflow-wrap:anywhere]">
        {def.text}
      </span>
    </span>
  );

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
