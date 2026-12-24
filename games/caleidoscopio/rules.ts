/**
 * Caleidoscópio engine (pure, no network). Decisions on top of the written rules:
 *
 * - No setup phase: `startRound` opens round 1 (called by `onStart`); seat 0 starts.
 * - A turn takes ALL stones of one color from one pile or the center. A pile's other stones go to
 *   the center. The first pick from the center also takes the start marker (floor slot, first).
 * - A line accepts the color if it is empty or has the same color and room, and the wall row does
 *   not have that color yet. Overflow goes to the floor; floor items past the last slot go to the
 *   discard; with a full floor the marker does not enter but its taker still starts next round.
 * - The round ends when piles and center hold no stones (a lone marker in the center does not count).
 * - Tiling: rows top to bottom, a full line lays one stone on the wall (scored by adjacency) and
 *   the other stones go to the discard; the floor is scored and emptied (stones to the discard, the
 *   marker returns to the center). Scores never go below 0. Removed seats are frozen.
 * - The match ends right after the tiling of the round where some active wall has a full row
 *   (`endTriggered`), or after `MAX_ROUNDS`, or when no stone is left to deal. No extra round.
 *   The `last_round` event is not emitted.
 * - Leaving for good: the seat is removed (board frozen, turn skipped); with fewer than 2 active
 *   seats the match goes to `final` at once, without tiling the round in progress.
 * - End bonuses apply to active seats only; removed seats rank after them.
 */
import { drawStones, buildBag, shuffle } from "./bag";
import {
  FLOOR_SLOTS,
  MAX_ROUNDS,
  PILES_BY_SEATS,
  STONES_PER_PILE,
  TILING_MS,
  TILING_MS_PER_EXTRA_SEAT,
} from "./constants";
import { pickOptions, validateMove } from "./moves";
import { activeSeatIds, completeRows, floorPenalty, placementPoints, rankBoards } from "./scoring";
import {
  BOARD_SIZE,
  COLORS,
  wallCol,
  type Board,
  type Color,
  type FloorItem,
  type GameEvent,
  type Input,
  type Source,
  type State,
  type TilePlacement,
  type TilingLine,
} from "./types";

export { activeSeatIds } from "./scoring";

/** What the engine needs from the room. */
export interface Ctx {
  now: number;
  random: () => number;
  /** Is the player's phone connected? (bots count as connected) */
  connected(id: string): boolean;
  isHuman(id: string): boolean;
}

export type Result = { ok: true; events: GameEvent[] } | { ok: false; error: string };

const ok = (events: GameEvent[]): Result => ({ ok: true, events });
const fail = (error: string): Result => ({ ok: false, error });

export function emptyBoard(): Board {
  return {
    lines: Array.from({ length: BOARD_SIZE }, () => ({ color: null, count: 0 })),
    wall: Array.from({ length: BOARD_SIZE }, () => Array.from({ length: BOARD_SIZE }, () => false)),
    floor: [],
    score: 0,
  };
}

export function createInitialState(
  players: readonly { id: string }[],
  random: () => number,
): State {
  const seatIds = players.map((p) => p.id);
  return {
    phase: "playing",
    round: 0,
    turnNo: 0,
    seatIds,
    removedIds: [],
    bag: shuffle(buildBag(seatIds.length), random),
    discard: [],
    factories: [],
    center: [],
    markerInCenter: true,
    startPlayerId: seatIds[0] ?? "",
    markerHolderId: null,
    turnId: seatIds[0] ?? "",
    boards: Object.fromEntries(seatIds.map((id) => [id, emptyBoard()])),
    focus: null,
    endTriggered: false,
    lastTiling: null,
    endBonuses: [],
    winnerIds: [],
    autopilotIds: [],
    autopilotNoticeIds: [],
  };
}

export function tilingMs(seats: number): number {
  return TILING_MS + TILING_MS_PER_EXTRA_SEAT * Math.max(0, seats - 2);
}

/** Every stone anywhere (conservation checks). */
export function stoneTotals(state: State): Record<Color, number> {
  const total = Object.fromEntries(COLORS.map((c) => [c, 0])) as Record<Color, number>;
  const add = (c: Color) => {
    total[c] += 1;
  };
  state.bag.forEach(add);
  state.discard.forEach(add);
  state.factories.flat().forEach(add);
  state.center.forEach(add);
  for (const board of Object.values(state.boards)) {
    for (const line of board.lines) if (line.color) total[line.color] += line.count;
    board.wall.forEach((row, r) =>
      row.forEach((has, c) => {
        if (has) total[COLORS[(((c - r) % BOARD_SIZE) + BOARD_SIZE) % BOARD_SIZE] as Color] += 1;
      }),
    );
    for (const item of board.floor) if (item !== "marker") add(item);
  }
  return total;
}

