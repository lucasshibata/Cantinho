import type { Deck } from "./board";

/** Shared contract of Magnatas. Safe to import from host and controller. */

export interface MatchOptions {
  /** Time limit; null = "Clássico" (until one player is left). */
  minutes: number | null;
  startCash: number;
  /** Auction when the player declines a property. */
  auction: boolean;
  /** Taxes and card payments to the bank pile up at "Praça Livre". */
  pot: boolean;
  /** The spaces, but the corners, are in a new order in each match. */
  shuffle: boolean;
  /** Decision clocks (auctions and disconnected players always have one). */
  clock: boolean;
}

/**
 * What the match is waiting for.
 * setup -> pick -> order -> (jail | roll) -> show... -> buy? -> free -> next player... -> final.
 * `auction`, `trade` and `debt` interrupt the turn, which then goes on where it was.
 * `pick`: everybody chooses a piece at the same time. `order` and `show` are animations: nobody can act.
 */
export type Phase =
  "setup" | "pick" | "order" | "jail" | "roll" | "show" | "buy" | "free" | "auction" | "trade" | "debt" | "final";

export interface Seat {
  playerId: string;
  bot: boolean;
  /** The piece on the board, index in `TOKENS`. Null until chosen (`pick`). */
  token: number | null;
  cash: number;
  position: number;
  jailed: boolean;
  /** Failed attempts at a double in this stay. */
  attempts: number;
  /** "Saída Livre" cards, by the deck each one goes back to. */
  jailCards: Deck[];
  out: "bankrupt" | "quit" | null;
  /** 1 for the first player out, 2 for the next... 0 while playing. */
  outOrder: number;
}

export interface Holding {
  /** Null = the bank. */
  ownerId: string | null;
  /** 0 to 4 houses, 5 = hotel. */
  level: number;
  mortgaged: boolean;
}

/** One side of a trade. */
export interface Goods {
  cash: number;
  properties: number[];
  jailCards: number;
}

export interface Trade {
  /** Changes with every offer and counteroffer. */
  id: number;
  /** Who made the offer on the table and who has to answer. A counteroffer swaps them. */
  proposerId: string;
  responderId: string;
  /** From the proposer's point of view. */
  give: Goods;
  want: Goods;
}

export type PayReason = "rent" | "tax" | "card" | "jail";

export interface Debt {
  debtorId: string;
  /** Empty = the bank. */
  creditorIds: string[];
  /** For each creditor (or for the bank). */
  each: number;
  reason: PayReason;
}

export interface Auction {
  property: number;
  /** 0 = no bids yet. */
  price: number;
  leaderId: string | null;
  /** Who declined it and gets the commission; null when it comes from somebody who left. */
  declinedBy: string | null;
}

export type ArrestReason = "doubles" | "space" | "card";

/** What the match still has to do, in order. Some of these stop to wait for somebody. */
export type Task =
  | { type: "show"; ms: number }
  /** The dice landed: writes the result in the history. */
  | { type: "rolled" }
  | { type: "walk"; steps: number }
  | { type: "salary" }
  | { type: "land"; doubleRent: boolean }
  /** Effect of `state.card`. */
  | { type: "card" }
  | { type: "receive"; amount: number }
  | { type: "pay"; debt: Debt }
  | { type: "leave_jail"; how: "double" | "fee" }
  | { type: "arrest"; why: ArrestReason }
  | { type: "after_roll"; again: boolean }
  | { type: "auction"; property: number; declinedBy: string | null }
  | { type: "next_turn" }
  /** Back to a decision that was interrupted. `leftMs` null = no clock. */
  | { type: "resume"; phase: Phase; actorId: string | null; leftMs: number | null; limitMs: number };

