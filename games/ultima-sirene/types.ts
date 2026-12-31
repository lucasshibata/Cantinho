import type {
  ActionKind,
  CharacterId,
  Difficulty,
  EventId,
  Group,
  ItemKind,
  PerkId,
  SampleKind,
  TrapKind,
  ZombieCardId,
  ZombieKind,
} from "./constants";
import type { BuildingId, Door, DoorId, Layout, MapId, MissionId, PlaceId, Side } from "./map";

/** Shared contract of Última Sirene. Safe to import from host and controller. */

/**
 * setup (mission, characters) -> order (one die each) -> survivors (one turn each) -> horde (shout,
 * attack, move, arrive) -> survivors... -> final.
 * `horde` is an animation in steps: nobody can act. The end of the round has no phase of its own.
 */
export type Phase = "setup" | "order" | "survivors" | "horde" | "final";
export type HordeStep = "shout" | "attack" | "move" | "arrive";

export interface Item {
  /** Unique in the match. */
  id: number;
  kind: ItemKind;
  /** Weapons with charges: how many are left. Vest: damage it still absorbs. Planks half used by Tonho: 1. Null for the others. */
  charges: number | null;
}

export interface Stats {
  kills: number;
  damageTaken: number;
  revives: number;
  noise: number;
}

/** A choice that must be made before doing anything else. */
export type Pending =
  /** Received an item with the inventory full: `items` has one too many, pick which one goes to the floor. */
  | { type: "overflow" }
  /** Flashlight: keep one of the two; the other goes to the bottom of the pile. */
  | { type: "search"; options: [Item, Item] };

export interface Survivor {
  playerId: string;
  character: CharacterId;
  place: PlaceId;
  health: number;
  maxHealth: number;
  energy: number;
  status: "standing" | "down" | "dead";
  falls: number;
  /** Round of the last fall; dies at the end of the next one. */
  downRound: number | null;
  items: Item[];
  /** One per zombie eliminated; the danger comes from it (`dangerOf`). */
  level: number;
  /** Already had the turn of this round. */
  done: boolean;
  /** This round. */
  noise: number;
  /** Places this survivor already searched, in the whole match: once each. The others still can. */
  searched: PlaceId[];
  /** Dara: already had the free move of this round. */
  movedFree: boolean;
  /** Caíque: already used the ability in this round. */
  decoyed: boolean;
  /** Mission "sample": already researched in this round. */
  researched: boolean;
  /** The bonus of the determination, until the end. */
  perk: PerkId | null;
  /** Dead: already used the watch of this round. */
  watched: boolean;
  /** Dead: the next event, when that is what the watch was used for. */
  peeked: EventId | null;
  pending: Pending | null;
  stats: Stats;
}

export interface Zombie {
  id: number;
  kind: ZombieKind;
  place: PlaceId;
  health: number;
}

/** Set on the floor of a place, for the next zombies that walk into it. */
export interface Trap {
  place: PlaceId;
  kind: TrapKind;
  /** Zombies it can still catch; null = no limit, until the turn of the horde ends. */
  left: number | null;
  /** Went off in this turn of the horde. */
  sprung: boolean;
  /** Who gets the levels. */
  playerId: string;
}

export interface Offer {
  id: number;
  fromId: string;
  toId: string;
  itemId: number;
}

export interface MissionProgress {
  id: MissionId;
  /** Mission items already delivered. */
  installed: number;
  /**
   * "radio": rounds of transmission already held; null before the last part is installed.
   * `from`: first round of the current attempt.
   */
  broadcast: { from: number; held: number } | null;
  /** "sample": the kinds that already left theirs. */
  samples: SampleKind[];
  /** "sample": researches done. */
  research: number;
  /** The mission is accomplished: now everybody standing has to get to the gate ("bus" ends by leaving). */
  escape: boolean;
}

/** The card of the round. `place`: the street, the house or the entrance it drew. */
export interface RoundEvent {
  id: EventId;
  place: PlaceId | null;
}

/** The dice for the order of the turns. Ties roll again, only between them. */
export interface OrderRoll {
  /** Every die of each player, in the order they were rolled. */
  rolls: { playerId: string; dice: number[] }[];
  /** Who still has to roll. Empty = the order is settled. */
  waiting: string[];
}

