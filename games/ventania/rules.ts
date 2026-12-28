/**
 * Pure engine of Ventania: an explicit state machine over `State`. The rules are described in
 * CLAUDE.md. No clocks or randomness of its own: everything comes from `Ctx`.
 *
 *   setup -> placement -> [roll -> dice -> (tribute?) -> (guardian?) -> turn] x turns -> final
 *                                                turn -> guardian -> turn (flute)
 */
import { add, bundle, covers, subtract, total } from "./bundle";
import { build, missingText, NO_PERKS, refillOrders } from "./build";
import { INVENTIONS, ORDERS } from "./cards";
import {
  ABSENT_STEP_MS,
  BASE_YIELD,
  DEFAULT_TURN_SECONDS,
  DICE_MS,
  FINAL_MS,
  GUARDIAN_ROLL,
  ISLE_NUMBERS,
  ISLE_RESOURCES,
  LARGE_MAP_FROM,
  MAX_OFFER_UNITS,
  MAX_ROUNDS,
  MIN_ACTIVE_SEATS,
  OPEN_ORDERS,
  PHASE_SHARE,
  REMEMBERED_REQUESTS,
  TARGET_PRESTIGE,
  TRIBUTE_ABOVE,
  TURN_CHOICES,
  TURN_RESUME_MS,
  WINNER_BONUS,
} from "./constants";
import { mapOf, type MapSize } from "./map";
import {
  absentMs,
  activeIds,
  awaitedId,
  baseAt,
  bestPlacement,
  boardMap,
  done,
  fail,
  notify,
  pips,
  placementOptions,
  prestigeOf,
  record,
  shuffle,
  victimsAt,
  type Ctx,
  type Result,
} from "./network";
import { RESOURCE_NAME } from "./texts";
import {
  acceptOffer,
  bankTrade,
  cancelOffer,
  counterOffer,
  createOffer,
  playInvention,
  pruneOffers,
  refuseOffer,
} from "./trade";
import {
  RESOURCES,
  type BuildAction,
  type Bundle,
  type Command,
  type FinalRow,
  type GameEvent,
  type Input,
  type Isle,
  type Phase,
  type Resource,
  type State,
} from "./types";

export type { Ctx, Result } from "./network";

const without = <T>(record: Record<string, T>, key: string): Record<string, T> =>
  Object.fromEntries(Object.entries(record).filter(([k]) => k !== key));

/* ------------------------------------------------------------------ setup */

/** Is a number one of the two that come up most (6 and 8)? */
const isStrong = (number: number) => pips(number) === 5;

/** Numbers by isle id, with the strong ones apart from each other; null = this try didn't fit. */
function drawNumbers(size: MapSize, random: () => number): Record<string, number> | null {
  const map = mapOf(size);
  const numbers = shuffle(
    Object.entries(ISLE_NUMBERS[size]).flatMap(([n, count]) =>
      Array<number>(count).fill(Number(n)),
    ),
    random,
  );
  const strong = numbers.filter(isStrong);
  const drawn: Record<string, number> = {};
  const spots = shuffle(
    map.isles.filter((i) => i.id !== map.lairId),
    random,
  );
  for (const spot of spots) {
    if (strong.length === 0) break;
    if (!spot.neighbours.some((id) => id in drawn)) drawn[spot.id] = strong.pop() as number;
  }
  if (strong.length > 0) return null;
  const others = numbers.filter((n) => !isStrong(n));
  for (const spot of spots) drawn[spot.id] ??= others.pop() as number;
  return drawn;
}

/** Clouds whose 3 isles have the same resource. */
function sameResourceClouds(size: MapSize, kinds: Record<string, Resource>): number {
  return mapOf(size).clouds.filter((c) => new Set(c.isles.map((id) => kinds[id])).size === 1)
    .length;
}

