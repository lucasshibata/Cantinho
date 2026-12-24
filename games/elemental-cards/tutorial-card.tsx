"use client";

import { CardView } from "./card-view";
import type { Card } from "./types";

/** A real card of the game, `width` in cqw of the screen it is in. */
export function TutorialCard({ card, width }: { card: Card | null; width: number }) {
  return (
    <div style={{ width: `${width}cqw` }}>
      <CardView card={card} size="fill" />
    </div>
  );
}
