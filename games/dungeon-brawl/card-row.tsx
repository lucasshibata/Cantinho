import { Icon, cn } from "@party-games/ui";
import type { CSSProperties, ReactNode } from "react";
import { BANNER_SLICE, bannerUrl, cardArtUrl } from "./card-art";
import { KIND_ICON, KIND_LABEL, SLOT_LABEL, signed } from "./labels";
import type { Card } from "./types";

/** Short one-line description of a card (phone lists). */
export function cardSummary(card: Card): ReactNode {
  switch (card.kind) {
    case "monster":
      return (
        <>
          Nível {card.level} · <Icon name="chest" /> {card.treasures} · <Icon name="star" /> {card.levels}
        </>
      );
    case "item":
      return (
        <>
          {SLOT_LABEL[card.slot]} · {signed(card.bonus)} · <Icon name="coins" /> {card.gold}
          {card.big ? " · Grande" : ""}
        </>
      );
    case "potion":
      return (
        <>
          Poção · <Icon name="coins" /> {card.gold}
        </>
      );
    case "modifier":
      return (
        <>
          {signed(card.value)} no monstro
          {card.treasureDelta ? (
            <>
              {" · "}
              <Icon name="chest" /> {signed(card.treasureDelta)}
            </>
          ) : null}
        </>
      );
    default:
      return KIND_LABEL[card.kind];
  }
}

export interface CardRowProps {
  card: Card;
  onClick?: () => void;
  selected?: boolean;
  /** Renders as a toggle (aria-pressed). */
  selectable?: boolean;
  disabled?: boolean;
  /** Right-side label (e.g. action hint). */
  trailing?: string;
  /** Can be used right now: yellow outline. */
  highlight?: boolean;
  /** Nothing to do with it now: faded (still tappable to read it). */
  dimmed?: boolean;
  ariaLabel?: string;
}

/** Row height; the banner and the medallion scale with it. */
const ROW_H_REM = 4.25;

/**
 * Banner drawn with border-image: the caps keep their proportions and the middle piece tiles,
 * so the medallion stays round at any row width.
 */
function bannerStyle(card: Card): CSSProperties {
  const { left, right, height } = BANNER_SLICE;
  const l = `${((left / height) * ROW_H_REM).toFixed(3)}rem`;
  const r = `${((right / height) * ROW_H_REM).toFixed(3)}rem`;
  return {
    borderStyle: "solid",
    borderWidth: `0 ${r} 0 ${l}`,
    borderImage: `url(${bannerUrl(card.kind)}) 0 ${right} 0 ${left} fill / 0 ${r} 0 ${l} round`,
  };
}

/** Tappable row for a card: the kind's banner, with the art in the medallion. */
export function CardRow({
  card,
  onClick,
  selected = false,
  selectable = false,
  disabled = false,
  trailing,
  ariaLabel,
  highlight = false,
  dimmed = false,
}: CardRowProps) {
  const art = cardArtUrl(card.id);
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={selectable ? selected : undefined}
      aria-label={ariaLabel ?? `${card.name}. ${cardSummary(card)}`}
      style={{ height: `${ROW_H_REM}rem` }}
      className={cn(
        "relative flex w-full touch-manipulation items-center gap-3 rounded-full py-1 pr-5 pl-2 text-left text-white ring-4 transition-transform active:scale-[0.98] disabled:opacity-50",
        "[text-shadow:0_2px_0_rgba(0,0,0,0.75),0_0_4px_rgba(0,0,0,0.6)]",
        "focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-amber-300",
        selected ? "ring-white" : highlight ? "ring-pop-yellow" : "ring-transparent",
        dimmed && !selected && "opacity-55 saturate-50",
      )}
    >
      <span aria-hidden className="pointer-events-none absolute inset-0" style={bannerStyle(card)} />
      <span aria-hidden className="relative flex h-12 w-12 shrink-0 items-center justify-center text-3xl">
        {art ? (
          <img
            src={art}
            alt=""
            draggable={false}
            className="h-full w-full object-contain drop-shadow-[0_2px_0_rgba(0,0,0,0.45)]"
          />
        ) : (
          <Icon name={KIND_ICON[card.kind]} />
        )}
      </span>
      <span className="relative min-w-0 flex-1">
        <span className="block truncate text-lg font-black leading-tight">{card.name}</span>
        <span className="block truncate text-base font-bold leading-tight opacity-95">{cardSummary(card)}</span>
      </span>
      {selected && (
        <span aria-hidden className="relative text-2xl font-black">
          <Icon name="check" />
        </span>
      )}
      {trailing && <span className="relative text-base font-black">{trailing}</span>}
    </button>
  );
}