/** Resource and number of every isle. */
export function drawIsles(size: MapSize, random: () => number): Record<string, Isle> {
  const map = mapOf(size);
  const resources = RESOURCES.flatMap((r) => Array<Resource>(ISLE_RESOURCES[size][r]).fill(r));
  const spots = map.isles.filter((i) => i.id !== map.lairId);
  const drawKinds = () => {
    const order = shuffle(resources, random);
    return Object.fromEntries(spots.map((s, i) => [s.id, order[i] as Resource]));
  };
  let kinds = drawKinds();
  for (let i = 0; i < 20 && sameResourceClouds(size, kinds) > 0; i++) {
    const other = drawKinds();
    if (sameResourceClouds(size, other) < sameResourceClouds(size, kinds)) kinds = other;
  }
  let numbers = drawNumbers(size, random);
  while (!numbers) numbers = drawNumbers(size, random);
  const isles: Record<string, Isle> = { [map.lairId]: { resource: null, number: null } };
  for (const { id } of spots)
    isles[id] = { resource: kinds[id] as Resource, number: numbers[id] as number };
  return isles;
}

export function createInitialState(playerIds: readonly string[], random: () => number): State {
  const turnOrder = shuffle(playerIds, random);
  const orderDeck = shuffle(ORDERS, random);
  const orders = orderDeck.splice(-OPEN_ORDERS).map((card) => ({ card, deliveredBy: null }));
  const mapSize: MapSize = playerIds.length >= LARGE_MAP_FROM ? "large" : "small";
  const byPlayer = <T>(value: () => T): Record<string, T> =>
    Object.fromEntries(playerIds.map((id) => [id, value()]));
  return {
    phase: "setup",
    phaseSeq: 0,
    deadlineAt: null,
    phaseMs: 0,
    absentClock: false,
    turnSeconds: DEFAULT_TURN_SECONDS,
    round: 0,
    seatIds: [...playerIds],
    removedIds: [],
    turnOrder,
    activeId: null,
    mapSize,
    isles: drawIsles(mapSize, random),
    bases: [],
    bridges: [],
    guardian: mapOf(mapSize).lairId,
    hands: byPlayer(() => bundle()),
    ordersDelivered: byPlayer(() => 0),
    orderPrestige: byPlayer(() => 0),
    placementQueue: [...turnOrder, ...[...turnOrder].reverse()],
    dice: null,
    production: [],
    tribute: {},
    turnLeftMs: null,
    offers: [],
    log: [],
    perks: { ...NO_PERKS },
    orderDeck,
    orderDiscard: [],
    orders,
    inventionDeck: shuffle(INVENTIONS, random),
    inventionDiscard: [],
    inventions: byPlayer(() => []),
    freshInventions: [],
    goneAt: {},
    notices: {},
    seenRequests: {},
    nextId: 0,
    ranking: null,
  };
}

/* ------------------------------------------------------------------ clocks and phases */

/**
 * Starts the clock (null = none: the table waits for whoever is here). It is short when the
 * only player the table waits for is gone.
 */
function setClock(state: State, ms: number | null, ctx: Ctx): void {
  const awaited = awaitedId(state);
  const gone = awaited === null ? null : absentMs(state, awaited, ctx.now);
  const absent = gone === null ? null : Math.max(ABSENT_STEP_MS, gone);
  state.absentClock = absent !== null && (ms === null || absent < ms);
  const length = state.absentClock ? absent : ms;
  state.phaseMs = length ?? 0;
  state.deadlineAt = length === null ? null : ctx.now + length;
}

function enter(state: State, phase: Phase, ms: number | null, ctx: Ctx): GameEvent[] {
  state.phase = phase;
  state.phaseSeq += 1;
  setClock(state, ms, ctx);
  return [{ type: "phase", phase }];
}

/** Time for the choices of a phase; null = no limit (always so in the placement). */
export function limitOf(state: State, phase: Phase): number | null {
  if (state.turnSeconds === null || !(phase in PHASE_SHARE)) return null;
  return Math.round(state.turnSeconds * 1000 * PHASE_SHARE[phase as keyof typeof PHASE_SHARE]);
}

