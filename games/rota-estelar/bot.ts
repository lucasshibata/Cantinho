import { between, rollOnce, type BotPlan } from "@party-games/game-sdk";
import { LAST_ORBIT, ORBIT_SIZE, PLANET, PORTAL, isSafe, orbitSquare, type Position } from "./board";
import { BOT_MOVE_MAX_MS, BOT_MOVE_MIN_MS, BOT_NOISE, BOT_ROLL_MAX_MS, BOT_ROLL_MIN_MS } from "./constants";
import { isFieldSquare, moveOptions, playingSeats, seatOf } from "./rules";
import type { Input, MoveOption, State } from "./types";

/** Opponent ships up to 6 squares behind this place. */
function threats(state: State, id: string, position: Position, progress: number): number {
  const square = orbitSquare(position, progress);
  if (square === null || isSafe(position, progress)) return 0;
  return playingSeats(state)
    .filter((o) => o.playerId !== id)
    .flatMap((o) => o.ships.map((p) => ({ p, at: orbitSquare(o.position, p) })))
    .filter(({ p, at }) => {
      if (at === null) return false;
      const gap = (square - at + ORBIT_SIZE) % ORBIT_SIZE;
      return gap >= 1 && gap <= 6 && p + gap <= LAST_ORBIT;
    }).length;
}

export function scoreMove(state: State, id: string, move: MoveOption): number {
  const seat = seatOf(state, id);
  if (!seat) return 0;
  const { position } = seat;
  let score = move.from / 10;
  for (const c of move.captured) score += 30 + c.from / 2;
  if (move.from === PLANET) score += 25;
  if (move.to === PORTAL) score += 28;
  else if (move.to > LAST_ORBIT && move.from <= LAST_ORBIT) score += 18;
  else if (move.to > 0 && move.to <= LAST_ORBIT && isSafe(position, move.to)) score += 14;
  // What is at stake grows with the way already done.
  score += threats(state, id, position, move.from) * (6 + move.from / 4);
  score -= threats(state, id, position, move.to) * (6 + move.to / 4);
  if (state.options.field) {
    const after = seat.ships.map((p, i) => (i === move.ship ? move.to : p));
    const field = (ships: readonly number[], p: number) => {
      const square = orbitSquare(position, p);
      return square !== null && isFieldSquare(position, ships, square);
    };
    if (field(after, move.to)) score += 12;
    if (field(seat.ships, move.from)) score -= 8;
  }
  return score;
}

export function decideBot(state: State, id: string, random: () => number): BotPlan<Input> | null {
  if (state.turnId !== id) return null;
  const key = `${state.phase}:${state.stepSeq}`;
  const draw = (what: string) => rollOnce(state, `${key}:${what}`, random);
  if (state.phase === "roll") {
    return { key, delayMs: between(BOT_ROLL_MIN_MS, BOT_ROLL_MAX_MS, draw("t")), input: { type: "roll" } };
  }
  if (state.phase !== "choose") return null;
  const best = moveOptions(state, id, state.die ?? 0)
    .map((move) => ({ move, score: scoreMove(state, id, move) + draw(`m${move.ship}`) * BOT_NOISE }))
    .sort((a, b) => b.score - a.score)[0];
  if (!best) return null;
  return {
    key,
    delayMs: between(BOT_MOVE_MIN_MS, BOT_MOVE_MAX_MS, draw("t")),
    input: { type: "move", ship: best.move.ship },
  };
}
