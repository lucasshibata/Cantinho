import { seededRandom } from "@party-games/game-sdk/testing";
import { createInitialState, emptyBoard, stoneTotals, type Ctx } from "./rules";
import { type Board, type Color, type State } from "./types";

export function makeCtx(overrides: Partial<Ctx> = {}): Ctx {
  return {
    now: 0,
    random: seededRandom(3),
    connected: () => true,
    isHuman: () => true,
    ...overrides,
  };
}

/** A board with the given wall cells filled (`[row, col]` pairs). */
export function boardWith(cells: readonly (readonly [number, number])[] = []): Board {
  const board = emptyBoard();
  for (const [r, c] of cells) (board.wall[r] as boolean[])[c] = true;
  return board;
}

/**
 * A round in progress with hand-picked piles: empty bag and discard, `factories` as given,
 * the first seat on turn. The rest of the state is the usual initial state.
 */
export function playingState(
  seats: string[],
  factories: Color[][],
  center: Color[] = [],
  markerInCenter = true,
): State {
  const s = createInitialState(seats.map((id) => ({ id })), seededRandom(1));
  s.bag = [];
  s.discard = [];
  s.round = 1;
  s.phase = "playing";
  s.factories = factories;
  s.center = center;
  s.markerInCenter = markerInCenter;
  s.startPlayerId = seats[0] as string;
  s.turnId = seats[0] as string;
  return s;
}

/** Total number of stones anywhere (must stay constant during a match). */
export function stonesOf(state: State): number {
  return Object.values(stoneTotals(state)).reduce((a, b) => a + b, 0);
}
