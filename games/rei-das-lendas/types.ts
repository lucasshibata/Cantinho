import type { AbsentTurn } from "@party-games/game-sdk";
/**
 * Shared contract of Rei das Lendas (dice "king of the hill": mythological creatures fight to
 * hold the Olimpo). Safe to import from host and controller: server state, inputs, views and events.
 *
 * Owned by both sides: the engine (rules.ts/server.ts) produces these shapes and the UI
 * (host.tsx/controller.tsx) only reads them. Change it only with both sides in mind.
 *
 * Vocabulary (pt-BR in the UI):
 * - hp ("Vida"), fame ("Fama", the victory points), energy ("Energia", buys cards).
 * - spot ("Olimpo" / "Santuário"): the center places. Inside you hit everyone outside; outside
 *   you hit whoever is inside.
 * - market ("vitrine"): face-up cards to buy. "now" cards ("Já") apply at once and are
 *   discarded; "keep" cards ("Fixo") stay with the monster.
 */

/* ------------------------------------------------------------------ */
/* Dice                                                                */
/* ------------------------------------------------------------------ */

export type Face = "1" | "2" | "3" | "smash" | "heart" | "energy";

/** Order of the faces on a die (the roll picks one uniformly). */
export const FACES: readonly Face[] = ["1", "2", "3", "smash", "heart", "energy"];

export interface Die {
  /** null before the first roll of the turn. */
  face: Face | null;
  /**
   * Marked by the player to be rolled again on the next roll ("trocar"). Unmarked dice stay.
   * Cleared after every roll; always false before the first roll.
   */
  reroll: boolean;
}

/* ------------------------------------------------------------------ */
/* Spots                                                               */
/* ------------------------------------------------------------------ */

/** "olimpo" is the main spot; "santuario" only exists with many monsters (`spotCount` 2). */
export type SpotId = "olimpo" | "santuario";

export const SPOT_IDS: readonly SpotId[] = ["olimpo", "santuario"];

/* ------------------------------------------------------------------ */
/* Cards                                                               */
/* ------------------------------------------------------------------ */

export type CardTiming = "now" | "keep";

/** Closed set of effects; every card in `cards.ts` uses one of these. */
export type CardEffect =
  /* ---- "now" (apply once when bought) ---- */
  /** +amount fame. */
  | { kind: "fame"; amount: number }
  /** Heal amount (works inside a spot too; never above maxHp). */
  | { kind: "heal"; amount: number }
  /** Every other living monster takes `amount` damage (not a dice attack: no yield prompt). */
  | { kind: "damage_others"; amount: number }
  /** You gain `gain` fame; every other living monster loses `othersLose` (min 0). */
  | { kind: "fame_swing"; gain: number; othersLose: number }
  /** You move into the Olimpo (its occupant leaves; if you were in the Santuário, it empties). +fame. */
  | { kind: "take_center"; fame: number }
  /** +fame and you take `damage` (may eliminate you). */
  | { kind: "fame_self_damage"; fame: number; damage: number }
  /* ---- "keep" (passive while owned) ---- */
  /** +1 die per turn. */
  | { kind: "extra_die" }
  /** +1 roll per turn. */
  | { kind: "extra_roll" }
  /** maxHp +amount and heal amount when bought. */
  | { kind: "max_hp"; amount: number }
  /** When your smashes deal damage (at least 1 smash), +amount to each hit. */
  | { kind: "bonus_damage"; amount: number }
  /** You ignore any single hit of `upTo` damage or less. */
  | { kind: "ignore_small_hits"; upTo: number }
  /** When at least one heart heals you, heal +amount. */
  | { kind: "bonus_heal"; amount: number }
  /** When you gain energy from dice (at least 1 energy face), +amount. */
  | { kind: "bonus_energy"; amount: number }
  /** +amount fame for each number triple you score. */
  | { kind: "bonus_triples"; amount: number }
  /** Cards cost `amount` less (min 0). Sweeping costs the same. */
  | { kind: "discount"; amount: number }
  /** End of your turn with `threshold` energy or more: +fame. */
  | { kind: "savings"; threshold: number; fame: number }
  /** Start of your turn outside the spots: heal amount. */
  | { kind: "regen"; amount: number }
  /** Whenever you enter a spot (dice or card): +fame. */
  | { kind: "enter_bonus"; fame: number }
  /** Whenever you take damage (after armor, at least 1): +amount energy. */
  | { kind: "energy_on_hit"; amount: number }
  /** Start of your turn outside the spots: +amount fame. */
  | { kind: "fame_start_outside"; amount: number };

