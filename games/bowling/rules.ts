import type { GamePlayer } from "@party-games/game-sdk";
import type { Input, PlayerState, ResultKind, State, ThrowParams } from "./types";

/** All tunable numbers live here. */
export const FRAMES = 10;
export const READY_MS = 5_000;
/** A player who does nothing for this long throws automatically (keeps the game moving). */
export const TURN_MS = 30_000;
export const RESULT_MS = 2_600;
export const FINAL_MS = 10_000;
/** Time the pins need to settle after the ball arrives. */
export const SETTLE_MS = 1_100;

/** Lane half-width is 1 (x from -1 to 1); the ball can be placed up to this far from center. */
export const AIM_LIMIT = 0.85;
/** Sideways drift of the ball at the pins when `spin` is ±1. */
export const HOOK = 0.9;
/** The ball falls in the gutter when its center goes past this. */
export const GUTTER_X = 1;
export const BALL_RADIUS = 0.2;
export const PIN_RADIUS = 0.11;
/** Distance between neighbouring pins (real alley: 12 in on a 41.5 in wide lane). */
export const PIN_SPACING = 0.58;
const DIRECT_REACH = BALL_RADIUS + PIN_RADIUS;
const NEAR_REACH = PIN_SPACING * 1.2;
const FAR_REACH = PIN_SPACING * 2.1;
/** Chance that a fallen pin topples a neighbour: base + power bonus, weaker each generation. */
const CHAIN_BASE = 0.15;
const CHAIN_POWER = 0.6;
/** The "pocket" (between the head pin and the next one) carries the pins best. */
const POCKET_X = 0.2;
const CHAIN_DECAY = 0.85;

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

/** Layout of the 10 pins. Index 0 is pin 1 (front), then rows of 2, 3 and 4. `z` grows backwards. */
export const PIN_POSITIONS: readonly { x: number; z: number }[] = [0, 1, 2, 3].flatMap((row) =>
  Array.from({ length: row + 1 }, (_, i) => ({
    x: (i - row / 2) * PIN_SPACING,
    z: row * PIN_SPACING * 0.866,
  })),
);

export function parseInput(input: unknown): Input | null {
  if (typeof input !== "object" || input === null) return null;
  const value = input as Record<string, unknown>;
  const num = (v: unknown): number | null =>
    typeof v === "number" && Number.isFinite(v) ? v : null;
  if (value.type === "aim") {
    const x = num(value.x);
    return x === null ? null : { type: "aim", x: clamp(x, -AIM_LIMIT, AIM_LIMIT) };
  }
  if (value.type === "throw") {
    const aim = num(value.aim);
    const power = num(value.power);
    const spin = num(value.spin);
    if (aim === null || power === null || spin === null) return null;
    return {
      type: "throw",
      aim: clamp(aim, -AIM_LIMIT, AIM_LIMIT),
      power: clamp(power, 0, 1),
      spin: clamp(spin, -1, 1),
    };
  }
  return null;
}

/* ------------------------------------------------------------------ pins */

export interface RollOutcome {
  gutter: boolean;
  /** Lateral position of the ball when it reaches the pins. */
  entryX: number;
  /** Pins (0-based) knocked down, among the ones that were standing. */
  knocked: number[];
}

/** Lateral position of the ball at `t` (0 = foul line, 1 = pins). */
export function ballX({ aim, spin }: ThrowParams, t: number): number {
  return aim + spin * HOOK * t * t;
}

/**
 * Decides what a throw knocks down. The ball hits the pins in its path; each pin that
 * falls can topple its neighbours, and a stronger throw makes that more likely.
 * `random` is the room's (seedable) generator, so the server stays authoritative.
 */