/** `too_few`: mission "bus", when not enough people are left alive to leave. */
export type Result = "won" | "all_down" | "too_few";

/** Things that happened, for the TV animations, the texts and the sounds. All of them public. */
export type GameEvent =
  | { type: "round"; round: number }
  | { type: "rolled"; playerId: string; die: number }
  | { type: "turn"; playerId: string }
  /** Got to another danger. */
  | { type: "leveled"; playerId: string; level: number; danger: number }
  | { type: "moved"; playerId: string; from: PlaceId; to: PlaceId }
  | { type: "door"; playerId: string; door: DoorId; what: "opened" | "closed" | "reinforced" }
  /** The cards drawn from the pile of items, face up for everybody: two with the flashlight. */
  | { type: "searched"; playerId: string; place: PlaceId; items: ItemKind[] }
  | {
      type: "attacked";
      playerId: string;
      weapon: ItemKind;
      from: PlaceId;
      place: PlaceId;
      dice: number[];
      /** Dice equal or above it hit. */
      hits: number;
      kills: ZombieKind[];
      /** Who was hit by friendly fire, one entry per damage. */
      friendly: string[];
    }
  | { type: "molotov"; playerId: string; from: PlaceId; place: PlaceId; kills: ZombieKind[]; friendly: string[] }
  | { type: "alarm"; playerId: string; place: PlaceId }
  | { type: "trap_set"; playerId: string; trap: TrapKind; place: PlaceId }
  | { type: "healed"; playerId: string; targetId: string; amount: number }
  | { type: "used"; playerId: string; item: ItemKind }
  | { type: "gave"; playerId: string; toId: string; item: ItemKind }
  | { type: "refused"; playerId: string; toId: string }
  | { type: "picked"; playerId: string; item: ItemKind }
  | { type: "dropped"; playerId: string; item: ItemKind; place: PlaceId }
  | { type: "revived"; playerId: string; targetId: string }
  | { type: "shouted"; playerId: string; place: PlaceId }
  /** The ability of Caíque: noise somewhere else. */
  | { type: "decoy"; playerId: string; place: PlaceId }
  | { type: "mission_item"; playerId: string; what: "took" | "installed"; item: ItemKind; place: PlaceId }
  /** The first zombie of a kind left its sample. */
  | { type: "sample"; kind: SampleKind; place: PlaceId }
  /** `done`: how many so far. */
  | { type: "research"; playerId: string; done: number }
  | { type: "departed"; playerId: string }
  | { type: "event"; event: EventId; place: PlaceId | null }
  /** The match stops until everybody alive picks a bonus. */
  | { type: "determination" }
  | { type: "perk"; playerId: string; perk: PerkId }
  /** Who died: noise somewhere, or a look at the next event (only they know which). */
  | { type: "watched"; playerId: string; place: PlaceId }
  | { type: "peeked"; playerId: string }
  /** `byId` plays for `playerId`, who is disconnected. */
  | { type: "takeover"; playerId: string; byId: string }
  | { type: "broadcast"; what: "started" | "held" | "restarted" | "done" }
  /** Horde. */
  | { type: "screamed"; from: PlaceId; place: PlaceId }
  | { type: "bitten"; playerId: string; by: ZombieKind; place: PlaceId; damage: number; absorbed: number }
  | { type: "zombies_moved"; kind: ZombieKind; count: number; ids: number[]; from: PlaceId; to: PlaceId }
  /** Zombies that walked into a trap in the same step. `hurt`: how many, with the eliminated ones. */
  | { type: "trapped"; trap: TrapKind; place: PlaceId; hurt: number; kills: ZombieKind[] }
  | { type: "door_hit"; door: DoorId; damage: number; destroyed: boolean }
  /**
   * A card drawn from the pile of zombies. `house`: somebody opened (or entered) a house nobody had
   * been to; `arrival`: a group of the horde, with no `playerId`. `zombies`: what really came in ({} = nobody).
   */
  | { type: "zombie_card"; reason: "house" | "arrival"; playerId: string | null; place: PlaceId; card: ZombieCardId; danger: number; zombies: Group }
  | { type: "fell"; playerId: string }
  | { type: "died"; playerId: string }
  | { type: "left"; playerId: string }
  | { type: "over"; result: Result };