export type CardEffectKind = CardEffect["kind"];

export interface CardDef {
  /** Stable id, kebab-case (used by art later). */
  id: string;
  /** pt-BR. */
  name: string;
  cost: number;
  timing: CardTiming;
  /** pt-BR rules text shown on the card. */
  text: string;
  effect: CardEffect;
  /** Copies in the deck. */
  copies: number;
}

/**
 * A physical card in the deck: `<defId>#<n>` (e.g. "canto-do-bardo#2").
 * Use `cardDefOf` from `cards.ts` to read its definition.
 */
export type CardInstanceId = string;

/* ------------------------------------------------------------------ */
/* State                                                               */
/* ------------------------------------------------------------------ */

export interface Monster {
  playerId: string;
  /** Cosmetic: index into `MONSTER_NAMES`, unique in the match. Random until picked. */
  monsterIndex: number;
  hp: number;
  maxHp: number;
  fame: number;
  energy: number;
  /** "keep" cards owned (instance ids). */
  cards: CardInstanceId[];
  /** false once hp reached 0 or the player left. */
  alive: boolean;
  /** Left the match for good (counts as out; never a winner). */
  removed: boolean;
  /** Elimination batch (1 = first out; monsters knocked out by the same action share it); null while alive. */
  outOrder: number | null;
}

export type Phase =
  /** Before turn 1: everybody picks a creature at the same time (`State.pick`). */
  | "picking"
  /** The player on turn rolls/keeps dice. */
  | "rolling"
  /** Dice resolved; monsters in spots that were hit decide (secretly) to leave or stay. */
  | "yield"
  /** The player on turn may buy cards, sweep the market, or end the turn. */
  | "buying"
  /** Match over (`winnerIds`, `endReason`). The room scoreboard follows after `FINAL_MS`. */
  | "final";

export type EndReason =
  /** Someone alive reached `WIN_FAME`. */
  | "fame"
  /** Only one monster is still alive. */
  | "last_standing"
  /** Everybody was knocked out at once: winners are the last ones out with the most fame. */
  | "no_survivors"
  /** Fewer than one human left in the match. */
  | "abandoned";

export interface Hit {
  targetId: string;
  /** Damage dealt after armor (0 when blocked). */
  amount: number;
  /** Ignored by `ignore_small_hits`. */
  blocked: boolean;
  /** This hit knocked the target out. */
  eliminated: boolean;
}

/** What the last resolved roll did (the TV animates it; also used for the feed). */
export interface Resolution {
  /** Increments every resolution (animation key). */
  seq: number;
  playerId: string;
  faces: Face[];
  /** Fame from number triples (bonuses included). */
  fame: number;
  healed: number;
  energy: number;
  /** Smash faces rolled. */
  smash: number;
  /** Who was hit (empty if no smash). */
  hits: Hit[];
  /** The roller was in a spot when resolving. */
  fromSpot: boolean;
}

export interface PendingYield {
  attackerId: string;
  /** Monsters in spots hit by the attack that are still alive (they must answer). */
  askedIds: string[];
  /** Answers so far: true = leave, false = stay. */
  answers: Record<string, boolean>;
  /** Room time (`room.now()`) when the prompt closes; unanswered connected humans stay. */
  deadline: number;
}

/** `ready`: look, do not touch. `open`: first come, first served. `done`: result on screen. */
export type PickStage = "ready" | "open" | "done";

