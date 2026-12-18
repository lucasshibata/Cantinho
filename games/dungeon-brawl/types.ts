import type { AbsentTurn } from "@party-games/game-sdk";
/**
 * Shared types of "Masmorra do Rolê" (dungeon-brawl). Safe to import (type-only) from host and controller.
 *
 * This file is the contract between the rules engine (rules.ts, effects.ts), the card data (cards.ts),
 * the bots (bot.ts), the server wrapper (server.ts) and the UI (host.tsx, controller.tsx).
 * Change it only on purpose, and update every consumer.
 */

/* ------------------------------------------------------------------ */
/* Cards                                                               */
/* ------------------------------------------------------------------ */

export type DeckId = "dungeon" | "treasure";

export type CardKind =
  // dungeon deck
  | "monster"
  | "curse"
  | "modifier" // monster enhancer (+) or weakener (-)
  | "class"
  | "race"
  | "wandering" // brings a monster from hand into an ongoing combat
  // treasure deck
  | "item" // equippable
  | "potion" // one-shot combat bonus, discarded after use
  | "level_up"; // +1 level, never to reach 10

export type Slot = "head" | "armor" | "feet" | "hands";

/** Passive abilities granted by class and race cards. Implemented by the engine, one by one. */
export type AbilityId =
  // classes
  | "wins_ties" // wins combat on a tie
  | "cancel_first_curse" // the first curse that hits this player each turn is ignored
  | "extra_treasure_solo" // +1 treasure when killing a monster without a helper
  | "sell_bonus" // items sell for +50% gold
  // races
  | "flee_bonus" // +1 on flee rolls
  | "extra_big_item" // may carry 2 big items
  | "hand_limit_6" // charity limit is 6 cards instead of 5
  | "power_bonus"; // +1 power in every combat

/** Who an effect, bonus or restriction refers to. */
export type Requirement = { classId: string } | { raceId: string };

/**
 * Declarative effects, interpreted by effects.ts. New cards should only combine these;
 * add a new variant (and its interpreter case + test) only when no combination fits.
 */
export type Effect =
  | { type: "lose_levels"; value: number } // min level 1
  | { type: "gain_levels"; value: number } // max level 9 (10 only by killing a monster)
  | { type: "lose_item"; which: "best" | "random" | "all"; slot?: Slot } // equipped items
  | { type: "lose_class" }
  | { type: "lose_race" }
  | { type: "discard_hand"; count: number | "all" } // random cards from hand
  | { type: "draw"; deck: DeckId; count: number }
  | { type: "death" }
  | { type: "combat_bonus"; value: number } // potion: added to the side it targets
  | { type: "flee_bonus"; value: number } // until end of the current combat
  | { type: "auto_flee" }; // potion: escape this combat without rolling

/** Monster-only modifiers applied in combat. */
export interface MonsterTrait {
  /** Extra power against players matching `against`. */
  bonusAgainst?: { against: Requirement; value: number };
  /** Added to the flee roll of anyone fleeing this monster (negative = harder). */
  fleeModifier?: number;
  /** Players with level <= this value are ignored by the monster: they escape automatically. */
  ignoresUpToLevel?: number;
}

interface BaseCard {
  /** Unique, kebab-case, stable (tests and saves rely on it). Every card exists once. */
  id: string;
  deck: DeckId;
  kind: CardKind;
  /** pt-BR, short and funny, original (no names from existing games). */
  name: string;
  /** pt-BR rules/flavor text shown on the card. */
  text: string;
}

export interface MonsterCard extends BaseCard {
  deck: "dungeon";
  kind: "monster";
  level: number; // 1..20
  treasures: number; // treasure cards drawn on a kill
  levels: number; // levels gained on a kill (usually 1, big monsters 2)
  badStuff: Effect[]; // applied when fleeing fails
  trait?: MonsterTrait;
}

export interface CurseCard extends BaseCard {
  deck: "dungeon";
  kind: "curse";
  effects: Effect[];
}

export interface ModifierCard extends BaseCard {
  deck: "dungeon";
  kind: "modifier";
  /** Added to the monster's power (negative weakens it). */
  value: number;
  /** Added to the treasures the monster gives (may be negative; total never below 0). */
  treasureDelta: number;
}

export interface ClassCard extends BaseCard {
  deck: "dungeon";
  kind: "class";
  abilities: AbilityId[];
}

export interface RaceCard extends BaseCard {
  deck: "dungeon";
  kind: "race";
  abilities: AbilityId[];
}

export interface WanderingCard extends BaseCard {
  deck: "dungeon";
  kind: "wandering";
}