export type LogEntry = GameEvent & { seq: number };

export const SETUP_MENUS = ["mission", "map", "difficulty"] as const;
/** The lists of the first screen of `setup`. */
export type SetupMenu = (typeof SETUP_MENUS)[number];

/** Where `setup` is: first the match, then the characters. `menu`: the list open now, on the TV and on the phone of the VIP. */
export interface SetupInfo {
  step: "match" | "characters";
  menu: SetupMenu | null;
}

export interface State {
  phase: Phase;
  setup: SetupInfo;
  mission: MissionId;
  map: MapId;
  difficulty: Difficulty;
  /** `setup`: what each player picked, in the order they joined the room. */
  picks: { playerId: string; character: CharacterId | null }[];
  /** In the order they joined the room. Empty in `setup`. Who left the room is not here. */
  survivors: Survivor[];
  /** Players at the start, for the size of the groups. */
  initialPlayers: number;
  /** The same, less who left the room: mission "bus" needs half of them. */
  crew: number;
  round: number;
  order: OrderRoll;
  /** Who plays first, second... Settled by the dice, the same for the whole match. */
  turnOrder: string[];
  /** Whose turn it is; null outside the phase of the survivors. */
  turn: string | null;
  /** When that turn began (or when somebody came back to it): a disconnected player is skipped some time after. */
  turnStartedAt: number;
  /** Where everybody starts and escapes from: a border of the map, drawn at the start; null in `setup`. */
  gate: PlaceId | null;
  /** Where the horde comes in: the ones of the mission, but the gate. */
  entrances: PlaceId[];
  layout: Layout;
  doors: Door[];
  zombies: Zombie[];
  traps: Trap[];
  noise: Partial<Record<PlaceId, number>>;
  /** Piles: the top first. What is used up waits in the discard until the pile ends. */
  itemDeck: Item[];
  itemDiscard: ItemKind[];
  zombieDeck: ZombieCardId[];
  zombieDiscard: ZombieCardId[];
  /** Houses nobody opened yet: the first time, a zombie card says who is inside. */
  unexplored: BuildingId[];
  floor: Partial<Record<PlaceId, Item[]>>;
  /** Entrance of each group that comes at the end of this round. */
  groups: PlaceId[];
  /** The card of this round; null in the first one. */
  event: RoundEvent | null;
  /** The top first. */
  eventDeck: EventId[];
  eventDiscard: EventId[];
  progress: MissionProgress;
  /** The match waits for these to pick a bonus. `endsAt`: room time. */
  determination: { waiting: string[]; endsAt: number } | null;
  offers: Offer[];
  /** Null too while the horde waits for the dice of the last attack. */
  hordeStep: HordeStep | null;
  /** Room time until when the dice of the last attack are on the screens. */
  diceUntil: number;
  /** Where each zombie goes in this horde phase, decided after the shouts. */
  destinations: Record<number, PlaceId>;
  result: Result | null;
  /** Room time when the current phase or horde step ends; null in `setup` and in `survivors` (turns have no time limit). */
  endsAt: number | null;
  /** Grows at every new phase or horde step. */
  stepSeq: number;
  /** Since when each player is disconnected. */
  absent: Record<string, number>;
  /** The round in which each one of them dropped. */
  absentRound: Record<string, number>;
  /** When each player came back, for who has been here the longest; who never dropped is not here. */
  backAt: Record<string, number>;
  /** Who plays for each disconnected player. */
  controls: Record<string, string>;
  /** Who said no to playing for each disconnected player. */
  declined: Record<string, string[]>;
  nextId: number;
  log: LogEntry[];
  logSeq: number;
  /** `logSeq` when the current horde step began: its entries are never dropped from the log. */
  stepLogStart: number;
  /** Who the zombies of each place bite, in turns, during this horde phase. */
  attackCycles: Partial<Record<PlaceId, { order: string[]; next: number }>>;
}