export function simulateRoll(
  standing: readonly boolean[],
  params: ThrowParams,
  random: () => number,
): RollOutcome {
  let gutter = false;
  for (let i = 0; i <= 20; i++) {
    if (Math.abs(ballX(params, i / 20)) > GUTTER_X) gutter = true;
  }
  const entryX = ballX(params, 1);
  if (gutter) return { gutter: true, entryX, knocked: [] };

  const fallen = new Set<number>();
  const queue: { index: number; generation: number }[] = [];
  const up = (i: number): boolean => standing[i] === true && !fallen.has(i);
  const knock = (index: number, generation: number): void => {
    fallen.add(index);
    queue.push({ index, generation });
  };

  // A very weak ball only brushes the pins in its path.
  const directChance = params.power < 0.15 ? 0.5 : 1;
  PIN_POSITIONS.forEach((pin, i) => {
    if (up(i) && Math.abs(pin.x - entryX) < DIRECT_REACH && random() < directChance) knock(i, 0);
  });

  // Fallen pins push the ones behind (or beside) them, losing force at every step.
  const pocket = 1 - 0.5 * Math.min(1, Math.abs(Math.abs(entryX) - POCKET_X) / 0.35);
  const chance = (CHAIN_BASE + CHAIN_POWER * params.power) * pocket;
  for (let next = queue.shift(); next; next = queue.shift()) {
    const from = PIN_POSITIONS[next.index];
    if (!from) continue;
    const force = chance * CHAIN_DECAY ** next.generation;
    PIN_POSITIONS.forEach((pin, j) => {
      if (!up(j) || pin.z < from.z - 0.01) return;
      const sideways = Math.abs(pin.z - from.z) < 0.01 ? 0.6 : 1;
      const distance = Math.hypot(pin.x - from.x, pin.z - from.z);
      if (distance < NEAR_REACH && random() < force * sideways) knock(j, next.generation + 1);
      else if (distance < FAR_REACH && random() < force * sideways * 0.3)
        knock(j, next.generation + 1);
    });
  }
  return { gutter: false, entryX, knocked: [...fallen].sort((a, b) => a - b) };
}

/** Time the ball takes to reach the pins: a harder throw is faster. */
export function travelMsFor(power: number): number {
  return Math.round(2_300 - 1_400 * power);
}

/* --------------------------------------------------------------- scoring */

export interface Progress {
  done: boolean;
  /** 0-based frame of the next roll. */
  frame: number;
  /** 0-based roll inside the frame. */
  ball: number;
  /** The next roll starts with all 10 pins up. */
  fresh: boolean;
}

/** Where a player is in the game, given the rolls so far. */
export function progress(rolls: readonly number[]): Progress {
  let i = 0;
  for (let frame = 0; frame < FRAMES - 1; frame++) {
    const first = rolls[i];
    if (first === undefined) return { done: false, frame, ball: 0, fresh: true };
    if (first === 10) {
      i += 1;
      continue;
    }
    if (rolls[i + 1] === undefined) return { done: false, frame, ball: 1, fresh: false };
    i += 2;
  }
  const [r0, r1, r2] = [rolls[i], rolls[i + 1], rolls[i + 2]];
  const last = FRAMES - 1;
  if (r0 === undefined) return { done: false, frame: last, ball: 0, fresh: true };
  if (r1 === undefined) return { done: false, frame: last, ball: 1, fresh: r0 === 10 };
  const bonus = r0 === 10 || r0 + r1 === 10;
  if (!bonus) return { done: true, frame: last, ball: 2, fresh: false };
  if (r2 === undefined) {
    return { done: false, frame: last, ball: 2, fresh: (r0 === 10 && r1 === 10) || r0 + r1 === 10 };
  }
  return { done: true, frame: last, ball: 2, fresh: false };
}

