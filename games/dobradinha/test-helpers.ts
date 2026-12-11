import { seededRandom } from "@party-games/game-sdk/testing";
import type { Ctx } from "./rules";
import { createInitialState } from "./rules";
import type { Card, State } from "./types";

export function card(id: string): Card {
  const [head] = id.split("-");
  const h = head as string;
  if (h === "wild") return { id, kind: "wild", value: 0 };
  if (h === "skip") return { id, kind: "skip", value: 0 };
  if (h === "reverse") return { id, kind: "reverse", value: 0 };
  return { id, kind: "number", value: Number(h.slice(1)) };
}

export function cards(...ids: string[]): Card[] {
  return ids.map(card);
}

export function makeCtx(overrides: Partial<Ctx> = {}): Ctx {
  return {
    now: 0,
    random: seededRandom(3),
    connected: () => true,
    isHuman: () => true,
    configurerId: "a",
    ...overrides,
  };
}

/** A round in progress with hand-picked cards (the draw pile holds only the given cards). */
export function playingState(
  seats: string[],
  hands: Record<string, Card[]>,
  draw: Card[] = [],
  turnId?: string,
): State {
  const s = createInitialState(seats.map((id) => ({ id })), seededRandom(1));
  s.phase = "playing";
  s.round = 1;
  s.totalRounds = 3;
  s.drawPile = draw;
  for (const id of seats) s.hands[id] = hands[id] ?? [];
  s.turnId = turnId ?? (seats[0] as string);
  return s;
}
