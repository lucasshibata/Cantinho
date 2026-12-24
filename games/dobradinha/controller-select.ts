import type { PlayOption } from "./types";

/** Option whose cards are exactly the selection (order-free). */
export function matchingOption(options: PlayOption[], selected: string[]): PlayOption | null {
  if (selected.length === 0) return null;
  return (
    options.find(
      (o) => o.cardIds.length === selected.length && selected.every((id) => o.cardIds.includes(id)),
    ) ?? null
  );
}

/** Some valid play uses all these cards (maybe with one more). */
function fits(options: PlayOption[], ids: string[]): boolean {
  return options.some((o) => ids.every((id) => o.cardIds.includes(id)));
}

/**
 * Selection after tapping a card. A tapped card always ends up selected (or unselected, if it was):
 * it joins the current one when they make a play, takes the place of the oldest of a full pair, or
 * starts a new selection.
 */
export function nextSelection(options: PlayOption[], selected: string[], id: string): string[] {
  if (selected.includes(id)) return selected.filter((x) => x !== id);
  if (selected.length > 0 && fits(options, [...selected, id])) return [...selected, id];
  const last = selected[selected.length - 1];
  if (selected.length > 1 && last && fits(options, [last, id])) return [last, id];
  return [id];
}

/** True when the card is in no valid play, or does not go with the cards already selected. */
export function isDimmed(options: PlayOption[], selected: string[], id: string): boolean {
  if (selected.includes(id)) return false;
  if (selected.length === 0) return !fits(options, [id]);
  return nextSelection(options, selected, id).length < 2;
}

/** Card of the fan under `x`: each card covers the right side of the one before it. */
export function cardIndexAt(lefts: number[], x: number): number {
  let index = 0;
  lefts.forEach((left, i) => {
    if (left <= x) index = i;
  });
  return index;
}
