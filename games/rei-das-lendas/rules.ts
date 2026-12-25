/**
 * Rei das Lendas engine (pure, no network). Rules decided on top of PLAN.md:
 *
 * - Setup: seats keep the order received; creatures are dealt in a
 *   shuffled permutation and then picked by the players (phase `picking`, see `picking.ts`);
 *   the deck is shuffled and `MARKET_SIZE` cards are turned up. 5+ seats open two spots (Olimpo and
 *   Santuário). `startFirstTurn` begins turn 1 for the first seat still in the match, after the pick.
 * - Start of a turn: the Santuário closes when living monsters <= `SANTUARIO_CLOSES_AT` (its occupant
 *   leaves). Inside a spot: +`START_IN_SPOT_FAME`. Outside: `regen` heals and `fame_start_outside`
 *   gives fame. Then victory is checked. Dice = `BASE_DICE` + `extra_die`; rolls = `BASE_ROLLS` +
 *   `extra_roll`. `turn_start.centerFame` is the fame given for starting inside a spot (0 outside).
 * - `roll`: the first rolls all dice; the next ones roll only the dice the player MARKED to swap
 *   ("trocar"); unmarked dice stay (refused when nothing is marked). Every roll clears the marks.
 *   Rolling the last allowed roll resolves at once. `mark` works only after the first roll and while
 *   rolls are left (idempotent). `resolve` needs one roll.
 * - Resolution order: (a) number triples: n + (c - 3) fame + `bonus_triples`; (b) hearts heal only
 *   outside the spots (+`bonus_heal`); (c) energy faces give energy (+`bonus_energy` if any);
 *   (d) smashes: damage = smashes + `bonus_damage`. Inside a spot hits all living monsters outside;
 *   outside hits the monsters inside. Armor (`ignore_small_hits`) blocks hits <= its value; a hit
 *   that takes at least 1 life gives `energy_on_hit`. Life 0 = knocked out (leaves its spot, its
 *   "keep" cards go to the discard). Monsters knocked out by the same action share `outOrder`.
 * - After resolving: victory check. If the roller was outside and somebody inside was hit and
 *   survived, phase `yield` (secret leave/stay answers until all answered or `closeYield`; who did
 *   not answer stays). Leavers leave their spot, then the entry step.
 * - Entry: a living roller outside takes the Olimpo if empty, else the Santuário if it exists and is
 *   empty (+`ENTER_SPOT_FAME` + `enter_bonus`). Someone in the Santuário never moves to the Olimpo alone.
 * - Buying: pay `cost - discount` (min 0); the slot is refilled from the deck (null when it is out;
 *   the discard is never reshuffled). "now" cards apply and go to the discard; "keep" cards stay.
 *   `take_center` while already in the Olimpo only gives the card's fame (no event, no `enter_bonus`);
 *   from the Santuário or outside it replaces the occupant and gives fame + `enter_bonus`.
 *   `damage_others` is not an attack: armor works but no yield prompt. If the buyer is knocked out
 *   (and nobody has won) the turn passes. Sweep: `SWEEP_COST` (no discount), needs a card in the market.
 * - End of turn: `savings` fame, victory check, next living and not removed seat.
 * - Victory (checked after every change): 0 alive -> `no_survivors` (the not-removed monsters of the
 *   last knock-out batch, then most fame); 1 alive -> `last_standing`; else the living monsters with
 *   fame >= `WIN_FAME` -> `fame` (those with the highest fame). Nothing is accepted in `final`.
 * - Leaving for good (`removeSeat`): the monster is out (`removed`), its cards go to the discard, it
 *   leaves pending yield prompts; if it was its turn the turn passes. Removed monsters never win.
 */
