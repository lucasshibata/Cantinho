/** Caleidoscópio bot brain: pure functions; tuning constants on top. */
import { between, rollOnce, type BotPlan } from "@party-games/game-sdk";
import { BOT_MAX_MS, BOT_MIN_MS } from "./constants";
import { pickOptions } from "./moves";
import {
  BOARD_SIZE,
  wallCol,
  wallColor,
  type Board,
  type Input,
  type Move,
  type PickOption,
  type State,
  type TargetPreview,
} from "./types";

/** Completing a line: wall points are multiplied by this, plus a flat bonus. */
const COMPLETE_WEIGHT = 2;
const COMPLETE_FLAT = 2;
/** Progress of a line not completed (0..1) times this. */
const PROGRESS_WEIGHT = 3;
/** Wall neighbors, filled column cells and filled color cells the stone would join, times this. */
const SHAPE_WEIGHT = 0.5;
/** Floor penalty and wasted stones. */
const PENALTY_WEIGHT = 1.5;
const WASTE_WEIGHT = 0.5;
/** Extra reluctance to take the marker. */
const MARKER_WEIGHT = 0.6;
/** Early in the match lower lines (bigger) are preferred. */
const EARLY_ROUNDS = 2;
const LOW_ROW_WEIGHT = 0.15;
/** Leaving little for the others: a small bonus per stone taken. */
const STONE_WEIGHT = 0.1;
/** Random spread so equal moves do not always look the same. */
const JITTER = 0.3;

/** Tiny seeded PRNG so a bot's whole decision depends on one number drawn per situation. */
function seeded(seed: number): () => number {
  let a = Math.floor(seed * 4294967296) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shapeValue(board: Board, row: number, col: number): number {
  const wall = board.wall;
  const has = (r: number, c: number) => wall[r]?.[c] === true;
  let neighbors = 0;
  for (const [dr, dc] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) {
    if (has(row + dr, col + dc)) neighbors++;
  }
  let column = 0;
  let color = 0;
  for (let i = 0; i < BOARD_SIZE; i++) {
    if (has(i, col)) column++;
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (wallColor(i, c) === wallColor(row, col) && has(i, c)) color++;
    }
  }
  // Near-complete columns and colors are worth more (quadratic).
  return neighbors + (column * column) / 4 + (color * color) / 4;
}

function valueOf(state: State, board: Board, option: PickOption, t: TargetPreview): number {
  let value = option.count * STONE_WEIGHT;
  value += t.floorPenalty * PENALTY_WEIGHT - t.toFloor * WASTE_WEIGHT;
  if (option.takesMarker) value -= MARKER_WEIGHT;
  if (t.target === "floor") return value - option.count * WASTE_WEIGHT;
  const line = board.lines[t.target];
  const capacity = t.target + 1;
  if (t.completes) {
    value += (t.wallPoints ?? 0) * COMPLETE_WEIGHT + COMPLETE_FLAT;
  } else {
    value += (((line?.count ?? 0) + t.placed) / capacity) * PROGRESS_WEIGHT;
  }
  value += shapeValue(board, t.target, wallCol(t.target, option.color)) * SHAPE_WEIGHT;
  if (state.round <= EARLY_ROUNDS) value += t.target * LOW_ROW_WEIGHT;
  return value;
}

/** Best legal move for the seat, or null when there is nothing to take. */
export function chooseBotMove(state: State, playerId: string, random: () => number): Move | null {
  const board = state.boards[playerId];
  if (!board) return null;
  let best: { move: Move; value: number } | null = null;
  for (const option of pickOptions(state, playerId)) {
    for (const t of option.targets) {
      if (!t.valid) continue;
      const value = valueOf(state, board, option, t) + random() * JITTER;
      if (!best || value > best.value) {
        best = { move: { source: option.source, color: option.color, target: t.target }, value };
      }
    }
  }
  return best?.move ?? null;
}

/** What the bot does now (null when it is not its turn). Stable while the turn stays the same. */
export function decideBot(
  state: State,
  botId: string,
  random: () => number,
): BotPlan<Input> | null {
  if (state.phase !== "playing" || state.turnId !== botId || state.removedIds.includes(botId)) {
    return null;
  }
  const key = `${state.round}:${state.turnNo}`;
  const move = chooseBotMove(state, botId, seeded(rollOnce(state, `${key}:move`, random)));
  if (!move) return null;
  return {
    key,
    input: { type: "take", ...move },
    delayMs: between(BOT_MIN_MS, BOT_MAX_MS, rollOnce(state, `${key}:time`, random)),
  };
}
