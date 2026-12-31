import { between, rollOnce, type BotPlan } from "@party-games/game-sdk";
import { deckRanks, strength } from "./deck";
import { actingId, isBlind, raiseFor, weakestSlot } from "./rules";
import { tableStrength, teamOf, topCards } from "./scoring";
import { RANKS, type Card, type Input, type State } from "./types";

/* Tuning. Powers go from 0 (junk) to 1 (zap). */
const DELAY_MIN_MS = 1_000;
const DELAY_MAX_MS = 2_500;
/** Hand power from which the bot may ask truco, and how often it does. */
const RAISE_POWER = 0.68;
const RAISE_CHANCE = 0.45;
const BLUFF_CHANCE = 0.04;
/** Hand power from which the bot may raise back. */
const RERAISE_POWER = 0.82;
const RERAISE_CHANCE = 0.35;
/** Needed to accept a truco; grows with what is at stake. */
const ACCEPT_POWER = 0.42;
const ACCEPT_STEP = 0.015;
const SPECIAL_POWER = 0.52;
const FACE_DOWN_CHANCE = 0.2;

function power(state: State, card: Card): number {
  const value = strength(card, state.options, state.vira);
  const manilha = value - RANKS.length;
  // Compared with the cards in play: a Q is junk in the short deck.
  const ranks = deckRanks(state.options.deck).length;
  const rank = value - (RANKS.length - ranks);
  return manilha > 0 ? 0.8 + manilha * 0.05 : (rank / (ranks - 1)) * 0.75;
}

/** The two best cards, plus a bonus for tricks already won. */
function handPower(state: State, playerId: string): number {
  const team = teamOf(state, playerId);
  const values = (state.hands[playerId] ?? [])
    .flatMap((c) => (c ? [power(state, c)] : []))
    .sort((a, b) => b - a);
  const [best = 0, second = best * 0.6] = values;
  const won = state.tricks.filter((t) => t.done && t.winnerTeam === team).length;
  const lost = state.tricks.filter(
    (t) => t.done && t.winnerTeam !== null && t.winnerTeam !== team,
  ).length;
  return best * 0.65 + second * 0.35 + won * 0.2 - lost * 0.1;
}

function chooseCard(state: State, botId: string, roll: number): Input {
  if (isBlind(state)) return { type: "play", slot: weakestSlot(state, botId) };
  const { options } = state;
  const hand = (state.hands[botId] ?? [])
    .flatMap((card, slot) => (card ? [{ slot, value: strength(card, options, state.vira) }] : []))
    .sort((a, b) => a.value - b.value);
  const weakest = hand[0];
  const strongest = hand.at(-1);
  if (!weakest || !strongest) return { type: "play", slot: 0 };
  const table = state.tricks.at(-1)?.cards ?? [];
  // A tie in the first trick makes the next one decide: give it all.
  const decisive = state.tricks.length > 1 && state.tricks[0]?.winnerTeam === null;
  if (decisive) return { type: "play", slot: strongest.slot };
  if (table.length === 0) {
    const pick = state.tricks.length === 1 ? (hand.at(-2) ?? strongest) : strongest;
    return { type: "play", slot: pick.slot };
  }
  const top = topCards(table, options, state.vira);
  const team = teamOf(state, botId);
  const partnerWinning = top.length > 0 && top.every((c) => teamOf(state, c.playerId) === team);
  if (!partnerWinning) {
    const best = tableStrength(top[0]?.card ?? null, options, state.vira);
    const winner = hand.find((c) => c.value > best);
    if (winner) return { type: "play", slot: winner.slot };
  }
  const faceDown = state.tricks.length >= 2 && roll < FACE_DOWN_CHANCE;
  return { type: "play", slot: weakest.slot, ...(faceDown ? { faceDown } : {}) };
}

/** Input of whoever has to act now. Reads only the own hand and what a phone would show. */
export function chooseInput(state: State, botId: string, random: () => number): Input | null {
  if (state.paused || actingId(state) !== botId) return null;
  const roll = (key: string) => rollOnce(state, `${botId}:${state.turnSeq}:${key}`, random);

  if (state.phase === "decision") {
    // The deciding team sees the partners' cards in this phase.
    const team = teamOf(state, botId);
    const powers = state.seats
      .filter((s) => teamOf(state, s.playerId) === team)
      .map((s) => handPower(state, s.playerId));
    const best = Math.max(...powers);
    return { type: best + (roll("s") - 0.5) * 0.1 >= SPECIAL_POWER ? "accept" : "run" };
  }

  const mine = handPower(state, botId);
  const { pending } = state;
  if (pending) {
    if (raiseFor(state, botId) && mine >= RERAISE_POWER && roll("r") < RERAISE_CHANCE)
      return { type: "raise" };
    const needed = ACCEPT_POWER + pending.value * ACCEPT_STEP;
    return { type: mine + (roll("a") - 0.5) * 0.3 >= needed ? "accept" : "run" };
  }
  if (raiseFor(state, botId)) {
    const strong = !isBlind(state) && mine >= RAISE_POWER && roll("t") < RAISE_CHANCE;
    if (strong || roll("b") < BLUFF_CHANCE) return { type: "raise" };
  }
  return chooseCard(state, botId, roll("f"));
}

export function decideBot(
  state: State,
  botId: string,
  random: () => number,
): BotPlan<Input> | null {
  const input = chooseInput(state, botId, random);
  if (!input) return null;
  const key = `act:${state.turnSeq}`;
  const delayMs = between(
    DELAY_MIN_MS,
    DELAY_MAX_MS,
    rollOnce(state, `${botId}:${key}:delay`, random),
  );
  return { key, delayMs, input };
}