import { buildDeckIds, cardDefOf } from "./cards";
import {
  SANTUARIO_CLOSES_AT,
  BASE_DICE,
  BASE_ROLLS,
  ENTER_SPOT_FAME,
  MARKET_SIZE,
  MAX_HP,
  MONSTER_NAMES,
  START_ENERGY,
  START_FAME,
  START_HP,
  START_IN_SPOT_FAME,
  SWEEP_COST,
  TWO_SPOTS_FROM,
  WIN_FAME,
  WINNER_BONUS,
  YIELD_MS,
} from "./constants";
import { diceOutcome, rollFace } from "./dice";
import {
  aliveIds,
  applyCardEffect,
  bonusOf,
  damage,
  effectiveCost,
  effectsOf,
  enterSpot,
  freeSpot,
  heal,
  leaveSpot,
  nameOf,
  newBatch,
  pushFeed,
  spotOf,
} from "./effects";
import { drawTheRest, pickCreature, setStage, unpickedIds } from "./picking";
import type { EndReason, GameEvent, Hit, Input, Monster, Resolution, State } from "./types";

export { aliveIds, spotOf } from "./effects";

/** What the engine needs from the room. */
export interface Ctx {
  now: number;
  random: () => number;
  /** Is the player's phone connected? (bots count as connected) */
  connected(id: string): boolean;
  isHuman(id: string): boolean;
}

export type Result = { ok: true; events: GameEvent[] } | { ok: false; error: string };

const ok = (events: GameEvent[]): Result => ({ ok: true, events });
const fail = (error: string): Result => ({ ok: false, error });

/** Fisher-Yates on a copy. */
export function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const a = out[i] as T;
    out[i] = out[j] as T;
    out[j] = a;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Setup                                                               */
/* ------------------------------------------------------------------ */

export function createInitialState(
  players: readonly { id: string }[],
  random: () => number,
): State {
  const seatIds = players.map((p) => p.id);
  const order = shuffle(
    MONSTER_NAMES.map((_, i) => i),
    random,
  );
  const monsters: Record<string, Monster> = {};
  seatIds.forEach((id, i) => {
    monsters[id] = {
      playerId: id,
      monsterIndex: order[i % order.length] as number,
      hp: START_HP,
      maxHp: MAX_HP,
      fame: START_FAME,
      energy: START_ENERGY,
      cards: [],
      alive: true,
      removed: false,
      outOrder: null,
    };
  });
  const deck = shuffle(buildDeckIds(), random);
  const market: (string | null)[] = deck.splice(0, MARKET_SIZE);
  while (market.length < MARKET_SIZE) market.push(null);
  return {
    phase: "picking",
    pick: { stage: "ready", endsAt: 0, pickedIds: [], drawnIds: [] },
    turnNo: 0,
    round: 0,
    seatIds,
    turnId: seatIds[0] ?? "",
    monsters,
    spots: { olimpo: null, santuario: null },
    spotCount: seatIds.length >= TWO_SPOTS_FROM ? 2 : 1,
    dice: [],
    rollsUsed: 0,
    rollsMax: BASE_ROLLS,
    deck,
    market,
    discard: [],
    pendingYield: null,
    lastResolution: null,
    resolutionSeq: 0,
    feed: [],
    winnerIds: [],
    endReason: null,
    autopilotIds: [],
    autopilotNoticeIds: [],
    outCount: 0,
  };
}

/** Shows the creatures (called once by `onStart`). */
export function beginPicking(state: State, ctx: Pick<Ctx, "now">): void {
  setStage(state, "ready", ctx.now);
}

/** The time of the current stage of the pick is over: opens it, closes it or starts turn 1. */
export function advancePick(state: State, ctx: Pick<Ctx, "now">): GameEvent[] {
  if (state.phase !== "picking" || !state.pick) return [];
  switch (state.pick.stage) {
    case "ready":
      setStage(state, "open", ctx.now);
      return [{ type: "pick_open" }];
    case "open":
      drawTheRest(state, ctx.now);
      return [];
    case "done":
      return startFirstTurn(state, ctx);
  }
}

/** Begins turn 1. */
export function startFirstTurn(state: State, _ctx: Pick<Ctx, "now">): GameEvent[] {
  if (state.turnNo !== 0 || state.phase === "final") return [];
  const events: GameEvent[] = [];
  state.pick = null;
  state.round = 1;
  startTurn(state, events);
  return events;
}

/* ------------------------------------------------------------------ */
/* Victory                                                             */
/* ------------------------------------------------------------------ */

