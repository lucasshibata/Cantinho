import { MAX_WILD, MIN_WILD, SPECIALS_CAN_OPEN } from "./constants";
import { isSpecial, isValidWildValue } from "./deck";
import type { Card, PlayOption, State } from "./types";

export interface PlayOk {
  ok: true;
  cards: Card[];
  wildValue: number | null;
  /** Single value or pair sum; 0 for skip/reverse. */
  baseValue: number;
  /** Value in play afterwards. */
  resultValue: number;
  doubled: boolean;
  opened: boolean;
  special: "skip" | "reverse" | null;
}

export type PlayEvaluation = PlayOk | { ok: false; error: string };

function fail(error: string): PlayEvaluation {
  return { ok: false, error };
}

/**
 * Reads a play against the table: which value it has and whether the rules allow it.
 * This is the single source of truth for what is legal (`validPlays` and the bots use it too).
 */
export function evaluatePlay(
  state: Pick<State, "climb" | "currentValue">,
  hand: readonly Card[],
  cardIds: readonly string[],
  wildValue?: number,
): PlayEvaluation {
  if (cardIds.length < 1 || cardIds.length > 2) return fail("Jogue uma carta ou uma dupla.");
  if (new Set(cardIds).size !== cardIds.length) return fail("Cartas repetidas na jogada.");
  const cards: Card[] = [];
  for (const id of cardIds) {
    const card = hand.find((c) => c.id === id);
    if (!card) return fail("Essa carta não está na sua mão.");
    cards.push(card);
  }
  const opened = state.climb.length === 0;
  const current = state.currentValue;

  const special = cards.find(isSpecial);
  if (special) {
    if (cards.length !== 1) return fail("Pular e inverter são jogadas sozinhas.");
    if (opened && !SPECIALS_CAN_OPEN && !hand.every(isSpecial)) {
      return fail("Pular e inverter não abrem uma subida.");
    }
    return {
      ok: true,
      cards,
      wildValue: null,
      baseValue: 0,
      resultValue: current,
      doubled: false,
      opened,
      special: special.kind === "skip" ? "skip" : "reverse",
    };
  }

  let base: number;
  let chosen: number | null = null;
  const [first, second] = cards as [Card, Card | undefined];
  if (!second) {
    if (first.kind === "wild") {
      if (!isValidWildValue(wildValue)) {
        return fail(`Escolha o valor do coringa (${MIN_WILD} a ${MAX_WILD}).`);
      }
      chosen = wildValue;
      base = wildValue;
    } else {
      base = first.value;
    }
  } else if (first.kind === "number" && second.kind === "number") {
    if (first.value !== second.value) return fail("Duplas precisam de cartas de mesmo valor.");
    base = first.value * 2;
  } else if (first.kind === "wild" && second.kind === "wild") {
    if (!isValidWildValue(wildValue)) {
      return fail(`Escolha o valor do coringa (${MIN_WILD} a ${MAX_WILD}).`);
    }
    chosen = wildValue;
    base = wildValue * 2;
  } else {
    const number = first.kind === "number" ? first : second;
    chosen = number.value;
    base = number.value * 2;
  }

  if (!opened && base < current) return fail(`Jogue um valor igual ou maior que ${current}.`);
  const doubled = !opened && current > 0 && base === current;
  return {
    ok: true,
    cards,
    wildValue: chosen,
    baseValue: base,
    resultValue: doubled ? base * 2 : base,
    doubled,
    opened,
    special: null,
  };
}

function range(min: number, max: number): number[] {
  const out: number[] = [];
  for (let v = min; v <= max; v++) out.push(v);
  return out;
}

function pairsOf(cards: readonly Card[]): string[][] {
  return cards.flatMap((a, i) => cards.slice(i + 1).map((b) => [a.id, b.id]));
}

/**
 * Every valid play of a player right now, with each of the equal cards listed (three 7s = three
 * singles and three pairs), so the phone lets the player pick any of them. Plays with a wild list the allowed `wildValues` when a choice exists.
 */
export function validPlays(state: State, playerId: string): PlayOption[] {
  const hand = state.hands[playerId] ?? [];
  const options: PlayOption[] = [];
  const numbers = new Map<number, Card[]>();
  const wilds: Card[] = [];
  const skips: Card[] = [];
  const reverses: Card[] = [];
  for (const card of hand) {
    if (card.kind === "number") {
      const list = numbers.get(card.value) ?? [];
      list.push(card);
      numbers.set(card.value, list);
    } else if (card.kind === "wild") wilds.push(card);
    else if (card.kind === "skip") skips.push(card);
    else reverses.push(card);
  }

  const add = (cardIds: string[], choices: number[] | null): void => {
    if (choices === null) {
      if (evaluatePlay(state, hand, cardIds).ok) options.push({ cardIds, wildValues: [] });
      return;
    }
    const allowed = choices.filter((v) => evaluatePlay(state, hand, cardIds, v).ok);
    if (allowed.length > 0) options.push({ cardIds, wildValues: allowed });
  };

  const values = [...numbers.keys()].sort((a, b) => a - b);
  for (const v of values) {
    for (const card of numbers.get(v) ?? []) add([card.id], null);
  }
  for (const v of values) {
    for (const pair of pairsOf(numbers.get(v) ?? [])) add(pair, null);
  }
  for (const wild of wilds) {
    for (const v of values) {
      for (const card of numbers.get(v) ?? []) add([card.id, wild.id], null);
    }
    add([wild.id], range(MIN_WILD, MAX_WILD));
  }
  for (const pair of pairsOf(wilds)) add(pair, range(MIN_WILD, MAX_WILD));
  for (const card of [...skips, ...reverses]) add([card.id], null);
  return options;
}
