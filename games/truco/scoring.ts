import { strength } from "./deck";
import type { Card, State, TableCard, Team, Variant } from "./types";

export function teamOf(state: Pick<State, "seats">, playerId: string): Team | null {
  const index = state.seats.findIndex((s) => s.playerId === playerId);
  return index < 0 ? null : ((index % 2) as Team);
}

export const otherTeam = (team: Team): Team => (team === 0 ? 1 : 0);

/** The player sitting after `playerId` (always an opponent). */
export function seatAfter(state: Pick<State, "seats">, playerId: string): string {
  const index = state.seats.findIndex((s) => s.playerId === playerId);
  return state.seats[(index + 1) % state.seats.length]?.playerId ?? playerId;
}

/** A face down card (null) has no strength: any open card beats it. */
export function tableStrength(card: Card | null, variant: Variant, vira: Card | null): number {
  return card ? strength(card, variant, vira) : -1;
}

/** The strongest cards on the table (empty when there is no open card). */
export function topCards(
  cards: readonly TableCard[],
  variant: Variant,
  vira: Card | null,
): TableCard[] {
  const values = cards.map((c) => tableStrength(c.card, variant, vira));
  const max = Math.max(-1, ...values);
  return max < 0 ? [] : cards.filter((_, i) => values[i] === max);
}

export interface TrickOutcome {
  /** Null on a tie. */
  winnerTeam: Team | null;
  winnerId: string | null;
  /** Who opens the next trick. */
  nextId: string;
}

export function trickOutcome(state: State, cards: readonly TableCard[]): TrickOutcome {
  const top = topCards(cards, state.options.variant, state.vira);
  const first = top[0];
  // Every card face down: a tie, and the same player opens again.
  if (!first)
    return { winnerTeam: null, winnerId: null, nextId: cards[0]?.playerId ?? state.turnId };
  const team = teamOf(state, first.playerId);
  if (top.every((c) => teamOf(state, c.playerId) === team)) {
    return { winnerTeam: team, winnerId: first.playerId, nextId: first.playerId };
  }
  // Tie between the teams: whoever tied (the last one to play the top card) opens.
  return { winnerTeam: null, winnerId: null, nextId: (top[top.length - 1] as TableCard).playerId };
}

/**
 * Best of three over the finished tricks (winner team, null = tie).
 * Returns the team, "nobody" (three ties) or null while undecided.
 */
export function handWinner(results: readonly (Team | null)[]): Team | "nobody" | null {
  const [first, second, third] = results;
  if (first === undefined || second === undefined) return null;
  if (first === null && second !== null) return second;
  if (first !== null && (second === null || second === first)) return first;
  if (third === undefined) return null;
  // Here: first and second tied, or one trick for each team.
  if (third !== null) return third;
  return first ?? "nobody";
}

/** Room ranking: matches won first, then the tentos of the last match. */
export function roomScores(state: State): Record<string, number> {
  return Object.fromEntries(
    state.seats.map((seat, index) => [
      seat.playerId,
      1 + (state.wins[seat.playerId] ?? 0) * 100 + state.points[(index % 2) as Team],
    ]),
  );
}