function finish(state: State, reason: EndReason, winners: string[], events: GameEvent[]): void {
  state.phase = "final";
  state.pick = null;
  state.pendingYield = null;
  state.endReason = reason;
  state.winnerIds = winners;
  const names = winners.map((id) => nameOf(state, id)).join(" e ");
  pushFeed(state, winners.length > 0 ? `${names} venceu a partida` : "A partida acabou");
  events.push({ type: "game_over", winnerIds: winners, reason });
}

/** Ends the match if somebody won; true when the match is over. */
function checkVictory(state: State, events: GameEvent[]): boolean {
  if (state.phase === "final") return true;
  const alive = aliveIds(state);
  if (alive.length === 0) {
    const out = state.seatIds
      .map((id) => state.monsters[id])
      .filter((m): m is Monster => m !== undefined && !m.removed && m.outOrder !== null);
    const last = Math.max(0, ...out.map((m) => m.outOrder ?? 0));
    const batch = out.filter((m) => m.outOrder === last);
    const top = Math.max(0, ...batch.map((m) => m.fame));
    finish(
      state,
      "no_survivors",
      batch.filter((m) => m.fame === top).map((m) => m.playerId),
      events,
    );
    return true;
  }
  if (alive.length === 1) {
    finish(state, "last_standing", alive, events);
    return true;
  }
  const reached = alive.filter((id) => (state.monsters[id]?.fame ?? 0) >= WIN_FAME);
  if (reached.length > 0) {
    const top = Math.max(...reached.map((id) => state.monsters[id]?.fame ?? 0));
    finish(
      state,
      "fame",
      reached.filter((id) => state.monsters[id]?.fame === top),
      events,
    );
    return true;
  }
  return false;
}

/** Closes the match because no human is left (nobody wins). */
export function abandon(state: State): GameEvent[] {
  if (state.phase === "final") return [];
  const events: GameEvent[] = [];
  finish(state, "abandoned", [], events);
  return events;
}

/* ------------------------------------------------------------------ */
/* Turn flow                                                           */
/* ------------------------------------------------------------------ */

function startTurn(state: State, events: GameEvent[]): void {
  if (state.spotCount === 2 && aliveIds(state).length <= SANTUARIO_CLOSES_AT) {
    state.spotCount = 1;
    state.spots.santuario = null;
    pushFeed(state, "O Santuário fechou");
  }
  state.turnNo++;
  const id = state.turnId;
  const m = state.monsters[id] as Monster;
  let centerFame = 0;
  if (spotOf(state, id) !== null) {
    centerFame = START_IN_SPOT_FAME;
    m.fame += centerFame;
  } else {
    const regen = bonusOf(m, "regen");
    if (regen > 0) heal(state, id, regen);
    m.fame += bonusOf(m, "fame_start_outside");
  }
  state.pendingYield = null;
  if (checkVictory(state, events)) return;
  state.dice = Array.from({ length: BASE_DICE + bonusOf(m, "extra_die") }, () => ({
    face: null,
    reroll: false,
  }));
  state.rollsUsed = 0;
  state.rollsMax = BASE_ROLLS + bonusOf(m, "extra_roll");
  state.phase = "rolling";
  events.push({ type: "turn_start", playerId: id, turnNo: state.turnNo, centerFame });
}

function isLiving(state: State, id: string): boolean {
  const m = state.monsters[id];
  return m !== undefined && m.alive && !m.removed;
}

/** Passes the turn to the next living seat and starts it. */
function passTurn(state: State, events: GameEvent[]): void {
  const n = state.seatIds.length;
  const cur = Math.max(0, state.seatIds.indexOf(state.turnId));
  for (let step = 1; step <= n; step++) {
    const idx = (cur + step) % n;
    const id = state.seatIds[idx] as string;
    if (!isLiving(state, id)) continue;
    if (idx <= cur) state.round++;
    state.turnId = id;
    startTurn(state, events);
    return;
  }
  checkVictory(state, events);
}

/* ------------------------------------------------------------------ */
/* Dice                                                                */
/* ------------------------------------------------------------------ */

