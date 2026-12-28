import { useEffect } from "react";
import type { Card, Color, GameEvent } from "./types";

/*
 * Art of Last One (`apps/web/public/last-one/`), cut out from the sheets the user generated.
 * Numbers and words never come from the art: the code writes them on top.
 */

const url = (name: string) => `/last-one/${name}.webp`;

const COLOR_SLUG: Readonly<Record<Color, string>> = { coral: "coral", amber: "ambar", teal: "turquesa", violet: "violeta" };

/** Every card uses the same box (256x384, 1:1.5). */
export function cardArt(card: Card | null): string {
  if (!card) return url("verso");
  if (card.color) return url(`carta-${COLOR_SLUG[card.color]}`);
  return url(card.kind === "wild4" ? "coringa-4" : "coringa");
}
/** Token with the shape of the color. */
export const gemArt = (color: Color) => url(`gema-${COLOR_SLUG[color]}`);

export const ART = {
  goldenCard: url("carta-dourada"),
  skip: url("pula"),
  reverse: url("inverte"),
  pile: url("monte"),
  hand: url("mao"),
  crown: url("coroa"),
  goodBurst: url("explosao-amarela"),
  badBurst: url("explosao-vermelha"),
  smoke: url("fumaca"),
  hourglass: url("ampulheta"),
  /** Clockwise; mirror it for the other way. */
  direction: url("sentido"),
  table: url("mesa"),
  sign: url("placa"),
} as const;

/** The raccoon: ten poses in the same box (205x202), so changing the `src` never makes it jump. */
export const MASCOT_POSES = ["acena", "avisa", "susto", "pilha", "tapa", "escudo", "malabares", "corre", "campeao", "perdido"] as const;
export type MascotPose = (typeof MASCOT_POSES)[number];
export const mascotArt = (pose: MascotPose) => url(`guaxinim-${pose}`);

export const ALL_ART: readonly string[] = [
  ...["carta-coral", "carta-ambar", "carta-turquesa", "carta-violeta", "coringa", "coringa-4", "verso"].map(url),
  ...(["coral", "amber", "teal", "violet"] as const).map(gemArt),
  ...Object.values(ART),
  ...MASCOT_POSES.map(mascotArt),
];

/** Kept alive for the whole visit: the browser reuses them without asking the network again. */
const kept = new Map<string, HTMLImageElement>();

/** Loads everything when the game opens, so no card waits for the network later. */
export function usePreloadArt(): void {
  useEffect(() => {
    for (const src of ALL_ART) {
      if (kept.has(src)) continue;
      const image = new Image();
      // A failed one is dropped, and the next screen that mounts this asks again.
      image.onerror = () => kept.delete(src);
      image.src = src;
      kept.set(src, image);
    }
  }, []);
}

/** What the mascot does, and the word in the burst over it. */
export interface Mood {
  pose: MascotPose;
  word: string;
  good: boolean;
}

function moodOf(event: GameEvent): (Mood & { weight: number }) | null {
  switch (event.type) {
    case "denounced":
      return { pose: "susto", word: "Esqueceu!", good: false, weight: 7 };
    case "called":
      return { pose: "avisa", word: "Last!", good: true, weight: 6 };
    case "race":
      return { pose: "tapa", word: "Um 9!", good: false, weight: 5 };
    case "swapped":
      return { pose: "malabares", word: "Trocou!", good: true, weight: 4 };
    case "blocked":
      return { pose: "escudo", word: "Bloqueou!", good: true, weight: 3 };
    case "played":
      return event.cut ? { pose: "corre", word: "Cortou!", good: true, weight: 2 } : null;
    case "drew":
      return event.count > 1 ? { pose: "pilha", word: `+${event.count}`, good: false, weight: 1 } : null;
    default:
      return null;
  }
}

/** The most striking of the events that arrived together, or null when none deserves a pose. */
export function moodFor(events: readonly GameEvent[]): Mood | null {
  const [best] = events
    .map(moodOf)
    .filter((m) => m !== null)
    .sort((a, b) => b.weight - a.weight);
  return best ? { pose: best.pose, word: best.word, good: best.good } : null;
}
