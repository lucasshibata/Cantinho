import type { GamePlayer } from "@party-games/game-sdk";
import {
  championOf,
  drawBracket,
  lostInRound,
  matchAt,
  nextMatch,
  setWinner,
  stageName,
} from "./bracket";
import {
  DEFAULT_SETTINGS,
  FINAL_EXTRA_ROUNDS,
  MIN_TOURNAMENT_PLAYERS,
  parseSettingsPatch,
  winsNeeded,
} from "./settings";
import type { Settings } from "./settings";
import { shuffle } from "./shuffle";
import type { Card, Element, Input, Outcome, Reason, RoundRecord, State } from "./types";

/*
 * Rules decided for the two modes:
 * 1. A fight is a "best of N": it ends as soon as someone wins more than half. Draws count for
 *    nobody and the fight goes on, so it can take more than N rounds.
 * 2. If the cards run out first (36 rounds full of draws), most rounds won takes it; tied, a coin.
 * 3. Tournament: single elimination with a random bracket, one fight at a time on the TV. Whoever
 *    leaves for good loses by walkover.
 * 4. Ranking of a tournament: how far each one got; right guesses untie those who fell together.
 */

/** All tunable numbers live here (the match settings are in settings.ts). */
export const HAND_SIZE = DEFAULT_SETTINGS.handSize;
export const MIN_VALUE = 1;
export const MAX_VALUE = 12;
/** Cards from this value up are "strong": they glow (and will get their own attacks later). */
export const HIGH_CARD_VALUE = 10;
export const CHOOSE_MS = DEFAULT_SETTINGS.chooseSeconds * 1000;
/** Bracket on the TV before each fight (time to guess); the first one also shows the draw. */
export const BRACKET_MS = 10_000;
/** Long enough for the attack animation (~3.4 s, attacks.ts) plus reading the result. */
export const REVEAL_MS = 6_500;
export const FINAL_MS = 8_000;

export const ELEMENTS: readonly Element[] = ["fire", "water", "ice"];

/** Each element beats the one it maps to: water > fire > ice > water. */
const BEATS: Record<Element, Element> = { water: "fire", fire: "ice", ice: "water" };

export function isElement(value: unknown): value is Element {
  return typeof value === "string" && (ELEMENTS as readonly string[]).includes(value);
}

export function makeCard(element: Element, value: number): Card {
  return { id: `${element}-${value}`, element, value };
}

/** Parses `<element>-<value>`; null when it isn't a real card. */
export function parseCardId(id: unknown): Card | null {
  if (typeof id !== "string") return null;
  const [element, rawValue, ...rest] = id.split("-");
  if (rest.length > 0 || !isElement(element) || rawValue === undefined) return null;
  if (!/^\d+$/.test(rawValue)) return null;
  const value = Number(rawValue);
  if (value < MIN_VALUE || value > MAX_VALUE) return null;
  return makeCard(element, value);
}

export function parseInput(input: unknown): Input | null {
  if (typeof input !== "object" || input === null) return null;
  const { type, cardId, playerId, settings } = input as Record<string, unknown>;
  switch (type) {
    case "play":
      return parseCardId(cardId) ? { type, cardId: cardId as string } : null;
    case "guess":
      return typeof playerId === "string" && playerId.length > 0 && playerId.length <= 64
        ? { type, playerId }
        : null;
    case "configure": {
      const patch = parseSettingsPatch(settings);
      return patch ? { type, settings: patch } : null;
    }
    case "start":
    case "next_fight":
      return { type };
    default:
      return null;
  }
}

/** Result of `a` against `b`: "win" if `a` beats `b`. */
export function compareCards(a: Card, b: Card): { outcome: Outcome; reason: Reason } {
  if (a.element !== b.element) {
    return { outcome: BEATS[a.element] === b.element ? "win" : "lose", reason: "element" };
  }
  if (a.value === b.value) return { outcome: "draw", reason: "draw" };
  return { outcome: a.value > b.value ? "win" : "lose", reason: "value" };
}

/** Every card of the game, once (each player shuffles their own copy). */
export function fullDeck(): Card[] {
  const deck: Card[] = [];
  for (const element of ELEMENTS) {
    for (let value = MIN_VALUE; value <= MAX_VALUE; value++) deck.push(makeCard(element, value));
  }
  return deck;
}

/** A random hand of distinct cards. */
export function dealHand(random: () => number, size = HAND_SIZE): Card[] {
  return shuffle(fullDeck(), random).slice(0, size);
}

export function createInitialState(players: readonly GamePlayer[]): State {
  const humans = players.filter((p) => !p.isBot).length;
  return {
    phase: "setup",
    settings: {
      ...DEFAULT_SETTINGS,
      mode: humans >= MIN_TOURNAMENT_PLAYERS ? "tournament" : "duel",
    },
    participantIds: players.map((p) => p.id),
    removedIds: [],
    bracket: null,
    current: null,
    fight: 0,
    lastFight: null,
    championId: null,
    guesses: {},
    guessHits: {},
    bestOf: DEFAULT_SETTINGS.bestOf,
    round: 0,
    playerIds: [],
    hands: {},
    decks: {},
    chosen: {},
    deadline: null,
    history: [],
    wins: {},
  };
}