function rollDice(state: State, ctx: Ctx, events: GameEvent[]): Result {
  if (state.phase !== "rolling") return fail("Agora não dá para rolar os dados");
  if (state.rollsUsed >= state.rollsMax) return fail("Você já usou todas as rolagens");
  const indexes = state.dice
    .map((die, i) => (state.rollsUsed === 0 || die.reroll ? i : -1))
    .filter((i) => i >= 0);
  if (indexes.length === 0) return fail("Toque nos dados que quer trocar antes de rolar");
  for (const i of indexes) {
    const die = state.dice[i];
    if (die) die.face = rollFace(ctx.random);
  }
  for (const die of state.dice) die.reroll = false;
  state.rollsUsed++;
  events.push({
    type: "rolled",
    playerId: state.turnId,
    faces: state.dice.map((d) => d.face ?? "1"),
    rolledIndexes: indexes,
    rollsLeft: state.rollsMax - state.rollsUsed,
  });
  if (state.rollsUsed === state.rollsMax) resolveDice(state, ctx.now, events);
  return ok(events);
}

function describeResolution(r: Resolution): string {
  const parts: string[] = [];
  if (r.fame > 0) parts.push(`+${r.fame} de Fama`);
  if (r.healed > 0) parts.push(`curou ${r.healed}`);
  if (r.energy > 0) parts.push(`+${r.energy} de Energia`);
  const dealt = r.hits.filter((h) => h.amount > 0).length;
  if (r.smash > 0) {
    parts.push(
      r.hits.length === 0 ? "bateu no ar" : `bateu em ${r.hits.length} (${dealt} sentiram)`,
    );
  }
  return parts.length > 0 ? parts.join(", ") : "não rendeu nada";
}

function resolveDice(state: State, now: number, events: GameEvent[]): void {
  const id = state.turnId;
  const m = state.monsters[id] as Monster;
  const outcome = diceOutcome(state, id);
  if (!outcome) return;
  m.fame += outcome.fame;
  const healed = heal(state, id, outcome.heal);
  m.energy += outcome.energy;
  const hits: Hit[] = [];
  const batch = newBatch();
  if (outcome.damage > 0) {
    for (const targetId of outcome.targetIds) {
      hits.push(damage(state, targetId, outcome.damage, batch, events));
    }
  }
  const resolution: Resolution = {
    seq: ++state.resolutionSeq,
    playerId: id,
    faces: outcome.faces,
    fame: outcome.fame,
    healed,
    energy: outcome.energy,
    smash: outcome.smash,
    hits,
    fromSpot: outcome.fromSpot,
  };
  state.lastResolution = resolution;
  pushFeed(state, `${nameOf(state, id)}: ${describeResolution(resolution)}`);
  events.push({ type: "resolved", resolution });
  if (checkVictory(state, events)) return;

  if (!outcome.fromSpot) {
    const asked = hits.filter((h) => h.amount >= 1 && !h.eliminated).map((h) => h.targetId);
    if (asked.length > 0) {
      state.phase = "yield";
      state.pendingYield = {
        attackerId: id,
        askedIds: asked,
        answers: {},
        deadline: now + YIELD_MS,
      };
      events.push({ type: "yield_asked", playerIds: asked });
      return;
    }
  }
  enterStep(state, events);
}

/** Applies the answers collected so far (missing = stay) and clears the prompt. */
function applyYieldAnswers(state: State, events: GameEvent[]): void {
  const pending = state.pendingYield;
  if (!pending) return;
  state.pendingYield = null;
  for (const id of pending.askedIds) {
    const leave = pending.answers[id] ?? false;
    const spot = spotOf(state, id);
    if (!isLiving(state, id) || spot === null) continue;
    events.push({ type: "yield_answered", playerId: id, leave, spot });
    if (leave) {
      leaveSpot(state, id);
      pushFeed(state, `${nameOf(state, id)} fugiu`);
    } else {
      pushFeed(state, `${nameOf(state, id)} ficou`);
    }
  }
}

function enterStep(state: State, events: GameEvent[]): void {
  const id = state.turnId;
  if (!isLiving(state, id)) {
    if (!checkVictory(state, events)) passTurn(state, events);
    return;
  }
  if (spotOf(state, id) === null) {
    const spot = freeSpot(state);
    if (spot) enterSpot(state, id, spot, ENTER_SPOT_FAME, events);
  }
  if (checkVictory(state, events)) return;
  state.phase = "buying";
}

