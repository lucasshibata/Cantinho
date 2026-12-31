import { FIXED_MANILHAS, MANILHA_SUITS } from "./constants";
import type { Card, LogEntry, Rank, Variant } from "./types";

/** Seats on an ellipse, in table order (clockwise), seat 0 at the bottom. Offset from the center. */
export function seatOffset(
  index: number,
  count: number,
  rx: number,
  ry: number,
): { x: number; y: number } {
  const angle = Math.PI / 2 + (index * 2 * Math.PI) / Math.max(1, count);
  return { x: rx * Math.cos(angle), y: ry * Math.sin(angle) };
}

/** 1 (weakest) to 4 (zap), or null: only decides how the card looks. */
export function manilhaOf(card: Card, variant: Variant, manilhaRank: Rank | null): number | null {
  if (variant === "mineiro") {
    const index = FIXED_MANILHAS.indexOf(card.id);
    return index < 0 ? null : index + 1;
  }
  return card.rank === manilhaRank ? MANILHA_SUITS.indexOf(card.suit) + 1 : null;
}

/** Entries that arrived after `since`, oldest first. */
export function freshEntries(log: readonly LogEntry[], since: number): LogEntry[] {
  return log.filter((entry) => entry.seq > since);
}
