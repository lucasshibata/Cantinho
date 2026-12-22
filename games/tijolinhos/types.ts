import type { AbsentTurn } from "@party-games/game-sdk";
/**
 * Shared contract of Tijolinhos (numbered tiles: groups and runs, rearranging the table; a game in
 * the family of tile rummy, with its own name and look). Safe to import from host and controller:
 * server state, inputs, views and events.
 *
 * Owned by the coordinator: the engine (rules.ts/server.ts) produces these shapes, the bot and the
 * UI (host.tsx/controller.tsx) only read them. Change it only with every side in mind.
 *
 * Tiles are referred to by id everywhere (`tiles.ts` has the fixed catalog of 106 and `tileById`).
 * The draft of the player on turn lives on the SERVER (`TurnState`): every tile moved is an input,
 * the TV shows the table changing live and reloading the phone keeps the draft.
 *
 * Vocabulary (pt-BR on screen): tile = "peça" ("tijolinho"), pool = "monte", rack = "suporte",
 * table = "mesa", meld = "conjunto" (group = "grupo", run = "sequência"), joker = "curinga",
 * opening = "abertura" (first play of the round: at least one meld of `OPENING_MELD_SIZE` tiles, all
 * from the player's own rack; with it the table may be rearranged in the same turn).
 */

/* ------------------------------------------------------------------ */
/* Tiles and melds                                                     */
/* ------------------------------------------------------------------ */

export type Color = "red" | "blue" | "yellow" | "black";

/** Fixed order: sorting "by color" and the group layout follow it. */
export const COLORS: readonly Color[] = ["red", "blue", "yellow", "black"];

export type Tile =
  | { id: string; kind: "number"; value: number; color: Color }
  | { id: string; kind: "joker" };

/** A set on the table. The order matters for runs (it is the reading order on screen). */
export interface Meld {
  /** Server-assigned (`m<n>`), stable while the meld exists. */
  id: string;
  /** Tile ids. */
  tiles: string[];
}

export type MeldKind = "group" | "run";

/* ------------------------------------------------------------------ */
/* State                                                               */
/* ------------------------------------------------------------------ */

export type Phase =
  /** The VIP picks the options on the phone and starts (the lobby has no per-game options). */
  | "setup"
  /** A round is being played. */
  | "playing"
  /** Round result on screen (revealed racks and scores). Next round after a timer or a tap. */
  | "round_end"
  /** Match over: ranking. The room scoreboard follows after `FINAL_MS`. */
  | "final";

/** Seconds per turn; null = no limit. */
export type TurnSeconds = 30 | 60 | 90 | 120 | null;

export type BotLevel = "easy" | "medium" | "hard";

export interface MatchOptions {
  turnSeconds: TurnSeconds;
  /** Rounds in the match: one of `ROUND_CHOICES`. Scores add up across rounds. */
  rounds: number;
  /** Applies to every bot seat (and to the autopilot of absent humans). */
  botLevel: BotLevel;
}

/**
 * The turn being played. The committed table is `State.table` and the committed rack of the
 * player on turn is `State.racks[playerId]`; `table`/`rack` here are the DRAFT, freely changed by
 * `move` inputs. Confirming copies the draft over the committed state; undoing copies back.
 */
export interface TurnState {
  playerId: string;
  /** Increments on every turn, across rounds. `draw`/`confirm` carry it (stale double taps). */
  seq: number;
  /** Draft table (may be invalid while the player works). Empty melds are removed at once. */
  table: Meld[];
  /** Draft rack of the player on turn. */
  rack: string[];
  startedAt: number;
  /** null = no time limit. */
  deadlineAt: number | null;
}

export type RoundEndReason =
  /** Someone emptied the rack ("Tijolinhos!"). */
  | "emptied"
  /** Pool empty and a full lap of passes: the lowest rack total wins. */
  | "blocked"
  /** Fewer than 2 seats left in the match. */
  | "abandoned";

export interface RoundLine {
  playerId: string;
  /** Tiles left on the rack at the end of the round (revealed). */
  rack: string[];
  /** Sum of the values of those tiles (joker = `JOKER_PENALTY`). */
  rackPoints: number;
  /** Points of this round: negative for losers, positive for the winner(s). */
  roundScore: number;
  /** Match total after this round. */
  total: number;
}

export interface RoundResult {
  round: number;
  reason: RoundEndReason;
  /** Empty when nobody won (e.g. abandoned). Ties possible in `blocked`. */
  winnerIds: string[];
  /** Seats that were in the round (removed seats excluded), in seat order. */
  lines: RoundLine[];
}