/** Next active seat after `fromId` in seat order (itself if it is the only one). */
export function nextActive(state: State, fromId: string): string {
  const n = state.seatIds.length;
  const index = Math.max(0, state.seatIds.indexOf(fromId));
  for (let i = 1; i <= n; i++) {
    const id = state.seatIds[(index + i) % n] as string;
    if (!state.removedIds.includes(id)) return id;
  }
  return fromId;
}

function giveTurn(state: State, id: string, events: GameEvent[]): void {
  state.turnId = id;
  state.turnNo += 1;
  state.focus = null;
  events.push({ type: "turn", playerId: id });
}

/* ------------------------------------------------------------------ */
/* Rounds                                                              */
/* ------------------------------------------------------------------ */

/** Deals the piles of a new round and gives the first turn; ends the match if no stone is left. */
export function startRound(state: State, ctx: Pick<Ctx, "random">): GameEvent[] {
  const events: GameEvent[] = [];
  const active = activeSeatIds(state);
  if (state.round > 0) {
    const base = state.markerHolderId ?? state.startPlayerId;
    state.startPlayerId = state.removedIds.includes(base) ? nextActive(state, base) : base;
  } else {
    state.startPlayerId = active[0] ?? state.startPlayerId;
  }
  state.round += 1;
  state.phase = "playing";
  state.markerInCenter = true;
  state.markerHolderId = null;
  state.center = [];
  state.focus = null;
  const piles = PILES_BY_SEATS[Math.min(6, Math.max(2, active.length))] ?? 5;
  state.factories = Array.from({ length: piles }, () =>
    drawStones(state, STONES_PER_PILE, ctx.random),
  );
  if (state.factories.every((p) => p.length === 0)) {
    events.push(...finishMatch(state));
    return events;
  }
  events.push({ type: "round_start", round: state.round });
  giveTurn(state, state.startPlayerId, events);
  return events;
}

function pushFloor(state: State, board: Board, item: FloorItem): void {
  if (board.floor.length < FLOOR_SLOTS) board.floor.push(item);
  else if (item !== "marker") state.discard.push(item);
}

/** Lays full lines on the walls, scores, empties the floors and starts the pause. */
export function tileRound(state: State): GameEvent[] {
  const lines: TilingLine[] = [];
  for (const id of activeSeatIds(state)) {
    const board = state.boards[id] as Board;
    const scoreBefore = board.score;
    const placements: TilePlacement[] = [];
    let score = scoreBefore;
    for (let row = 0; row < BOARD_SIZE; row++) {
      const line = board.lines[row];
      if (!line || line.color === null || line.count < row + 1) continue;
      const col = wallCol(row, line.color);
      const points = placementPoints(board.wall, row, col);
      (board.wall[row] as boolean[])[col] = true;
      placements.push({ row, col, color: line.color, points });
      score += points;
      for (let i = 0; i < row; i++) state.discard.push(line.color);
      board.lines[row] = { color: null, count: 0 };
    }
    const penalty = floorPenalty(board.floor);
    for (const item of board.floor) if (item !== "marker") state.discard.push(item);
    board.floor = [];
    board.score = Math.max(0, score + penalty);
    lines.push({
      playerId: id,
      placements,
      floorPenalty: penalty,
      scoreBefore,
      scoreAfter: board.score,
    });
  }
  state.phase = "tiling";
  state.focus = null;
  state.lastTiling = { round: state.round, lines };
  state.endTriggered =
    state.round >= MAX_ROUNDS ||
    activeSeatIds(state).some((id) => completeRows((state.boards[id] as Board).wall) > 0);
  return [{ type: "tiling", round: state.round }];
}

/** After the tiling pause: the next round, or the end of the match. */
export function advanceFromTiling(state: State, ctx: Pick<Ctx, "random">): GameEvent[] {
  if (state.phase !== "tiling") return [];
  if (state.endTriggered || activeSeatIds(state).length < 2) return finishMatch(state);
  return startRound(state, ctx);
}

/** Applies the end bonuses, ranks the seats and closes the match. */
export function finishMatch(state: State): GameEvent[] {
  if (state.phase === "final") return [];
  const active = activeSeatIds(state);
  const ranked = rankBoards(active.map((id) => ({ playerId: id, board: state.boards[id] as Board })));
  for (const line of ranked) (state.boards[line.playerId] as Board).score = line.finalScore;
  const removed = state.seatIds
    .filter((id) => state.removedIds.includes(id))
    .map((id) => ({
      playerId: id,
      rows: 0,
      columns: 0,
      colors: 0,
      bonus: 0,
      finalScore: (state.boards[id] as Board).score,
      position: active.length + 1,
    }));
  state.phase = "final";
  state.focus = null;
  state.endBonuses = [...ranked, ...removed];
  state.winnerIds = ranked.filter((l) => l.position === 1).map((l) => l.playerId);
  return [{ type: "game_over", winnerIds: state.winnerIds }];
}

