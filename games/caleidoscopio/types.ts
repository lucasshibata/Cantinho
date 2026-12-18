import type { AbsentTurn } from "@party-games/game-sdk";
/**
 * Shared contract of Caleidoscópio (tile drafting: take all stones of one color from a pile, lay them
 * on your own stained-glass window). Safe to import from host and controller: server state, inputs, views
 * and events, plus the tiny pure helpers both sides need (`COLORS`, `wallColor`, `wallCol`).
 *
 * Owned by both sides: the engine (rules.ts/server.ts) produces these shapes and the UI
 * (host.tsx/controller.tsx) only reads them. Change it only with both sides in mind.
 *
 * Board vocabulary (pt-BR in the UI; a "stone" in code is a glass piece, "vidro", on screen):
 * - pile (`factories[i]`, "forno"): up to 4 stones dealt from the bag each round.
 * - center ("meio"): leftovers pushed off the piles, plus the start marker ("marcador").
 * - pattern line (`lines[r]`, "fileira de preparo"): row r holds up to r + 1 stones of one color.
 * - wall (`wall[r][c]`, "vitral"): 5x5 mosaic; each cell has a fixed color (`wallColor`).
 * - floor (`floor`, "cacos"): overflow; every slot costs points at the end of the round.
 */

/* ------------------------------------------------------------------ */
/* Stones and the wall pattern                                         */
/* ------------------------------------------------------------------ */

export type Color = "black" | "white" | "red" | "blue" | "yellow";

/** Fixed order: index 0..4. The wall pattern and the UI legend follow it. */
export const COLORS: readonly Color[] = ["black", "white", "red", "blue", "yellow"];

/** Number of pattern lines, wall rows and wall columns. */
export const BOARD_SIZE = 5;

/** Color of wall cell (row, col): each row is the previous one shifted right by one. */
export function wallColor(row: number, col: number): Color {
  const index = (((col - row) % BOARD_SIZE) + BOARD_SIZE) % BOARD_SIZE;
  return COLORS[index] as Color;
}

/** Column where `color` sits on wall row `row` (inverse of `wallColor`). */
export function wallCol(row: number, color: Color): number {
  return (COLORS.indexOf(color) + row) % BOARD_SIZE;
}

/** Where stones come from: a pile (index into `factories`) or the center. */
export type Source = number | "center";

/** Where the taken stones go: a pattern line 0..4 or straight to the floor. */
export type Target = number | "floor";

/** One complete turn: take every stone of `color` from `source` and lay them on `target`. */
export interface Move {
  source: Source;
  color: Color;
  target: Target;
}

/* ------------------------------------------------------------------ */
/* Boards                                                              */
/* ------------------------------------------------------------------ */

export interface PatternLine {
  /** null when empty. */
  color: Color | null;
  /** 0..capacity, capacity = row index + 1. */
  count: number;
}

/** A floor slot: a stone, or the start marker (taken with the first pick from the center). */
export type FloorItem = Color | "marker";

export interface Board {
  /** Always BOARD_SIZE lines; line r holds up to r + 1 stones. */
  lines: PatternLine[];
  /** wall[row][col]: true when the cell has a stone. The color is `wallColor(row, col)`. */
  wall: boolean[][];
  /** At most FLOOR_SLOTS items; stones beyond that go to the discard. */
  floor: FloorItem[];
  /** Never below 0. */
  score: number;
}

/* ------------------------------------------------------------------ */
/* State                                                               */
/* ------------------------------------------------------------------ */

export type Phase =
  /** Players take stones in turn until piles and center are empty. */
  | "playing"
  /** Round over: full lines were laid on the walls and scored (`lastTiling`). Pause for the TV. */
  | "tiling"
  /** Match over: end bonuses applied (`endBonuses`). The room scoreboard follows after `FINAL_MS`. */
  | "final";

/** One stone laid on the wall during tiling. */
export interface TilePlacement {
  row: number;
  col: number;
  color: Color;
  /** Points it scored (adjacency rule). */
  points: number;
}

export interface TilingLine {
  playerId: string;
  /** Top row first (the order they are laid and scored). */
  placements: TilePlacement[];
  /** Sum of the floor slot penalties (0 or negative). */
  floorPenalty: number;
  scoreBefore: number;
  /** After placements and penalty, clamped at 0. */
  scoreAfter: number;
}

export interface TilingReport {
  round: number;
  lines: TilingLine[];
}

export interface EndBonusLine {
  playerId: string;
  /** Complete wall rows (+BONUS_ROW each). */
  rows: number;
  /** Complete wall columns (+BONUS_COLUMN each). */
  columns: number;
  /** Colors with all 5 stones on the wall (+BONUS_COLOR each). */
  colors: number;
  /** Total bonus added. */
  bonus: number;
  finalScore: number;
  /** 1-based; tied players share the position (ties broken by complete rows first). */
  position: number;
}

/** What the player on turn is looking at (shown on the TV; never secret). */
export interface Focus {
  playerId: string;
  source: Source | null;
  color: Color | null;
}