/* The functions below mutate the given state in place (room.state is mutable) but
 * know nothing about the room, clock or timers, so they are trivial to test. */

/** Participants still in the room. */
export function presentIds(state: State): string[] {
  return state.participantIds.filter((id) => !state.removedIds.includes(id));
}

export function configure(state: State, patch: Partial<Settings>): void {
  if (state.phase !== "setup") return;
  if (patch.duelIds && !patch.duelIds.every((id) => presentIds(state).includes(id))) return;
  state.settings = { ...state.settings, ...patch };
}

export function canStart(state: State): boolean {
  const min = state.settings.mode === "tournament" ? MIN_TOURNAMENT_PLAYERS : 2;
  return state.phase === "setup" && presentIds(state).length >= min;
}

/** The chosen duelists; empty seats are drawn, people before bots. */
export function pickDuelists(
  state: State,
  isBot: (id: string) => boolean,
  random: () => number,
): string[] {
  const chosen = state.settings.duelIds;
  const rest = shuffle(
    presentIds(state).filter((id) => !chosen.includes(id)),
    random,
  ).sort((a, b) => Number(isBot(a)) - Number(isBot(b)));
  return [...chosen, ...rest].slice(0, 2);
}

export function startTournament(state: State, random: () => number): void {
  state.bracket = drawBracket(presentIds(state), random);
}

/** Puts two fighters on the stage: new hands and decks, nothing won yet. */
export function setFighters(state: State, ids: readonly string[], random: () => number): void {
  state.fight += 1;
  state.playerIds = [...ids];
  state.round = 0;
  state.history = [];
  state.chosen = {};
  state.guesses = {};
  state.hands = {};
  state.decks = {};
  state.wins = {};
  const isFinal = state.bracket !== null && state.current?.round === state.bracket.length - 1;
  state.bestOf =
    state.settings.bestOf + (isFinal && state.settings.bigFinal ? FINAL_EXTRA_ROUNDS : 0);
  for (const id of ids) {
    const deck = shuffle(fullDeck(), random);
    state.hands[id] = deck.splice(0, state.settings.handSize);
    state.decks[id] = deck;
    state.wins[id] = 0;
  }
}

/** Calls the next fight of the bracket, settling walkovers on the way. False = it is over. */
export function callNextFight(state: State, random: () => number): boolean {
  const { bracket } = state;
  if (!bracket) return false;
  for (let ref = nextMatch(bracket); ref; ref = nextMatch(bracket)) {
    const { a, b } = matchAt(bracket, ref) ?? {};
    if (!a || !b) return false;
    const gone = [a, b].filter((id) => state.removedIds.includes(id));
    if (gone.length === 0) {
      state.current = ref;
      setFighters(state, [a, b], random);
      state.phase = "bracket";
      return true;
    }
    const winnerId = gone.includes(a) ? b : a;
    setWinner(bracket, ref, winnerId, null);
    state.lastFight = { winnerId, loserId: winnerId === a ? b : a, score: null };
  }
  state.championId = championOf(bracket);
  return false;
}

/** Closes the current fight: the winner advances, right guesses count. */
export function closeFight(state: State, winnerId: string, walkover: boolean): void {
  const [a, b] = state.playerIds;
  if (!a || !b) return;
  const loserId = winnerId === a ? b : a;
  const winsOf = (id: string) => state.wins[id] ?? 0;
  state.lastFight = {
    winnerId,
    loserId,
    score: walkover ? null : [winsOf(winnerId), winsOf(loserId)],
  };
  if (state.bracket && state.current) {
    setWinner(state.bracket, state.current, winnerId, walkover ? null : [winsOf(a), winsOf(b)]);
  }
  if (!walkover) {
    for (const [id, target] of Object.entries(state.guesses)) {
      if (target === winnerId) state.guessHits[id] = (state.guessHits[id] ?? 0) + 1;
    }
  }
  state.guesses = {};
  state.current = null;
}

/** Spectators guess while the bracket shows and during the first round. */
export function canGuess(state: State, playerId: string): boolean {
  return (
    state.settings.mode === "tournament" &&
    state.settings.guesses &&
    (state.phase === "bracket" || (state.phase === "choosing" && state.round === 1)) &&
    presentIds(state).includes(playerId) &&
    !state.playerIds.includes(playerId)
  );
}

export function guess(state: State, playerId: string, targetId: string): PlayOutcome {
  if (!canGuess(state, playerId) || !state.playerIds.includes(targetId)) return "ignored";
  state.guesses[playerId] = targetId;
  return "accepted";
}

export function startRound(state: State, round: number, now: number): void {
  state.phase = "choosing";
  state.round = round;
  state.chosen = {};
  state.deadline = now + state.settings.chooseSeconds * 1000;
}

export type PlayOutcome = "accepted" | "ignored";