export type Input =
  /** `setup`, VIP or TV: opens a list for everybody to see (null closes it), and goes on to the characters or back. */
  | { type: "menu"; menu: SetupMenu | null }
  | { type: "setup_step"; step: SetupInfo["step"] }
  /** `setup`, step "characters". Null = gives it back. */
  | { type: "character"; character: CharacterId | null }
  /** `setup`, step "match", VIP or TV. Choosing closes the list. */
  | { type: "mission"; mission: MissionId }
  | { type: "map"; map: MapId }
  | { type: "difficulty"; difficulty: Difficulty }
  /** `setup`, step "characters", VIP. Who didn't pick gets a free character by draw. */
  | { type: "start" }
  /** `order`: rolls the die. */
  | { type: "roll" }
  | { type: "move"; to: PlaceId }
  | { type: "open" | "close" | "reinforce"; door: DoorId }
  | { type: "search" }
  /** Answers `pending` "search": the item to keep. */
  | { type: "keep"; item: number }
  /** `target`: the first zombie to be hit. `item`: `FIST_ID` for who has no weapon. */
  | { type: "attack"; item: number; place: PlaceId; target: number }
  /**
   * `bandage`, `medkit`: `targetId`. `ammo`, `fuel`: `weapon` (item id). `molotov`, `alarm`: `place`.
   * `energy` and traps: nothing. Planks are spent by "reinforce".
   */
  | { type: "use"; item: number; targetId?: string; weapon?: number; place?: PlaceId }
  | { type: "give"; item: number; toId: string }
  /** From who receives; `accept: false` from who offered takes the offer back. */
  | { type: "answer"; offer: number; accept: boolean }
  /** Not for mission items (these use "take"). */
  | { type: "pickup"; item: number }
  /** Free. Also answers `pending` "overflow". */
  | { type: "drop"; item: number }
  | { type: "revive"; targetId: string }
  | { type: "shout" }
  /** Caíque only. */
  | { type: "decoy"; place: PlaceId }
  /** Mission actions. `item`: the mission item on the floor, or in the inventory. */
  | { type: "take" | "install"; item: number }
  /** Mission "sample". */
  | { type: "research" }
  /** Mission "bus": everybody leaves, and who is down somewhere else stays behind. */
  | { type: "depart" }
  /** While the match waits for the determination. */
  | { type: "perk"; perk: PerkId }
  /** Who died, once per round. */
  | { type: "watch"; place: PlaceId }
  | { type: "peek" }
  /** Answers the offer to play for somebody disconnected. */
  | { type: "takeover"; targetId: string; accept: boolean }
  | { type: "end_turn" };

/** Only for the phone that sent a refused input. Nothing was spent. */
export interface RejectedEvent {
  type: "rejected";
  playerId: string;
  message: string;
}

export function isRejected(value: unknown): value is RejectedEvent {
  return typeof value === "object" && value !== null && (value as { type?: unknown }).type === "rejected";
}

/** Public: what everybody at the table can see. */
export interface SurvivorInfo {
  playerId: string;
  character: CharacterId;
  place: PlaceId;
  health: number;
  maxHealth: number;
  energy: number;
  status: Survivor["status"];
  /** Down: rounds left to be revived, counting this one (1 or 2). */
  roundsToLive: number | null;
  items: Item[];
  level: number;
  /** 1 (blue) to 4 (red). */
  danger: number;
  /** Level where the next danger begins; null at the last one. */
  nextDanger: number | null;
  /** Already had the turn of this round. */
  done: boolean;
  /** Where this one can no longer search. */
  searched: PlaceId[];
  perk: PerkId | null;
  /** Who plays for this one, disconnected for too long. */
  controlledBy: string | null;
  stats: Stats;
}

export interface PlaceInfo {
  id: PlaceId;
  noise: number;
  floor: Item[];
  /** Groups that come in here at the end of the round. */
  groups: number;
  trap: Pick<Trap, "kind" | "left"> | null;
}

