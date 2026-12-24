/**
 * Dobradinha engine (pure, no network). Decisions on top of the written rules:
 *
 * - Skip and reverse never pair. They keep the value in play and only pass the turn (skip is
 *   "a free pass that sheds a card"; reverse also flips the direction). They cannot open a
 *   climb (`SPECIALS_CAN_OPEN`), EXCEPT when the opener's hand has only skip/reverse cards: then
 *   one may be played to open, the value stays 0 and the turn passes (otherwise they'd be stuck).
 * - A climb with only specials has value 0: the next player may play any card, nothing doubles.
 * - A play is always followed by the refill step; if the draw pile is empty there is nothing to
 *   draw, so the turn passes at once (the Forgotten card can only be taken while cards remain).
 * - Forgetting: ending the turn below the hand limit while the draw pile has cards still fills the
 *   hand (the player gets the cards anyway) AND takes the "Ops! Esqueci!" card from whoever had it.
 *   Only one exists; whoever holds it when the round ends loses `FORGOTTEN_PENALTY` points.
 *   Forgetting again while holding it changes nothing (no new event). The phone shows the draw
 *   button small on purpose and never warns before ending the turn.
 * - The last round goes straight to `final` (the round result is `lastResult`).
 * - Removing a seat in `setup` just drops it; in play it joins `removedIds`, its hand goes back to
 *   the draw pile (shuffled) and its score pile is gathered with everything at the next deal.
 *   With fewer than 2 seats left the match ends with the points so far (the round in progress
 *   is not scored).
 * - Hand limit: 6 cards, 5 when the match started with 6 seats.
 * - At the start of every round ALL cards (hands, piles, draw, set aside, climb) are gathered.
 *   Hands and climb of a finished round stay in the state until then (they do not score).
 */
import {
  HAND_SIZE,
  HAND_SIZE_SIX_PLAYERS,
  REMOVE_AFTER_MS,
  ROUNDS,
  TWO_PLAYER_SET_ASIDE,
} from "./constants";
import { buildDeck, isValidWildValue, shuffle } from "./deck";
import { evaluatePlay } from "./plays";
import { activeSeatIds, chooseStarter, matchWinners, scoreRound } from "./scoring";
import type { Card, GameEvent, Input, MatchOptions, PlayRecord, State } from "./types";

export { evaluatePlay, validPlays } from "./plays";
export { activeSeatIds, matchWinners, scoreRound } from "./scoring";

/** What the engine needs from the room. */
export interface Ctx {
  now: number;
  random: () => number;
  /** Is the player's phone connected? (bots count as connected) */
  connected(id: string): boolean;
  isHuman(id: string): boolean;
  /** Who may configure and start the match (VIP), null if nobody. */
  configurerId: string | null;
}

export type Result = { ok: true; events: GameEvent[] } | { ok: false; error: string };

const ok = (events: GameEvent[]): Result => ({ ok: true, events });
const fail = (error: string): Result => ({ ok: false, error });

export const DEFAULT_OPTIONS: MatchOptions = { autoDraw: false, longMatch: false };

export function createInitialState(
  players: readonly { id: string }[],
  _random: () => number,
): State {
  const seatIds = players.map((p) => p.id);
  const zero = (): Record<string, number> => Object.fromEntries(seatIds.map((id) => [id, 0]));
  return {
    phase: "setup",
    options: { ...DEFAULT_OPTIONS },
    round: 0,
    totalRounds: ROUNDS,
    seatIds,
    removedIds: [],
    hands: Object.fromEntries(seatIds.map((id) => [id, []])),
    scorePiles: Object.fromEntries(seatIds.map((id) => [id, []])),
    drawPile: buildDeck(seatIds.length !== 2),
    setAside: [],
    climb: [],
    currentValue: 0,
    direction: "cw",
    turnId: seatIds[0] ?? "",
    turnStep: "act",
    forgottenId: null,
    points: zero(),
    results: [],
    waitingSince: null,
    droppedAt: {},
    autopilotIds: [],
    autopilotNoticeIds: [],
    winnerIds: [],
    stats: { biggestDouble: null, pilesTaken: zero() },
  };
}

export function handLimit(state: Pick<State, "seatIds">): number {
  return state.seatIds.length >= 6 ? HAND_SIZE_SIX_PLAYERS : HAND_SIZE;
}