const enterTimed = (state: State, phase: keyof typeof PHASE_SHARE, ctx: Ctx): GameEvent[] =>
  enter(state, phase, limitOf(state, phase), ctx);

export function startMatch(state: State, ctx: Ctx): GameEvent[] {
  return enter(state, "setup", null, ctx);
}

/** From the options to the board. */
export function begin(state: State, ctx: Ctx): GameEvent[] {
  return enter(state, "placement", null, ctx);
}

function nextPlacement(state: State, ctx: Ctx): GameEvent[] {
  if (state.placementQueue.length === 0) return startTurn(state, state.turnOrder[0], ctx);
  state.phaseSeq += 1;
  setClock(state, null, ctx);
  return [];
}

function place(state: State, playerId: string, cloudId: string, edgeId: string, ctx: Ctx): Result {
  if (state.phase !== "placement" || state.placementQueue[0] !== playerId)
    return fail("Não é a sua vez");
  const option = placementOptions(state).find((o) => o.cloudId === cloudId);
  if (!option?.edgeIds.includes(edgeId)) return fail("Esse lugar não está livre");
  const second = state.bases.some((b) => b.playerId === playerId);
  state.bases.push({ cloudId, playerId, kind: "outpost" });
  state.bridges.push({ edgeId, playerId });
  // The second outpost gives 1 unit of each neighbour isle.
  const hand = state.hands[playerId];
  if (second && hand) {
    for (const isleId of boardMap(state).cloud(cloudId)?.isles ?? []) {
      const resource = state.isles[isleId]?.resource;
      if (resource) hand[resource] += 1;
    }
  }
  state.placementQueue.shift();
  return done([{ type: "placed", playerId }, ...nextPlacement(state, ctx)]);
}

function startTurn(state: State, playerId: string | undefined, ctx: Ctx): GameEvent[] {
  if (playerId === undefined) return finish(state, ctx);
  if (playerId === state.turnOrder[0]) {
    if (state.round >= MAX_ROUNDS) return finish(state, ctx);
    state.round += 1;
  }
  state.activeId = playerId;
  state.dice = null;
  state.production = [];
  state.tribute = {};
  state.turnLeftMs = null;
  state.offers = [];
  state.log = [];
  state.perks = { ...NO_PERKS };
  state.freshInventions = [];
  return enterTimed(state, "roll", ctx);
}

function endTurn(state: State, ctx: Ctx): GameEvent[] {
  refillOrders(state, ctx);
  const at = state.turnOrder.indexOf(state.activeId ?? "");
  return startTurn(state, state.turnOrder[(at + 1) % state.turnOrder.length], ctx);
}

/** Gives every base around the isles with this number its units; the Guardian's isle gives none. */
export function produce(state: State, rolled: number): void {
  state.production = [];
  for (const isle of boardMap(state).isles) {
    const { number, resource } = state.isles[isle.id] ?? { number: null, resource: null };
    if (number !== rolled || !resource || isle.id === state.guardian) continue;
    for (const cloudId of isle.clouds) {
      const base = baseAt(state, cloudId);
      const hand = base && state.hands[base.playerId];
      if (!hand || state.removedIds.includes(base.playerId)) continue;
      const amount = BASE_YIELD[base.kind];
      hand[resource] += amount;
      state.production.push({
        isleId: isle.id,
        cloudId,
        playerId: base.playerId,
        resource,
        amount,
      });
    }
  }
}

function roll(state: State, ctx: Ctx): GameEvent[] {
  const die = () => 1 + Math.floor(ctx.random() * 6);
  const dice: [number, number] = [die(), die()];
  const sum = dice[0] + dice[1];
  state.dice = dice;
  if (sum !== GUARDIAN_ROLL) produce(state, sum);
  return [{ type: "rolled", total: sum }, ...enter(state, "dice", DICE_MS, ctx)];
}

