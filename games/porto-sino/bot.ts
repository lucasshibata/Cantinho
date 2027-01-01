import { between, rollOnce, type BotPlan } from "@party-games/game-sdk";
import { ACTION_RULES, COPIES, COUP_COST } from "./constants";
import { actionsFor, actingId, reactFor, targetsFor } from "./rules";
import { aliveSeat, aliveSeats, isPaused, seatOf, type Seat, type State } from "./state";
import type { ActionKind, Card, Character, Input } from "./types";

/* ---------- Tuning ---------- */

const TURN_MS = [1_800, 3_800] as const;
const REACT_MS = [1_200, 4_200] as const;
const CHOOSE_MS = [1_500, 3_500] as const;
/** Doubting a claim with no evidence, and how much one more copy in sight adds. */
const DOUBT = 0.07;
const DOUBT_PER_COPY = 0.15;
/** Blocking with and without the card. */
const BLOCK_HONEST = 0.95;
const BLOCK_BLUFF = { aid: 0.1, steal: 0.18, strike: 0.25 } as const;
/** With the last influence on the line there is nothing left to lose. */
const BLOCK_LAST_STAND = 0.6;
const COUP_WHEN_RICH = 0.8;

/** How much a bot likes to keep each character. */
const VALUE: Readonly<Record<Character, number>> = { treasurer: 5, shadow: 4, guardian: 3, smuggler: 2, spy: 1 };

/* Reads only the bot's own cards and what is face up on the table. */

const has = (seat: Seat, character: Character) => seat.hand.some((c) => c.character === character);

/** Copies of a character the bot knows nobody else holds. */
function copiesSeen(state: State, seat: Seat, character: Character): number {
  const lost = state.seats.flatMap((s) => s.revealed).filter((c) => c === character).length;
  return lost + seat.hand.filter((c) => c.character === character).length;
}

/** Most influences first, then most coins. */
export function favoriteTarget(state: State, ids: readonly string[]): string | null {
  const threat = (id: string) => {
    const seat = seatOf(state, id);
    return seat ? seat.hand.length * 20 + seat.coins : 0;
  };
  return ids.reduce<string | null>((best, id) => (best === null || threat(id) > threat(best) ? id : best), null);
}

/** Best cards to keep: no repeated character while there is another choice. */
export function bestCards(cards: readonly Card[], keep: number): Card[] {
  const sorted = [...cards].sort((a, b) => VALUE[b.character] - VALUE[a.character]);
  const first = sorted.filter((c, i) => sorted.findIndex((o) => o.character === c.character) === i);
  return [...first, ...sorted.filter((c) => !first.includes(c))].slice(0, keep);
}

function chooseAction(state: State, seat: Seat, roll: (key: string) => number): Input | null {
  const options = actionsFor(state, seat.playerId);
  const can = (kind: ActionKind) => options.some((o) => o.kind === kind);
  const act = (kind: ActionKind): Input => {
    if (!ACTION_RULES[kind].needsTarget) return { type: "act", kind };
    const targetId = favoriteTarget(state, targetsFor(state, kind, seat.playerId));
    return targetId ? { type: "act", kind, targetId } : { type: "act", kind: "odd_job" };
  };
  if (options.length === 0) return null;
  if (can("coup") && (!can("odd_job") || roll("coup") < COUP_WHEN_RICH)) return act("coup");
  const r = roll("action");
  if (can("strike") && has(seat, "shadow") && r < 0.7) return act("strike");
  if (has(seat, "treasurer") && r < 0.85) return act("tax");
  if (can("steal") && has(seat, "smuggler") && r < 0.8) return act("steal");
  if (has(seat, "spy") && r < 0.5) return act("swap");
  // Nothing useful in hand: sometimes a lie, never one the table can prove wrong.
  const lie = roll("lie");
  const believable = (character: Character) => copiesSeen(state, seat, character) < COPIES;
  if (lie < 0.3 && believable("treasurer")) return act("tax");
  if (lie < 0.4 && can("steal") && believable("smuggler")) return act("steal");
  if (lie < 0.5 && can("strike") && believable("shadow")) return act("strike");
  return act(lie < 0.85 && seat.coins < COUP_COST ? "aid" : "odd_job");
}

function chooseReaction(state: State, seat: Seat, roll: (key: string) => number): Input | null {
  const open = reactFor(state, seat.playerId);
  const { action } = state;
  if (!open || !action) return null;
  const pass: Input = { type: "pass", seq: open.seq };
  if (open.canChallenge) {
    const claimed = state.window?.stage === "challenge_block" ? action.block?.character : ACTION_RULES[action.kind].character;
    if (!claimed) return pass;
    const seen = copiesSeen(state, seat, claimed);
    if (seen >= COPIES) return { type: "challenge", seq: open.seq };
    const involved = action.targetId === seat.playerId || action.actorId === seat.playerId;
    const doubt = (DOUBT + seen * DOUBT_PER_COPY) * (involved ? 1.5 : 1) * (seat.hand.length === 1 ? 0.6 : 1);
    // Shared among the table, or a full one would challenge everything.
    return roll("doubt") < doubt * (involved ? 1 : 2 / aliveSeats(state).length) ? { type: "challenge", seq: open.seq } : pass;
  }
  const honest = open.blockWith.find((c) => has(seat, c));
  if (honest) return roll("block") < BLOCK_HONEST ? { type: "block", seq: open.seq, character: honest } : pass;
  const kind = action.kind === "aid" || action.kind === "steal" ? action.kind : "strike";
  const lastStand = kind === "strike" && seat.hand.length === 1;
  const share = kind === "aid" ? 2 / aliveSeats(state).length : 1;
  const lie = open.blockWith.find((c) => copiesSeen(state, seat, c) < COPIES);
  const nerve = lastStand ? BLOCK_LAST_STAND : BLOCK_BLUFF[kind] * share;
  return lie && roll("bluff") < nerve ? { type: "block", seq: open.seq, character: lie } : pass;
}

export function decideBot(state: State, botId: string, random: () => number): BotPlan<Input> | null {
  const seat = aliveSeat(state, botId);
  if (!seat || isPaused(state)) return null;
  const plan = (key: string, [min, max]: readonly [number, number], choose: (roll: (k: string) => number) => Input | null) => {
    const roll = (k: string) => rollOnce(state, `${botId}:${key}:${k}`, random);
    const input = choose(roll);
    // Never so slow that the clock of a quick table runs out first.
    return input && { key, input, delayMs: between(min, max, roll("delay")) };
  };
  if (state.phase === "react" && state.window) {
    return plan(`react:${state.window.seq}`, REACT_MS, (roll) => chooseReaction(state, seat, roll));
  }
  if (actingId(state) !== botId) return null;
  const key = `${state.phase}:${state.clock?.seq ?? 0}`;
  if (state.phase === "turn") return plan(key, TURN_MS, (roll) => chooseAction(state, seat, roll));
  if (state.phase === "lose") {
    const kept = bestCards(seat.hand, seat.hand.length - 1);
    const worst = seat.hand.find((c) => !kept.includes(c));
    return plan(key, CHOOSE_MS, () => (worst ? { type: "lose", cardId: worst.id } : null));
  }
  const keepIds = bestCards([...seat.hand, ...state.drawn], seat.hand.length).map((c) => c.id);
  return plan(key, CHOOSE_MS, () => ({ type: "exchange", keepIds }));
}