export interface ItemCard extends BaseCard {
  deck: "treasure";
  kind: "item";
  slot: Slot;
  /** Only for slot "hands": how many hands it takes (1 or 2). */
  hands?: 1 | 2;
  bonus: number;
  gold: number; // multiple of 100
  big: boolean;
  /** Only usable (equippable) by players matching this. */
  restriction?: Requirement;
  /** Extra bonus while equipped by a player matching `for`. */
  bonusFor?: { for: Requirement; value: number };
}

export interface PotionCard extends BaseCard {
  deck: "treasure";
  kind: "potion";
  gold: number;
  effects: Effect[];
}

export interface LevelUpCard extends BaseCard {
  deck: "treasure";
  kind: "level_up";
}

export type Card =
  | MonsterCard
  | CurseCard
  | ModifierCard
  | ClassCard
  | RaceCard
  | WanderingCard
  | ItemCard
  | PotionCard
  | LevelUpCard;

/* ------------------------------------------------------------------ */
/* Server state (JSON-friendly; mutated only by rules.ts / effects.ts)  */
/* ------------------------------------------------------------------ */

export type Phase =
  | "setup" // before the first turn: everyone may equip / play class and race, then "ready"
  | "door" // active player must kick the door
  | "combat" // response window: anyone may play cards; closes on timeout or when all pass
  | "flee" // combatants lost: each must roll to flee (one roll per monster)
  | "trouble" // no combat this turn: look for trouble (fight a monster from hand) or loot
  | "charity" // active player has too many cards and must choose which to give away
  | "final";

export interface PlayerStats {
  monstersKilled: number;
  cursesCast: number;
  itemsSold: number;
  deaths: number;
  timesHelped: number;
}

export interface PlayerState {
  id: string;
  name: string;
  /** Bots are seats filled by the server (see bot.ts); they are not in room.players. */
  isBot: boolean;
  level: number; // 1..10
  hand: string[]; // card ids. SECRET: only sent to this player
  equipped: string[]; // item card ids in play (count for combat)
  classId: string | null;
  raceId: string | null;
  /** Dead players lose hand and items; they get a fresh hand at the start of their next turn. */
  dead: boolean;
  /** For `cancel_first_curse`: turn number when the ability was last used. */
  curseShieldUsedTurn: number | null;
  /** Piggy bank: gold from sales not yet turned into a level (kept on death). */
  savings: number;
  stats: PlayerStats;
}

export interface CombatMonster {
  cardId: string;
  /** Modifier card ids applied to this monster. */
  modifierIds: string[];
}

export interface HelpOffer {
  helperId: string;
  /** How many of the won treasures go to the helper (taken last from the draw). */
  share: number;
  /** pending: waiting for the helper; countered: the helper asked for `share` and the fighter decides. */
  status: "pending" | "countered" | "accepted";
}

/** Secret trade between two players (phones only; never on the TV nor in the log). */
export interface TradeOffer {
  id: number;
  fromId: string;
  toId: string;
  /** Cards the proposer gives: from the hand or equipped items. */
  giveIds: string[];
  /** Equipped items of the other player the proposer asks for. */
  wantIds: string[];
  /** How many hand cards the other player gives, of their own choice. */
  wantHandCount: number;
}

/** Private one-line message for a player (e.g. "B aceitou sua troca"). */
export interface Notice {
  id: number;
  text: string;
}

export interface CombatState {
  fighterId: string;
  helperId: string | null;
  /** Pending or accepted help negotiation (at most one). */
  help: HelpOffer | null;
  monsters: CombatMonster[];
  /** Potions/one-shot bonuses on the players' side. */
  playerBonus: number;
  /** Potions thrown at the monsters' side (not modifiers). */
  monsterBonus: number;
  fleeBonus: number;
  /** Set by `auto_flee`: combat ends with no reward and no bad stuff. */
  escaped: boolean;
  /** Player ids who passed in the current window. Cleared whenever a card is played. */
  passed: string[];
  /** Flee phase: remaining rolls, in order. */
  pendingFlee: { playerId: string; monsterIndex: number }[];
  /** Flee rolls already made in this combat (shown on screen). */
  fleeRolls: FleeRoll[];
}

export interface FleeRoll {
  playerId: string;
  monsterCardId: string;
  die: number; // 1..6
  bonus: number;
  success: boolean;
}

/** How the last combat ended (kept on screen until the next door is kicked). */
export type CombatOutcome = "won" | "escaped" | "caught" | "fled";

export interface CombatSummary {
  fighterId: string;
  helperId: string | null;
  monsterIds: string[];
  modifierIds: string[];
  outcome: CombatOutcome;
  levels: number;
  treasures: number;
  playerPower: number;
  monsterPower: number;
}