function afterDice(state: State, ctx: Ctx): GameEvent[] {
  const sum = (state.dice?.[0] ?? 0) + (state.dice?.[1] ?? 0);
  if (sum !== GUARDIAN_ROLL) return enterTimed(state, "turn", ctx);
  state.tribute = Object.fromEntries(
    activeIds(state)
      .map((id) => [id, total(state.hands[id] ?? bundle())] as const)
      .filter(([, units]) => units > TRIBUTE_ABOVE)
      .map(([id, units]) => [id, Math.floor(units / 2)]),
  );
  if (Object.keys(state.tribute).length === 0) return enterTimed(state, "guardian", ctx);
  return [...enterTimed(state, "tribute", ctx), ...settle(state, ctx)];
}

/* ------------------------------------------------------------------ the Guardian */

function payTribute(state: State, playerId: string, give: Bundle, ctx: Ctx): Result {
  const due = state.tribute[playerId];
  if (state.phase !== "tribute" || !due) return fail("Você não deve tributo");
  if (total(give) !== due) return fail(`Escolha ${due} recursos`);
  const hand = state.hands[playerId] ?? bundle();
  const missing = missingText(hand, give);
  if (missing || !covers(hand, give)) return fail(missing ?? "Você não tem isso");
  state.hands[playerId] = subtract(hand, give);
  state.tribute = without(state.tribute, playerId);
  record(state, playerId, { kind: "tribute", count: due });
  return done(settle(state, ctx));
}

/** Tribute chosen by the server: always from the biggest pile. */
export function autoTribute(hand: Bundle, due: number): Bundle {
  const left = { ...hand };
  const give = bundle();
  for (let i = 0; i < due; i++) {
    const top = RESOURCES.reduce((best, r) => (left[r] > left[best] ? r : best));
    left[top] -= 1;
    give[top] += 1;
  }
  return give;
}

/** Takes the tribute of who didn't choose; the Guardian moves once nobody owes. */
function collectTribute(state: State, ids: readonly string[], ctx: Ctx): GameEvent[] {
  for (const id of ids) {
    const due = state.tribute[id] ?? 0;
    const hand = state.hands[id] ?? bundle();
    state.hands[id] = subtract(hand, autoTribute(hand, due));
    record(state, id, { kind: "tribute", count: due });
    notify(state, id, "bad", `O tempo acabou: você pagou ${due} recursos de tributo`);
    state.tribute = without(state.tribute, id);
  }
  return Object.keys(state.tribute).length === 0 ? enterTimed(state, "guardian", ctx) : [];
}

/**
 * Tribute without a time limit: whoever is here chooses in peace, and the clock only counts the
 * grace period of who dropped.
 */
function waitTribute(state: State, ctx: Ctx): GameEvent[] {
  const absent = (id: string) => absentMs(state, id, ctx.now);
  const events = collectTribute(
    state,
    Object.keys(state.tribute).filter((id) => absent(id) === 0),
    ctx,
  );
  if (state.phase !== "tribute") return events;
  const graces = Object.keys(state.tribute)
    .map(absent)
    .filter((ms) => ms !== null);
  state.absentClock = graces.length > 0;
  state.phaseMs = graces.length > 0 ? Math.min(...graces) : 0;
  state.deadlineAt = graces.length > 0 ? ctx.now + state.phaseMs : null;
  return events;
}

/** Moves 1 random unit from the victim to the thief; only the two of them learn which one. */
function steal(state: State, thiefId: string, victimId: string, ctx: Ctx): void {
  const from = state.hands[victimId] ?? bundle();
  const units = RESOURCES.flatMap((r) => Array<Resource>(from[r]).fill(r));
  const taken = units[Math.floor(ctx.random() * units.length)];
  if (!taken) return;
  const one = bundle({ [taken]: 1 });
  state.hands[victimId] = subtract(from, one);
  state.hands[thiefId] = add(state.hands[thiefId] ?? bundle(), one);
  const what = `1 ${RESOURCE_NAME[taken]}`;
  notify(state, thiefId, "good", `Você roubou ${what} de ${ctx.nameOf(victimId)}`);
  notify(state, victimId, "bad", `${ctx.nameOf(thiefId)} roubou ${what} de você`);
}

