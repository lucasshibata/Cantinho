"use client";

import type { CalmAttackKind } from "./attacks";
import { CardView } from "./card-view";
import type { Card } from "./types";

/** How a beaten card ends up, close to the last frame of the real attack (attack-styles.ts). */
export const BEATEN_FILTER: Record<CalmAttackKind, string> = {
  "water-fire": "grayscale(0.85) brightness(0.7)",
  "fire-ice": "brightness(1.08) opacity(0.85)",
  "ice-water": "saturate(0.3) brightness(1.2)",
  "fire-fire": "brightness(0.5) sepia(0.6)",
  "water-water": "brightness(0.7)",
  "ice-ice": "brightness(0.8)",
};

/** A real card of the game, `width` in cqw of the screen it is in; `beaten` shows the damage. */
export function TutorialCard({
  card,
  width,
  beaten = null,
}: {
  card: Card | null;
  width: number;
  beaten?: CalmAttackKind | null;
}) {
  return (
    <div
      style={{
        width: `${width}cqw`,
        filter: beaten ? BEATEN_FILTER[beaten] : "none",
        transition: "filter 600ms ease-out 400ms",
      }}
    >
      <CardView card={card} size="fill" />
    </div>
  );
}
