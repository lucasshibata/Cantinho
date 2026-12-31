import { MAX_SEATS } from "./constants";
import type { Seat, State } from "./state";

/** Clockwise distance from `from` to `seat`: 1 to MAX_SEATS (the seat itself is last). */
export const distance = (from: number, seat: number): number =>
  ((seat - from - 1 + MAX_SEATS) % MAX_SEATS) + 1;

/** The given seats, clockwise, starting just after `from`. */
export function clockwise<T extends { seat: number }>(seats: readonly T[], from: number): T[] {
  return [...seats].sort((a, b) => distance(from, a.seat) - distance(from, b.seat));
}

/** Who can be dealt into the next hand. */
export function isEligible(state: State, seat: Seat): boolean {
  if (seat.stack <= 0) return false;
  if (state.config.mode === "tournament") return true;
  return !seat.sittingOut && !seat.away;
}

export interface Positions {
  button: number;
  /** Position of the small blind; `smallDead` when nobody dealt in sits there. */
  small: number;
  smallDead: boolean;
  big: number;
}

function firstPositions(seats: readonly Seat[], random: () => number): Positions {
  const button = (seats[Math.floor(random() * seats.length)] as Seat).seat;
  const after = clockwise(seats, button).map((s) => s.seat);
  const [next = button, second = button] = after;
  if (seats.length === 2) return { button, small: button, smallDead: false, big: next };
  return { button, small: next, smallDead: false, big: second };
}

/** The last eligible seat before `position`, leaving out the big blind. */
function seatBefore(eligible: readonly Seat[], position: number, big: number): number {
  const candidates = eligible.filter((s) => s.seat !== position && s.seat !== big);
  return (clockwise(candidates, position).at(-1) as Seat).seat;
}

/**
 * Dead button rule. `eligible` are the seats dealt into the new hand; the previous positions
 * come from the state.
 */
export function nextPositions(
  state: State,
  eligible: readonly Seat[],
  random: () => number,
): Positions {
  const { bigBlindSeat: previousBig, smallBlindSeat: previousSmall } = state;
  if (previousBig === null || previousSmall === null) return firstPositions(eligible, random);
  const big = (clockwise(eligible, previousBig)[0] as Seat).seat;
  if (eligible.length === 2) {
    const other = (eligible.find((s) => s.seat !== big) as Seat).seat;
    return { button: other, small: other, smallDead: false, big };
  }
  const smallDead = !eligible.some((s) => s.seat === previousBig);
  let button = previousSmall;
  // Leaving heads-up the old button may land on or past the new blinds: move it just before them.
  const passed = distance(previousBig, button) <= distance(previousBig, big);
  if (button === big || passed) button = seatBefore(eligible, previousBig, big);
  return { button, small: previousBig, smallDead, big };
}

/** Marks who owes blinds because the blinds passed over them while they were out (cash). */
export function markMissedBlinds(
  state: State,
  eligible: readonly Seat[],
  positions: Positions,
): void {
  const previous = state.bigBlindSeat;
  if (state.config.mode !== "cash" || previous === null) return;
  for (const seat of state.seats) {
    if (eligible.includes(seat)) continue;
    if (distance(previous, seat.seat) < distance(previous, positions.big)) seat.owesBig = true;
    if (seat.seat === previous && eligible.length > 2) seat.owesSmall = true;
  }
}