function moveGuardian(
  state: State,
  playerId: string,
  isleId: string,
  victimId: string | null,
  ctx: Ctx,
): Result {
  if (state.phase !== "guardian" || state.activeId !== playerId) return fail("Não é a sua vez");
  if (!boardMap(state).isle(isleId)) return fail("Essa ilha não existe");
  if (isleId === state.guardian) return fail("O Guardião já está nessa ilha");
  const victims = victimsAt(state, isleId, playerId);
  if (victims.length > 0 && !victims.includes(victimId ?? "")) return fail("Escolha quem roubar");
  const robbed = victims.length > 0 ? victimId : null;
  state.guardian = isleId;
  if (robbed) steal(state, playerId, robbed, ctx);
  record(state, playerId, { kind: "guardian", isleId, victimId: robbed });
  const resumed = state.turnLeftMs;
  state.turnLeftMs = null;
  const limit = limitOf(state, "turn");
  const ms = resumed === null || limit === null ? limit : Math.max(TURN_RESUME_MS, resumed);
  pruneOffers(state);
  return done([
    { type: "guardian_moved", stole: robbed !== null },
    ...enter(state, "turn", ms, ctx),
  ]);
}

/** The Guardian goes home when the active player doesn't choose (or away, if it is there). */
function autoGuardian(state: State, ctx: Ctx): GameEvent[] {
  const map = boardMap(state);
  const quiet = map.isles.filter(
    (i) => i.id !== state.guardian && i.clouds.every((c) => !baseAt(state, c)),
  );
  const target =
    state.guardian !== map.lairId
      ? map.lairId
      : (quiet[0] ?? map.isles.find((i) => i.id !== state.guardian))?.id;
  const thief = state.activeId ?? "";
  const victim = target ? (victimsAt(state, target, thief)[0] ?? null) : null;
  const result = moveGuardian(state, thief, target ?? "", victim, ctx);
  return result.ok ? result.events : enterTimed(state, "turn", ctx);
}

/* ------------------------------------------------------------------ end */

/** Prestige, then orders delivered, then resources; a full tie shares the place (and the win). */
export function computeRanking(state: State): FinalRow[] {
  const rows = state.seatIds.map((playerId) => ({
    playerId,
    removed: state.removedIds.includes(playerId),
    prestige: prestigeOf(state, playerId),
    ordersDelivered: state.ordersDelivered[playerId] ?? 0,
    resourceCount: total(state.hands[playerId] ?? bundle()),
  }));
  const compare = (a: (typeof rows)[number], b: (typeof rows)[number]): number =>
    Number(a.removed) - Number(b.removed) ||
    b.prestige - a.prestige ||
    b.ordersDelivered - a.ordersDelivered ||
    b.resourceCount - a.resourceCount;
  const sorted = [...rows].sort(compare);
  return sorted.map(({ removed, ...row }) => {
    const place = sorted.findIndex((other) => compare(other, { removed, ...row }) === 0) + 1;
    return { ...row, place, winner: place === 1 && !removed };
  });
}

function finish(state: State, ctx: Ctx): GameEvent[] {
  state.activeId = null;
  state.offers = [];
  state.tribute = {};
  state.ranking = computeRanking(state);
  return enter(state, "final", FINAL_MS, ctx);
}

export function finalScores(state: State, playerIds: readonly string[]): Record<string, number> {
  const ranking = state.ranking ?? computeRanking(state);
  return Object.fromEntries(
    playerIds.map((id) => {
      const row = ranking.find((r) => r.playerId === id);
      const gone = !row || state.removedIds.includes(id);
      return [id, gone ? 0 : row.prestige + (row.winner ? WINNER_BONUS : 0)];
    }),
  );
}

