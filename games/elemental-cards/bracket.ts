import { shuffle } from "./shuffle";

/** One fight of the bracket. */
export interface BracketMatch {
  /** Null until the fight before it ends (or forever, on the empty side of a bye). */
  a: string | null;
  b: string | null;
  /** `a` had no opponent and went straight through. */
  bye: boolean;
  winnerId: string | null;
  /** Rounds won by a and b; null while not fought (or on a walkover). */
  score: [number, number] | null;
}

/** Rounds of the bracket, first to last (the last one has only the final). */
export type Bracket = BracketMatch[][];

export interface MatchRef {
  round: number;
  index: number;
}

const emptyMatch = (): BracketMatch => ({ a: null, b: null, bye: false, winnerId: null, score: null });

/**
 * Draws the bracket. When the number of players is not a power of two, some go straight to the
 * second round, spread over the bracket (every first-round match has at least one player).
 */
export function drawBracket(playerIds: readonly string[], random: () => number): Bracket {
  const order = shuffle(playerIds, random);
  let size = 2;
  while (size < order.length) size *= 2;
  const bracket: Bracket = [];
  for (let n = size / 2; n >= 1; n /= 2) bracket.push(Array.from({ length: n }, emptyMatch));

  const first = bracket[0] ?? [];
  const spread = [...first.keys()].sort((x, y) => (x % 2) - (y % 2) || x - y);
  const byes = new Set(spread.slice(0, size - order.length));
  first.forEach((match, index) => {
    match.a = order.shift() ?? null;
    if (!byes.has(index)) {
      match.b = order.shift() ?? null;
      return;
    }
    match.bye = true;
    if (match.a) setWinner(bracket, { round: 0, index }, match.a, null);
  });
  return bracket;
}

export function matchAt(bracket: Bracket, ref: MatchRef): BracketMatch | undefined {
  return bracket[ref.round]?.[ref.index];
}

/** Closes a fight and moves its winner to the next round. */
export function setWinner(
  bracket: Bracket,
  ref: MatchRef,
  winnerId: string,
  score: [number, number] | null,
): void {
  const match = matchAt(bracket, ref);
  if (!match) return;
  match.winnerId = winnerId;
  match.score = score;
  const next = matchAt(bracket, { round: ref.round + 1, index: Math.floor(ref.index / 2) });
  if (next) next[ref.index % 2 === 0 ? "a" : "b"] = winnerId;
}

/** Next fight with both players known, round by round; null when the tournament is over. */
export function nextMatch(bracket: Bracket): MatchRef | null {
  for (const [round, matches] of bracket.entries()) {
    for (const [index, m] of matches.entries()) {
      if (m.winnerId === null && m.a !== null && m.b !== null) return { round, index };
    }
  }
  return null;
}

export function championOf(bracket: Bracket): string | null {
  return bracket.at(-1)?.[0]?.winnerId ?? null;
}

/** Round where the player lost; null while still in (or never in). */
export function lostInRound(bracket: Bracket, playerId: string): number | null {
  const round = bracket.findIndex((matches) =>
    matches.some(
      (m) => m.winnerId !== null && m.winnerId !== playerId && (m.a === playerId || m.b === playerId),
    ),
  );
  return round < 0 ? null : round;
}

/** The player's next fight, even if the opponent is not known yet. */
export function upcomingFor(bracket: Bracket, playerId: string): MatchRef | null {
  for (const [round, matches] of bracket.entries()) {
    const index = matches.findIndex(
      (m) => m.winnerId === null && (m.a === playerId || m.b === playerId),
    );
    if (index >= 0) return { round, index };
  }
  return null;
}

const STAGES = ["Final", "Semifinal", "Quartas de final", "Oitavas de final"];

export function stageName(round: number, totalRounds: number): string {
  return STAGES[totalRounds - 1 - round] ?? `Fase ${round + 1}`;
}
