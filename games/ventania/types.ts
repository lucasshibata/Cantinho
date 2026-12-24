/**
 * Shared contract of Ventania. Safe to import from host and controller. Owned by the coordinator:
 * the engine produces these shapes, the UI and the bots only read them.
 *
 * Vocabulary (pt-BR on screen): isle = "ilhota", bridge = "ponte", workshop = "oficina",
 * atelier = "ateliê", order = "encomenda", invention = "invento", fair = "Feira",
 * bazaar = "Grande Bazar", prestige = "Prestígio", guild = "guilda", bank = "banco".
 *
 * SECRETS. Everything in `PublicView` and in `GameEvent` reaches every device in the room. The
 * content of hands, invention cards, plans, votes, who picked which resource, directed offers, the
 * order of any deck and the reasons why an input was refused may only appear in the `PrivateView`
 * of the player they belong to. `room.emit` is a BROADCAST: never put any of that in an event.
 */
import type { Sector } from "./map";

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
  /** Corda Encantada: your next bridge this round is free. */
  | "rope"
  /** Selo do Bazar: your next 2 bank trades this round are 1 for 1. */
  | "seal"
  /** Cata-vento: your buildings in one sector (not in the storm) produce as a breeze now. */
  | "vane"
  /** Vale-Encomenda: your next order this round needs 1 unit less of its most demanded resource. */
  | "voucher";

export interface InventionCard {
  /** `<kind>-<n>`. */
  id: string;
  kind: InventionKind;
}

/* ---------------------------------- state ---------------------------------- */

export type Phase =
  /** Quick tutorial on the TV; ends when everyone is ready or by the clock. */
  | "intro"
  /** Snake order: each turn is one free workshop plus one free adjacent bridge. */
  | "placement"
  /** Wind revealed and production done; those who got nothing pick 1 resource. */
  | "wind"
  | "fair"
  | "planning"
  /** The TV shows one action every RESOLVE_STEP_MS. */
  | "resolution"
  | "round_end"
  | "storm_vote"
  | "storm_result"
  | "final";

export interface Building {
  nodeId: string;
  playerId: string;
  kind: "workshop" | "atelier";
}
export interface Bridge {
  edgeId: string;
  playerId: string;
}

export type PlannedAction =
  | { kind: "bridge"; edgeId: string }
  | { kind: "workshop"; nodeId: string }
  | { kind: "atelier"; nodeId: string }
  | { kind: "order"; orderId: string }
  | { kind: "invention" };
export type ActionKind = PlannedAction["kind"];