/** Everyone's cards, anywhere, in the round. */
export function allCards(state: State): Card[] {
  return [
    ...state.drawPile,
    ...state.setAside,
    ...state.climb.flatMap((r) => r.cards),
    ...Object.values(state.hands).flat(),
    ...Object.values(state.scorePiles).flat(),
  ];
}

/** Next seat in the current direction, skipping removed seats. */
export function nextSeat(state: State, fromId: string): string {
  const n = state.seatIds.length;
  const index = Math.max(0, state.seatIds.indexOf(fromId));
  const step = state.direction === "cw" ? 1 : -1;
  for (let i = 1; i <= n; i++) {
    const id = state.seatIds[(((index + step * i) % n) + n) % n] as string;
    if (!state.removedIds.includes(id)) return id;
  }
  return fromId;
}

/** A human disconnected for at least `REMOVE_AFTER_MS` (in a row) can be removed from the match. */
export function isRemovable(state: State, id: string, now: number): boolean {
  const since = state.droppedAt[id];
  return since !== undefined && now - since >= REMOVE_AFTER_MS;
}

/** Marks/clears the wait for a dropped player on turn. */
export function syncWaiting(state: State, ctx: Pick<Ctx, "now" | "connected">): void {
  if (state.phase !== "playing" || ctx.connected(state.turnId)) {
    state.waitingSince = null;
  } else if (state.waitingSince === null) {
    state.waitingSince = ctx.now;
  }
}

function giveTurn(state: State, id: string, ctx: Ctx, events: GameEvent[]): void {
  state.turnId = id;
  state.turnStep = "act";
  events.push({ type: "turn", playerId: id });
  syncWaiting(state, ctx);
}

/* ------------------------------------------------------------------ */
/* Rounds                                                              */
/* ------------------------------------------------------------------ */

/** Gathers every card, shuffles, deals and picks the starter. */
export function startRound(state: State, ctx: Ctx): GameEvent[] {
  const events: GameEvent[] = [];
  const pool = shuffle(allCards(state), ctx.random);
  const active = activeSeatIds(state);
  state.round += 1;
  state.hands = Object.fromEntries(state.seatIds.map((id) => [id, [] as Card[]]));
  state.scorePiles = Object.fromEntries(state.seatIds.map((id) => [id, [] as Card[]]));
  state.climb = [];
  state.currentValue = 0;
  state.forgottenId = null;
  state.waitingSince = null;
  state.setAside = active.length === 2 ? pool.splice(0, TWO_PLAYER_SET_ASIDE) : [];
  const limit = handLimit(state);
  for (const id of active) state.hands[id] = pool.splice(0, limit);
  state.drawPile = pool;
  state.phase = "playing";
  events.push({ type: "round_start", round: state.round });
  const starter =
    state.round === 1
      ? (active[Math.floor(ctx.random() * active.length)] as string)
      : chooseStarter(state, ctx.random);
  giveTurn(state, starter, ctx, events);
  return events;
}

function goFinal(state: State, events: GameEvent[]): void {
  state.phase = "final";
  state.winnerIds = matchWinners(state);
  events.push({ type: "game_over", winnerIds: state.winnerIds });
}

function endRound(state: State, events: GameEvent[]): void {
  const lines = scoreRound(state);
  for (const line of lines) state.points[line.playerId] = (state.points[line.playerId] ?? 0) + line.total;
  state.results.push({ round: state.round, lines });
  events.push({ type: "round_end", round: state.round });
  state.waitingSince = null;
  if (state.round >= state.totalRounds) goFinal(state, events);
  else state.phase = "round_end";
}

/* ------------------------------------------------------------------ */
/* Turn pieces                                                         */
/* ------------------------------------------------------------------ */

function fillHand(state: State, id: string, events: GameEvent[]): number {
  const hand = state.hands[id] ?? [];
  const need = Math.max(0, handLimit(state) - hand.length);
  const drawn = state.drawPile.splice(Math.max(0, state.drawPile.length - need), need);
  hand.push(...drawn);
  state.hands[id] = hand;
  if (drawn.length > 0) events.push({ type: "drew", playerId: id, count: drawn.length });
  return drawn.length;
}