export interface CreaturePick {
  stage: PickStage;
  /** Room time when the stage ends. */
  endsAt: number;
  /** Who has a creature for good, in order. */
  pickedIds: string[];
  /** Those of `pickedIds` who ran out of time and got a random one. */
  drawnIds: string[];
}

export interface State {
  phase: Phase;
  /** Only while `picking`. */
  pick: CreaturePick | null;
  /** Increments on every turn (bot/rollOnce keys). */
  turnNo: number;
  /** Full table cycles, 1-based. */
  round: number;
  /** Turn order. Bots included. */
  seatIds: string[];
  turnId: string;
  monsters: Record<string, Monster>;
  /** Occupant of each spot (null = empty). "santuario" is always null when `spotCount` is 1. */
  spots: Record<SpotId, string | null>;
  spotCount: 1 | 2;
  dice: Die[];
  /** Rolls made this turn (0 = not rolled yet). */
  rollsUsed: number;
  /** Rolls allowed this turn (base + cards). */
  rollsMax: number;
  /** Draw pile (order is the shuffle; never sent to clients, only its size). */
  deck: CardInstanceId[];
  /** `MARKET_SIZE` slots; null when the deck ran out. */
  market: (CardInstanceId | null)[];
  discard: CardInstanceId[];
  pendingYield: PendingYield | null;
  lastResolution: Resolution | null;
  /** Counter for `Resolution.seq`. */
  resolutionSeq: number;
  /** Last `FEED_SIZE` pt-BR lines ("Fênix entrou no Olimpo"), newest last. */
  feed: string[];
  winnerIds: string[];
  endReason: EndReason | null;
  /** Disconnected humans being played by the bot brain (managed by server.ts). */
  autopilotIds: string[];
  /** Humans who came back after the autopilot played for them and have not played since. */
  autopilotNoticeIds: string[];
  /** Counter for `Monster.outOrder`. */
  outCount: number;
}

/* ------------------------------------------------------------------ */
/* Inputs (phone -> server)                                            */
/* ------------------------------------------------------------------ */

export type Input =
  /** Take a creature (index into `MONSTER_NAMES`) while nobody else has it. */
  | { type: "pick"; monster: number }
  /** First roll rolls every die; next ones roll again only the dice marked to reroll. */
  | { type: "roll" }
  /** Mark (or unmark) one die to be rolled again (only after the first roll, with rolls left). */
  | { type: "mark"; index: number; reroll: boolean }
  /** Stop rolling and resolve the dice now (needs at least one roll). */
  | { type: "resolve" }
  /** Answer of a monster asked to leave its spot. */
  | { type: "yield"; leave: boolean }
  /** Buy the card in market slot `slot`. */
  | { type: "buy"; slot: number }
  /** Pay `SWEEP_COST` to discard the market and deal a new one. */
  | { type: "sweep" }
  | { type: "end_turn" };

/* ------------------------------------------------------------------ */
/* Views                                                               */
/* ------------------------------------------------------------------ */

export interface SeatView {
  playerId: string;
  monsterIndex: number;
  /** From `MONSTER_NAMES`. */
  monsterName: string;
  hp: number;
  maxHp: number;
  fame: number;
  energy: number;
  /** Definition ids of the "keep" cards owned (public). */
  cardIds: string[];
  alive: boolean;
  removed: boolean;
  spot: SpotId | null;
  isTurn: boolean;
  autopilot: boolean;
}

export interface MarketSlotView {
  slot: number;
  /** Definition id (`CardDef.id`); look up name/text in `cards.ts`. */
  cardId: string;
  /** Base cost (the phone shows its own discounted price, see `PlayerView.buy`). */
  cost: number;
}

export interface YieldView {
  attackerId: string;
  askedIds: string[];
  /** Ids that already answered (the answers stay secret until everyone answered). */
  answeredIds: string[];
  remainingMs: number;
}

/** What the dice on the table would do if resolved now. Computed by the server. */
export interface DicePreview {
  fame: number;
  heal: number;
  energy: number;
  /** Damage per hit (bonus included; armor of each target not considered). */
  damage: number;
  /** Who would be hit. */
  targetIds: string[];
  /** The roller would enter the Olimpo (it is empty and the roller is outside). */
  wouldEnter: boolean;
}

