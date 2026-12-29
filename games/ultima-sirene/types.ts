import type { ActionKind, CharacterId, ItemKind, ZombieKind } from "./constants";
import type { BuildingId, Door, DoorId, Layout, MissionId, PlaceId, Side } from "./map";

/** Shared contract of Última Sirene. Safe to import from host and controller. */

/**
 * setup (characters) -> survivors -> horde (shout, attack, move, arrive) -> survivors... -> final.
 * `horde` is an animation in steps: nobody can act. The end of the round has no phase of its own.
 */
export type Phase = "setup" | "survivors" | "horde" | "final";
export type HordeStep = "shout" | "attack" | "move" | "arrive";

export interface Item {
  /** Unique in the match. */
  id: number;
  kind: ItemKind;
  /** Weapons with charges: how many are left. Vest: damage it still absorbs. Null for the others. */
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
  /** Flashlight: keep one of the two; the other goes back to the end of the stock of `place`. */
  | { type: "search"; place: PlaceId; building: BuildingId; options: [Item, Item] };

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
  ready: boolean;
  /** This round. */
  noise: number;
  /** Already searched this round. */
  searched: boolean;
  pending: Pending | null;
  stats: Stats;
}

export interface Zombie {
  id: number;
  kind: ZombieKind;
  place: PlaceId;
  health: number;
  dormant: boolean;
}

export interface Offer {
  id: number;
  fromId: string;
  toId: string;
  itemId: number;
}

/** Mission "radio". `broadcast`: rounds of transmission already held; null before the last part is installed. */
export interface MissionProgress {
  id: MissionId;
  installed: number;
  /** `from`: first round of the current attempt. */
  broadcast: { from: number; held: number } | null;
}

export type Result = "won" | "all_down" | "out_of_time";

/** Things that happened, for the TV animations, the texts and the sounds. All of them public. */
export type GameEvent =
  | { type: "round"; round: number }
  | { type: "moved"; playerId: string; from: PlaceId; to: PlaceId }
  | { type: "door"; playerId: string; door: DoorId; what: "opened" | "closed" | "reinforced" }
  /** Without saying what was found. */
  | { type: "searched"; playerId: string; place: PlaceId }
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
  | { type: "healed"; playerId: string; targetId: string; amount: number }
  | { type: "used"; playerId: string; item: ItemKind }
  | { type: "gave"; playerId: string; toId: string; item: ItemKind }
  | { type: "refused"; playerId: string; toId: string }
  | { type: "picked"; playerId: string; item: ItemKind }
  | { type: "dropped"; playerId: string; item: ItemKind; place: PlaceId }
  | { type: "revived"; playerId: string; targetId: string }
  | { type: "shouted"; playerId: string; place: PlaceId }
  | { type: "woke"; place: PlaceId }
  | { type: "mission_item"; playerId: string; what: "took" | "installed"; item: ItemKind; place: PlaceId }
  | { type: "broadcast"; what: "started" | "held" | "restarted" }
  /** Horde. */
  | { type: "screamed"; from: PlaceId; place: PlaceId }
  | { type: "bitten"; playerId: string; by: ZombieKind; place: PlaceId; damage: number; absorbed: number }
  | { type: "zombies_moved"; kind: ZombieKind; count: number; from: PlaceId; to: PlaceId }
  | { type: "door_hit"; door: DoorId; damage: number; destroyed: boolean }
  | { type: "arrived"; place: PlaceId; die: number | null; zombies: Partial<Record<ZombieKind, number>> }
  | { type: "fell"; playerId: string }
  | { type: "died"; playerId: string }
  | { type: "left"; playerId: string }
  | { type: "over"; result: Result };

export type LogEntry = GameEvent & { seq: number };

