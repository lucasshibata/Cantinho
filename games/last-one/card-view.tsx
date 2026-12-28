import { cn } from "@party-games/ui";
import type { CSSProperties, ReactNode } from "react";
import { ART, cardArt } from "./art";
import { cardName } from "./card-name";
import { COLOR_THEME, ColorShape } from "./theme";
import type { Card, Color } from "./types";

/*
 * The art is the frame of the card; number and symbol go on top. Everything inside is measured in
 * `cqw` of the card itself, so `width` is the only size to give, in any unit: the TV, the phone
 * and the tutorial use the same component.
 */

/** Dark outline of the numbers, like the one of the drawn symbols: reads on the four colors. */
const OUTLINE = [
  [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7],
].map(([x = 0, y = 0]) => `calc(${x} * var(--o)) calc(${y} * var(--o)) 0 #1b1030`).join(", ");

function Text({ size, outline, children }: { size: number; outline: number; children: ReactNode }) {
  return (
    <span className="block leading-none text-[#fff6e0]" style={{ fontSize: `${size}cqw`, textShadow: OUTLINE, "--o": `${outline}cqw` } as CSSProperties}>
      {children}
    </span>
  );
}

function Symbol({ card, corner = false }: { card: Card; corner?: boolean }) {
  switch (card.kind) {
    case "number":
      return <Text size={corner ? 31 : 98} outline={corner ? 2.2 : 4.5}>{card.value}</Text>;
    case "draw2":
      return <Text size={corner ? 25 : 68} outline={corner ? 2 : 4}>+2</Text>;
    case "wild4":
      return <Text size={58} outline={0}>+4</Text>;
    case "skip":
    case "reverse":
      return <img src={ART[card.kind]} alt="" draggable={false} className="block object-contain" style={{ width: corner ? "22cqw" : "62cqw", height: corner ? "22cqw" : "62cqw" }} />;
    case "wild":
      return null;
  }
}

function Front({ card, chosen }: { card: Card; chosen?: Color | undefined }) {
  if (!card.color) {
    return (
      <>
        {card.kind === "wild4" && (
          <span className="absolute inset-x-0 top-[56cqw] grid place-items-center">
            <Symbol card={card} />
          </span>
        )}
        {/* A wild on the table shows the color its player chose. */}
        {chosen && (
          <span
            className="absolute inset-x-[9cqw] bottom-[9cqw] grid h-[31cqw] place-items-center rounded-[3cqw] text-[23cqw] leading-none"
            style={{ background: COLOR_THEME[chosen].fill, color: COLOR_THEME[chosen].ink }}
          >
            <ColorShape color={chosen} />
          </span>
        )}
      </>
    );
  }
  // The corners sit in the two notches of the frame.
  const corner = "absolute grid h-[25cqw] w-[25cqw] place-items-center";
  return (
    <>
      <span className={cn(corner, "left-[5cqw] top-[5.5cqw]")}>
        <Symbol card={card} corner />
      </span>
      <span className="absolute inset-0 grid place-items-center">
        <Symbol card={card} />
      </span>
      <span className={cn(corner, "bottom-[5.5cqw] right-[5cqw] rotate-180")}>
        <Symbol card={card} corner />
      </span>
    </>
  );
}

/** A card (`null` = face down). Height is 1.5 x `width`. */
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
      style={{ width, height: `calc(${width} * 1.5)` }}
    >
      {/* The flat color under the art keeps the card readable while (or if) the picture is missing. */}
      <span
        className="relative block size-full overflow-hidden rounded-[7cqw]"
        style={{ background: card?.color ? COLOR_THEME[card.color].fill : "#1b1030" }}
      >
        <img src={cardArt(card)} alt="" draggable={false} className="absolute inset-0 size-full" />
        {card && <Front card={card} chosen={chosen} />}
      </span>
    </span>
  );
}