/** "placed": came from the rack; "moved": was already on the table and changed melds. */
export type MarkKind = "placed" | "moved";

/** A tile changed by `playerId` in their last turn (colored per player on the TV and phones). */
export interface TileMark {
  tileId: string;
  playerId: string;
  kind: MarkKind;
}

/** The last thing that happened, for the TV caption and phone toasts. */
export type LastAction =
  | { type: "played"; playerId: string; tiles: number; opened: boolean }
  | { type: "drew"; playerId: string }
  /** Pool empty: drawing became passing. */
  | { type: "passed"; playerId: string }
  /** Time ran out with an invalid/unfinished draft: table restored and `drawn` penalty tiles. */
  | { type: "penalty"; playerId: string; drawn: number }
  | { type: "left"; playerId: string };

export interface State {
  phase: Phase;
  options: MatchOptions;
  /** 1-based; 0 during setup. */
  round: number;
  /** `options.rounds` frozen at start. */
  totalRounds: number;
  /** Turn order (clockwise). Bots included. */
  seatIds: string[];
  /** Seats out of the match for good (left). Skipped; their tiles are out of the game. */
  removedIds: string[];
  /** Committed racks. Secret: only the owner's phone sees its own. */
  racks: Record<string, string[]>;
  /** Face-down pool; draw from the END. Secret: only its size is public. */
  pool: string[];
  /** Committed table (valid at every turn boundary). */
  table: Meld[];
  /** Null outside `playing`. */
  turn: TurnState | null;
  /** Counter behind meld ids (`m<n>`). */
  nextMeldId: number;
  /** Counter behind `TurnState.seq`. */
  turnSeq: number;
  /** Who already made the opening this round. */
  opened: Record<string, boolean>;
  /** Turns in a row that ended without tiles placed while the pool was empty. */
  consecutivePasses: number;
  /** Index in `seatIds` of who started the current round (rotates every round). */
  startSeatIndex: number;
  /** Match totals (may be negative). */
  scores: Record<string, number>;
  /** Every finished round, oldest first. */
  roundResults: RoundResult[];
  /** Filled in `final` (shared win possible). */
  winnerIds: string[];
  /**
   * What each player changed in their last turn, by tile (`TileMark`). A player's marks go away when
   * their next turn begins; a later player who touches the same tile takes the mark over.
   */
  marks: Record<string, { playerId: string; kind: MarkKind }>;
  /** Tiles each player drew in their last draw/penalty (highlighted on their own phone only). */
  lastDrawn: Record<string, string[]>;
  lastAction: LastAction | null;
  /** Disconnected humans being played by the bot brain (managed by server.ts). */
  autopilotIds: string[];
  /** Humans who came back after the autopilot played for them and have not played since. */
  autopilotNoticeIds: string[];
}

/* ------------------------------------------------------------------ */
/* Inputs (phone -> server)                                            */
/* ------------------------------------------------------------------ */

/** Where a moved tile goes. */
export type Destination =
  /**
   * Into an existing draft meld, before the tile now at `index` (clamped; default: the end). With an
   * `index`, a drop that does not fit but makes two valid melds splits it (6 into 3-9: 3-6 and 6-9).
   */
  | { kind: "meld"; meldId: string; index?: number }
  /** Starts a new meld (next to the meld they all come from, else at the end of the table). */
  | { kind: "new" }
  /** Back to the rack: only tiles that started this turn on the player's rack. */
  | { kind: "rack" };

export type Input =
  /** VIP, `setup` only. */
  | { type: "set_options"; options: MatchOptions }
  /** VIP, `setup` only: deals the first round. */
  | { type: "start" }
  /** Player on turn: moves one or more tiles of the draft together (draft rack and/or draft table). */
  | { type: "move"; tileIds: string[]; to: Destination }
  /** Player on turn: "Desfazer tudo", restores the draft to the start of the turn (no penalty). */
  | { type: "undo" }
  /** Player on turn: ends the turn with the draft. Rejected (draft kept) when invalid. */
  | { type: "confirm"; seq: number }
  /** Player on turn, no rack tile on the draft table: draws 1 (or passes with an empty pool). */
  | { type: "draw"; seq: number }
  /** VIP (or the TV), `round_end` only: next round now instead of waiting the timer. */
  | { type: "next_round" };

/* ------------------------------------------------------------------ */
/* Views                                                               */
/* ------------------------------------------------------------------ */