export interface State {
  phase: Phase;
  mission: MissionId;
  /** `setup`: what each player picked, in the order they joined the room. */
  picks: { playerId: string; character: CharacterId | null }[];
  /** In the order they joined the room. Empty in `setup`. Who left the room is not here. */
  survivors: Survivor[];
  /** Players at the start, for the size of the groups. */
  initialPlayers: number;
  round: number;
  layout: Layout;
  doors: Door[];
  zombies: Zombie[];
  noise: Partial<Record<PlaceId, number>>;
  /** Top of the pile first. */
  stock: Record<BuildingId, Item[]>;
  floor: Partial<Record<PlaceId, Item[]>>;
  /** Entrance of each group that comes at the end of this round. */
  groups: PlaceId[];
  progress: MissionProgress;
  offers: (Offer & { endsAt: number })[];
  hordeStep: HordeStep | null;
  /** Where each zombie goes in this horde phase, decided after the shouts. */
  destinations: Record<number, PlaceId>;
  result: Result | null;
  /** Room time when the current phase or horde step ends; null in `setup`. */
  endsAt: number | null;
  /** Grows at every new phase or horde step. */
  stepSeq: number;
  /** Since when each player is disconnected. */
  absent: Record<string, number>;
  nextId: number;
  log: LogEntry[];
  logSeq: number;
  /** `logSeq` when the current horde step began: its entries are never dropped from the log. */
  stepLogStart: number;
  /** Who the zombies of each place bite, in turns, during this horde phase. */
  attackCycles: Partial<Record<PlaceId, { order: string[]; next: number }>>;
}

export type Input =
  /** `setup`. Null = gives it back. */
  | { type: "character"; character: CharacterId | null }
  /** `setup`, VIP. Who didn't pick gets a free character by draw. */
  | { type: "start" }
  | { type: "move"; to: PlaceId }
  | { type: "open" | "close" | "reinforce"; door: DoorId }
  | { type: "search" }
  /** Answers `pending` "search": the item to keep. */
  | { type: "keep"; item: number }
  /** `target`: the first zombie to be hit. */
  | { type: "attack"; item: number; place: PlaceId; target: number }
  /**
   * `bandage`, `medkit`: `targetId`. `ammo`, `fuel`: `weapon` (item id). `molotov`, `alarm`: `place`.
   * `energy`: nothing. Planks are spent by "reinforce".
   */
  | { type: "use"; item: number; targetId?: string; weapon?: number; place?: PlaceId }
  | { type: "give"; item: number; toId: string }
  | { type: "answer"; offer: number; accept: boolean }
  /** Not for mission items (these use "take"). */
  | { type: "pickup"; item: number }
  /** Free. Also answers `pending` "overflow". */
  | { type: "drop"; item: number }
  | { type: "revive"; targetId: string }
  | { type: "shout" }
  /** Mission actions. `item`: the mission item on the floor, or in the inventory. */
  | { type: "take" | "install"; item: number }
  | { type: "ready"; ready: boolean };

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
  ready: boolean;
  stats: Stats;
}

export interface PlaceInfo {
  id: PlaceId;
  noise: number;
  /** Items left in the stock of the building, shared by its rooms. */
  stock: number;
  floor: Item[];
  /** Groups that come in here at the end of the round. */
  groups: number;
}

export interface HostView {
  phase: Phase;
  mission: MissionId;
  picks: State["picks"];
  survivors: SurvivorInfo[];
  round: number;
  rounds: number;
  /** In the order of the layout. */
  places: PlaceInfo[];
  entrances: PlaceId[];
  doors: Door[];
  zombies: Zombie[];
  progress: MissionProgress;
  hordeStep: HordeStep | null;
  result: Result | null;
  stepSeq: number;
  /** Duration of the phase or step; null in `setup`. */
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
  /** Every weapon in the inventory. Blocked when there is nothing to hit or no charges. */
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
  /** Mission items that may be taken or installed here. */
  mission: (Option & { what: "take" | "install"; item: number })[];
}

export interface PlayerView extends HostView {
  canConfigure: boolean;
  /** Not in the match: arrived late. */
  spectator: boolean;
  /** Null unless this player is standing in the phase of the survivors. */
  actions: Actions | null;
  pending: Pending | null;
  /** Waiting for this player's answer. */
  offersToMe: (Offer & { item: Item; remainingMs: number })[];
  /** Made by this player and not answered yet. */
  myOffer: Offer | null;
}