function applyPlay(
  state: State,
  playerId: string,
  cardIds: string[],
  wildValue: number | undefined,
  ctx: Ctx,
): Result {
  const hand = state.hands[playerId] ?? [];
  const ev = evaluatePlay(state, hand, cardIds, wildValue);
  if (!ev.ok) return fail(ev.error);
  const events: GameEvent[] = [];
  state.hands[playerId] = hand.filter((c) => !cardIds.includes(c.id));
  const record: PlayRecord = {
    playerId,
    cards: ev.cards,
    wildValue: ev.wildValue,
    baseValue: ev.baseValue,
    resultValue: ev.resultValue,
    doubled: ev.doubled,
    opened: ev.opened,
    special: ev.special,
  };
  state.climb.push(record);
  state.currentValue = ev.resultValue;
  if (ev.special === "reverse") state.direction = state.direction === "cw" ? "ccw" : "cw";
  const best = state.stats.biggestDouble;
  if (ev.doubled && (!best || ev.resultValue > best.value)) {
    state.stats.biggestDouble = { playerId, value: ev.resultValue };
  }
  events.push({ type: "played", play: record });

  if ((state.hands[playerId]?.length ?? 0) === 0 && state.drawPile.length === 0) {
    endRound(state, events);
    return ok(events);
  }
  if (state.options.autoDraw || state.drawPile.length === 0) {
    fillHand(state, playerId, events);
    giveTurn(state, nextSeat(state, playerId), ctx, events);
  } else {
    state.turnStep = "refill";
  }
  return ok(events);
}

function applyTakePile(state: State, playerId: string): Result {
  if (state.climb.length === 0) return fail("Não há pilha para pegar.");
  const cards = state.climb.flatMap((r) => r.cards);
  state.scorePiles[playerId] = [...(state.scorePiles[playerId] ?? []), ...cards];
  state.stats.pilesTaken[playerId] = (state.stats.pilesTaken[playerId] ?? 0) + 1;
  state.climb = [];
  state.currentValue = 0;
  return ok([{ type: "pile_taken", playerId, count: cards.length }]);
}

function applyDraw(state: State, playerId: string): Result {
  const events: GameEvent[] = [];
  if (fillHand(state, playerId, events) === 0) return fail("Não há cartas para comprar.");
  return ok(events);
}

function applyEndTurn(state: State, playerId: string, ctx: Ctx): Result {
  const hand = state.hands[playerId] ?? [];
  const cardsLeft = state.drawPile.length > 0;
  if (hand.length === 0 && cardsLeft) return fail("Compre cartas antes de passar a vez.");
  const events: GameEvent[] = [];
  if (hand.length < handLimit(state) && cardsLeft) {
    if (state.forgottenId !== playerId) {
      state.forgottenId = playerId;
      events.push({ type: "forgot", playerId });
    }
    fillHand(state, playerId, events);
  }
  giveTurn(state, nextSeat(state, playerId), ctx, events);
  return ok(events);
}

/** Removes a seat for good (left, or dropped and removed by the table). */
export function removeSeat(state: State, id: string, ctx: Ctx): GameEvent[] {
  const events: GameEvent[] = [];
  if (!state.seatIds.includes(id) || state.removedIds.includes(id)) return events;
  if (state.phase === "setup") {
    state.seatIds = state.seatIds.filter((s) => s !== id);
    state.hands = Object.fromEntries(Object.entries(state.hands).filter(([k]) => k !== id));
    state.scorePiles = Object.fromEntries(Object.entries(state.scorePiles).filter(([k]) => k !== id));
    return events;
  }
  if (state.phase === "final") return events;
  const wasTurn = state.phase === "playing" && state.turnId === id;
  state.removedIds.push(id);
  state.droppedAt = Object.fromEntries(Object.entries(state.droppedAt).filter(([k]) => k !== id));
  state.autopilotIds = state.autopilotIds.filter((a) => a !== id);
  state.autopilotNoticeIds = state.autopilotNoticeIds.filter((a) => a !== id);
  state.drawPile.push(...(state.hands[id] ?? []));
  state.hands[id] = [];
  shuffle(state.drawPile, ctx.random);
  if (state.forgottenId === id) state.forgottenId = null;
  if (activeSeatIds(state).length < 2) {
    goFinal(state, events);
    state.waitingSince = null;
    return events;
  }
  if (wasTurn) giveTurn(state, nextSeat(state, id), ctx, events);
  return events;
}

/* ------------------------------------------------------------------ */
/* Entry point                                                         */
/* ------------------------------------------------------------------ */