/** Registers the player's pick. Rejects wrong phase, strangers, repeats and cards not in hand. */
export function playCard(state: State, playerId: string, cardId: string): PlayOutcome {
  if (state.phase !== "choosing") return "ignored";
  const hand = state.hands[playerId];
  if (!hand || playerId in state.chosen) return "ignored";
  if (!hand.some((c) => c.id === cardId)) return "ignored";
  state.chosen[playerId] = cardId;
  return "accepted";
}

export function isRoundComplete(state: State): boolean {
  return state.playerIds.every((id) => id in state.chosen);
}

/** Picks a random card from the hand of every player who hasn't chosen. Returns their ids. */
export function autoPlayMissing(state: State, random: () => number): string[] {
  const auto: string[] = [];
  for (const id of state.playerIds) {
    if (id in state.chosen) continue;
    const hand = state.hands[id] ?? [];
    const card = hand[Math.floor(random() * hand.length)];
    if (card) {
      state.chosen[id] = card.id;
      auto.push(id);
    }
  }
  return auto;
}

/**
 * Takes the played card out of the hand and puts the top card of the player's own deck in the
 * same slot (the hand shrinks when the deck is empty).
 */
export function replaceCard(state: State, playerId: string, cardId: string): void {
  const hand = [...(state.hands[playerId] ?? [])];
  const index = hand.findIndex((c) => c.id === cardId);
  if (index < 0) return;
  const drawn = state.decks[playerId]?.shift();
  if (drawn) hand[index] = drawn;
  else hand.splice(index, 1);
  state.hands[playerId] = hand;
}

/** Resolves the round: replaces the played cards in the hands and scores the winner. */
export function resolveRound(state: State, autoIds: readonly string[]): RoundRecord {
  const plays = state.playerIds.flatMap((playerId) => {
    const card = (state.hands[playerId] ?? []).find((c) => c.id === state.chosen[playerId]);
    return card ? [{ playerId, card, auto: autoIds.includes(playerId) }] : [];
  });
  for (const play of plays) replaceCard(state, play.playerId, play.card.id);
  const [first, second] = plays;
  let winnerId: string | null = null;
  let reason: Reason = "draw";
  if (first && second) {
    const result = compareCards(first.card, second.card);
    reason = result.reason;
    if (result.outcome === "win") winnerId = first.playerId;
    if (result.outcome === "lose") winnerId = second.playerId;
  }
  if (winnerId) state.wins[winnerId] = (state.wins[winnerId] ?? 0) + 1;
  const record: RoundRecord = { round: state.round, plays, winnerId, reason };
  state.history.push(record);
  state.chosen = {};
  state.deadline = null;
  state.phase = "reveal";
  return record;
}

/** Who took the fight, or null while it goes on. */
export function fightWinner(state: State, random: () => number): string | null {
  const [a, b] = state.playerIds;
  if (!a || !b) return null;
  const winsOf = (id: string) => state.wins[id] ?? 0;
  const needed = winsNeeded(state.bestOf);
  if (winsOf(a) >= needed) return a;
  if (winsOf(b) >= needed) return b;
  if (state.playerIds.every((id) => (state.hands[id] ?? []).length > 0)) return null;
  if (winsOf(a) !== winsOf(b)) return winsOf(a) > winsOf(b) ? a : b;
  return random() < 0.5 ? a : b;
}

/**
 * Ranking handed to the room (it only looks at the order). Duel: winner over loser; whoever only
 * watched is left out. Tournament: how far each one got, then right guesses.
 */
export function finalScores(state: State, playerIds: readonly string[]): Record<string, number> {
  const { bracket, championId } = state;
  if (!bracket) {
    const duelists = playerIds.filter((id) => state.playerIds.includes(id));
    return Object.fromEntries(duelists.map((id) => [id, id === championId ? 2 : 1]));
  }
  const scoreOf = (id: string): number => {
    if (!state.participantIds.includes(id)) return 0;
    const reached = id === championId ? bracket.length : (lostInRound(bracket, id) ?? 0);
    return (reached + 1) * 100 + (state.guessHits[id] ?? 0);
  };
  return Object.fromEntries(playerIds.map((id) => [id, scoreOf(id)]));
}

/** "Campeão", "Vice-campeão", "Caiu na semifinal"...; null while still in. */
export function placementOf(state: State, playerId: string): string | null {
  const { bracket } = state;
  if (!bracket) return null;
  if (playerId === state.championId) return "Campeão do torneio!";
  const round = lostInRound(bracket, playerId);
  if (round === null) return null;
  if (round === bracket.length - 1) return "Vice-campeão!";
  const stage = stageName(round, bracket.length).toLowerCase();
  return `Caiu ${stage.includes("de final") ? "nas" : "na"} ${stage}`;
}

/** Elements of a hand in a fixed order, so it never tells which card sits where. */
export function handElements(state: State, playerId: string): Element[] {
  const hand = state.hands[playerId] ?? [];
  return ELEMENTS.flatMap((element) =>
    hand.filter((c) => c.element === element).map(() => element),
  );
}
