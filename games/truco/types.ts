/**
 * Shared contract of Truco (Paulista and Mineiro). Safe to import from host and controller:
 * the engine (rules.ts/server.ts) produces these shapes and the UI only reads them.
 */

export const SUITS = ["diamonds", "spades", "hearts", "clubs"] as const;
export type Suit = (typeof SUITS)[number];

/** From the weakest to the strongest (manilhas apart). */
export const RANKS = ["4", "5", "6", "7", "Q", "J", "K", "A", "2", "3"] as const;
export type Rank = (typeof RANKS)[number];

export interface Card {
  /** Unique in the deck, e.g. `4-clubs`. */
  id: string;
  rank: Rank;
  suit: Suit;
}

export const VARIANTS = ["paulista", "mineiro"] as const;
export type Variant = (typeof VARIANTS)[number];

/** `full`: 40 cards. `short` ("baralho vazio"): no 4, 5, 6 and 7, except the fixed manilhas of Mineiro. */
export const DECKS = ["full", "short"] as const;
export type DeckKind = (typeof DECKS)[number];

/** 0 = seats 0, 2, 4 ("Nós" of seat 0); 1 = seats 1, 3, 5. */
export type Team = 0 | 1;

export interface MatchOptions {
  variant: Variant;
  deck: DeckKind;
  /** One of `TURN_CHOICES_MS`; null = no limit. */
  turnMs: number | null;
}

/** The options that change which cards there are and what they are worth. */
export type CardRules = Pick<MatchOptions, "variant" | "deck">;

/**
 * - `decision`: "mão de 11/10", the team that is one step from winning decides to play or run.
 * - `playing`: cards, truco included (`pending`).
 * - `trick_end`: short pause with the finished trick on the table.
 * - `hand_end`: result of the hand.
 */
export type Phase = "setup" | "decision" | "playing" | "trick_end" | "hand_end" | "final";

/** Normal hand; the 11/10 hand (no truco); both teams there (Paulista: blind cards; no truco). */
export type HandKind = "normal" | "eleven" | "iron";

export type RaiseName = "truco" | "seis" | "nove" | "doze";

export interface Seat {
  playerId: string;
  name: string;
  isBot: boolean;
  /** Left for good: the bot brain plays this seat until the end. */
  gone: boolean;
}

/** A raise waiting for an answer. */
export interface Pending {
  raise: RaiseName;
  /** What the hand will be worth if accepted. */
  value: number;
  byId: string;
  byTeam: Team;
  /** The opponent next to who asked: the only one who answers. */
  responderId: string;
}

export type SuggestionChoice = "accept" | "run" | "raise";

/** A card on the table. `card` is null when it was played face down (nobody ever sees it). */
export interface TableCard {
  playerId: string;
  card: Card | null;
}

export interface Trick {
  /** In the order they were played. */
  cards: TableCard[];
  /** Null while open or when it tied (see `done`). */
  winnerTeam: Team | null;
  /** Player whose card won; null on a tie. */
  winnerId: string | null;
  done: boolean;
}

export type HandEndReason = "tricks" | "run" | "eleven_run" | "all_tied";

export interface HandResult {
  hand: number;
  reason: HandEndReason;
  /** Null when nobody scores. */
  winnerTeam: Team | null;
  points: number;
}

export type Input =
  /** Leader, `setup`. Only what changed. */
  | { type: "set_options"; options: Partial<MatchOptions> }
  /** Leader, `setup`: the two players trade seats (and so teams). */
  | { type: "swap_seats"; aId: string; bId: string }
  /** Leader, `setup`. */
  | { type: "shuffle_teams" }
  | { type: "start" }
  /** On turn. `slot` is 0..2, fixed during the hand. `faceDown` only from the 2nd trick on. */
  | { type: "play"; slot: number; faceDown?: boolean }
  /** On turn: asks truco (or the next raise). As the responder: raises instead of accepting. */
  | { type: "raise" }
  /** Responder of a raise; in `decision`, the decider plays the hand. */
  | { type: "accept" }
  /** Responder of a raise; in `decision`, the decider gives it up. */
  | { type: "run" }
  /** Partner of the responder/decider: shown only on the phones of the team. */
  | { type: "suggest"; choice: SuggestionChoice }
  | { type: "taunt"; tauntId: string }
  /** Leader, `final`. `swapTeams`: back to `setup`; otherwise the same teams start right away. */
  | { type: "rematch"; swapTeams: boolean }
  /** Leader, `final`: goes to the room scoreboard now. */
  | { type: "finish" };

/** Public events: never carry a hidden card nor a suggestion (they are broadcast to every phone). */
export type GameEvent =
  | { type: "match_start"; variant: Variant }
  | { type: "hand_start"; hand: number; kind: HandKind; value: number; vira: Card | null }
  /** `manilha`: 1 (weakest) to 4 (zap), null for the others and for face down cards. */
  | { type: "played"; playerId: string; card: Card | null; manilha: number | null }
  | { type: "trick_end"; trick: number; winnerTeam: Team | null; winnerId: string | null }
  | { type: "raised"; playerId: string; raise: RaiseName; value: number }
  | { type: "accepted"; playerId: string; value: number }
  | { type: "ran"; playerId: string }
  | { type: "eleven_play"; playerId: string; value: number }
  | { type: "eleven_run"; playerId: string }
  | { type: "hand_end"; result: HandResult }
  | { type: "timeout"; playerId: string }
  | { type: "taunt"; playerId: string; tauntId: string }
  | { type: "game_over"; winnerTeam: Team }
  /** Only for the phone that sent a refused input. */
  | { type: "rejected"; playerId: string; message: string };