/** Applies a validated input from a participant. On error the state is unchanged. */
export function applyInput(state: State, playerId: string, input: Input, ctx: Ctx): Result {
  const isSeat = activeSeatIds(state).includes(playerId);
  if (!isSeat) return fail("Você não está nesta partida.");

  switch (input.type) {
    case "set_options":
      if (state.phase !== "setup") return fail("A partida já começou.");
      if (ctx.configurerId !== playerId) return fail("Só o VIP muda as opções.");
      state.options = { ...input.options };
      state.totalRounds = input.options.longMatch ? state.seatIds.length : ROUNDS;
      return ok([]);
    case "start":
      if (state.phase !== "setup") return fail("A partida já começou.");
      if (ctx.configurerId !== playerId) return fail("Só o VIP começa a partida.");
      if (activeSeatIds(state).length < 2) return fail("Faltam jogadores.");
      state.totalRounds = state.options.longMatch ? state.seatIds.length : ROUNDS;
      return ok(startRound(state, ctx));
    case "next_round":
      if (state.phase !== "round_end") return fail("A rodada ainda não acabou.");
      if (!ctx.isHuman(playerId)) return fail("Só pessoas passam a rodada.");
      return ok(startRound(state, ctx));
    case "remove_player": {
      if (state.phase !== "playing") return fail("Não há ninguém para remover.");
      if (!ctx.isHuman(playerId) || !ctx.connected(playerId)) return fail("Você não pode remover.");
      if (input.playerId === playerId || !activeSeatIds(state).includes(input.playerId)) {
        return fail("Esse jogador não está sendo esperado.");
      }
      if (!isRemovable(state, input.playerId, ctx.now)) {
        return fail("Espere um pouco mais antes de remover.");
      }
      return ok(removeSeat(state, input.playerId, ctx));
    }
    default:
      break;
  }

  if (state.phase !== "playing") return fail("Agora não dá para jogar.");
  if (state.turnId !== playerId) return fail("Não é a sua vez.");
  switch (input.type) {
    case "play":
      if (state.turnStep !== "act") return fail("Você já jogou nesta vez.");
      return applyPlay(state, playerId, input.cardIds, input.wildValue, ctx);
    case "take_pile":
      if (state.turnStep !== "act") return fail("Você já jogou nesta vez.");
      return applyTakePile(state, playerId);
    case "draw":
      if (state.turnStep !== "refill") return fail("Jogue antes de comprar.");
      return applyDraw(state, playerId);
    case "end_turn":
      if (state.turnStep !== "refill") return fail("Jogue antes de passar a vez.");
      return applyEndTurn(state, playerId, ctx);
    default:
      return fail("Jogada inválida.");
  }
}

/** Points of every participant for the room scoreboard (never below 0). */
export function finalScores(state: State, ids: readonly string[]): Record<string, number> {
  // Half a point puts whoever won the tie-break ahead in the room ranking.
  const edge = (id: string) => (state.winnerIds.includes(id) ? 0.5 : 0);
  return Object.fromEntries(ids.map((id) => [id, Math.max(0, state.points[id] ?? 0) + edge(id)]));
}

/* ------------------------------------------------------------------ */
/* Input parsing                                                       */
/* ------------------------------------------------------------------ */

export function parseInput(raw: unknown): Input | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  switch (r["type"]) {
    case "start":
    case "take_pile":
    case "draw":
    case "end_turn":
    case "next_round":
      return { type: r["type"] };
    case "set_options": {
      const o = r["options"];
      if (typeof o !== "object" || o === null) return null;
      const { autoDraw, longMatch } = o as Record<string, unknown>;
      if (typeof autoDraw !== "boolean" || typeof longMatch !== "boolean") return null;
      return { type: "set_options", options: { autoDraw, longMatch } };
    }
    case "play": {
      const ids = r["cardIds"];
      if (!Array.isArray(ids) || ids.length < 1 || ids.length > 2) return null;
      if (!ids.every((id) => typeof id === "string" && id.length > 0 && id.length <= 24)) return null;
      const cardIds = ids as string[];
      if (new Set(cardIds).size !== cardIds.length) return null;
      const wild = r["wildValue"];
      if (wild === undefined) return { type: "play", cardIds };
      if (!isValidWildValue(wild)) return null;
      return { type: "play", cardIds, wildValue: wild };
    }
    case "remove_player": {
      const id = r["playerId"];
      if (typeof id !== "string" || id.length === 0 || id.length > 64) return null;
      return { type: "remove_player", playerId: id };
    }
    default:
      return null;
  }
}