export interface LogEntry {
  id: number;
  /** pt-BR sentence, ready to show. */
  text: string;
  kind: "door" | "combat" | "curse" | "level" | "item" | "death" | "help" | "turn" | "info";
}

export interface State {
  phase: Phase;
  /** Seat order (humans then bots, shuffled). */
  order: string[];
  players: Record<string, PlayerState>;
  activeId: string;
  turn: number; // 1-based, increments every turn
  dungeonDeck: string[];
  dungeonDiscard: string[];
  treasureDeck: string[];
  treasureDiscard: string[];
  /** Card drawn face up by the last door kick (shown on screen until the next turn). */
  doorCardId: string | null;
  combat: CombatState | null;
  /** Result of the last finished combat; cleared when the next card is drawn. */
  lastCombat: CombatSummary | null;
  /** Setup phase: who already pressed "ready". */
  ready: string[];
  log: LogEntry[]; // keep the last LOG_LIMIT entries
  nextLogId: number;
  /** Pending secret trades (see TradeOffer). */
  trades: TradeOffer[];
  /** Counter for trade and notice ids. */
  nextTradeId: number;
  /** Last private notice per player id. */
  notices: Record<string, Notice>;
  winnerId: string | null;
}

/* ------------------------------------------------------------------ */
/* Inputs (validated by parseInput, checked by phase/actor in rules.ts) */
/* ------------------------------------------------------------------ */

export type PlayTarget = { kind: "player"; playerId: string } | { kind: "monster"; index: number };

export type Input =
  | { type: "ready" } // setup phase
  | { type: "kick_door" } // door phase, active only
  | { type: "look_for_trouble"; cardId: string } // trouble phase, active only, monster from hand
  | { type: "loot" } // trouble phase, active only
  | { type: "equip"; cardId: string } // own turn or setup, out of combat
  | { type: "unequip"; cardId: string } // own turn or setup, out of combat (back to hand)
  | { type: "sell"; cardIds: string[] } // own turn or setup, out of combat; hand or equipped items
  /**
   * Class, race, level up, potion, modifier, wandering monster or curse.
   * Target: curses → player; potions → player (their side) or monster (monster side);
   * modifiers/wandering → monster index (default 0).
   */
  | { type: "play_card"; cardId: string; target?: PlayTarget }
  | { type: "pass" } // combat window
  | { type: "ask_help"; helperId: string; share: number } // combat, fighter only
  | { type: "answer_help"; accept: boolean } // combat, the asked helper only
  | { type: "counter_help"; share: number } // combat, the asked helper: "I help for `share` treasures"
  | { type: "answer_counter"; accept: boolean } // combat, the fighter answers the helper's counter
  /** Out of combat, secret: offer cards (hand or equipped) for the other's equipped items and/or N hand cards. */
  | { type: "propose_trade"; toId: string; giveIds: string[]; wantIds: string[]; wantHandCount: number }
  /** The receiver accepts (choosing `handCardIds`, exactly `wantHandCount`) or refuses. */
  | { type: "answer_trade"; tradeId: number; accept: boolean; handCardIds: string[] }
  | { type: "cancel_trade"; tradeId: number } // the proposer withdraws
  | { type: "roll_flee" } // flee phase, the player whose roll is next
  | { type: "charity"; cardIds: string[] } // charity phase, active only: the excess cards
  | { type: "end_turn" }; // trouble phase after looting/doing nothing is automatic; this ends the turn early when allowed

/* ------------------------------------------------------------------ */
/* Views                                                               */
/* ------------------------------------------------------------------ */

/** What everyone may know about a player. */
export interface PublicPlayerInfo {
  id: string;
  name: string;
  isBot: boolean;
  /** Human currently controlled by the server (disconnected or idle). */
  autopilot: boolean;
  level: number;
  handCount: number;
  equipped: Card[];
  classCard: Card | null;
  raceCard: Card | null;
  /** Level + items + bonuses outside combat (what the table shows). */
  power: number;
  dead: boolean;
  stats: PlayerStats;
}

export interface CombatView {
  fighterId: string;
  helperId: string | null;
  help: HelpOffer | null;
  monsters: { card: Card; modifiers: Card[]; power: number }[];
  monsterPower: number;
  playerPower: number;
  /** True if the players' side would win if resolved now. */
  winning: boolean;
  passed: string[];
  fleeRolls: FleeRoll[];
  /** Whose flee roll is next (flee phase only). */
  nextFlee: { playerId: string; monsterCardId: string } | null;
}

