import {
  DESTINATION,
  DOUBLE_MIN_PLAYERS,
  INNS,
  PATH,
  travelerInfo,
  type Ability,
} from "./config";
import type { Seat, State } from "./state";
import type { MoveOption } from "./types";

/** Read-only questions about the state, shared by the rules, the views and the bots. */

export const seatOf = (state: State, id: string | null): Seat | undefined =>
  state.seats.find((s) => s.playerId === id);

export const activeSeats = (state: State): Seat[] => state.seats.filter((s) => !s.removed);

export const usesDoubles = (state: State): boolean => state.startCount >= DOUBLE_MIN_PLAYERS;

/** Size of the traveler's ability of this kind; 0 when they don't have it. */
export function abilityAmount(seat: Seat, kind: Ability["kind"]): number {
  const ability = travelerInfo(seat.travelerId ?? "")?.ability;
  return ability?.kind === kind ? ability.amount : 0;
}

/** The rearmost plays; in the same space, who is behind (the highest slot). Null: all arrived. */
export function nextPlayer(state: State): string | null {
  const walking = activeSeats(state).filter((s) => s.position < DESTINATION);
  walking.sort((a, b) => a.position - b.position || b.slot - a.slot);
  return walking[0]?.playerId ?? null;
}

const occupants = (state: State, position: number, except: string) =>
  activeSeats(state).filter((s) => s.position === position && s.playerId !== except);

/** Behind whoever is already there. */
export function arrivalSlot(state: State, position: number, playerId: string): number {
  return occupants(state, position, playerId).reduce((slot, s) => Math.max(slot, s.slot + 1), 0);
}

function blockedBy(state: State, seat: Seat, position: number): MoveOption["blocked"] {
  const space = PATH[position];
  if (!space || space.kind === "inn") return null;
  const capacity = space.double && usesDoubles(state) ? 2 : 1;
  if (occupants(state, position, seat.playerId).length >= capacity) return "full";
  if (seat.coins > 0) return null;
  if (space.kind === "temple") return "no_coins";
  return space.kind === "market" && abilityAmount(seat, "market_coins") === 0 ? "no_coins" : null;
}

/** Every space ahead up to and including the next inn. */
export function moveOptions(state: State, playerId: string): MoveOption[] {
  const seat = seatOf(state, playerId);
  const inn = seat && INNS.find((i) => i > seat.position);
  if (!seat || inn === undefined) return [];
  return Array.from({ length: inn - seat.position }, (_, i) => {
    const position = seat.position + 1 + i;
    return {
      position,
      kind: PATH[position]?.kind ?? "inn",
      slot: arrivalSlot(state, position, playerId),
      blocked: blockedBy(state, seat, position),
    };
  });
}
