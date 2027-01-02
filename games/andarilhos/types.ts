import type { AwardId, SpaceKind, ViewKind } from "./config";

/** Shared contract of Andarilhos. Safe to import from host and controller. */

/**
 * pick (everybody chooses a traveler) -> move -> walk (the piece walks) -> decide (market, temple or
 * meal only) -> show (what happened) -> move again or the next player... -> awards -> final
 */
export type Phase = "pick" | "move" | "walk" | "decide" | "show" | "awards" | "final";

export type Input =
  | { type: "pick"; travelerId: string }
  | { type: "move"; position: number }
  /** Market: ids from the 3 on display; empty = buy nothing. */
  | { type: "buy"; itemIds: string[] }
  | { type: "offer"; coins: number }
  /** Inn: null = eat nothing. */
  | { type: "eat"; dishId: string | null }
  /** Leader only: the game plays for who everybody is waiting for (in `pick`, for everyone missing). */
  | { type: "auto_play" };

/** What the player on turn has to answer. Public: the TV shows it too. */
export type Decision =
  | { kind: "market"; itemIds: string[] }
  | { kind: "temple"; max: number }
  | { kind: "meal"; dishes: MenuDish[] };

export interface MenuDish {
  dishId: string;
  /** What the player on turn pays (ability included). */
  cost: number;
  /** Why the player on turn can't have it. Dishes already taken at this inn are not listed. */
  blocked: "no_coins" | "eaten" | null;
}

/** What happened at a stop. */
export interface Outcome {
  /** Grows with every outcome: animate and play the sound once. */
  seq: number;
  playerId: string;
  position: number;
  kind: SpaceKind;
  /** Totals of this stop, ability included. Coins may be negative. */
  coins: number;
  points: number;
  /** Souvenirs bought or received. */
  itemIds: string[];
  dishId: string | null;
  encounterId: string | null;
  /** Coins offered, the traveler's gift included. */
  offered: number;
  /** Part (1, 2...) of a painting revealed. */
  part: { view: ViewKind; part: number } | null;
  /** This part made the player the first to finish the painting. */
  firstToFinish: boolean;
  /** The traveler's ability did something. */
  ability: boolean;
}

export interface SeatInfo {
  playerId: string;
  /** Null until chosen. */
  travelerId: string | null;
  position: number;
  /** Order of arrival in the space: 0 is ahead. Who plays first depends on the kind (`byTurn`). */
  slot: number;
  coins: number;
  /** Awards only after they are revealed. */
  points: number;
  itemIds: string[];
  /** Parts revealed of each painting. */
  parts: Record<ViewKind, number>;
  dishIds: string[];
  mealSpent: number;
  springs: number;
  encounters: number;
  offered: number;
  /** Achievements and first paintings already revealed. */
  awards: number;
  /** Left the room for good. */
  removed: boolean;
  /** Only in `final`; null for who left. */
  place: number | null;
}

export interface AwardWinner {
  playerId: string;
  points: number;
}
export interface AwardStep {
  index: number;
  total: number;
  id: AwardId;
  /** Null during the suspense. Empty = nobody. */
  winners: AwardWinner[] | null;
  /** Value of each player in this award (offerings, coins spent...); null during the suspense and for paintings. */
  values: { playerId: string; value: number }[] | null;
}

/** Everything is public, except the travelers still being chosen. */
export interface HostView {
  phase: Phase;
  /** Changes at every phase change. */
  stepSeq: number;
  seats: SeatInfo[];
  /** In `move`, `walk`, `decide` and `show`. */
  turnId: string | null;
  /** The second places are in use (4 or 5 players at the start). */
  doubles: boolean;
  /** In `walk`: where the piece comes from (the seat is already at the destination). */
  walk: { playerId: string; from: number; to: number; ms: number } | null;
  decision: Decision | null;
  /** In `show`. */
  outcome: Outcome | null;
  award: AwardStep | null;
  /** Who dropped and is holding the table. */
  absentId: string | null;
  /** Who can use `auto_play`, and whether it is available now. */
  leaderId: string | null;
  canAutoPlay: boolean;
}

export interface MoveOption {
  position: number;
  kind: SpaceKind;
  /** Place the player would take. */
  slot: number;
  blocked: "full" | "no_coins" | null;
}

export interface PlayerView extends HostView {
  spectator: boolean;
  isLeader: boolean;
  /** In `pick`, until chosen: the travelers offered. */
  offers: string[];
  /** In `move`, only for who is on turn: every space up to the next inn, the blocked ones too. */
  moves: MoveOption[];
  /** In `decide`, only for who is on turn (otherwise use `decision` just to show it). */
  canDecide: boolean;
}

/** One-off events, for sounds. What happened is always in the view too. */
export type GameEvent =
  | { type: "journey_start" }
  | { type: "walk"; playerId: string; steps: number }
  | { type: "outcome"; outcome: Outcome }
  | { type: "award"; id: AwardId; stage: "suspense" | "reveal"; someone: boolean }
  | { type: "final" }
  /** Only for the phone that sent a refused input. */
  | { type: "rejected"; playerId: string; message: string };

export function isGameEvent(value: unknown): value is GameEvent {
  return typeof value === "object" && value !== null && typeof (value as { type?: unknown }).type === "string";
}
