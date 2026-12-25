/** Numbers of the fame columns (`fame-columns.tsx`). */
import { WIN_FAME } from "./constants";

/** From this share of the goal on, the column turns golden. */
const NEAR_SHARE = 0.75;

/** How full the column is, 0 to 1 (fame can pass the goal in the last roll). */
export function fameFill(fame: number): number {
  return Math.min(1, Math.max(0, fame / WIN_FAME));
}

export function isNearWin(fame: number): boolean {
  return fameFill(fame) >= NEAR_SHARE;
}
