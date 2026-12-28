import { LAST_ORBIT, PLANET, PORTAL, isSafe, orbitSquare, positionsFor, type Position } from "./board";
import {
  ACTION_MS,
  DRY_ROLLS,
  FINAL_MS,
  MAX_MISSED_TURNS,
  MAX_SIXES,
  QUICK_SHIPS,
  RETURN_MS,
  REVEAL_MS,
  SHIPS,
  SHOW_MS,
  STEP_MS,
  STUCK_MS,
  THIRD_SIX_MS,
} from "./constants";
import {
  OPTION_KEYS,
  type Captured,
  type Input,
  type MatchOptions,
  type MoveOption,
  type Outcome,
  type Phase,
  type Seat,
  type State,
} from "./types";

/*
 * Pure engine of Rota Estelar. Decided by the user where the rules document was silent:
 * - ships that would do exactly the same (all in the planet, or on the same square) are not a
 *   choice: one of them moves by itself;
 * - who already finished keeps the place after leaving the room; who is removed gets no points;
 * - without humans left in the match, it ends;
 * - silent help: who has no ship in play gets a 6 after `DRY_ROLLS` rolls without one.
 */

export interface Ctx {
  now: number;
  random: () => number;
  /** Who sets the options. */
  configurerId: string | null;
}

export type Result = { ok: true } | { ok: false; error: string };
const OK: Result = { ok: true };
const refuse = (error: string): Result => ({ ok: false, error });

export function createInitialState(playerIds: readonly string[]): State {
  const positions = positionsFor(playerIds.length);
  return {
    phase: "setup",
    options: { quick: false, field: false, fullRanking: false },
    seats: playerIds.map((playerId, i) => ({
      playerId,
      position: positions[i] ?? 0,
      ships: Array.from({ length: SHIPS }, () => PLANET),
      removed: false,
      missed: 0,
      dry: 0,
    })),
    finishedIds: [],
    turnId: playerIds[0] ?? "",
    stepSeq: 0,
    endsAt: 0,
    die: null,
    rollSeq: 0,
    sixes: 0,
    timedOut: false,
    outcome: null,
  };
}

/* ---------------------------------------------------------------- queries */

export const seatOf = (state: State, id: string): Seat | undefined =>
  state.seats.find((s) => s.playerId === id);

/** Still flying: not removed and not finished. */
export function playingSeats(state: State): Seat[] {
  return state.seats.filter((s) => !s.removed && !state.finishedIds.includes(s.playerId));
}

/** 2 or more ships of one color on this plain square of the orbit. */
export function isFieldSquare(position: Position, ships: readonly number[], square: number): boolean {
  const here = ships.filter((p) => orbitSquare(position, p) === square);
  return here.length >= 2 && here.every((p) => !isSafe(position, p));
}

function blocked(state: State, seat: Seat, progress: number): boolean {
  const square = orbitSquare(seat.position, progress);
  if (!state.options.field || square === null) return false;
  return state.seats.some((o) => o !== seat && !o.removed && isFieldSquare(o.position, o.ships, square));
}

/** Where a ship ends with this number, or null when it cannot move. */
export function destination(state: State, seat: Seat, ship: number, die: number): number | null {
  const from = seat.ships[ship];
  if (from === undefined || from >= PORTAL) return null;
  if (from === PLANET) return die === 6 ? 0 : null;
  const to = from + die;
  if (to > PORTAL) return null;
  for (let p = from + 1; p <= Math.min(to, LAST_ORBIT); p++) if (blocked(state, seat, p)) return null;
  return to;
}

function capturesAt(state: State, seat: Seat, progress: number): Captured[] {
  if (isSafe(seat.position, progress)) return [];
  const square = orbitSquare(seat.position, progress);
  return state.seats
    .filter((o) => o !== seat && !o.removed)
    .flatMap((o) =>
      o.ships.flatMap((from, ship) =>
        orbitSquare(o.position, from) === square ? [{ playerId: o.playerId, ship, from }] : [],
      ),
    );
}