/** Closes the leave/stay prompt now: who did not answer stays. */
export function closeYield(state: State, _ctx: Pick<Ctx, "now">): GameEvent[] {
  if (state.phase !== "yield" || !state.pendingYield) return [];
  const events: GameEvent[] = [];
  applyYieldAnswers(state, events);
  enterStep(state, events);
  return events;
}

/* ------------------------------------------------------------------ */
/* Market                                                              */
/* ------------------------------------------------------------------ */

function refill(state: State, slot: number): void {
  state.market[slot] = state.deck.shift() ?? null;
}

function buyCard(state: State, slot: number, events: GameEvent[]): Result {
  const id = state.turnId;
  const m = state.monsters[id] as Monster;
  const card = state.market[slot];
  if (!card) return fail("Não há carta nesse lugar");
  const def = cardDefOf(card);
  const cost = effectiveCost(m, def.cost);
  if (m.energy < cost) return fail("Energia insuficiente");
  m.energy -= cost;
  refill(state, slot);
  events.push({ type: "bought", playerId: id, cardId: def.id });
  const batch = newBatch();
  if (def.timing === "keep") {
    m.cards.push(card);
    applyCardEffect(state, id, def, batch, events);
  } else {
    applyCardEffect(state, id, def, batch, events);
    state.discard.push(card);
  }
  if (checkVictory(state, events)) return ok(events);
  if (!m.alive) passTurn(state, events);
  return ok(events);
}

function sweepMarket(state: State, events: GameEvent[]): Result {
  const id = state.turnId;
  const m = state.monsters[id] as Monster;
  if (m.energy < SWEEP_COST) return fail("Energia insuficiente");
  if (state.market.every((c) => c === null)) return fail("Não há cartas para trocar");
  m.energy -= SWEEP_COST;
  for (let slot = 0; slot < state.market.length; slot++) {
    const card = state.market[slot];
    if (card) state.discard.push(card);
    refill(state, slot);
  }
  events.push({ type: "swept", playerId: id });
  pushFeed(state, `${nameOf(state, id)} trocou a vitrine`);
  return ok(events);
}

function endTurn(state: State, events: GameEvent[]): Result {
  const m = state.monsters[state.turnId] as Monster;
  for (const e of effectsOf(m, "savings")) {
    if (m.energy >= e.threshold) m.fame += e.fame;
  }
  if (checkVictory(state, events)) return ok(events);
  passTurn(state, events);
  return ok(events);
}

/* ------------------------------------------------------------------ */
/* Leaving                                                             */
/* ------------------------------------------------------------------ */

/** A seat left for good. */
export function removeSeat(state: State, playerId: string, ctx?: Pick<Ctx, "now">): GameEvent[] {
  const m = state.monsters[playerId];
  if (!m || m.removed) return [];
  state.autopilotIds = state.autopilotIds.filter((id) => id !== playerId);
  state.autopilotNoticeIds = state.autopilotNoticeIds.filter((id) => id !== playerId);
  if (state.phase === "final") {
    m.removed = true;
    return [];
  }
  const events: GameEvent[] = [];
  const wasTurn = state.turnId === playerId;
  const wasAlive = m.alive;
  m.removed = true;
  m.alive = false;
  if (wasAlive) m.outOrder = ++state.outCount;
  leaveSpot(state, playerId);
  state.discard.push(...m.cards);
  m.cards = [];
  pushFeed(state, `${nameOf(state, playerId)} saiu da partida`);

  const pending = state.pendingYield;
  if (state.phase === "yield" && pending) {
    pending.askedIds = pending.askedIds.filter((id) => id !== playerId);
    pending.answers = Object.fromEntries(
      Object.entries(pending.answers).filter(([id]) => id !== playerId),
    );
    const done = pending.askedIds.every((id) => id in pending.answers);
    if (wasTurn) {
      applyYieldAnswers(state, events);
    } else if (done) {
      applyYieldAnswers(state, events);
      enterStep(state, events);
      return events;
    }
  }
  if (checkVictory(state, events)) return events;
  if (state.phase === "picking" && state.pick) {
    // The creature is free again; no turn has started yet.
    const gone = (id: string) => id !== playerId;
    state.pick.pickedIds = state.pick.pickedIds.filter(gone);
    state.pick.drawnIds = state.pick.drawnIds.filter(gone);
    if (wasTurn) state.turnId = state.seatIds.find((id) => isLiving(state, id)) ?? playerId;
    if (state.pick.stage === "open" && unpickedIds(state).length === 0)
      setStage(state, "done", ctx?.now ?? 0);
    return events;
  }
  if (wasTurn) passTurn(state, events);
  return events;
}