export interface LogEntry {
  seq: number;
  event: GameEvent;
}

export interface State {
  phase: Phase;
  options: MatchOptions;
  /** Table order; the team is `index % 2`. */
  seats: Seat[];
  /** Tentos of the match. */
  points: [number, number];
  /** Matches won since the game started, per player (rematches included). */
  wins: Record<string, number>;
  /** Matches finished since the game started. */
  matches: number;
  /** 1-based; 0 in setup. */
  hand: number;
  handKind: HandKind;
  dealerId: string;
  /** Secret: rest of the deck is never kept. Slot -> card, null once played. */
  hands: Record<string, (Card | null)[]>;
  /** Paulista only. */
  vira: Card | null;
  /** What the hand is worth now. */
  value: number;
  /** Team of the last accepted raise: it may not raise again. */
  lastRaiseTeam: Team | null;
  pending: Pending | null;
  /** 1 to 3 tricks; the last one is the current. */
  tricks: Trick[];
  /** Who plays (also while a raise waits for an answer). */
  turnId: string;
  /** In `decision`. */
  deciderId: string | null;
  /** Of the team that answers now, by player. Cleared when answered. */
  suggestions: Record<string, SuggestionChoice>;
  /** Grows whenever somebody else has to act (or the same one again). */
  turnSeq: number;
  result: HandResult | null;
  winnerTeam: Team | null;
  /** The TV dropped: clocks stopped and inputs refused. */
  paused: boolean;
  /** Room time of the last taunts of each player. */
  taunts: Record<string, number[]>;
  log: LogEntry[];
}

export interface SeatInfo {
  playerId: string;
  /** From the state: valid even after the player left the room. */
  name: string;
  team: Team;
  /** Bot, or somebody who left and is played by the bot brain. */
  auto: boolean;
  gone: boolean;
  /** Cards still in hand. */
  cardCount: number;
  isDealer: boolean;
  /** Has to act now: play, answer a raise or decide the 11/10 hand. */
  isActing: boolean;
}

/** What everybody may see. The TV gets exactly this. */
export interface HostView {
  phase: Phase;
  options: MatchOptions;
  seats: SeatInfo[];
  points: [number, number];
  wins: Record<string, number>;
  matches: number;
  hand: number;
  handKind: HandKind;
  /** Paulista only (always null in Mineiro). */
  vira: Card | null;
  /** Rank of the manilhas in Paulista; null in Mineiro (they are fixed). */
  manilhaRank: Rank | null;
  value: number;
  pending: Pending | null;
  tricks: Trick[];
  /** Null when nobody has to act. */
  actingId: string | null;
  turnSeq: number;
  /** Duration, not a timestamp. Null without a limit or when nobody has to act. */
  turnRemainingMs: number | null;
  paused: boolean;
  /** Waiting for a dropped human who has to act. */
  absent: { playerId: string; name: string; inMs: number } | null;
  result: HandResult | null;
  winnerTeam: Team | null;
  log: LogEntry[];
}

export interface HandSlot {
  slot: number;
  /** Null: blind card (Paulista, 11 to 11). */
  card: Card | null;
  /** 1 to 4; null for the others and for blind cards. */
  manilha: number | null;
}

export interface PlayerView extends HostView {
  spectator: boolean;
  /** Leader of the table: sets up the match and picks the rematch. */
  canConfigure: boolean;
  leaderName: string | null;
  myTeam: Team | null;
  /** Cards still in my hand. */
  handSlots: HandSlot[];
  /** Cards of the partners: only for the deciding team during `decision` (null otherwise). */
  partnerHands: { playerId: string; cards: Card[] }[] | null;
  canPlay: boolean;
  canPlayFaceDown: boolean;
  /** The raise I may ask for now (on turn, or as the responder); null when not allowed. */
  raise: { name: RaiseName; value: number } | null;
  /** I am the one who answers the raise or decides the 11/10 hand. */
  canAnswer: boolean;
  /** What the opponents win if my team runs now (only while my team answers/decides). */
  runCost: number | null;
  /** I may suggest (partner of who answers). */
  canSuggest: boolean;
  /** Of my team only. */
  suggestions: { playerId: string; choice: SuggestionChoice }[];
  /** 0 = may taunt now; null = not now (setup, spectator). */
  tauntWaitMs: number | null;
}

const EVENT_TYPES: ReadonlySet<string> = new Set<GameEvent["type"]>([
  "match_start",
  "hand_start",
  "played",
  "trick_end",
  "raised",
  "accepted",
  "ran",
  "eleven_play",
  "eleven_run",
  "hand_end",
  "timeout",
  "taunt",
  "game_over",
  "rejected",
]);

export function isGameEvent(value: unknown): value is GameEvent {
  if (typeof value !== "object" || value === null) return false;
  const type = (value as { type?: unknown }).type;
  return typeof type === "string" && EVENT_TYPES.has(type);
}