/** Things that happened, for the history, the texts and the sounds. All of them public. */
export type GameEvent =
  | { type: "rolled"; playerId: string; dice: [number, number] }
  | { type: "salary"; playerId: string }
  | {
      type: "bought";
      playerId: string;
      property: number;
      price: number;
      auction: boolean;
      /** Auctions: what whoever declined the property received. */
      commission: { toId: string; amount: number } | null;
    }
  /** An auction without bids. */
  | { type: "unsold"; property: number }
  /** `space`: where the debtor is (the property of a rent). `each` for each one in `toIds`; [] = bank. */
  | { type: "paid"; playerId: string; toIds: string[]; each: number; reason: PayReason; space: number }
  /** Card money from the bank. */
  | { type: "received"; playerId: string; amount: number }
  | { type: "pot"; playerId: string; amount: number }
  | { type: "card"; playerId: string; deck: Deck; card: number }
  | { type: "arrested"; playerId: string; why: ArrestReason }
  | { type: "freed"; playerId: string; how: "double" | "fee" | "card" }
  | { type: "no_double"; playerId: string }
  /** `level`: after the change. */
  | { type: "built" | "sold"; playerId: string; property: number; level: number }
  | { type: "mortgaged" | "redeemed"; playerId: string; property: number }
  /** `give` and `want` from the point of view of `playerId`. */
  | { type: "traded"; playerId: string; withId: string; give: Goods; want: Goods }
  | { type: "trade_refused"; playerId: string; byId: string }
  /** Accepted, but somebody no longer had what was offered. */
  | { type: "trade_void"; playerId: string; withId: string }
  | { type: "bankrupt"; playerId: string; toIds: string[] }
  | { type: "quit"; playerId: string }
  | { type: "last_round" };

export type LogEntry = GameEvent & { seq: number };

export interface Motion {
  seq: number;
  playerId: string;
  from: number;
  /** Spaces stepped on; only the jail when the pawn is arrested (`jump`). */
  path: number[];
  jump: boolean;
}

export interface DrawnCard {
  seq: number;
  playerId: string;
  deck: Deck;
  /** Index in `DECKS[deck]`. */
  card: number;
}

export interface State {
  phase: Phase;
  /** In `pick`: everybody has a piece, the match is about to start. */
  pickDone: boolean;
  options: MatchOptions;
  /** In turn order once the match starts. */
  seats: Seat[];
  /** Space id at each position (`Seat.position`, `Motion`). Everything else uses space ids. */
  layout: number[];
  /** By space id, only the 28 properties. */
  holdings: Record<number, Holding>;
  decks: Record<Deck, number[]>;
  turnId: string;
  round: number;
  /** Doubles in a row in this turn. */
  doubles: number;
  /** Trades proposed in this turn. */
  proposals: number;
  /** In `free`: a double gives another roll. */
  again: boolean;
  dice: [number, number] | null;
  rollSeq: number;
  tasks: Task[];

  /** Who has to decide (null = an animation, or everybody in an auction). */
  actorId: string | null;
  /** Grows at every new wait: one timer (and one bot plan) per step. */
  stepSeq: number;
  /** Room time when the clock acts by itself; null = no clock. */
  endsAt: number | null;
  /** Whole length of the current clock, for the bar. */
  limitMs: number;
  /** Since when `actorId` is disconnected. */
  droppedAt: number | null;

  auction: Auction | null;
  trade: Trade | null;
  debt: Debt | null;
  /** Counter for `Trade.id`, `Motion.seq` and `DrawnCard.seq`. */
  seq: number;
  pot: number;
  motion: Motion | null;
  /** Last card of this turn. */
  card: DrawnCard | null;
  /** Null in "Clássico" and in `setup`. */
  matchEndsAt: number | null;
  lastRound: boolean;
  log: LogEntry[];
  logSeq: number;
}

