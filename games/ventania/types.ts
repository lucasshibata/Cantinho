/**
 * Shared contract of Ventania. Safe to import from host and controller: the engine produces these
 * shapes, the UI and the bots only read them.
 *
 * Vocabulary (pt-BR on screen): isle = "ilha", cloud = "nuvem", bridge = "ponte de nuvem",
 * base = "base" (outpost = "posto", village = "vila", citadel = "cidadela"), guardian =
 * "Guardião dos Céus" (a sky dragon), lair = "Caverna do Guardião", tribute = "tributo",
 * order = "encomenda", invention = "invento", prestige = "Prestígio", guild = "guilda", bank = "banco".
 *
 * SECRETS. Everything in `PublicView` and in `GameEvent` reaches every device in the room. The
 * content of hands, invention cards, directed offers, what was stolen or paid as tribute, the order
 * of any deck and the reasons why an input was refused may only appear in the `PrivateView` of the
 * player they belong to. `room.emit` is a BROADCAST: never put any of that in an event.
 */
import type { MapSize } from "./map";

export type Resource = "cloth" | "copper" | "seeds" | "glass" | "amber";
export const RESOURCES: readonly Resource[] = ["cloth", "copper", "seeds", "glass", "amber"];
/** Always has the five keys, integers >= 0. */
export type Bundle = Record<Resource, number>;

/* ---------------------------------- cards ---------------------------------- */

export interface OrderCard {
  id: string;
  name: string;
  cost: Bundle;
  prestige: 1 | 2 | 3;
}

export type InventionKind =
  /** Fole de Bolso: take 2 resources of your choice. */
  | "bellows"
  /** Novelo de Nuvem: your next bridge this turn is free. */
  | "rope"
  /** Selo do Mercador: your next 2 bank trades this turn are 1 for 1. */
  | "seal"
  /** Flauta do Guardião: move the Guardian now (and steal), without tribute. */
  | "flute"
  /** Vale-Encomenda: your next order this turn needs 1 unit less of its most demanded resource. */
  | "voucher";

export interface InventionCard {
  /** `<kind>-<n>`. */
  id: string;
  kind: InventionKind;
}

/* ---------------------------------- state ---------------------------------- */

export type Phase =
  /** The leader (VIP) chooses the time of the turns and starts. No clock. */
  | "setup"
  /** Snake order: each turn is one free outpost plus one free bridge that leaves it. */
  | "placement"
  /** The active player taps to roll the 2 dice. */
  | "roll"
  /** Dice, and what they produced, on the TV. */
  | "dice"
  /** After a 7: whoever holds too much chooses what to pay. Several players at the same time. */
  | "tribute"
  /** The active player moves the Guardian (after a 7, or with the flute). */
  | "guardian"
  /** The active player trades, builds, delivers and plays inventions, in any order. */
  | "turn"
  | "final";

/** Time to trade and build in each turn; null = no limit. One of `TURN_CHOICES`. */
export type TurnSeconds = 90 | 120 | 180 | 300 | null;

/** Level 1, 2 and 3 of a base. */
export type BaseKind = "outpost" | "village" | "citadel";

export interface Isle {
  /** null = the Guardian's cave. */
  resource: Resource | null;
  /** 2 to 12, never 7; null = the cave. */
  number: number | null;
}
/** One per cloud at most. */
export interface Base {
  cloudId: string;
  playerId: string;
  kind: BaseKind;
}
/** One per edge at most. */
export interface Bridge {
  edgeId: string;
  playerId: string;
}

export type BuildAction =
  | { kind: "bridge"; edgeId: string }
  /** outpost: an empty cloud. village: over my outpost. citadel: over my village. */
  | { kind: BaseKind; cloudId: string }
  | { kind: "order"; orderId: string }
  /** Buys a card from the deck (it can be played from the next turn on). */
  | { kind: "invention" };
export type BuildKind = BuildAction["kind"];

export interface Offer {
  id: string;
  fromId: string;
  /** null = to everyone (only from the active player). Otherwise one of the two is the active one. */
  toId: string | null;
  /** What `fromId` gives. */
  give: Bundle;
  /** What `fromId` wants. */
  want: Bundle;
  /** Hidden from these players (they refused or countered it). */
  refusedBy: string[];
  /** It answers another offer (UI label "Contraproposta"). */
  isCounter: boolean;
}

/** Public record of what happened in the current turn. */
export type LogAction =
  | { kind: "bridge"; edgeId: string }
  | { kind: BaseKind; cloudId: string }
  | { kind: "order"; card: OrderCard }
  /** Bought. */
  | { kind: "invention" }
  | { kind: "played"; invention: InventionKind }
  /** null = the bank. No contents: they are private. */
  | { kind: "trade"; withId: string | null }
  | { kind: "tribute"; count: number }
  /** `victimId`: who lost 1 resource (null = nobody to steal from). */
  | { kind: "guardian"; isleId: string; victimId: string | null };
export type LogEntry = LogAction & {
  id: string;
  playerId: string;
};

