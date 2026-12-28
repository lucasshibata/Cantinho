import { Icon, cn } from "@party-games/ui";
import type { ReactNode } from "react";
import { cardName } from "./card-name";
import { COLOR_THEME, ColorShape } from "./theme";
import { COLORS, type Card, type Color } from "./types";

/*
 * Placeholder look (flat colors, drawn in code) until the art of the game exists. Everything
 * inside is measured in `cqw` of the card itself, so `width` is the only size to give, in any
 * unit: the TV, the phone and the tutorial use the same component.
 */

function face(card: Card): ReactNode {
  switch (card.kind) {
    case "number":
      return card.value;
    case "skip":
      return <Icon name="cross" />;
    case "reverse":
      return <Icon name="reroll" />;
    case "draw2":
      return "+2";
    case "wild4":
      return "+4";
    case "wild":
      return null;
  }
}

/** The four shapes, two by two. */
function FourColors({ size }: { size: string }) {
  return (
    <span className="grid grid-cols-2 gap-[4cqw]" style={{ fontSize: size }}>
      {COLORS.map((c) => (
        <ColorShape key={c} color={c} filled className="block" />
      ))}
    </span>
  );
}

function Front({ card, chosen }: { card: Card; chosen?: Color | undefined }) {
  const color = card.color;
  const theme = color ? COLOR_THEME[color] : null;
  const symbol = face(card);
  return (
    <span
      className="relative grid size-full place-items-center rounded-[10cqw] border-[5cqw] border-white"
      style={{ background: theme?.fill ?? "#1b1030", color: theme?.ink ?? "#ffffff" }}
    >
      <span className="absolute left-[4cqw] top-[3cqw] flex flex-col items-center gap-[2cqw] text-[24cqw] leading-none">
        {symbol}
        {color && <ColorShape color={color} className="block text-[17cqw]" />}
      </span>
      {color ? (
        <span className={cn("leading-none", card.kind === "number" ? "text-[80cqw]" : "text-[56cqw]")}>{symbol}</span>
      ) : (
        <span className="flex flex-col items-center gap-[5cqw]">
          <FourColors size={symbol ? "21cqw" : "27cqw"} />
          {symbol && <span className="text-[38cqw] leading-none">{symbol}</span>}
        </span>
      )}
      <span className="absolute bottom-[3cqw] right-[4cqw] flex rotate-180 flex-col items-center gap-[2cqw] text-[24cqw] leading-none">
        {symbol}
        {color && <ColorShape color={color} className="block text-[17cqw]" />}
      </span>
      {/* A wild on the table shows the color its player chose. */}
      {!color && chosen && (
        <span
          className="absolute inset-x-0 bottom-0 grid h-[34cqw] place-items-center rounded-b-[4cqw] text-[24cqw] leading-none"
          style={{ background: COLOR_THEME[chosen].fill, color: COLOR_THEME[chosen].ink }}
        >
          <ColorShape color={chosen} />
        </span>
      )}
    </span>
  );
}

/** A card (`null` = face down). Height is 1.45 x `width`. */
export function CardView({
  card,
  width,
  chosen,
  dimmed = false,
  className,
}: {
  card: Card | null;
  width: string;
  /** Color chosen for a wild card on the table. */
  chosen?: Color | undefined;
  dimmed?: boolean;
  className?: string;
}) {
  return (
    <span
      role="img"
      aria-label={card ? cardName(card) : "Carta virada"}
      className={cn("block shrink-0 font-black transition-[filter] [container-type:size]", dimmed && "brightness-50", className)}
      style={{ width, height: `calc(${width} * 1.45)` }}
    >
      {card ? (
        <Front card={card} chosen={chosen} />
      ) : (
        <span className="grid size-full place-items-center rounded-[10cqw] border-[5cqw] border-white bg-[#1b1030]">
          <FourColors size="27cqw" />
        </span>
      )}
    </span>
  );
}