/** Running total after each frame; null while it depends on rolls not made yet. */
export function frameTotals(rolls: readonly number[]): (number | null)[] {
  const totals: (number | null)[] = [];
  let i = 0;
  let sum = 0;
  let blocked = false;
  for (let frame = 0; frame < FRAMES; frame++) {
    let score: number | null = null;
    if (!blocked) {
      if (frame === FRAMES - 1) {
        if (progress(rolls).done)
          score = (rolls[i] ?? 0) + (rolls[i + 1] ?? 0) + (rolls[i + 2] ?? 0);
      } else if (rolls[i] === 10) {
        const [a, b] = [rolls[i + 1], rolls[i + 2]];
        if (a !== undefined && b !== undefined) score = 10 + a + b;
        i += 1;
      } else {
        const [a, b, bonus] = [rolls[i], rolls[i + 1], rolls[i + 2]];
        if (a !== undefined && b !== undefined) {
          if (a + b === 10) score = bonus === undefined ? null : 10 + bonus;
          else score = a + b;
        }
        i += 2;
      }
    }
    if (score === null) blocked = true;
    else sum += score;
    totals.push(score === null ? null : sum);
  }
  return totals;
}

/** Points so far (what the scoreboard shows as the player's total). */
export function totalScore(rolls: readonly number[]): number {
  return frameTotals(rolls).reduce<number>((best, t) => t ?? best, 0);
}

const digit = (pins: number): string => (pins === 0 ? "-" : String(pins));

/** Scorecard marks per frame: "X" strike, "/" spare, "-" miss. Frame 10 has up to 3. */
export function frameMarks(rolls: readonly number[]): string[][] {
  const marks: string[][] = [];
  let i = 0;
  for (let frame = 0; frame < FRAMES - 1; frame++) {
    const first = rolls[i];
    if (first === undefined) {
      marks.push([]);
    } else if (first === 10) {
      marks.push(["", "X"]);
      i += 1;
    } else {
      const second = rolls[i + 1];
      if (second === undefined) marks.push([digit(first)]);
      else marks.push([digit(first), first + second === 10 ? "/" : digit(second)]);
      i += 2;
    }
  }
  const [r0, r1, r2] = [rolls[i], rolls[i + 1], rolls[i + 2]];
  const tenth: string[] = [];
  if (r0 !== undefined) tenth.push(r0 === 10 ? "X" : digit(r0));
  if (r1 !== undefined && r0 !== undefined) {
    if (r0 === 10) tenth.push(r1 === 10 ? "X" : digit(r1));
    else tenth.push(r0 + r1 === 10 ? "/" : digit(r1));
  }
  if (r2 !== undefined && r1 !== undefined && r0 !== undefined) {
    if (r2 === 10) tenth.push("X");
    else if (r0 === 10 && r1 < 10 && r1 + r2 === 10) tenth.push("/");
    else tenth.push(digit(r2));
  }
  marks.push(tenth);
  return marks;
}

/* ----------------------------------------------------------------- state */

const allUp = (): boolean[] => Array.from({ length: 10 }, () => true);

export function createInitialState(players: readonly GamePlayer[]): State {
  return {
    phase: "ready",
    players: players.map((p) => ({ id: p.id, rolls: [], standing: allUp() })),
    turn: -1,
    aim: 0,
    roll: null,
    rollSeq: 0,
    lastResult: null,
    phaseEndsAt: null,
    winnerIds: [],
  };
}

/* The functions below mutate the given state in place (room.state is mutable) but
 * know nothing about the room, clock or timers, so they are trivial to test. */

export const currentPlayer = (state: State): PlayerState | undefined => state.players[state.turn];

export function playerById(state: State, id: string): PlayerState | undefined {
  return state.players.find((p) => p.id === id);
}

export const standingCount = (player: PlayerState): number =>
  player.standing.filter(Boolean).length;

export const isDone = (player: PlayerState): boolean => progress(player.rolls).done;

/** Moves `turn` to the next player who still has rolls left. False when everybody is done. */
export function nextTurn(state: State): boolean {
  const count = state.players.length;
  for (let step = 1; step <= count; step++) {
    const index = (((state.turn + step) % count) + count) % count;
    const candidate = state.players[index];
    if (candidate && !isDone(candidate)) {
      state.turn = index;
      return true;
    }
  }
  return false;
}

