/** Shared types of the table tennis game. Safe to import (type-only) from host and controller. */

/** Table end: 0 = left (x = 0), 1 = right (x = 1). */
export type Side = 0 | 1;

export type Phase = "ready" | "serving" | "rally" | "point" | "final";

/**
 * The only input: one racket swing, detected on the phone by its motion sensors
 * (or a button tap). `power` (0..1) is how hard it was; the server decides what it is worth.
 */
export type Input = { type: "swing"; power: number };

export interface Ball {
  /** Position along the table: 0 = left end, 1 = right end. */
  x: number;
  /** Position across the table: -1 .. 1. Cosmetic: it never decides a hit. */
  y: number;
  /** Lateral speed (y units per second). */
  vy: number;
  /** Travel direction along x. */
  dir: 1 | -1;
  /** Table lengths per second. */
  speed: number;
  /** x where the last hit/serve happened (used to draw the arc). */
  fromX: number;
}

/** Server state. Plain JSON-friendly data, mutated by the pure functions in rules.ts. */
export interface State {
  phase: Phase;
  /** Player on each side: [left, right]. */
  playerIds: [string, string];
  scores: [number, number];
  serverSide: Side;
  ball: Ball;
  /** Hits in the current rally. */
  hits: number;
  /** Room clock time of each side's last swing (cooldown). */
  lastSwingAt: [number | null, number | null];
  /** Swings per side so far (host animates the racket on every change). */
  swings: [number, number];
  /** Room clock time when the current timed phase ends. */
  phaseEndsAt: number | null;
  winnerSide: Side | null;
  /** Who won the last point (null before the first one). */
  lastPointBy: Side | null;
}

export interface HostSide {
  playerId: string;
  score: number;
  swings: number;
}

export interface HostView {
  phase: Phase;
  remainingMs: number | null;
  pointsToWin: number;
  sides: [HostSide, HostSide];
  serverSide: Side;
  ball: { x: number; y: number; lift: number };
  hits: number;
  winnerSide: Side | null;
  lastPointBy: Side | null;
}

export type PlayerStatus = "spectator" | "playing" | "won" | "lost";

export interface PlayerView {
  phase: Phase;
  status: PlayerStatus;
  side: Side | null;
  myScore: number;
  oppScore: number;
  opponentId: string | null;
  pointsToWin: number;
  /** It is my turn to serve and the ball waits for my swing. */
  canServe: boolean;
  /** The ball is flying towards me. */
  incoming: boolean;
  /** The ball is close enough to my end to be hit right now. */
  inZone: boolean;
  hits: number;
  /** Did I win the last point? null before the first one. */
  wonLastPoint: boolean | null;
  remainingMs: number | null;
  winnerId: string | null;
}

export type HitQuality = "weak" | "good" | "perfect";

/** One-off events sent through `room.emit`. */
export type GameEvent =
  | { type: "hit"; side: Side; quality: HitQuality }
  | { type: "serve"; side: Side }
  | { type: "point"; side: Side }
  | { type: "game_over"; winnerSide: Side };

export function isGameEvent(value: unknown): value is GameEvent {
  if (typeof value !== "object" || value === null) return false;
  const type = (value as { type?: unknown }).type;
  return type === "hit" || type === "serve" || type === "point" || type === "game_over";
}