/** Final points per participant: fame + `WINNER_BONUS` for winners; removed seats are left out. */
export function finalScores(state: State, ids: readonly string[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const id of ids) {
    const m = state.monsters[id];
    if (m?.removed) continue;
    out[id] = (m?.fame ?? 0) + (state.winnerIds.includes(id) ? WINNER_BONUS : 0);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Inputs                                                              */
/* ------------------------------------------------------------------ */

/** Validates an untrusted input; null rejects it. */
export function parseInput(raw: unknown): Input | null {
  if (typeof raw !== "object" || raw === null) return null;
  const input = raw as Record<string, unknown>;
  switch (input.type) {
    case "roll":
    case "resolve":
    case "sweep":
    case "end_turn":
      return { type: input.type };
    case "mark": {
      const { index, reroll } = input;
      if (typeof index !== "number" || !Number.isInteger(index) || index < 0 || index > 9)
        return null;
      if (typeof reroll !== "boolean") return null;
      return { type: "mark", index, reroll };
    }
    case "pick": {
      const { monster } = input;
      if (typeof monster !== "number" || !Number.isInteger(monster)) return null;
      if (monster < 0 || monster >= MONSTER_NAMES.length) return null;
      return { type: "pick", monster };
    }
    case "yield":
      return typeof input.leave === "boolean" ? { type: "yield", leave: input.leave } : null;
    case "buy": {
      const { slot } = input;
      if (typeof slot !== "number" || !Number.isInteger(slot) || slot < 0 || slot >= MARKET_SIZE) {
        return null;
      }
      return { type: "buy", slot };
    }
    default:
      return null;
  }
}

export function applyInput(state: State, playerId: string, input: Input, ctx: Ctx): Result {
  if (state.phase === "final") return fail("A partida acabou");
  const m = state.monsters[playerId];
  if (!m) return fail("Você não está nesta partida");
  if (m.removed) return fail("Você saiu da partida");
  if (!m.alive) return fail("Você foi nocauteado");
  const events: GameEvent[] = [];

  if (input.type === "pick") {
    const refused = pickCreature(state, playerId, input.monster, ctx.now, events);
    return refused === null ? ok(events) : fail(refused);
  }
  if (state.phase === "picking") return fail("A partida ainda não começou");

  if (input.type === "yield") {
    const pending = state.pendingYield;
    if (state.phase !== "yield" || !pending) return fail("Ninguém está decidindo agora");
    if (!pending.askedIds.includes(playerId)) return fail("Você não precisa decidir");
    if (playerId in pending.answers) return fail("Você já respondeu");
    pending.answers[playerId] = input.leave;
    if (pending.askedIds.every((id) => id in pending.answers)) {
      applyYieldAnswers(state, events);
      enterStep(state, events);
    }
    return ok(events);
  }

  if (state.turnId !== playerId) return fail("Não é a sua vez");
  switch (input.type) {
    case "roll":
      return rollDice(state, ctx, events);
    case "mark": {
      if (state.phase !== "rolling" || state.rollsUsed < 1 || state.rollsUsed >= state.rollsMax) {
        return fail("Agora não dá para marcar dados");
      }
      const die = state.dice[input.index];
      if (!die) return fail("Esse dado não existe");
      die.reroll = input.reroll;
      return ok(events);
    }
    case "resolve":
      if (state.phase !== "rolling" || state.rollsUsed < 1) return fail("Role os dados primeiro");
      resolveDice(state, ctx.now, events);
      return ok(events);
    case "buy":
      if (state.phase !== "buying") return fail("Ainda não é hora de comprar");
      return buyCard(state, input.slot, events);
    case "sweep":
      if (state.phase !== "buying") return fail("Ainda não é hora de comprar");
      return sweepMarket(state, events);
    case "end_turn":
      if (state.phase !== "buying") return fail("Termine de rolar os dados primeiro");
      return endTurn(state, events);
  }
}