export interface State {
  phase: Phase;
  /** 1-based. */
  round: number;
  /** Increments on every turn change (bot/rollOnce keys). */
  turnNo: number;
  /** Turn order (clockwise). Bots included. */
  seatIds: string[];
  /** Seats out of the match for good (left). Skipped; their boards stay frozen. */
  removedIds: string[];
  /** Draw bag (order is the shuffle; never sent to clients, only its size). */
  bag: Color[];
  /** Stones out of play (overflow, leftovers of laid lines, floor). Refills the bag when empty. */
  discard: Color[];
  /** One entry per pile; an emptied pile is `[]`. */
  factories: Color[][];
  center: Color[];
  /** The start marker is still in the center (nobody took from the center this round yet). */
  markerInCenter: boolean;
  /** Who starts the current round. */
  startPlayerId: string;
  /** Who took the marker this round (starts the next one); null if nobody yet. */
  markerHolderId: string | null;
  /** Whose turn it is (meaningful in `playing`). */
  turnId: string;
  boards: Record<string, Board>;
  /** Set by the player on turn (input `focus`); cleared on every turn change. */
  focus: Focus | null;
  /** Some active wall has a complete row: this is the last round. */
  endTriggered: boolean;
  /** Scoring of the last finished round (null before the first tiling). */
  lastTiling: TilingReport | null;
  /** Filled in `final`, best first. */
  endBonuses: EndBonusLine[];
  /** Filled in `final` (shared win possible). */
  winnerIds: string[];
  /** Disconnected humans being played by the bot brain (managed by server.ts). */
  autopilotIds: string[];
  /** Humans who came back after the autopilot played for them and have not played since. */
  autopilotNoticeIds: string[];
}

/* ------------------------------------------------------------------ */
/* Inputs (phone -> server)                                            */
/* ------------------------------------------------------------------ */

export type Input =
  /** The whole turn at once (the phone builds it in two taps plus a confirm). */
  | { type: "take"; source: Source; color: Color; target: Target }
  /** "Espiada": what the player on turn is considering. Only from the player on turn. */
  | { type: "focus"; source: Source | null; color: Color | null };

/* ------------------------------------------------------------------ */
/* Views                                                               */
/* ------------------------------------------------------------------ */

/** What happens if the picked stones go to one target. Computed by the server; the UI only shows it. */
export interface TargetPreview {
  target: Target;
  valid: boolean;
  /** pt-BR reason when invalid (e.g. "Essa fileira já tem outra cor"), else null. */
  reason: string | null;
  /** Stones that go into the line (0 for the floor target). */
  placed: number;
  /** Stones that fall to the floor (overflow), not counting the marker. */
  toFloor: number;
  /** The line becomes full: one stone goes to the wall at the end of the round. */
  completes: boolean;
  /** Points that wall stone would score if laid now (other lines ignored); null if not completing. */
  wallPoints: number | null;
  /** Extra floor penalty this move adds, marker included (0 or negative). */
  floorPenalty: number;
}

/** A group the player may take: every stone of one color in one source. */
export interface PickOption {
  source: Source;
  color: Color;
  count: number;
  /** First pick from the center this round: the marker goes to the floor too. */
  takesMarker: boolean;
  /** Always BOARD_SIZE lines (in order) and then the floor; `valid` says which are allowed. */
  targets: TargetPreview[];
}

export interface SeatView {
  playerId: string;
  board: Board;
  /** Complete wall rows (the end trigger). */
  completedRows: number;
  removed: boolean;
  autopilot: boolean;
  /** Starts the next round (took the marker), or the current one while nobody took it yet. */
  isStart: boolean;
}

interface CommonView {
  phase: Phase;
  round: number;
  /** Seat order; removed seats included (flagged). */
  seats: SeatView[];
  factories: Color[][];
  center: Color[];
  markerInCenter: boolean;
  turnId: string | null;
  focus: Focus | null;
  bagCount: number;
  discardCount: number;
  endTriggered: boolean;
  lastTiling: TilingReport | null;
  endBonuses: EndBonusLine[];
  winnerIds: string[];
  /** Time left in `tiling` (next round) or `final` (scoreboard); null otherwise. */
  nextInMs: number | null;
  /** The disconnected human whose turn the table is waiting on (null if none). */
  absent: AbsentTurn | null;
}

export type HostView = CommonView;

export interface PlayerView extends CommonView {
  /** Not seated in this match (joined late): watch only. */
  spectator: boolean;
  myTurn: boolean;
  /** null for spectators. */
  myBoard: Board | null;
  /**
   * Every group I could take, computed against MY board even when it is not my turn
   * (the phone uses it to plan ahead). Empty outside `playing` or for spectators/removed seats.
   */
  options: PickOption[];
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
  | {
      type: "took";
      playerId: string;
      move: Move;
      count: number;
      /** Stones that fell to the floor (marker not counted). */
      toFloor: number;
      tookMarker: boolean;
      /** The target line became full. */
      completed: boolean;
    }
  | { type: "turn"; playerId: string }
  | { type: "tiling"; round: number }
  | { type: "last_round" }
  | { type: "game_over"; winnerIds: string[] }
  /** Only to the phone that sent an input the rules refused, with a pt-BR reason. */
  | { type: "rejected"; playerId: string; message: string };

const EVENT_TYPES: ReadonlySet<string> = new Set([
  "round_start",
  "took",
  "turn",
  "tiling",
  "last_round",
  "game_over",
  "rejected",
]);

export function isGameEvent(value: unknown): value is GameEvent {
  if (typeof value !== "object" || value === null) return false;
  const type = (value as { type?: unknown }).type;
  return typeof type === "string" && EVENT_TYPES.has(type);
}
