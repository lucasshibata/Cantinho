import { COLORS, type Color } from "./types";
import { BIG_TABLE_FROM, STONES_PER_COLOR, STONES_PER_COLOR_BIG_TABLE } from "./constants";

/** Every stone of the match (not shuffled): bigger bag from `BIG_TABLE_FROM` seats. */
export function buildBag(seats: number): Color[] {
  const perColor = seats >= BIG_TABLE_FROM ? STONES_PER_COLOR_BIG_TABLE : STONES_PER_COLOR;
  return COLORS.flatMap((color) => Array.from({ length: perColor }, () => color));
}

/** Fisher-Yates on a copy. */
export function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const a = out[i] as T;
    out[i] = out[j] as T;
    out[j] = a;
  }
  return out;
}

/**
 * Takes up to `n` stones from the bag. When the bag runs out the discard is shuffled and becomes
 * the bag; if both are empty fewer than `n` stones come back.
 */
export function drawStones(
  state: { bag: Color[]; discard: Color[] },
  n: number,
  random: () => number,
): Color[] {
  const drawn: Color[] = [];
  while (drawn.length < n) {
    if (state.bag.length === 0) {
      if (state.discard.length === 0) break;
      state.bag = shuffle(state.discard, random);
      state.discard = [];
    }
    drawn.push(state.bag.pop() as Color);
  }
  return drawn;
}