/** Different moves with this number: ships in the same place count as one. */
export function moveOptions(state: State, id: string, die: number): MoveOption[] {
  const seat = seatOf(state, id);
  if (!seat) return [];
  const seen = new Set<number>();
  return seat.ships.flatMap((from, ship) => {
    const to = destination(state, seat, ship, die);
    if (to === null || seen.has(from)) return [];
    seen.add(from);
    return [{ ship, from, to, captured: capturesAt(state, seat, to) }];
  });
}

/* ------------------------------------------------------------- transitions */

function enter(state: State, phase: Phase, ms: number, ctx: Ctx): void {
  state.phase = phase;
  state.stepSeq++;
  state.endsAt = ctx.now + ms;
}

function startTurn(state: State, id: string, ctx: Ctx): void {
  state.turnId = id;
  state.sixes = 0;
  state.timedOut = false;
  enter(state, "roll", ACTION_MS, ctx);
}

/** Every ship where the match begins (the TV already shows it while the VIP chooses). */
function lineUp(state: State): void {
  const { quick } = state.options;
  for (const seat of state.seats) {
    seat.ships = Array.from({ length: quick ? QUICK_SHIPS : SHIPS }, (_, i) => (quick && i === 0 ? 0 : PLANET));
  }
}

export function startMatch(state: State, ctx: Ctx): void {
  lineUp(state);
  const playing = playingSeats(state);
  const first = playing[Math.floor(ctx.random() * playing.length)];
  if (first) startTurn(state, first.playerId, ctx);
}

function isOver(state: State): boolean {
  if (playingSeats(state).length <= 1) return true;
  return !state.options.fullRanking && state.finishedIds.length > 0;
}

function finish(state: State, ctx: Ctx): void {
  enter(state, "final", FINAL_MS, ctx);
}

/** Next player clockwise who is still flying. */
function passTurn(state: State, ctx: Ctx): void {
  if (isOver(state)) return finish(state, ctx);
  const from = state.seats.findIndex((s) => s.playerId === state.turnId);
  const playing = playingSeats(state);
  for (let i = 1; i <= state.seats.length; i++) {
    const seat = state.seats[(from + i) % state.seats.length];
    if (seat && playing.includes(seat)) return startTurn(state, seat.playerId, ctx);
  }
}

function roll(state: State, ctx: Ctx): void {
  const seat = seatOf(state, state.turnId);
  const grounded = seat?.ships.every((p) => p === PLANET || p === PORTAL) ?? false;
  const drawn = 1 + Math.floor(ctx.random() * 6);
  state.die = seat && grounded && seat.dry >= DRY_ROLLS ? 6 : drawn;
  if (seat) seat.dry = grounded && state.die !== 6 ? seat.dry + 1 : 0;
  state.rollSeq++;
  state.sixes = state.die === 6 ? state.sixes + 1 : 0;
  enter(state, "reveal", REVEAL_MS, ctx);
}

function show(state: State, ms: number, outcome: Omit<Outcome, "seq" | "playerId" | "die">, ctx: Ctx): void {
  state.outcome = {
    ...outcome,
    seq: (state.outcome?.seq ?? 0) + 1,
    playerId: state.turnId,
    die: state.die ?? 0,
  };
  enter(state, "show", ms, ctx);
}

function applyMove(state: State, seat: Seat, move: MoveOption, ctx: Ctx): void {
  seat.ships[move.ship] = move.to;
  for (const c of move.captured) {
    const victim = seatOf(state, c.playerId);
    if (victim) victim.ships[c.ship] = PLANET;
  }
  const finished = seat.ships.every((p) => p === PORTAL);
  if (finished) state.finishedIds.push(seat.playerId);
  const extra = !finished && (state.die === 6 || move.captured.length > 0 || move.to === PORTAL);
  const walk = (move.from === PLANET ? 1 : move.to - move.from) * STEP_MS;
  const back = move.captured.length > 0 ? RETURN_MS : 0;
  show(state, walk + back + SHOW_MS, { kind: "move", move, extra, finished }, ctx);
}