/** What happens when the clock of the phase runs out. */
export function handleTimeout(state: State, ctx: Ctx): GameEvent[] {
  switch (state.phase) {
    case "setup":
      return begin(state, ctx);
    case "placement": {
      const id = state.placementQueue[0];
      const spot = id ? bestPlacement(state, id) : null;
      if (!id || !spot) return startTurn(state, state.turnOrder[0], ctx);
      const result = place(state, id, spot.cloudId, spot.edgeId, ctx);
      return result.ok ? result.events : [];
    }
    case "roll":
      return roll(state, ctx);
    case "dice":
      return afterDice(state, ctx);
    case "tribute":
      return state.turnSeconds === null
        ? waitTribute(state, ctx)
        : collectTribute(state, Object.keys(state.tribute), ctx);
    case "guardian":
      return autoGuardian(state, ctx);
    case "turn":
      return endTurn(state, ctx);
    case "final":
      return [];
  }
}

/** Ends the tribute as soon as everyone who is here has paid. */
export function settle(state: State, ctx: Ctx): GameEvent[] {
  if (state.phase !== "tribute") return [];
  if (state.turnSeconds === null) return waitTribute(state, ctx);
  // Someone gone for longer than the grace period is not waited for.
  const owing = Object.keys(state.tribute);
  const waiting = owing.some((id) => absentMs(state, id, ctx.now) !== 0);
  return waiting ? [] : collectTribute(state, owing, ctx);
}

/* ------------------------------------------------------------------ commands */

const NOT_NOW = "Agora não dá para isso";

/** Options of the match, before it starts. */
function setUp(
  state: State,
  playerId: string,
  command: Extract<Command, { type: "set_time" | "start" }>,
  ctx: Ctx,
): Result {
  if (state.phase !== "setup") return fail(NOT_NOW);
  if (ctx.leaderId !== playerId) return fail("Só o VIP pode fazer isso");
  if (command.type === "start") return done(begin(state, ctx));
  state.turnSeconds = command.turnSeconds;
  return done();
}

function openFlute(state: State, ctx: Ctx): GameEvent[] {
  state.turnLeftMs = Math.max(0, (state.deadlineAt ?? ctx.now) - ctx.now);
  return enterTimed(state, "guardian", ctx);
}

/** Commands of the active player during `turn`. */
function runTurn(state: State, playerId: string, command: Command, ctx: Ctx): Result {
  if (state.activeId !== playerId) return fail("Não é a sua vez");
  switch (command.type) {
    case "bank_trade":
      return bankTrade(state, playerId, command.give, command.get);
    case "play_invention": {
      const result = playInvention(state, playerId, command.cardId, command.picks);
      const flute =
        result.ok && result.events.some((e) => e.type === "invention_played" && e.kind === "flute");
      return result.ok && flute ? done([...result.events, ...openFlute(state, ctx)]) : result;
    }
    case "build": {
      const result = build(state, playerId, command.action, ctx);
      if (!result.ok) return result;
      pruneOffers(state);
      const won = prestigeOf(state, playerId) >= TARGET_PRESTIGE;
      return won ? done([...result.events, ...finish(state, ctx)]) : result;
    }
    case "end_turn":
      return done(endTurn(state, ctx));
    default:
      return fail(NOT_NOW);
  }
}

function run(state: State, playerId: string, command: Command, ctx: Ctx): Result {
  const name = ctx.nameOf(playerId);
  switch (command.type) {
    case "set_time":
    case "start":
      return setUp(state, playerId, command, ctx);
    case "place":
      return place(state, playerId, command.cloudId, command.edgeId, ctx);
    case "roll":
      return state.phase === "roll" && state.activeId === playerId
        ? done(roll(state, ctx))
        : fail("Não é a sua vez");
    case "pay_tribute":
      return payTribute(state, playerId, command.give, ctx);
    case "move_guardian":
      return moveGuardian(state, playerId, command.isleId, command.victimId, ctx);
    default:
      if (state.phase !== "turn") return fail(NOT_NOW);
  }
  switch (command.type) {
    case "create_offer":
      return createOffer(state, playerId, command.toId, command.give, command.want);
    case "cancel_offer":
      return cancelOffer(state, playerId, command.offerId);
    case "accept_offer":
      return acceptOffer(state, playerId, command.offerId, name);
    case "refuse_offer":
      return refuseOffer(state, playerId, command.offerId, name);
    case "counter_offer":
      return counterOffer(state, playerId, command.offerId, command.give, command.want, name);
    default:
      return runTurn(state, playerId, command, ctx);
  }
}