/** What a played invention still gives this turn; reset at the start of every turn. */
export interface TurnPerks {
  inventionsPlayed: number;
  freeBridge: boolean;
  sealTrades: number;
  voucher: boolean;
}

export interface OrderSlot {
  card: OrderCard;
  /** Delivered this turn; replaced when the turn ends. */
  deliveredBy: string | null;
}

export interface Production {
  isleId: string;
  cloudId: string;
  playerId: string;
  resource: Resource;
  amount: number;
}

export interface FinalRow {
  playerId: string;
  /** 1-based; ties share the place. */
  place: number;
  prestige: number;
  ordersDelivered: number;
  resourceCount: number;
  winner: boolean;
}

export interface State {
  phase: Phase;
  /** Goes up on every phase change and every placement turn. */
  phaseSeq: number;
  /** In `room.now()` time; null = no clock. */
  deadlineAt: number | null;
  /** Length of the running clock. */
  phaseMs: number;
  /** The running clock was cut because the awaited player is gone. */
  absentClock: boolean;
  turnSeconds: TurnSeconds;
  /** 0 during setup and placement. */
  round: number;
  /** Seat order never changes (it defines the guild); removed seats stay here. */
  seatIds: string[];
  removedIds: string[];
  /** Active seats in turn order (drawn at the start). */
  turnOrder: string[];
  /** Whose turn it is; null outside the turns. */
  activeId: string | null;
  mapSize: MapSize;
  /** By isle id. */
  isles: Record<string, Isle>;
  bases: Base[];
  bridges: Bridge[];
  /** Isle where the Guardian is: it produces nothing. */
  guardian: string;
  /** SECRET. */
  hands: Record<string, Bundle>;
  ordersDelivered: Record<string, number>;
  /** Prestige earned with orders. */
  orderPrestige: Record<string, number>;
  /** Player ids still to place, in order (snake); [0] is on turn. */
  placementQueue: string[];
  dice: [number, number] | null;
  /** What the last roll produced. */
  production: Production[];
  /** Units each player still has to pay. */
  tribute: Record<string, number>;
  /** Time left of the turn interrupted by the flute; null = the Guardian came from a 7. */
  turnLeftMs: number | null;
  offers: Offer[];
  /** Current turn, oldest first. */
  log: LogEntry[];
  /** Of the active player. */
  perks: TurnPerks;
  orderDeck: OrderCard[];
  orderDiscard: OrderCard[];
  /** Always OPEN_ORDERS slots. */
  orders: OrderSlot[];
  inventionDeck: InventionCard[];
  inventionDiscard: InventionCard[];
  /** SECRET. */
  inventions: Record<string, InventionCard[]>;
  /** Card ids bought in this turn: not playable yet. SECRET. */
  freshInventions: string[];
  /** When each disconnected human dropped. */
  goneAt: Record<string, number>;
  /** Last private message per player. SECRET. */
  notices: Record<string, Notice>;
  /** Last request ids per player (idempotency). */
  seenRequests: Record<string, string[]>;
  /** Counter behind offer, log and notice ids. */
  nextId: number;
  ranking: FinalRow[] | null;
}

export interface Notice {
  id: number;
  tone: "good" | "bad";
  /** pt-BR. */
  message: string;
}

/* ---------------------------------- inputs ---------------------------------- */

export type Command =
  /* setup, only the leader */
  | { type: "set_time"; turnSeconds: TurnSeconds }
  | { type: "start" }
  /** placement, on turn */
  | { type: "place"; cloudId: string; edgeId: string }
  /** roll, on turn */
  | { type: "roll" }
  /** tribute, when I owe: exactly `mine.tribute` units */
  | { type: "pay_tribute"; give: Bundle }
  /** guardian, on turn. `victimId` is required when the isle has victims. */
  | { type: "move_guardian"; isleId: string; victimId: string | null }
  /* turn, any player (one of the two sides must be the active player) */
  | { type: "create_offer"; toId: string | null; give: Bundle; want: Bundle }
  | { type: "cancel_offer"; offerId: string }
  | { type: "accept_offer"; offerId: string }
  | { type: "refuse_offer"; offerId: string }
  /** Sends a new offer back to the author; `give` is what the sender of this command gives. */
  | { type: "counter_offer"; offerId: string; give: Bundle; want: Bundle }
  /* turn, active player only */
  /** One trade: pays the current rate of `give` and gets 1 `get`. */
  | { type: "bank_trade"; give: Resource; get: Resource }
  /** `picks`: only bellows (exactly BELLOWS_PICKS, repeats allowed). */
  | { type: "play_invention"; cardId: string; picks?: Resource[] }
  | { type: "build"; action: BuildAction }
  | { type: "end_turn" };

/** `reqId` is made by the client once per intention; a repeated id is ignored by the server. */
export type Input = Command & { reqId: string };

/* ---------------------------------- views ---------------------------------- */

export interface SeatView {
  playerId: string;
  /** Index in `GUILDS` (texts.ts): name and symbol. The color is the player's room color. */
  guild: number;
  prestige: number;
  resourceCount: number;
  inventionCount: number;
  ordersDelivered: number;
  removed: boolean;
}

