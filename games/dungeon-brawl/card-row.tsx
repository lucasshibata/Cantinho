import { Icon, cn } from "@party-games/ui";
import type { ReactNode } from "react";
import { cardArtUrl } from "./card-art";
import { KIND_ICON, KIND_LABEL, KIND_STYLE, SLOT_LABEL, signed } from "./labels";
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

/** Tappable row for a card, at least 56px tall. */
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
  const style = KIND_STYLE[card.kind];
  const art = cardArtUrl(card.id);
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={selectable ? selected : undefined}
      aria-label={ariaLabel ?? `${card.name}. ${cardSummary(card)}`}
      className={cn(
        "touch-manipulation flex min-h-[3.75rem] w-full items-center gap-3 rounded-2xl px-3 py-2 text-left ring-4 transition-transform active:scale-[0.98] disabled:opacity-50",
        "focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-amber-300",
        style.bg,
        style.text,
        selected ? "ring-white" : highlight ? "ring-pop-yellow" : "ring-transparent",
        dimmed && !selected && "opacity-55 saturate-50",
      )}
    >
      {art ? (
        <img
          src={art}
          alt=""
          aria-hidden
          draggable={false}
          className="-my-1 h-14 w-14 shrink-0 object-contain drop-shadow-[0_2px_0_rgba(0,0,0,0.45)]"
        />
      ) : (
        <span aria-hidden className="text-3xl">
          <Icon name={KIND_ICON[card.kind]} />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-lg font-black leading-tight">{card.name}</span>
        <span className="block text-base font-bold leading-tight opacity-90">{cardSummary(card)}</span>
      </span>
      {selected && (
        <span aria-hidden className="text-2xl font-black">
          <Icon name="check" />
        </span>
      )}
      {trailing && <span className="text-base font-black">{trailing}</span>}
    </button>
  );
}