export interface PickView {
  stage: PickStage;
  /** Time left in the stage. */
  remainingMs: number;
  /** Seats whose `monsterIndex` is final; the others have not chosen yet. */
  pickedIds: string[];
  drawnIds: string[];
}

interface CommonView {
  phase: Phase;
  /** Only while `picking`. */
  pick: PickView | null;
  turnNo: number;
  round: number;
  /** Seat order; out and removed monsters included (flagged). */
  seats: SeatView[];
  spots: Record<SpotId, string | null>;
  spotCount: 1 | 2;
  turnId: string;
  dice: Die[];
  rollsUsed: number;
  rollsMax: number;
  market: (MarketSlotView | null)[];
  deckCount: number;
  pendingYield: YieldView | null;
  lastResolution: Resolution | null;
  /** Of the dice on the table (null before the first roll or outside `rolling`). */
  preview: DicePreview | null;
  feed: string[];
  winnerIds: string[];
  endReason: EndReason | null;
  /** Time left in `final` before the room scoreboard; null otherwise. */
  nextInMs: number | null;
  /** The disconnected human whose turn the table is waiting on (null if none). */
  absent: AbsentTurn | null;
}

export type HostView = CommonView;

export interface BuyOption {
  slot: number;
  /** Cost for me (discount applied). */
  cost: number;
  affordable: boolean;
}

export interface PlayerView extends CommonView {
  /** Not seated in this match (joined late): watch only. */
  spectator: boolean;
  /** My seat (null for spectators). */
  me: SeatView | null;
  /** I can take a free creature now. */
  canPick: boolean;
  myTurn: boolean;
  canRoll: boolean;
  /** Dice can be marked/unmarked for the next roll now. */
  canMark: boolean;
  canResolve: boolean;
  /** I am asked to leave my spot and did not answer yet. */
  mustYield: boolean;
  /** One entry per non-empty market slot (empty unless I am buying). */
  buy: BuyOption[];
  canSweep: boolean;
  sweepCost: number;
  canEndTurn: boolean;
  /** The server is playing for me (I was disconnected); goes away on reconnect. */
  autopilot: boolean;
  /** I came back after the autopilot played for me; cleared by my next input. */
  autopilotNotice: boolean;
}

/* ------------------------------------------------------------------ */
/* Events (room.emit) for sounds and animations                        */
/* ------------------------------------------------------------------ */

export type GameEvent =
  /** The creatures can be picked from now on. */
  | { type: "pick_open" }
  | { type: "picked"; playerId: string; monsterIndex: number }
  | { type: "turn_start"; playerId: string; turnNo: number; centerFame: number }
  /** `rolledIndexes`: dice that changed in this roll. */
  | { type: "rolled"; playerId: string; faces: Face[]; rolledIndexes: number[]; rollsLeft: number }
  | { type: "resolved"; resolution: Resolution }
  | { type: "entered"; playerId: string; spot: SpotId }
  | { type: "yield_asked"; playerIds: string[] }
  | { type: "yield_answered"; playerId: string; leave: boolean; spot: SpotId }
  | { type: "eliminated"; playerId: string }
  | { type: "bought"; playerId: string; cardId: string }
  | { type: "swept"; playerId: string }
  | { type: "game_over"; winnerIds: string[]; reason: EndReason }
  /** Only to the phone that sent an input the rules refused, with a pt-BR reason. */
  | { type: "rejected"; playerId: string; message: string };

const EVENT_TYPES: ReadonlySet<string> = new Set([
  "pick_open",
  "picked",
  "turn_start",
  "rolled",
  "resolved",
  "entered",
  "yield_asked",
  "yield_answered",
  "eliminated",
  "bought",
  "swept",
  "game_over",
  "rejected",
]);

export function isGameEvent(value: unknown): value is GameEvent {
  if (typeof value !== "object" || value === null) return false;
  const type = (value as { type?: unknown }).type;
  return typeof type === "string" && EVENT_TYPES.has(type);
}