export interface PublicView {
  phase: Phase;
  phaseSeq: number;
  /** Chosen by `leaderId` in `setup`. */
  turnSeconds: TurnSeconds;
  /** Who chooses the time and starts (the VIP); null = nobody can. */
  leaderId: string | null;
  /** null = no clock (or paused). */
  remainingMs: number | null;
  phaseMs: number;
  /** Clocks are stopped because no human is connected. */
  paused: boolean;
  round: number;
  /** Which board (`mapOf`). */
  mapSize: MapSize;
  isles: Record<string, Isle>;
  bases: Base[];
  bridges: Bridge[];
  /** Empty clouds too close to a base: nobody can build there. */
  crowdedClouds: string[];
  /** Isle id. */
  guardian: string;
  /** Seat order. */
  seats: SeatView[];
  /** Active seats in turn order. */
  turnOrder: string[];
  /** Whose turn it is (placement included); null in setup and final. */
  activeId: string | null;
  /** Placements still to do, counting the current one; null outside placement. */
  placementsLeft: number | null;
  /** 2 = the order is coming back, and this outpost gives resources; null outside placement. */
  placementRound: 1 | 2 | null;
  /** From `dice` until the end of the turn; null in `roll`. */
  dice: [number, number] | null;
  /** What this roll produced (same lifetime as `dice`). */
  production: Production[];
  /** Who still owes tribute, and how much. */
  tribute: { playerId: string; count: number }[];
  /** Offers to everyone. */
  publicOffers: Offer[];
  /** This turn, oldest first. */
  log: LogEntry[];
  orders: OrderSlot[];
  /** The player everyone waits for is disconnected; `inMs` until the server moves on (0 = now). */
  absent: { playerId: string; name: string; inMs: number } | null;
  ranking: FinalRow[] | null;
}

export type HostView = PublicView;

export interface BuildOption {
  kind: BuildKind;
  /** null for orders (each one has its own). */
  cost: Bundle | null;
  /** pt-BR reason ("Falta 1 Cobre", "Nenhum caminho livre na sua rede"); null = possible. */
  blocked: string | null;
  /** Valid edge ids (bridge) or cloud ids (bases); empty for the others and when blocked. */
  targets: string[];
}

export interface OrderOption {
  orderId: string;
  /** With the voucher discount, if it applies. */
  cost: Bundle;
  blocked: string | null;
}

export interface PrivateView {
  resources: Bundle;
  /** placement on my turn: free clouds, each with its free edges. */
  placement: { cloudId: string; edgeIds: string[] }[] | null;
  /** `roll` phase and it is my turn. */
  canRoll: boolean;
  /** What the dice gave me; null outside `dice`. */
  gains: Bundle | null;
  /** Units I still have to pay; 0 = nothing. */
  tribute: number;
  /** `guardian` phase on my turn: where it may go, and who can be robbed there. */
  guardian: { isleId: string; victims: string[] }[] | null;
  /** `turn` phase only, for every player at the table. */
  trade: {
    /** Mine, any target. */
    myOffers: Offer[];
    /** To me or to everyone, not refused by me, from others. `blocked`: why I can't accept. */
    incoming: { offer: Offer; blocked: string | null }[];
    /** Why I can't create another offer; null = can. */
    offerBlocked: string | null;
    /** Who I may address an offer to (the active player: everyone; the others: only the active one). */
    partners: string[];
    /** I may offer to everyone at once (active player). */
    canOfferAll: boolean;
  } | null;
  /** `turn` phase on my turn. */
  build: {
    options: BuildOption[];
    orders: OrderOption[];
    /** Units I pay for 1 at the bank now. */
    bankRate: number;
    /** Trades left at the seal rate (0 = none). */
    sealTrades: number;
  } | null;
  /** My cards, always visible. `blocked`: why I can't play it now. */
  inventions: { card: InventionCard; blocked: string | null }[];
  /** Last message for me; show it when `id` changes. */
  notice: Notice | null;
}

export interface PlayerView extends PublicView {
  /** null = spectator, or left the match. */
  mine: PrivateView | null;
}

/* ---------------------------------- events ---------------------------------- */

/** Broadcast to every device: public facts only, for sounds. Visuals come from the views. */
export type GameEvent =
  | { type: "phase"; phase: Phase }
  | { type: "placed"; playerId: string }
  | { type: "rolled"; total: number }
  | { type: "trade"; aId: string; bId: string | null }
  | { type: "invention_played"; playerId: string; kind: InventionKind }
  | { type: "built"; playerId: string; kind: BuildKind }
  | { type: "guardian_moved"; stole: boolean };

const EVENT_TYPES: ReadonlySet<string> = new Set([
  "phase",
  "placed",
  "rolled",
  "trade",
  "invention_played",
  "built",
  "guardian_moved",
]);
export function isGameEvent(value: unknown): value is GameEvent {
  if (typeof value !== "object" || value === null) return false;
  const type = (value as { type?: unknown }).type;
  return typeof type === "string" && EVENT_TYPES.has(type);
}