export interface MeldView {
  id: string;
  /** Tile ids, in display order. */
  tiles: string[];
  valid: boolean;
  /** null when invalid. */
  kind: MeldKind | null;
  /** pt-BR reason when invalid, else null. */
  reason: string | null;
  /** The meld does not exist on the committed table (created this turn). */
  isNew: boolean;
}

export interface SeatView {
  playerId: string;
  rackCount: number;
  opened: boolean;
  removed: boolean;
  autopilot: boolean;
  /** Match total so far. */
  score: number;
}

export interface TurnView {
  playerId: string;
  seq: number;
  /** null = no limit. */
  remainingMs: number | null;
  totalMs: number | null;
  /** Every draft meld is valid. */
  tableValid: boolean;
  /** Tiles that went from the rack to the draft table this turn (subtle highlight). */
  placedTileIds: string[];
  /** Tiles that were on the committed table and now sit in a different meld (highlight). */
  movedTileIds: string[];
  /**
   * Player on turn has not opened: the draft already has a valid meld of `OPENING_MELD_SIZE`+ tiles
   * all from their rack (true) or not yet (false); null after opening.
   */
  openingReady: boolean | null;
}

interface CommonView {
  phase: Phase;
  options: MatchOptions;
  round: number;
  totalRounds: number;
  /** Seat order; removed seats included (flagged). */
  seats: SeatView[];
  /** The draft table during a turn (live), else the committed table. */
  table: MeldView[];
  turn: TurnView | null;
  /** What the others changed in their last turn (the TV: everyone; a phone: never its own). */
  marks: TileMark[];
  poolCount: number;
  /** Pool empty: drawing passes; this many passes in a row so far. */
  consecutivePasses: number;
  /** Last finished round (shown in `round_end` and `final`). */
  lastRound: RoundResult | null;
  roundResults: RoundResult[];
  winnerIds: string[];
  lastAction: LastAction | null;
  /** Time left in `round_end` (next round) or `final` (scoreboard); null otherwise. */
  nextInMs: number | null;
  /** The disconnected human whose turn the table is waiting on (null if none). */
  absent: AbsentTurn | null;
}

export type HostView = CommonView;

export interface PlayerView extends CommonView {
  /** Not seated in this match (joined late) or removed: watch only. */
  spectator: boolean;
  /** May set options and start (`setup`) and skip the round result (`round_end`). */
  canConfigure: boolean;
  myTurn: boolean;
  /** My draft rack on my turn, else my committed rack. Empty for spectators. */
  rack: string[];
  /** Tiles I drew last (highlight); cleared when my next turn ends. */
  newTileIds: string[];
  opened: boolean;
  /** No rack tile on the draft table (and my turn). */
  canDraw: boolean;
  /** Pool is empty: the draw button says "Passar". */
  drawIsPass: boolean;
  canUndo: boolean;
  /** The server would accept `confirm` right now. */
  canConfirm: boolean;
  /** pt-BR reason why confirming would fail (null when `canConfirm` or not my turn). */
  confirmBlockReason: string | null;
  /** The server is playing for me (I was disconnected); goes away on reconnect. */
  autopilot: boolean;
  /** I came back after the autopilot played for me; cleared by my next input. */
  autopilotNotice: boolean;
}

/* ------------------------------------------------------------------ */
/* Events (room.emit) for sounds and animations                        */
/* ------------------------------------------------------------------ */

export type GameEvent =
  | { type: "round_start"; round: number }
  | { type: "turn"; playerId: string }
  /** Tiles moved in the draft (live manipulation; light sound). */
  | { type: "moved"; playerId: string; tileIds: string[] }
  | { type: "played"; playerId: string; tiles: number; opened: boolean }
  | { type: "drew"; playerId: string }
  | { type: "passed"; playerId: string }
  | { type: "penalty"; playerId: string; drawn: number }
  /** Remaining time crossed the warning threshold (`TIMER_WARNING_MS`). */
  | { type: "hurry"; playerId: string }
  | { type: "round_end"; round: number; reason: RoundEndReason; winnerIds: string[] }
  | { type: "game_over"; winnerIds: string[] }
  /** Only to the phone that sent an input the rules refused, with a pt-BR reason. */
  | { type: "rejected"; playerId: string; message: string };

const EVENT_TYPES: ReadonlySet<string> = new Set([
  "round_start",
  "turn",
  "moved",
  "played",
  "drew",
  "passed",
  "penalty",
  "hurry",
  "round_end",
  "game_over",
  "rejected",
]);

export function isGameEvent(value: unknown): value is GameEvent {
  if (typeof value !== "object" || value === null) return false;
  const type = (value as { type?: unknown }).type;
  return typeof type === "string" && EVENT_TYPES.has(type);
}
