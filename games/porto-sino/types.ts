/**
 * Shared contract of Porto Sino (bluffing in a harbor town). Safe to import from host, controller
 * and tutorial: the engine (rules.ts/server.ts) produces these shapes and the UI only reads them.
 */

export const CHARACTERS = ["treasurer", "shadow", "smuggler", "spy", "guardian"] as const;
export type Character = (typeof CHARACTERS)[number];

export const ACTION_KINDS = ["odd_job", "aid", "coup", "tax", "strike", "steal", "swap"] as const;
/** Bico, Ajuda do Porto, Golpe, Tesoureiro, Sombra, Contrabandista, Espiã. */
export type ActionKind = (typeof ACTION_KINDS)[number];

export interface Card {
  /** Unique in the deck. Only ever sent to its owner. */
  id: string;
  character: Character;
}

export interface MatchOptions {
  /** One of `TURN_CHOICES_MS`. */
  turnMs: number;
  /** One of `REACT_CHOICES_MS`. */
  reactMs: number;
}

/**
 * - `turn`: `turnId` chooses an action.
 * - `react`: a window is open (`window`).
 * - `reveal`: a challenge is being settled (`reveal`); `honest` is null during the suspense.
 * - `lose`: `loss.playerId` chooses which influence to lose.
 * - `exchange`: the actor chooses which cards to keep.
 * - `show`: what just happened stays on screen for a moment.
 */
export type Phase = "setup" | "turn" | "react" | "reveal" | "lose" | "exchange" | "show" | "final";

export type WindowStage = "challenge_action" | "block" | "challenge_block";

/** Why an influence was lost: Golpe, Sombra, wrong challenge, caught bluffing. */
export type LossReason = "coup" | "strike" | "wrong_challenge" | "bluff";

/** The action on the table. */
export interface ActionInfo {
  actorId: string;
  kind: ActionKind;
  targetId: string | null;
  /** Claimed after the declaration; null while nobody blocked. */
  block: { byId: string; character: Character } | null;
}

/** Challenge being settled. */
export interface RevealInfo {
  claimantId: string;
  challengerId: string;
  character: Character;
  /** The claim under challenge is the block, not the action. */
  ofBlock: boolean;
  /** Null during the suspense: nobody (not even the phones) knows yet. */
  honest: boolean | null;
}

export type Input =
  /** Leader, `setup`. Only what changed. */
  | { type: "set_options"; options: Partial<MatchOptions> }
  | { type: "start" }
  | { type: "act"; kind: ActionKind; targetId?: string }
  /** `seq` is the window it answers: a late tap never lands on the next one. */
  | { type: "challenge"; seq: number }
  | { type: "block"; seq: number; character: Character }
  | { type: "pass"; seq: number }
  | { type: "lose"; cardId: string }
  | { type: "exchange"; keepIds: string[] }
  /** Leader. */
  | { type: "pause" }
  | { type: "resume" }
  /** Leader, `final`. */
  | { type: "rematch" }
  | { type: "finish" };

/** Public events: never carry a hidden card. */
export type GameEvent =
  | { type: "match_start"; firstId: string }
  | { type: "declared"; playerId: string; kind: ActionKind; targetId: string | null }
  | { type: "block"; playerId: string; character: Character; kind: ActionKind; actorId: string }
  | { type: "challenge"; playerId: string; claimantId: string; character: Character }
  /** End of the suspense. Honest: the card goes back to the deck and another one is drawn. */
  | { type: "revealed"; claimantId: string; challengerId: string; character: Character; honest: boolean }
  | { type: "lost"; playerId: string; character: Character; reason: LossReason }
  | { type: "eliminated"; playerId: string; place: number }
  | { type: "gained"; playerId: string; coins: number; kind: ActionKind }
  | { type: "stole"; playerId: string; targetId: string; coins: number }
  | { type: "exchanged"; playerId: string }
  /** The block stood: the action has no effect. */
  | { type: "blocked"; playerId: string; actorId: string; kind: ActionKind }
  | { type: "refunded"; playerId: string; coins: number }
  /** The target was out before the effect. */
  | { type: "fizzled"; playerId: string; kind: ActionKind }
  | { type: "left"; playerId: string }
  | { type: "game_over"; winnerId: string }
  /** Only for the phone that sent a refused input. */
  | { type: "rejected"; playerId: string; message: string };

export interface LogEntry {
  seq: number;
  event: GameEvent;
}

/** What a seat is doing in the open window. */
export type Reaction = "thinking" | "passed";

export interface SeatInfo {
  playerId: string;
  name: string;
  coins: number;
  /** Number of influences still face down. */
  hidden: number;
  /** Lost influences, in order. */
  revealed: Character[];
  isTurn: boolean;
  eliminated: boolean;
  /** Left the room for good. */
  gone: boolean;
  /** Disconnected for a while: passes at once. */
  away: boolean;
  /** Null when the open window is not for this seat. */
  reaction: Reaction | null;
  /** Place in this match (1 = winner); null while still playing. */
  place: number | null;
  /** Matches won since the lobby. */
  wins: number;
}

export type PauseReason = "leader" | "tv";

/** What everybody may see. The TV gets exactly this. */
export interface HostView {
  phase: Phase;
  options: MatchOptions;
  paused: PauseReason | null;
  /** 1 in the first match, 2 in the first rematch... */
  match: number;
  /** In turn order (clockwise). */
  seats: SeatInfo[];
  turnId: string | null;
  turnSeq: number;
  deckCount: number;
  /** Kept until the next turn starts. */
  action: ActionInfo | null;
  window: {
    seq: number;
    stage: WindowStage;
  } | null;
  reveal: RevealInfo | null;
  loss: { playerId: string; reason: LossReason } | null;
  /** Null without a running clock. `remainingMs` is a duration, not a timestamp; frozen while paused. */
  clock: { seq: number; remainingMs: number; totalMs: number } | null;
  winnerId: string | null;
  leaderId: string | null;
  leaderName: string | null;
  log: LogEntry[];
}

/** An action the player may take right now. */
export interface ActionOption {
  kind: ActionKind;
  /** Who may be the target; null when the action has none. */
  targetIds: string[] | null;
}

export interface PlayerView extends HostView {
  /** Not a seat of this match. */
  spectator: boolean;
  isLeader: boolean;
  /** Influences still face down. */
  hand: Card[];
  coins: number;
  /** Empty out of my turn. Only the valid ones. */
  actions: ActionOption[];
  /** 10 coins or more: `actions` only has the Golpe. */
  mustCoup: boolean;
  /** The open window, while I may still answer. The same for everybody: it never depends on my cards. */
  react: { seq: number; canChallenge: boolean; blockWith: Character[] } | null;
  /** I choose which card of `hand` to lose. */
  mustLose: boolean;
  /** Espiã: keep `keep` of `cards` (my hand plus the ones drawn). */
  exchange: { cards: Card[]; keep: number } | null;
}

const EVENT_TYPES: ReadonlySet<string> = new Set<GameEvent["type"]>([
  "match_start", "declared", "block", "challenge", "revealed", "lost", "eliminated", "gained",
  "stole", "exchanged", "blocked", "refunded", "fizzled", "left", "game_over", "rejected",
]);

export function isGameEvent(value: unknown): value is GameEvent {
  if (typeof value !== "object" || value === null) return false;
  const type = (value as { type?: unknown }).type;
  return typeof type === "string" && EVENT_TYPES.has(type);
}