/**
 * Applies one command of one player. A repeated `reqId` does nothing. A refusal becomes a private
 * notice.
 */
export function applyInput(state: State, playerId: string, input: Input, ctx: Ctx): Result {
  if (!activeIds(state).includes(playerId)) return fail("Você não está na mesa");
  const seen = state.seenRequests[playerId] ?? [];
  if (seen.includes(input.reqId)) return done();
  state.seenRequests[playerId] = [...seen, input.reqId].slice(-REMEMBERED_REQUESTS);
  const result = run(state, playerId, input, ctx);
  if (!result.ok) notify(state, playerId, "bad", result.error);
  return result;
}

/* ------------------------------------------------------------------ connections */

/** A human dropped: if the table waits for them, the clock becomes the common grace period. */
export function playerDropped(state: State, playerId: string, ctx: Ctx): GameEvent[] {
  if (!activeIds(state).includes(playerId)) return [];
  state.goneAt[playerId] ??= ctx.now;
  if (awaitedId(state) === playerId) {
    const left = state.deadlineAt === null ? null : Math.max(0, state.deadlineAt - ctx.now);
    setClock(state, left, ctx);
  }
  return settle(state, ctx);
}

/** Back: whoever had their clock cut gets a full one. */
export function playerReturned(state: State, playerId: string, ctx: Ctx): void {
  if (state.goneAt[playerId] === undefined) return;
  state.goneAt = without(state.goneAt, playerId);
  if (awaitedId(state) !== playerId || !state.absentClock || state.deadlineAt === null) return;
  setClock(state, limitOf(state, state.phase), ctx);
}

/** A player left for good: bases and bridges stay on the map, everything else of theirs goes. */
export function removeSeat(state: State, playerId: string, ctx: Ctx): GameEvent[] {
  if (!activeIds(state).includes(playerId) || state.phase === "final") return [];
  const wasAwaited = awaitedId(state) === playerId;
  const wasActive = state.activeId === playerId;
  const at = state.turnOrder.indexOf(playerId);
  const next = state.turnOrder[at + 1];
  state.removedIds.push(playerId);
  state.goneAt = without(state.goneAt, playerId);
  state.tribute = without(state.tribute, playerId);
  const others = (list: string[]) => list.filter((id) => id !== playerId);
  state.turnOrder = others(state.turnOrder);
  state.placementQueue = others(state.placementQueue);
  state.offers = state.offers.filter((o) => o.fromId !== playerId && o.toId !== playerId);
  state.inventionDiscard.push(...(state.inventions[playerId] ?? []));
  state.inventions[playerId] = [];
  if (activeIds(state).length < MIN_ACTIVE_SEATS) return finish(state, ctx);
  if (state.phase === "placement") return wasAwaited ? nextPlacement(state, ctx) : [];
  if (wasActive) {
    refillOrders(state, ctx);
    // The first of the order left: the next one opens the same round, not a new one.
    if (at === 0) state.round -= 1;
    return startTurn(state, next ?? state.turnOrder[0], ctx);
  }
  return settle(state, ctx);
}

/* ------------------------------------------------------------------ parsing */

/** Sanity limit only: the rules check what the player holds. */
const MAX_TRIBUTE_UNITS = 999;

type Raw = Record<string, unknown>;

const isRecord = (value: unknown): value is Raw =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const own = (raw: Raw, key: string): unknown => (Object.hasOwn(raw, key) ? raw[key] : undefined);