export type Input =
  /** VIP, `setup`. Only what changed. */
  | { type: "set_options"; options: Partial<MatchOptions> }
  | { type: "start" }
  /** `pick`: confirms a piece, for good. */
  | { type: "pick"; token: number }
  /** Also the attempt at a double in jail and the extra roll after a double. */
  | { type: "roll" }
  | { type: "jail_pay" }
  | { type: "jail_card" }
  | { type: "buy" }
  | { type: "decline" }
  /** `price`: the bid the phone was showing, so a late tap never bids more than it meant to. */
  | { type: "bid"; price: number; raise: number }
  /** `level`: the one the phone was showing, so a double tap acts once. */
  | { type: "build" | "sell"; property: number; level: number }
  | { type: "mortgage" | "redeem"; property: number }
  | { type: "propose"; toId: string; give: Goods; want: Goods }
  /** `give` and `want` from the point of view of who sends the counteroffer. */
  | { type: "counter"; tradeId: number; give: Goods; want: Goods }
  | { type: "answer"; tradeId: number; accept: boolean }
  /** `debt`: sells and mortgages what is needed right now, or goes bankrupt. */
  | { type: "liquidate" }
  | { type: "end" }
  | { type: "quit" };

/** Only for the phone that sent a refused input. */
export interface RejectedEvent {
  type: "rejected";
  playerId: string;
  message: string;
}

export function isRejected(value: unknown): value is RejectedEvent {
  return typeof value === "object" && value !== null && (value as { type?: unknown }).type === "rejected";
}

export interface SeatInfo {
  playerId: string;
  token: number | null;
  cash: number;
  position: number;
  jailed: boolean;
  jailCards: number;
  out: Seat["out"];
  /** How many. */
  properties: number;
}

export interface PropertyInfo extends Holding {
  id: number;
  /** Rent charged now; null for the bank, mortgaged ones and utilities (these depend on the dice). */
  rent: number | null;
}

export interface Standing {
  playerId: string;
  /** Ties share the place. Null = gave up, no place. */
  place: number | null;
  /** cash + land + buildings. */
  worth: number;
  cash: number;
  /** Properties at full price, or half when mortgaged. */
  land: number;
  buildings: number;
  /** How many. */
  properties: number;
  out: Seat["out"];
}

export interface HostView {
  phase: Phase;
  pickDone: boolean;
  options: MatchOptions;
  /** In turn order. */
  seats: SeatInfo[];
  /** Space id at each position of the board. */
  layout: number[];
  /** All 28, by id. */
  properties: PropertyInfo[];
  /** Null in `setup`, `pick`, `order` and `final`. */
  turnId: string | null;
  /** Who has to decide now. */
  actorId: string | null;
  round: number;
  again: boolean;
  stepSeq: number;
  /** Duration; null = no clock, or an animation. */
  remainingMs: number | null;
  limitMs: number;
  dice: [number, number] | null;
  rollSeq: number;
  motion: Motion | null;
  card: DrawnCard | null;
  auction: Auction | null;
  /** The terms are secret until both agree. */
  trade: { proposerId: string; responderId: string } | null;
  /** `total`: for all creditors. `missing`: what the debtor still has to raise. */
  debt: (Debt & { total: number; missing: number }) | null;
  pot: number;
  matchRemainingMs: number | null;
  lastRound: boolean;
  /** Oldest first. */
  log: LogEntry[];
  /** Only in `final`, best first. */
  standings: Standing[];
}

export type ManageAction = "build" | "sell" | "mortgage" | "redeem";

/** Why each button is blocked (pt-BR); null = it can be used now. */
export type Blocked = Record<ManageAction, string | null>;

export interface PlayerView extends HostView {
  /** Not playing: arrived late, went bankrupt or gave up. */
  spectator: boolean;
  canConfigure: boolean;
  /** By space id, only the player's own properties. */
  blocked: Record<number, Blocked>;
  /** Null = may propose a trade now. */
  proposeBlocked: string | null;
  proposalsLeft: number;
  /** Properties that can't be traded, whoever owns them (buildings in the group). */
  untradable: number[];
  /** With the terms, only for the two sides. */
  myTrade: Trade | null;
  /** Most the player can raise by selling and mortgaging everything. */
  maxRaise: number;
}