/** A seat left for good. */
export function removeSeat(state: State, playerId: string): GameEvent[] {
  if (!state.seatIds.includes(playerId) || state.removedIds.includes(playerId)) return [];
  state.removedIds.push(playerId);
  state.autopilotIds = state.autopilotIds.filter((id) => id !== playerId);
  state.autopilotNoticeIds = state.autopilotNoticeIds.filter((id) => id !== playerId);
  if (state.phase === "final") return [];
  if (activeSeatIds(state).length < 2) return finishMatch(state);
  const events: GameEvent[] = [];
  if (state.phase === "playing" && state.turnId === playerId) {
    giveTurn(state, nextActive(state, playerId), events);
  }
  return events;
}

/** Final points per participant (0 for those without a board). */
export function finalScores(state: State, ids: readonly string[]): Record<string, number> {
  // Half a point puts whoever won the tie-break ahead in the room ranking.
  const edge = (id: string) => (state.winnerIds.includes(id) ? 0.5 : 0);
  return Object.fromEntries(
    ids.map((id) => [id, Math.max(0, state.boards[id]?.score ?? 0) + edge(id)]),
  );
}

/* ------------------------------------------------------------------ */
/* Inputs                                                              */
/* ------------------------------------------------------------------ */

const isColor = (v: unknown): v is Color => typeof v === "string" && COLORS.includes(v as Color);

function parseSource(v: unknown): Source | null {
  if (v === "center") return "center";
  const max = Math.max(...Object.values(PILES_BY_SEATS));
  return typeof v === "number" && Number.isInteger(v) && v >= 0 && v < max ? v : null;
}

/** Validates an untrusted input; null rejects it. */
export function parseInput(raw: unknown): Input | null {
  if (typeof raw !== "object" || raw === null) return null;
  const input = raw as Record<string, unknown>;
  if (input.type === "take") {
    const source = parseSource(input.source);
    const target =
      input.target === "floor"
        ? "floor"
        : typeof input.target === "number" &&
            Number.isInteger(input.target) &&
            input.target >= 0 &&
            input.target < BOARD_SIZE
          ? input.target
          : null;
    if (source === null || target === null || !isColor(input.color)) return null;
    return { type: "take", source, color: input.color, target };
  }
  if (input.type === "focus") {
    const source = input.source === null ? null : parseSource(input.source);
    if (input.source !== null && source === null) return null;
    if (input.color !== null && !isColor(input.color)) return null;
    return { type: "focus", source, color: input.color };
  }
  return null;
}

function checkTurn(state: State, playerId: string): string | null {
  if (state.phase !== "playing") return "A rodada não está em andamento";
  if (!state.seatIds.includes(playerId)) return "Você não está nesta partida";
  if (state.removedIds.includes(playerId)) return "Você saiu da partida";
  if (state.turnId !== playerId) return "Não é a sua vez";
  return null;
}

export function applyInput(state: State, playerId: string, input: Input, _ctx: Ctx): Result {
  const notYourTurn = checkTurn(state, playerId);
  if (notYourTurn) return fail(notYourTurn);

  if (input.type === "focus") {
    if (input.source !== null) {
      const stones = input.source === "center" ? state.center : state.factories[input.source];
      if (!stones || stones.length === 0) return fail("Esse forno está vazio");
    }
    state.focus = { playerId, source: input.source, color: input.color };
    return ok([]);
  }

  const check = validateMove(state, playerId, input);
  if (!check.ok) return fail(check.error);
  const { option, preview } = check;
  const board = state.boards[playerId] as Board;
  const events: GameEvent[] = [];

  if (input.source === "center") {
    state.center = state.center.filter((c) => c !== input.color);
  } else {
    const pile = state.factories[input.source] as Color[];
    state.center.push(...pile.filter((c) => c !== input.color));
    state.factories[input.source] = [];
  }
  if (option.takesMarker) {
    state.markerInCenter = false;
    state.markerHolderId = playerId;
    pushFloor(state, board, "marker");
  }
  if (input.target === "floor") {
    for (let i = 0; i < option.count; i++) pushFloor(state, board, input.color);
  } else {
    const line = board.lines[input.target];
    if (line) {
      line.color = input.color;
      line.count += preview.placed;
    }
    for (let i = 0; i < preview.toFloor; i++) pushFloor(state, board, input.color);
  }
  state.focus = null;
  events.push({
    type: "took",
    playerId,
    move: { source: input.source, color: input.color, target: input.target },
    count: option.count,
    toFloor: input.target === "floor" ? option.count : preview.toFloor,
    tookMarker: option.takesMarker,
    completed: preview.completes,
  });

  if (state.factories.every((p) => p.length === 0) && state.center.length === 0) {
    events.push(...tileRound(state));
  } else {
    giveTurn(state, nextActive(state, playerId), events);
  }
  return ok(events);
}

/** True when the seat can still take something this round. */
export function hasOptions(state: State, playerId: string): boolean {
  return pickOptions(state, playerId).length > 0;
}