export interface HostView {
  phase: Phase;
  setup: SetupInfo;
  mission: MissionId;
  map: MapId;
  difficulty: Difficulty;
  picks: State["picks"];
  survivors: SurvivorInfo[];
  round: number;
  order: OrderRoll;
  turnOrder: string[];
  turn: string | null;
  gate: PlaceId | null;
  /** The highest danger in the group: how big the horde groups are. */
  hordeDanger: number;
  /** In the order of the layout. */
  places: PlaceInfo[];
  entrances: PlaceId[];
  /** Cards left in each pile. */
  decks: { items: number; zombies: number };
  unexplored: BuildingId[];
  doors: Door[];
  zombies: Zombie[];
  event: RoundEvent | null;
  progress: MissionProgress;
  /** Who still has to pick a bonus; null when the match is not waiting for that. */
  determination: { waiting: string[]; remainingMs: number } | null;
  /** Mission "bus": how many have to be standing at the bus. */
  crewNeeded: number;
  hordeStep: HordeStep | null;
  result: Result | null;
  stepSeq: number;
  /** Of the phase or step; null in `setup` and `survivors`, that have no time limit. */
  remainingMs: number | null;
  limitMs: number;
  /** Oldest first. */
  log: LogEntry[];
}

/** One thing the player may do. `blocked`: why not (pt-BR); null = can do it now. */
export interface Option {
  action: ActionKind;
  /** Total cost now, with the escape. */
  energy: number;
  noise: number;
  blocked: string | null;
}

export interface AttackTarget {
  place: PlaceId;
  /** Zombies there, in the order the hits spill over (weakest first). */
  zombies: Zombie[];
  /** Other standing survivors there that a shot may hit; [] for melee. */
  atRisk: string[];
}

/** Everything the phone needs to draw the buttons: it never works out a rule by itself. */
export interface Actions {
  /** Every neighbour, even the blocked ones. `side`: the arrow that goes there. */
  moves: (Option & { to: PlaceId; side: Side })[];
  /** One entry per action that makes sense in the state of each door of the place. */
  doors: (Option & { door: DoorId; to: PlaceId; what: "open" | "close" | "reinforce" })[];
  search: Option;
  /** Every weapon in the inventory, or the fist (`FIST_ID`). Blocked when there is nothing to hit or no charges. */
  attacks: (Option & { item: number; dice: number; hits: number; damage: number; targets: AttackTarget[] })[];
  /** Every item that is not a weapon, a vest, a flashlight, planks or a mission item. Lists that don't apply are []. */
  uses: (Option & {
    item: number;
    /** Who can be healed. */
    healTargets: string[];
    /** Weapons (item ids) that can be reloaded. */
    weapons: number[];
    /** Places for the molotov and the alarm clock. `atRisk`: standing survivors hit by the molotov, including who throws it. */
    places: { place: PlaceId; atRisk: string[] }[];
  })[];
  /** Applies to every item; `to`: standing survivors in the same place. */
  give: Option & { to: { playerId: string; blocked: string | null }[] };
  /** Items on the floor of the place, but the mission ones. */
  pickups: (Option & { item: number })[];
  revives: (Option & { targetId: string })[];
  shout: Option;
  /** The ability of Caíque, with where the noise can go; null for the others. */
  decoy: (Option & { places: PlaceId[] }) | null;
  /** Mission items that may be taken or installed here. */
  mission: (Option & { what: "take" | "install"; item: number })[];
  /** Null where it makes no sense. */
  research: Option | null;
  /** `left`: who is down somewhere else and stays behind. */
  depart: (Option & { left: string[] }) | null;
}

export interface PlayerView extends HostView {
  canConfigure: boolean;
  /** Not in the match: arrived late. */
  spectator: boolean;
  /** Who this phone is playing with now: the player, or somebody disconnected whose turn it is. */
  actingAs: string;
  /** Has to pick the bonus of this survivor now. */
  perkFor: string | null;
  /** Dead: what the watch can still do; null for the living. */
  watch: { blocked: string | null; peeked: EventId | null } | null;
  /** Asked to play for these disconnected players. */
  takeovers: string[];
  /** Null unless it is the turn of `actingAs`. */
  actions: Actions | null;
  pending: Pending | null;
  /** Waiting for this player's answer. */
  offersToMe: (Offer & { item: Item })[];
  /** Made by this player and not answered yet. */
  myOffer: Offer | null;
}