export interface CombatSummaryView {
  fighterId: string;
  helperId: string | null;
  monsters: Card[];
  modifiers: Card[];
  outcome: CombatOutcome;
  levels: number;
  treasures: number;
  playerPower: number;
  monsterPower: number;
}

export interface RankingEntry {
  playerId: string;
  name: string;
  level: number;
  rank: number;
  stats: PlayerStats;
}

export interface HostView {
  phase: Phase;
  turn: number;
  activeId: string;
  players: PublicPlayerInfo[]; // seat order
  doorCard: Card | null;
  combat: CombatView | null;
  /** Result of the last finished combat, shown until the next card is drawn. */
  lastCombat: CombatSummaryView | null;
  dungeonDeckCount: number;
  treasureDeckCount: number;
  log: LogEntry[];
  winnerId: string | null;
  /** Filled in `final`, best first. */
  ranking: RankingEntry[];
  /** Setup phase: ids of seats that already pressed "ready" (empty otherwise). */
  readyIds: string[];
  /** The disconnected human the table is waiting on (null if none); `inMs` 0 = autopilot plays. */
  absent: AbsentTurn | null;
  /** Class/race card id -> card name (for "Só para ..." texts on cards). */
  requirementNames: Record<string, string>;
}

/** What a player may do with a card in hand right now (computed by the engine). */
export type CardAction =
  | "equip"
  | "play" // class, race, level_up
  | "use_potion"
  | "modifier"
  | "wandering"
  | "curse"
  | "fight" // look for trouble with this monster
  | "sell";

export interface HandCard {
  card: Card;
  actions: CardAction[];
}

/** A trade as one of its two players sees it. */
export interface TradeView {
  id: number;
  fromId: string;
  toId: string;
  give: Card[];
  want: Card[];
  wantHandCount: number;
  /** Why it cannot be accepted now (cards moved, combat...), or null. */
  problem: string | null;
}

export interface PlayerView extends HostView {
  meId: string;
  /** False for spectators (joined mid-game). */
  seated: boolean;
  hand: HandCard[];
  /** Equipped items that can be unequipped or sold now. */
  canManageItems: boolean;
  /** Selling is allowed now (own turn, out of combat, level below 9). */
  canSell: boolean;
  /** Setup phase and I have not pressed "ready" yet. */
  canReady: boolean;
  /** Valid curse targets: living seated players other than me. */
  curseTargets: string[];
  canKickDoor: boolean;
  canLoot: boolean;
  canEndTurn: boolean;
  canPass: boolean;
  canAskHelp: boolean;
  /** Help offer waiting for my answer; `maxShare` = all treasures of the combat (limit of a counter). */
  helpRequest: { fighterId: string; share: number; maxShare: number } | null;
  /** I am the fighter and the helper asked for this many treasures (answer_counter). */
  helpCounter: { helperId: string; share: number } | null;
  canRollFlee: boolean;
  /** Charity phase, me active: how many cards I must give away. */
  charityCount: number;
  /** Who receives the charity cards (lowest level); empty = they are discarded. */
  charityTo: string[];
  /** Piggy bank: gold saved from sales. */
  savings: number;
  /** Trading is allowed now (out of combat, alive). */
  canTrade: boolean;
  /** Pending trades that involve me. */
  trades: { incoming: TradeView[]; outgoing: TradeView[] };
  /** Last private message (trade answered...). */
  notice: Notice | null;
  /** I came back after the autopilot played for me; cleared by my next input. */
  autopilotNotice: boolean;
  /** Max level reachable now by selling/level cards (always 9). */
  maxBuyLevel: number;
}

/* ------------------------------------------------------------------ */
/* One-off events (room.emit) for sounds and animations                */
/* ------------------------------------------------------------------ */

export type GameEvent =
  | { type: "door_opened"; playerId: string; cardId: string; faceUp: boolean }
  | { type: "card_played"; playerId: string; cardId: string }
  | { type: "combat_won"; playerId: string; levels: number }
  | { type: "flee_roll"; playerId: string; die: number; success: boolean }
  | { type: "death"; playerId: string }
  | { type: "level_changed"; playerId: string; level: number }
  | { type: "game_over"; winnerId: string | null };

export function isGameEvent(value: unknown): value is GameEvent {
  if (typeof value !== "object" || value === null) return false;
  const type = (value as { type?: unknown }).type;
  return (
    type === "door_opened" ||
    type === "card_played" ||
    type === "combat_won" ||
    type === "flee_roll" ||
    type === "death" ||
    type === "level_changed" ||
    type === "game_over"
  );
}