export function beginAiming(state: State, now: number): void {
  state.phase = "aiming";
  state.aim = 0;
  state.roll = null;
  state.phaseEndsAt = now + TURN_MS;
}

export function setAim(state: State, playerId: string, x: number): boolean {
  if (state.phase !== "aiming" || currentPlayer(state)?.id !== playerId) return false;
  state.aim = clamp(x, -AIM_LIMIT, AIM_LIMIT);
  return true;
}

/** Starts a roll for the player whose turn it is. Pins only change when `finishRoll` runs. */
export function startRoll(
  state: State,
  playerId: string,
  params: ThrowParams,
  random: () => number,
  now: number,
): boolean {
  const player = currentPlayer(state);
  if (state.phase !== "aiming" || !player || player.id !== playerId) return false;
  const outcome = simulateRoll(player.standing, params, random);
  const travelMs = travelMsFor(params.power);
  state.rollSeq += 1;
  state.aim = params.aim;
  state.roll = {
    key: state.rollSeq,
    playerId,
    aim: params.aim,
    power: params.power,
    spin: params.spin,
    knocked: outcome.knocked,
    gutter: outcome.gutter,
    travelMs,
    durationMs: travelMs + SETTLE_MS,
  };
  state.phase = "rolling";
  state.phaseEndsAt = now + travelMs + SETTLE_MS;
  return true;
}

export function classify(
  before: number,
  pins: number,
  fresh: boolean,
  gutter: boolean,
): ResultKind {
  if (pins === before && pins > 0) return fresh ? "strike" : "spare";
  if (pins === 0) return gutter ? "gutter" : "miss";
  return "pins";
}

/** Applies the pending roll: records the score and resets the rack when the frame is over. */
export function finishRoll(state: State, now: number): void {
  const roll = state.roll;
  const player = roll ? playerById(state, roll.playerId) : undefined;
  state.phase = "result";
  state.phaseEndsAt = now + RESULT_MS;
  state.lastResult = null;
  if (!roll || !player) return;

  const before = standingCount(player);
  const wasFresh = before === 10;
  for (const index of roll.knocked) player.standing[index] = false;
  player.rolls.push(roll.knocked.length);
  const status = progress(player.rolls);
  if (status.fresh && !status.done) player.standing = allUp();
  state.lastResult = {
    playerId: player.id,
    kind: classify(before, roll.knocked.length, wasFresh, roll.gutter),
    pins: roll.knocked.length,
  };
}

/** Highest scores win (ties share). */
export function leaders(state: State): string[] {
  const best = Math.max(0, ...state.players.map((p) => totalScore(p.rolls)));
  return state.players.filter((p) => totalScore(p.rolls) === best).map((p) => p.id);
}

export function finishGame(state: State): void {
  state.phase = "final";
  state.phaseEndsAt = null;
  state.roll = null;
  state.winnerIds = leaders(state);
}

/** Removes a participant who left for good. The turn is kept consistent for `nextTurn`. */
export function dropPlayer(state: State, playerId: string): void {
  const index = state.players.findIndex((p) => p.id === playerId);
  if (index === -1) return;
  state.players.splice(index, 1);
  if (index <= state.turn) state.turn -= 1;
  state.winnerIds = state.winnerIds.filter((id) => id !== playerId);
}

export function finalScores(state: State, playerIds: readonly string[]): Record<string, number> {
  return Object.fromEntries(
    playerIds.map((id) => [id, totalScore(playerById(state, id)?.rolls ?? [])]),
  );
}

/** 1-based rank by score; ties share the better position. */
export function rankOf(state: State, playerId: string): number {
  const mine = totalScore(playerById(state, playerId)?.rolls ?? []);
  return 1 + state.players.filter((p) => totalScore(p.rolls) > mine).length;
}
