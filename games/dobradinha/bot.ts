import { between, rollOnce, type BotPlan } from "@party-games/game-sdk";
import {
  BOT_ACT_MAX_MS,
  BOT_ACT_MIN_MS,
  BOT_DOUBLE_PENALTY,
  BOT_LOW_PAIR_CHANCE,
  BOT_LOW_PAIR_MAX,
  BOT_REFILL_MAX_MS,
  BOT_REFILL_MIN_MS,
} from "./constants";
import { evaluatePlay, validPlays } from "./plays";
import { handLimit } from "./rules";
import type { Card, Input, PlayOption, State } from "./types";

interface Candidate {
  input: Input;
  cost: number;
}

function playInput(option: PlayOption, wildValue?: number): Input {
  return wildValue === undefined
    ? { type: "play", cardIds: option.cardIds }
    : { type: "play", cardIds: option.cardIds, wildValue };
}

/** Cheapest way to play an option: resulting value, plus a penalty when it doubles. */
function cheapest(state: State, hand: readonly Card[], option: PlayOption): Candidate | null {
  const wilds: (number | undefined)[] = option.wildValues.length > 0 ? option.wildValues : [undefined];
  let best: Candidate | null = null;
  for (const wild of wilds) {
    const ev = evaluatePlay(state, hand, option.cardIds, wild);
    if (!ev.ok) continue;
    const cost = ev.resultValue + (ev.doubled ? BOT_DOUBLE_PENALTY : 0);
    if (!best || cost < best.cost) best = { input: playInput(option, wild), cost };
  }
  return best;
}

function lowest(candidates: Candidate[]): Candidate | null {
  return candidates.reduce<Candidate | null>((a, c) => (!a || c.cost < a.cost ? c : a), null);
}

function kindsOf(hand: readonly Card[], option: PlayOption): Card["kind"][] {
  return option.cardIds.map((id) => hand.find((c) => c.id === id)?.kind ?? "number");
}

function chooseOpening(state: State, hand: readonly Card[], options: PlayOption[], roll: number): Input | null {
  const numbered = options.filter((o) => kindsOf(hand, o).every((k) => k === "number"));
  const singles = numbered.filter((o) => o.cardIds.length === 1);
  const pairs = numbered.filter((o) => o.cardIds.length === 2);
  const lowSingle = lowest(singles.flatMap((o) => cheapest(state, hand, o) ?? []));
  const lowPair = lowest(pairs.flatMap((o) => cheapest(state, hand, o) ?? []));
  if (lowPair && lowPair.cost <= BOT_LOW_PAIR_MAX && roll < BOT_LOW_PAIR_CHANCE) return lowPair.input;
  if (lowSingle) return lowSingle.input;
  const rest = lowest(options.flatMap((o) => cheapest(state, hand, o) ?? []));
  return rest?.input ?? null;
}

/** Normal cards first, then skip/reverse, then wilds; taking the pile only when nothing else. */
function chooseClimbing(state: State, hand: readonly Card[], options: PlayOption[]): Input {
  const group = (accept: (kinds: Card["kind"][]) => boolean): Candidate | null =>
    lowest(
      options
        .filter((o) => accept(kindsOf(hand, o)))
        .flatMap((o) => cheapest(state, hand, o) ?? []),
    );
  const normal = group((k) => k.every((x) => x === "number"));
  if (normal) return normal.input;
  const special = group((k) => k.every((x) => x === "skip" || x === "reverse"));
  if (special) return special.input;
  const wild = group((k) => k.includes("wild"));
  if (wild) return wild.input;
  return { type: "take_pile" };
}

/**
 * What a bot does now. It reads only its own hand and the public table. Strategy: play the
 * lowest valid play, avoid doubling, save wilds, use skip/reverse before taking the pile,
 * and always draw before ending the turn (bots never forget).
 */
export function decideBot(state: State, botId: string, random: () => number): BotPlan<Input> | null {
  if (state.phase !== "playing" || state.turnId !== botId) return null;
  const hand = state.hands[botId] ?? [];
  const key = `${state.round}:${state.climb.length}:${state.turnStep}:${botId}:${hand.length}:${state.scorePiles[botId]?.length ?? 0}`;

  if (state.turnStep === "refill") {
    const canDraw = state.drawPile.length > 0 && hand.length < handLimit(state);
    const t = rollOnce(state, `${key}:think`, random);
    return {
      key,
      delayMs: between(BOT_REFILL_MIN_MS, BOT_REFILL_MAX_MS, t),
      input: { type: canDraw ? "draw" : "end_turn" },
    };
  }

  const options = validPlays(state, botId);
  const roll = rollOnce(state, `${key}:pair`, random);
  const input =
    state.climb.length === 0
      ? chooseOpening(state, hand, options, roll)
      : chooseClimbing(state, hand, options);
  if (!input) return null;
  const t = rollOnce(state, `${key}:think`, random);
  return { key, delayMs: between(BOT_ACT_MIN_MS, BOT_ACT_MAX_MS, t), input };
}
