import { between, rollOnce, type BotPlan } from "@party-games/game-sdk";
import { actionOptions } from "./betting";
import { evaluate, valueOf } from "./evaluator";
import { CATEGORY } from "./hand-names";
import { canRebuy } from "./rules";
import { chipsInHand, isDealt, isPaused, seatOf, type Seat, type State } from "./state";
import type { Action, ActionOptions, Card, Input } from "./types";

/* Tuning. */
const MIN_REACTION_MS = 1_200;
const MAX_REACTION_MS = 3_500;
const BLUFF_CHANCE = 0.08;
/** From this strength the bot likes to bet and raise. */
const STRONG = 0.78;
/** Putting everything in voluntarily needs this much. */
const ALL_IN_STRENGTH = 0.85;

/** Two hole cards, 0 to 1 (a short version of the Chen formula). */
export function preflopStrength(cards: readonly Card[]): number {
  const [high = 2, low = 2] = cards.map(valueOf).sort((a, b) => b - a);
  const base = high === 14 ? 10 : high === 13 ? 8 : high === 12 ? 7 : high === 11 ? 6 : high / 2;
  if (high === low) return Math.min(1, Math.max(6, base * 2) / 20);
  const gap = high - low - 1;
  const suited = cards[0]?.[1] === cards[1]?.[1] ? 2 : 0;
  const penalty = [0, 1, 2, 4][gap] ?? 5;
  const connected = gap <= 1 && high < 12 ? 1 : 0;
  return Math.max(0, Math.min(1, (base + suited + connected - penalty) / 20));
}

function drawBonus(hole: readonly Card[], board: readonly Card[]): number {
  if (board.length >= 5) return 0;
  const all = [...hole, ...board];
  const flush = ["s", "h", "d", "c"].some(
    (suit) => all.filter((c) => c[1] === suit).length === 4 && hole.some((c) => c[1] === suit),
  );
  const values = new Set(all.map(valueOf));
  const openEnded = [2, 3, 4, 5, 6, 7, 8, 9, 10].some((low) =>
    [0, 1, 2, 3].every((step) => values.has(low + step + 1)),
  );
  return (flush ? 0.22 : 0) + (openEnded ? 0.15 : 0);
}

const MADE: Record<number, number> = {
  [CATEGORY.twoPair]: 0.68,
  [CATEGORY.trips]: 0.78,
  [CATEGORY.straight]: 0.86,
  [CATEGORY.flush]: 0.9,
  [CATEGORY.fullHouse]: 0.96,
  [CATEGORY.quads]: 1,
  [CATEGORY.straightFlush]: 1,
};

function postflopStrength(hole: readonly Card[], board: readonly Card[]): number {
  const hand = evaluate([...hole, ...board]);
  const draws = drawBonus(hole, board);
  // Only what the board already gives to everybody.
  if (evaluate(board).category >= hand.category) {
    return 0.08 + Math.max(...hole.map(valueOf)) / 100 + draws;
  }
  if (hand.category === CATEGORY.pair) {
    const pairValue = valueOf(hand.best[0] as Card);
    const top = pairValue >= Math.max(...board.map(valueOf));
    return (top ? 0.55 : 0.35) + pairValue / 200 + draws;
  }
  return Math.min(1, (MADE[hand.category] ?? 0.1) + draws);
}

interface Mood {
  strength: number;
  /** Two draws in [0, 1), fixed for this turn. */
  aggression: number;
  bluff: boolean;
}

function chooseRaise(options: ActionOptions, seat: Seat, mood: Mood): Action | null {
  const { raise } = options;
  if (!raise) return null;
  const { strength, aggression } = mood;
  let to: number | null = null;
  if (strength >= STRONG && aggression < 0.7) to = aggression < 0.25 ? raise.pot : raise.halfPot;
  else if (strength >= 0.55 && aggression < 0.2 && options.callAmount <= seat.stack / 5)
    to = raise.min;
  else if (mood.bluff && options.canCheck) to = raise.halfPot;
  if (to === null || (to >= raise.max && strength < ALL_IN_STRENGTH)) return null;
  return { type: "raise", to };
}

function chooseAction(state: State, seat: Seat, mood: Mood): Action {
  const options = actionOptions(state, seat);
  const raise = chooseRaise(options, seat, mood);
  if (raise) return raise;
  if (options.canCheck) return { type: "check" };
  const call = options.callAmount;
  const potOdds = call / (chipsInHand(state) + call);
  const commitment = call / Math.max(1, seat.stack);
  const needed = 0.05 + potOdds * 0.4 + commitment * 0.75;
  return { type: mood.strength >= needed ? "call" : "fold" };
}

/** Reads only its own two cards and what is on the table. */
export function decideBot(
  state: State,
  botId: string,
  random: () => number,
): BotPlan<Input> | null {
  const seat = seatOf(state, botId);
  if (!seat || isPaused(state)) return null;
  const roll = (name: string) =>
    rollOnce(state, `${name}:${botId}:${state.handNo}:${state.turnSeq}`, random);
  const delay = () => between(MIN_REACTION_MS, MAX_REACTION_MS, roll("delay"));

  if (seat.stack === 0 && canRebuy(state, seat) && (state.phase !== "hand" || !isDealt(seat))) {
    return { input: { type: "rebuy" }, delayMs: delay(), key: `rebuy:${state.handNo}` };
  }
  if (state.phase !== "hand" || state.turnId !== botId) return null;
  const strength =
    state.board.length === 0
      ? preflopStrength(seat.cards)
      : postflopStrength(seat.cards, state.board);
  const mood = { strength, aggression: roll("aggression"), bluff: roll("bluff") < BLUFF_CHANCE };
  return {
    input: { type: "act", seq: state.turnSeq, action: chooseAction(state, seat, mood) },
    delayMs: delay(),
    key: `turn:${state.turnSeq}`,
  };
}