/** The die landed: void, stuck, automatic move or a choice. */
function resolveRoll(state: State, ctx: Ctx): void {
  const seat = seatOf(state, state.turnId);
  if (!seat || state.die === null) return;
  const nothing = { move: null, finished: false };
  if (state.sixes >= MAX_SIXES) return show(state, THIRD_SIX_MS, { ...nothing, kind: "third_six", extra: false }, ctx);
  const [only, ...others] = moveOptions(state, seat.playerId, state.die);
  if (!only) return show(state, STUCK_MS, { ...nothing, kind: "stuck", extra: state.die === 6 }, ctx);
  if (others.length === 0) return applyMove(state, seat, only, ctx);
  enter(state, "choose", ACTION_MS, ctx);
}

/** The outcome was shown: roll again, or the turn is over. */
function afterShow(state: State, ctx: Ctx): void {
  if (state.outcome?.extra) return enter(state, "roll", ACTION_MS, ctx);
  const seat = seatOf(state, state.turnId);
  if (seat) {
    seat.missed = state.timedOut ? seat.missed + 1 : 0;
    if (seat.missed >= MAX_MISSED_TURNS && playingSeats(state).includes(seat)) seat.removed = true;
  }
  passTurn(state, ctx);
}

/** The time of the current step is over. `final` is up to the server. */
export function advance(state: State, ctx: Ctx): void {
  switch (state.phase) {
    case "roll":
      state.timedOut = true;
      return roll(state, ctx);
    case "reveal":
      return resolveRoll(state, ctx);
    case "choose": {
      state.timedOut = true;
      const seat = seatOf(state, state.turnId);
      const options = moveOptions(state, state.turnId, state.die ?? 0);
      const best = options.reduce<MoveOption | null>((a, b) => (!a || b.from > a.from ? b : a), null);
      if (seat && best) applyMove(state, seat, best, ctx);
      return;
    }
    case "show":
      return afterShow(state, ctx);
    default:
  }
}

/** Left the room for good. Who already finished keeps the place. */
export function removePlayer(state: State, id: string, ctx: Ctx): void {
  const seat = playingSeats(state).find((s) => s.playerId === id);
  if (!seat || state.phase === "final") return;
  seat.removed = true;
  if (state.phase === "setup") {
    if (isOver(state)) finish(state, ctx);
    return;
  }
  if (isOver(state)) finish(state, ctx);
  else if (state.turnId === id) passTurn(state, ctx);
}

/* ------------------------------------------------------------------ inputs */

export function parseInput(raw: unknown): Input | null {
  if (typeof raw !== "object" || raw === null) return null;
  const input = raw as Record<string, unknown>;
  switch (input.type) {
    case "start":
    case "roll":
      return { type: input.type };
    case "move":
      return Number.isInteger(input.ship) && Number(input.ship) >= 0 && Number(input.ship) < SHIPS
        ? { type: "move", ship: Number(input.ship) }
        : null;
    case "set_options": {
      if (typeof input.options !== "object" || input.options === null) return null;
      const given = input.options as Record<string, unknown>;
      const options: Partial<MatchOptions> = {};
      for (const key of OPTION_KEYS) {
        const value = given[key];
        if (value === undefined) continue;
        if (typeof value !== "boolean") return null;
        options[key] = value;
      }
      return { type: "set_options", options };
    }
    default:
      return null;
  }
}

export function applyInput(state: State, id: string, input: Input, ctx: Ctx): Result {
  if (input.type === "set_options" || input.type === "start") {
    if (state.phase !== "setup") return refuse("A partida já começou.");
    if (ctx.configurerId !== id) return refuse("Só o VIP escolhe as regras.");
    if (input.type === "start") startMatch(state, ctx);
    else {
      state.options = { ...state.options, ...input.options };
      lineUp(state);
    }
    return OK;
  }
  if (state.turnId !== id || state.phase === "setup" || state.phase === "final") return refuse("Não é a sua vez.");
  if (input.type === "roll") {
    if (state.phase !== "roll") return refuse("O dado já foi lançado.");
    roll(state, ctx);
    return OK;
  }
  if (state.phase !== "choose") return refuse("Agora não dá para mover.");
  const seat = seatOf(state, id);
  const from = seat?.ships[input.ship];
  const move = moveOptions(state, id, state.die ?? 0).find((m) => m.from === from);
  if (!seat || !move) return refuse("Essa nave não pode se mover com esse número.");
  applyMove(state, seat, { ...move, ship: input.ship }, ctx);
  return OK;
}