function text(value: unknown, max = 64): string | null {
  return typeof value === "string" && value.length >= 1 && value.length <= max ? value : null;
}
function integer(value: unknown, min: number, max: number): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max
    ? value
    : null;
}
function resource(value: unknown): Resource | null {
  return RESOURCES.find((r) => r === value) ?? null;
}
function parseBundle(value: unknown, max = MAX_OFFER_UNITS): Bundle | null {
  if (!isRecord(value)) return null;
  const result = bundle();
  for (const r of RESOURCES) {
    const units = integer(own(value, r), 0, max);
    if (units === null) return null;
    result[r] = units;
  }
  return result;
}
function parseAction(value: unknown): BuildAction | null {
  if (!isRecord(value)) return null;
  const kind = own(value, "kind");
  if (kind === "invention") return { kind };
  if (kind === "order") {
    const orderId = text(own(value, "orderId"));
    return orderId ? { kind, orderId } : null;
  }
  if (kind === "bridge") {
    const edgeId = text(own(value, "edgeId"));
    return edgeId ? { kind, edgeId } : null;
  }
  if (kind === "outpost" || kind === "village" || kind === "citadel") {
    const cloudId = text(own(value, "cloudId"));
    return cloudId ? { kind, cloudId } : null;
  }
  return null;
}

function parseInvention(raw: Raw): Command | null {
  const cardId = text(own(raw, "cardId"));
  if (!cardId) return null;
  const picks = own(raw, "picks");
  if (picks === undefined) return { type: "play_invention", cardId };
  if (!Array.isArray(picks) || picks.length > 8) return null;
  const list = picks.map(resource).filter((r) => r !== null);
  return list.length === picks.length ? { type: "play_invention", cardId, picks: list } : null;
}

function parseCommand(raw: Raw): Command | null {
  const type = own(raw, "type");
  switch (type) {
    case "set_time": {
      const turnSeconds = TURN_CHOICES.find((s) => s === own(raw, "turnSeconds"));
      return turnSeconds === undefined ? null : { type, turnSeconds };
    }
    case "place": {
      const cloudId = text(own(raw, "cloudId"));
      const edgeId = text(own(raw, "edgeId"));
      return cloudId && edgeId ? { type, cloudId, edgeId } : null;
    }
    case "start":
    case "roll":
    case "end_turn":
      return { type };
    case "pay_tribute": {
      const give = parseBundle(own(raw, "give"), MAX_TRIBUTE_UNITS);
      return give ? { type, give } : null;
    }
    case "move_guardian": {
      const isleId = text(own(raw, "isleId"));
      const victim = own(raw, "victimId");
      const victimId = victim === null ? null : text(victim);
      return isleId && (victim === null || victimId) ? { type, isleId, victimId } : null;
    }
    case "create_offer": {
      const to = own(raw, "toId");
      const toId = to === null ? null : text(to);
      const give = parseBundle(own(raw, "give"));
      const want = parseBundle(own(raw, "want"));
      return (to === null || toId) && give && want ? { type, toId, give, want } : null;
    }
    case "cancel_offer":
    case "accept_offer":
    case "refuse_offer": {
      const offerId = text(own(raw, "offerId"));
      return offerId ? { type, offerId } : null;
    }
    case "counter_offer": {
      const offerId = text(own(raw, "offerId"));
      const give = parseBundle(own(raw, "give"));
      const want = parseBundle(own(raw, "want"));
      return offerId && give && want ? { type, offerId, give, want } : null;
    }
    case "bank_trade": {
      const give = resource(own(raw, "give"));
      const get = resource(own(raw, "get"));
      return give && get ? { type, give, get } : null;
    }
    case "play_invention":
      return parseInvention(raw);
    case "build": {
      const action = parseAction(own(raw, "action"));
      return action ? { type, action } : null;
    }
    default:
      return null;
  }
}

export function parseInput(raw: unknown): Input | null {
  if (!isRecord(raw)) return null;
  const reqId = text(own(raw, "reqId"));
  const command = parseCommand(raw);
  return reqId && command ? { ...command, reqId } : null;
}