export interface Offer {
  id: string;
  fromId: string;
  /** null = to everyone. */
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

/** An action already shown on the TV. */
export interface ResolvedAction {
  playerId: string;
  /** 1st or 2nd action of the plan. */
  slot: 1 | 2;
  action: PlannedAction;
  ok: boolean;
  /** pt-BR, public (e.g. "A ilhota já está cheia"), null when ok. Never says what someone holds. */
  reason: string | null;
  /** Filled for orders, so that the TV can draw the card. */
  order: OrderCard | null;
  prestigeGained: number;
}

/** What a played invention still gives this round; reset at the start of every round. */
export interface RoundPerks {
  inventionsPlayed: number;
  freeBridge: boolean;
  sealTrades: number;
  voucher: boolean;
}

export interface OrderSlot {
  card: OrderCard;
  /** Delivered this round; replaced at the end of the round. */
  deliveredBy: string | null;
}

export interface TradeRecord {
  id: string;
  aId: string;
  /** null = the bank. */
  bId: string | null;
}

export interface Storm {
  sector: Sector;
  /** Last round in which the sector does not produce. */
  untilRound: number;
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
  /** 0 before the first wind. */
  round: number;
  /** Seat order never changes (it defines the guild); removed seats stay here. */
  seatIds: string[];
  removedIds: string[];
  /** Initiative of the current round (active seats). The drawn order at the start. */
  initiative: string[];
  /** Resource of every isle by node id. */
  isles: Record<string, Resource>;
  buildings: Building[];
  bridges: Bridge[];
  /** Everything a player holds, including what a plan reserved. SECRET. */
  hands: Record<string, Bundle>;
  /** Got the one-time prestige for linking to the Bazar. */
  bazaarLinked: string[];
  ordersDelivered: Record<string, number>;
  /** Prestige earned with orders. */
  orderPrestige: Record<string, number>;
  /** Player ids still to place, in order (snake); [0] is on turn. */
  placementQueue: string[];
  /** SECRET order; draw from the end. */
  windDeck: Sector[];
  windDiscard: Sector[];
  wind: { strong: Sector; breeze: Sector } | null;
  /** Units produced this round (`wind`), by building. */
  production: { nodeId: string; playerId: string; amount: number }[];
  /** Must still pick a resource in `wind`. */
  mustChoose: string[];
  offers: Offer[];
  trades: TradeRecord[];
  perks: Record<string, RoundPerks>;
  /** Played this fair. */
  playedInventions: { playerId: string; kind: InventionKind }[];
  /** What each player got from the wind this round. SECRET (it includes picked resources). */
  gains: Record<string, Bundle>;
  orderDeck: OrderCard[];
  orderDiscard: OrderCard[];
  /** Always OPEN_ORDERS slots. */
  orders: OrderSlot[];
  inventionDeck: InventionCard[];
  inventionDiscard: InventionCard[];
  /** SECRET. */
  inventions: Record<string, InventionCard[]>;
  /** SECRET until resolved. Nothing is paid before the action resolves: reserved = sum of costs. */
  plans: Record<string, PlannedAction[]>;
  readyIds: string[];
  /** Steps still to show, in order. SECRET. */
  resolutionQueue: { playerId: string; slot: 1 | 2; action: PlannedAction }[];
  resolved: ResolvedAction[];
  /** SECRET. */
  votes: Record<string, Sector>;
  storm: Storm | null;
  /** Last private message per player (refusals, "Fulano aceitou sua oferta"...). SECRET. */
  notices: Record<string, Notice>;
  /** Last request ids per player (idempotency). */
  seenRequests: Record<string, string[]>;
  /** Counter behind offer, trade and notice ids. */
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
  /** intro, fair, planning. Any other command of the same player sets their ready back to false. */
  | { type: "ready"; value: boolean }
  /** placement, on turn. */
  | { type: "place"; nodeId: string; edgeId: string }
  /** wind, when `mustChoose`. */
  | { type: "choose_resource"; resource: Resource }
  /* fair */
  | { type: "create_offer"; toId: string | null; give: Bundle; want: Bundle }
  | { type: "cancel_offer"; offerId: string }
  | { type: "accept_offer"; offerId: string }
  | { type: "refuse_offer"; offerId: string }
  /** Sends a new offer back to the author; `give` is what the sender of this command gives. */
  | { type: "counter_offer"; offerId: string; give: Bundle; want: Bundle }
  /** One trade: pays the current rate of `give` and gets 1 `get`. */
  | { type: "bank_trade"; give: Resource; get: Resource }
  /** `picks`: only bellows (exactly BELLOWS_PICKS, repeats allowed). `sector`: only vane. */
  | { type: "play_invention"; cardId: string; picks?: Resource[]; sector?: Sector }
  /* planning */
  | { type: "add_action"; action: PlannedAction }
  /** Also drops the later action if it is not possible without this one. */
  | { type: "remove_action"; index: number }
  /** storm_vote; may be changed until the end (ends when every connected player voted). */
  | { type: "vote"; sector: Sector };

/** `reqId` is made by the client once per intention; a repeated id is ignored by the server. */
export type Input = Command & { reqId: string };

/* ---------------------------------- views ---------------------------------- */

export interface SeatView {
  playerId: string;
  /** Index in `GUILDS` (texts.ts): name and symbol. The color is the player's room color. */
  guild: number;
  prestige: number;
  /** Total held, INCLUDING what a plan reserved (so that it gives no hint about the plan). */
  resourceCount: number;
  inventionCount: number;
  ordersDelivered: number;
  bazaarLinked: boolean;
  /** Ready (intro/fair/planning) or voted (storm_vote). */
  ready: boolean;
  removed: boolean;
}

export interface PublicView {
  phase: Phase;
  phaseSeq: number;
  /** null = no clock (or paused). */
  remainingMs: number | null;
  phaseMs: number;
  /** Clocks are stopped because no human is connected. */
  paused: boolean;
  round: number;
  isles: Record<string, Resource>;
  buildings: Building[];
  bridges: Bridge[];
  /** Seat order. */
  seats: SeatView[];
  /** Active seats in the initiative order of this round. */
  initiative: string[];
  /** `turnsLeft` counts the current one. */
  placement: { playerId: string; turnsLeft: number } | null;
  wind: { strong: Sector; breeze: Sector } | null;
  /** Filled during `wind` only. */
  production: { nodeId: string; playerId: string; amount: number }[];
  choosingIds: string[];
  /** Offers to everyone (fair only). */
  publicOffers: Offer[];
  /** Trades of this fair, oldest first; no contents. */
  trades: TradeRecord[];
  /** Inventions played this fair, oldest first. */
  playedInventions: { playerId: string; kind: InventionKind }[];
  orders: OrderSlot[];
  /** Actions shown so far in this round, oldest first (last = the one on screen). Kept in round_end. */
  resolved: ResolvedAction[];
  /** `roundsLeft` counts the current round while it is being played. */
  storm: { sector: Sector; roundsLeft: number } | null;
  ranking: FinalRow[] | null;
}

export type HostView = PublicView;

/** An action type in the planning screen, given the actions already in the plan. */
export interface ActionOption {
  kind: ActionKind;
  cost: Bundle | null;
  /** pt-BR reason ("Falta 1 Cobre", "Nenhuma ilhota livre ligada à sua rede"); null = possible. */
  blocked: string | null;
  /** Valid edge ids (bridge) or node ids (workshop, atelier); empty for the others. */
  targets: string[];
}

export interface OrderOption {
  orderId: string;
  /** With the voucher discount, if it applies. */
  cost: Bundle;
  blocked: string | null;
}

export interface PrivateView {
  /** Everything I hold. */
  resources: Bundle;
  /** `resources` minus what my plan reserved. */
  available: Bundle;
  ready: boolean;
  canReady: boolean;
  /** Placement on my turn: free isles, each with its free edges. */
  placement: { nodeId: string; edgeIds: string[] }[] | null;
  mustChoose: boolean;
  /** What I got from the wind this round (incl. the picked resource); null outside `wind`. */
  gains: Bundle | null;
  /** Fair only. */
  fair: {
    /** Mine, any target. */
    myOffers: Offer[];
    /** To me or to everyone, not refused by me, from others. `blocked`: why I can't accept. */
    incoming: { offer: Offer; blocked: string | null }[];
    /** Why I can't create another offer; null = can. */
    offerBlocked: string | null;
    /** Units I pay for 1 at the bank now. */
    bankRate: number;
    /** Trades left at the seal rate (0 = none). */
    sealTrades: number;
  } | null;
  /** My cards, always visible. `blocked`: why I can't play it now. */
  inventions: { card: InventionCard; blocked: string | null }[];
  /** Sectors where the "vane" would produce something for me. */
  vaneSectors: Sector[];
  /** Planning only. */
  planning: {
    plan: { action: PlannedAction; cost: Bundle }[];
    options: ActionOption[];
    orders: OrderOption[];
  } | null;
  /** storm_vote only. */
  vote: Sector | null;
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
  | { type: "trade"; aId: string; bId: string | null }
  | { type: "invention_played"; playerId: string; kind: InventionKind }
  | { type: "resolved"; kind: ActionKind; ok: boolean };

const EVENT_TYPES: ReadonlySet<string> = new Set([
  "phase",
  "placed",
  "trade",
  "invention_played",
  "resolved",
]);
export function isGameEvent(value: unknown): value is GameEvent {
  if (typeof value !== "object" || value === null) return false;
  const type = (value as { type?: unknown }).type;
  return typeof type === "string" && EVENT_TYPES.has(type);
}
