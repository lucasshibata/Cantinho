/**
 * Pure engine of Ventania: an explicit state machine over `State`. The rule decisions are in
 * PLAN.md. No clocks or randomness of its own: everything comes from `Ctx`.
 *
 *   intro -> placement -> [wind -> fair -> planning -> resolution -> round_end
 *            -> (storm_vote -> storm_result)?] x rounds -> final
 */
import { add, bundle, total } from "./bundle";
import { INVENTIONS, ORDERS } from "./cards";
import {
  BREEZE_YIELD,
  CONSOLATION_PICKS,
  FAIR_MS,
  FINAL_MS,
  INTRO_MS,
  MAX_OFFER_UNITS,
  MAX_ROUNDS,
  MIN_ACTIVE_SEATS,
  OPEN_ORDERS,
  PLACEMENT_ABSENT_MS,
  PLACEMENT_MS,
  PLANNING_MS,
  REMEMBERED_REQUESTS,
  RESOLVE_EMPTY_MS,
  RESOLVE_STEP_MS,
  ROUND_END_MS,
  STORM_RESULT_MS,
  STORM_ROUNDS,
  STORM_VOTE_MS,
  STORM_VOTE_ROUNDS,
  STRONG_YIELD,
  TARGET_PRESTIGE,
  WIND_CHOICE_MS,
  WIND_COPIES_PER_SECTOR,
  WIND_MS,
  WIND_RESHUFFLE_BELOW,
  WINNER_BONUS,
} from "./constants";
import { ISLES, SECTORS, getIsle, type Sector } from "./map";
import {
  activeIds,
  bestPlacement,
  done,
  fail,
  notify,
  placeBridge,
  placementOptions,
  prestigeOf,
  stormSector,
  yieldOf,
  type Ctx,
  type Result,
} from "./network";
import { addAction, removeAction, resolveNext, shuffle } from "./planning";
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
  type Bundle,
  type Command,
  type FinalRow,
  type GameEvent,
  type Input,
  type Phase,
  type PlannedAction,
  type Resource,
  type State,
} from "./types";

export type { Ctx, Result } from "./network";

/* ------------------------------------------------------------------ setup */

/** 5 isles of each resource (4 of amber), never twice the same in a sector. */
export function drawIsles(random: () => number): Record<string, Resource> {
  // Each sector leaves out 2 of the 5 resources: the four common ones 3 times, amber 4 times.
  const omitted: Resource[] = RESOURCES.flatMap((r) =>
    Array<Resource>(r === "amber" ? 4 : 3).fill(r),
  );
  const distinct = (list: Resource[]) => SECTORS.every((s) => list[s] !== list[s + 8]);
  // Always valid (pairs i and i + 8), used if every random try fails.
  let chosen: Resource[] = [
    "amber",
    "amber",
    "amber",
    "amber",
    "cloth",
    "cloth",
    "cloth",
    "copper",
    "copper",
    "copper",
    "seeds",
    "seeds",
    "seeds",
    "glass",
    "glass",
    "glass",
  ];
  for (let attempt = 0; attempt < 200; attempt++) {
    const list = shuffle(omitted, random);
    if (distinct(list)) {
      chosen = list;
      break;
    }
  }
  const isles: Record<string, Resource> = {};
  for (const sector of SECTORS) {
    const kept = shuffle(
      RESOURCES.filter((r) => r !== chosen[sector] && r !== chosen[sector + 8]),
      random,
    );
    ISLES.filter((i) => i.sector === sector).forEach((isle, k) => {
      isles[isle.id] = kept[k] as Resource;
    });
  }
  return isles;
}

function windCards(): Sector[] {
  return SECTORS.flatMap((s) => Array<Sector>(WIND_COPIES_PER_SECTOR).fill(s));
}

export function createInitialState(playerIds: readonly string[], random: () => number): State {
  const initiative = shuffle(playerIds, random);
  const orderDeck = shuffle(ORDERS, random);
  const orders = orderDeck.splice(-OPEN_ORDERS).map((card) => ({ card, deliveredBy: null }));
  const byPlayer = <T>(value: () => T): Record<string, T> =>
    Object.fromEntries(playerIds.map((id) => [id, value()]));
  return {
    phase: "intro",
    phaseSeq: 0,
    deadlineAt: null,
    phaseMs: 0,
    round: 0,
    seatIds: [...playerIds],
    removedIds: [],
    initiative,
    isles: drawIsles(random),
    buildings: [],
    bridges: [],
    hands: byPlayer(() => bundle()),
    bazaarLinked: [],
    ordersDelivered: byPlayer(() => 0),
    orderPrestige: byPlayer(() => 0),
    placementQueue: [...initiative, ...[...initiative].reverse()],
    windDeck: shuffle(windCards(), random),
    windDiscard: [],
    wind: null,
    production: [],
    mustChoose: [],
    offers: [],
    trades: [],
    perks: {},
    playedInventions: [],
    gains: {},
    orderDeck,
    orderDiscard: [],
    orders,
    inventionDeck: shuffle(INVENTIONS, random),
    inventionDiscard: [],
    inventions: byPlayer(() => []),
    plans: {},
    readyIds: [],
    resolutionQueue: [],
    resolved: [],
    votes: {},
    storm: null,
    notices: {},
    seenRequests: {},
    nextId: 0,
    ranking: null,
  };
}

/* ------------------------------------------------------------------ phases */

function setClock(state: State, ms: number, ctx: Ctx): void {
  state.phaseMs = ms;
  state.deadlineAt = ctx.now + ms;
}

function enter(state: State, phase: Phase, ms: number, ctx: Ctx): GameEvent[] {
  state.phase = phase;
  state.phaseSeq += 1;
  state.readyIds = [];
  setClock(state, ms, ctx);
  return [{ type: "phase", phase }];
}

export function startMatch(state: State, ctx: Ctx): GameEvent[] {
  return enter(state, "intro", INTRO_MS, ctx);
}

function placementClock(state: State, ctx: Ctx): void {
  const id = state.placementQueue[0];
  setClock(state, id && ctx.connected(id) ? PLACEMENT_MS : PLACEMENT_ABSENT_MS, ctx);
}

function startPlacement(state: State, ctx: Ctx): GameEvent[] {
  const events = enter(state, "placement", PLACEMENT_MS, ctx);
  placementClock(state, ctx);
  return events;
}

function nextPlacement(state: State, ctx: Ctx): GameEvent[] {
  if (state.placementQueue.length > 0) {
    state.phaseSeq += 1;
    placementClock(state, ctx);
    return [];
  }
  for (const b of state.buildings) {
    const resource = state.isles[b.nodeId];
    const hand = state.hands[b.playerId];
    if (resource && hand) hand[resource] += 1;
  }
  return startRound(state, ctx);
}

function place(state: State, playerId: string, nodeId: string, edgeId: string, ctx: Ctx): Result {
  if (state.phase !== "placement" || state.placementQueue[0] !== playerId)
    return fail("Não é a sua vez");
  const option = placementOptions(state, playerId).find((o) => o.nodeId === nodeId);
  if (!option?.edgeIds.includes(edgeId)) return fail("Esse lugar não está livre");
  state.buildings.push({ nodeId, playerId, kind: "workshop" });
  placeBridge(state, playerId, edgeId);
  state.placementQueue.shift();
  return done([{ type: "placed", playerId }, ...nextPlacement(state, ctx)]);
}

/** Two sectors from the wind deck; the second is always different from the first. */
function drawWind(state: State, ctx: Ctx): { strong: Sector; breeze: Sector } {
  if (state.windDeck.length < WIND_RESHUFFLE_BELOW) {
    state.windDeck = shuffle([...state.windDeck, ...state.windDiscard], ctx.random);
    state.windDiscard = [];
  }
  const strong = state.windDeck.pop() as Sector;
  let breeze = state.windDeck.pop() as Sector;
  if (breeze === strong) {
    state.windDeck = shuffle([...state.windDeck, breeze], ctx.random);
    const at = state.windDeck.map((s) => s !== strong).lastIndexOf(true);
    breeze = state.windDeck.splice(at, 1)[0] as Sector;
  }
  state.windDiscard.push(strong, breeze);
  return { strong, breeze };
}

function produce(state: State, wind: { strong: Sector; breeze: Sector }): void {
  const storm = stormSector(state);
  state.production = [];
  state.gains = Object.fromEntries(activeIds(state).map((id) => [id, bundle()]));
  for (const b of state.buildings) {
    const sector = getIsle(b.nodeId)?.sector;
    const resource = state.isles[b.nodeId];
    const base = sector === wind.strong ? STRONG_YIELD : sector === wind.breeze ? BREEZE_YIELD : 0;
    const gain = state.gains[b.playerId];
    if (!base || sector === storm || !resource || !gain) continue;
    const amount = yieldOf(b, base);
    gain[resource] += amount;
    state.production.push({ nodeId: b.nodeId, playerId: b.playerId, amount });
  }
  for (const id of activeIds(state))
    state.hands[id] = add(state.hands[id] ?? bundle(), state.gains[id] ?? bundle());
  state.mustChoose = activeIds(state).filter((id) => total(state.gains[id] ?? bundle()) === 0);
}

function rotate(state: State): void {
  const [first, ...rest] = state.initiative;
  if (first !== undefined) state.initiative = [...rest, first];
}

function startRound(state: State, ctx: Ctx): GameEvent[] {
  if (state.round > 0) rotate(state);
  state.round += 1;
  if (state.storm && state.round > state.storm.untilRound) state.storm = null;
  state.offers = [];
  state.trades = [];
  state.playedInventions = [];
  state.perks = {};
  state.plans = {};
  state.resolved = [];
  state.votes = {};
  state.wind = drawWind(state, ctx);
  produce(state, state.wind);
  return enter(state, "wind", state.mustChoose.length ? WIND_CHOICE_MS : WIND_MS, ctx);
}

function giveResource(state: State, playerId: string, resource: Resource): void {
  const hand = state.hands[playerId] ?? bundle();
  state.hands[playerId] = { ...hand, [resource]: hand[resource] + 1 };
  const gain = state.gains[playerId] ?? bundle();
  state.gains[playerId] = { ...gain, [resource]: gain[resource] + 1 };
  if (total(state.gains[playerId] as Bundle) >= CONSOLATION_PICKS) {
    state.mustChoose = state.mustChoose.filter((id) => id !== playerId);
  }
}

/** What someone who didn't pick gets: the resource they have least of. */
export function scarcest(hand: Bundle): Resource {
  return RESOURCES.reduce((best, r) => (hand[r] < hand[best] ? r : best), RESOURCES[0] as Resource);
}

function startFair(state: State, ctx: Ctx): GameEvent[] {
  while (state.mustChoose.length > 0) {
    const id = state.mustChoose[0] as string;
    giveResource(state, id, scarcest(state.hands[id] ?? bundle()));
  }
  return enter(state, "fair", FAIR_MS, ctx);
}

function startPlanning(state: State, ctx: Ctx): GameEvent[] {
  state.offers = [];
  state.plans = {};
  return enter(state, "planning", PLANNING_MS, ctx);
}

function startResolution(state: State, ctx: Ctx): GameEvent[] {
  state.resolved = [];
  state.resolutionQueue = ([1, 2] as const).flatMap((slot) =>
    state.initiative.flatMap((playerId) => {
      const action = state.plans[playerId]?.[slot - 1];
      return action ? [{ playerId, slot, action }] : [];
    }),
  );
  const events = enter(state, "resolution", RESOLVE_STEP_MS, ctx);
  if (state.resolutionQueue.length === 0) setClock(state, RESOLVE_EMPTY_MS, ctx);
  return [...events, ...resolveStep(state, ctx)];
}

function resolveStep(state: State, ctx: Ctx): GameEvent[] {
  const step = resolveNext(state, ctx);
  return step ? [{ type: "resolved", kind: step.action.kind, ok: step.ok }] : [];
}

function advanceResolution(state: State, ctx: Ctx): GameEvent[] {
  if (state.resolutionQueue.length > 0) {
    setClock(state, RESOLVE_STEP_MS, ctx);
    return resolveStep(state, ctx);
  }
  state.plans = {};
  return enter(state, "round_end", ROUND_END_MS, ctx);
}

function refillOrders(state: State, ctx: Ctx): void {
  for (const slot of state.orders) {
    if (slot.deliveredBy === null) continue;
    state.orderDiscard.push(slot.card);
    if (state.orderDeck.length === 0) {
      state.orderDeck = shuffle(state.orderDiscard, ctx.random);
      state.orderDiscard = [];
    }
    slot.card = state.orderDeck.pop() as (typeof ORDERS)[number];
    slot.deliveredBy = null;
  }
}

function endRound(state: State, ctx: Ctx): GameEvent[] {
  refillOrders(state, ctx);
  const reached = activeIds(state).some((id) => prestigeOf(state, id) >= TARGET_PRESTIGE);
  if (reached || state.round >= MAX_ROUNDS) return finish(state, ctx);
  if (STORM_VOTE_ROUNDS.includes(state.round)) {
    state.votes = {};
    return enter(state, "storm_vote", STORM_VOTE_MS, ctx);
  }
  return startRound(state, ctx);
}

function startStorm(state: State, ctx: Ctx): GameEvent[] {
  const count = new Map<Sector, number>();
  for (const sector of Object.values(state.votes)) count.set(sector, (count.get(sector) ?? 0) + 1);
  const top = Math.max(0, ...count.values());
  const tied = SECTORS.filter((s) => top === 0 || count.get(s) === top);
  const sector = tied[Math.floor(ctx.random() * tied.length)] as Sector;
  state.storm = { sector, untilRound: state.round + STORM_ROUNDS };
  state.votes = {};
  return enter(state, "storm_result", STORM_RESULT_MS, ctx);
}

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
  state.offers = [];
  state.plans = {};
  state.resolutionQueue = [];
  state.mustChoose = [];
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
    case "intro":
      return startPlacement(state, ctx);
    case "placement": {
      const id = state.placementQueue[0];
      const spot = id ? bestPlacement(state, id) : null;
      if (!id || !spot) return startRound(state, ctx);
      const result = place(state, id, spot.nodeId, spot.edgeId, ctx);
      return result.ok ? result.events : [];
    }
    case "wind":
      return startFair(state, ctx);
    case "fair":
      return startPlanning(state, ctx);
    case "planning":
      return startResolution(state, ctx);
    case "resolution":
      return advanceResolution(state, ctx);
    case "round_end":
      return endRound(state, ctx);
    case "storm_vote":
      return startStorm(state, ctx);
    case "storm_result":
      return startRound(state, ctx);
    case "final":
      return [];
  }
}

/** Ends the phase early when everyone who is here has done their part. */
export function settle(state: State, ctx: Ctx): GameEvent[] {
  if (ctx.paused) return [];
  const here = activeIds(state).filter((id) => ctx.connected(id));
  const everyone = (check: (id: string) => boolean) => here.length > 0 && here.every(check);
  switch (state.phase) {
    case "intro":
    case "fair":
    case "planning":
      return everyone((id) => state.readyIds.includes(id)) ? handleTimeout(state, ctx) : [];
    case "storm_vote":
      return everyone((id) => state.votes[id] !== undefined) ? handleTimeout(state, ctx) : [];
    case "wind": {
      if (state.deadlineAt === null || state.phaseMs === WIND_MS) return [];
      if (here.some((id) => state.mustChoose.includes(id))) return [];
      const elapsed = state.phaseMs - (state.deadlineAt - ctx.now);
      state.phaseMs = Math.max(WIND_MS, elapsed);
      state.deadlineAt = ctx.now + state.phaseMs - elapsed;
      return [];
    }
    default:
      return [];
  }
}

/* ------------------------------------------------------------------ commands */

function setReady(state: State, playerId: string, value: boolean): Result {
  if (state.phase !== "intro" && state.phase !== "fair" && state.phase !== "planning") {
    return fail("Agora não dá para isso");
  }
  state.readyIds = state.readyIds.filter((id) => id !== playerId);
  if (value) state.readyIds.push(playerId);
  return done();
}

function choose(state: State, playerId: string, resource: Resource): Result {
  if (state.phase !== "wind" || !state.mustChoose.includes(playerId))
    return fail("Você já recebeu recursos");
  giveResource(state, playerId, resource);
  return done();
}

function vote(state: State, playerId: string, sector: Sector): Result {
  if (state.phase !== "storm_vote") return fail("A votação já acabou");
  state.votes[playerId] = sector;
  return done();
}

const PHASE_OF: Partial<Record<Command["type"], Phase>> = {
  create_offer: "fair",
  cancel_offer: "fair",
  accept_offer: "fair",
  refuse_offer: "fair",
  counter_offer: "fair",
  bank_trade: "fair",
  play_invention: "fair",
  add_action: "planning",
  remove_action: "planning",
};

function run(state: State, playerId: string, command: Command, name: string, ctx: Ctx): Result {
  const phase = PHASE_OF[command.type];
  if (phase && state.phase !== phase) return fail("Agora não dá para isso");
  switch (command.type) {
    case "ready":
      return setReady(state, playerId, command.value);
    case "place":
      return place(state, playerId, command.nodeId, command.edgeId, ctx);
    case "choose_resource":
      return choose(state, playerId, command.resource);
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
    case "bank_trade":
      return bankTrade(state, playerId, command.give, command.get);
    case "play_invention":
      return playInvention(state, playerId, command.cardId, command.picks, command.sector);
    case "add_action":
      return addAction(state, playerId, command.action);
    case "remove_action":
      return removeAction(state, playerId, command.index);
    case "vote":
      return vote(state, playerId, command.sector);
  }
}

/**
 * Applies one command of one player. A repeated `reqId` does nothing. A refusal becomes a private
 * notice. `name` is used in the notices sent to other players.
 */
export function applyInput(
  state: State,
  playerId: string,
  input: Input,
  ctx: Ctx,
  name = "Alguém",
): Result {
  if (!activeIds(state).includes(playerId)) return fail("Você não está na mesa");
  const seen = state.seenRequests[playerId] ?? [];
  if (seen.includes(input.reqId)) return done();
  state.seenRequests[playerId] = [...seen, input.reqId].slice(-REMEMBERED_REQUESTS);
  const result = run(state, playerId, input, name, ctx);
  if (!result.ok) {
    notify(state, playerId, "bad", result.error);
    return result;
  }
  if (input.type !== "ready") state.readyIds = state.readyIds.filter((id) => id !== playerId);
  return done([...result.events, ...settle(state, ctx)]);
}

/** A player dropped: a placement turn gets shorter and the others may be all done. */
export function playerDropped(state: State, playerId: string, ctx: Ctx): GameEvent[] {
  if (
    state.phase === "placement" &&
    state.placementQueue[0] === playerId &&
    state.deadlineAt !== null
  ) {
    if (state.deadlineAt - ctx.now > PLACEMENT_ABSENT_MS) setClock(state, PLACEMENT_ABSENT_MS, ctx);
  }
  return settle(state, ctx);
}

/** A player left for good: buildings stay on the map, everything else of theirs goes. */
export function removeSeat(state: State, playerId: string, ctx: Ctx): GameEvent[] {
  if (!activeIds(state).includes(playerId) || state.phase === "final") return [];
  const onTurn = state.phase === "placement" && state.placementQueue[0] === playerId;
  state.removedIds.push(playerId);
  const others = <T>(list: T[], idOf: (item: T) => string) =>
    list.filter((i) => idOf(i) !== playerId);
  state.initiative = others(state.initiative, (id) => id);
  state.placementQueue = others(state.placementQueue, (id) => id);
  state.mustChoose = others(state.mustChoose, (id) => id);
  state.readyIds = others(state.readyIds, (id) => id);
  state.resolutionQueue = others(state.resolutionQueue, (s) => s.playerId);
  state.offers = state.offers.filter((o) => o.fromId !== playerId && o.toId !== playerId);
  state.inventionDiscard.push(...(state.inventions[playerId] ?? []));
  state.inventions[playerId] = [];
  state.plans[playerId] = [];
  state.votes = Object.fromEntries(Object.entries(state.votes).filter(([id]) => id !== playerId));
  pruneOffers(state);
  if (activeIds(state).length < MIN_ACTIVE_SEATS) return finish(state, ctx);
  if (onTurn) return nextPlacement(state, ctx);
  return settle(state, ctx);
}

/* ------------------------------------------------------------------ parsing */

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
function parseBundle(value: unknown): Bundle | null {
  if (!isRecord(value)) return null;
  const result = bundle();
  for (const r of RESOURCES) {
    const units = integer(own(value, r), 0, MAX_OFFER_UNITS);
    if (units === null) return null;
    result[r] = units;
  }
  return result;
}
function parseAction(value: unknown): PlannedAction | null {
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
  if (kind === "workshop" || kind === "atelier") {
    const nodeId = text(own(value, "nodeId"));
    return nodeId ? { kind, nodeId } : null;
  }
  return null;
}

function parseInvention(raw: Raw): Command | null {
  const cardId = text(own(raw, "cardId"));
  if (!cardId) return null;
  const command: Command = { type: "play_invention", cardId };
  const picks = own(raw, "picks");
  if (picks !== undefined) {
    if (!Array.isArray(picks) || picks.length > 8) return null;
    const list = picks.map(resource);
    if (list.some((r) => r === null)) return null;
    command.picks = list as Resource[];
  }
  const sector = own(raw, "sector");
  if (sector !== undefined) {
    const value = integer(sector, 0, 7);
    if (value === null) return null;
    command.sector = value as Sector;
  }
  return command;
}

function parseCommand(raw: Raw): Command | null {
  const type = own(raw, "type");
  switch (type) {
    case "ready": {
      const value = own(raw, "value");
      return typeof value === "boolean" ? { type, value } : null;
    }
    case "place": {
      const nodeId = text(own(raw, "nodeId"));
      const edgeId = text(own(raw, "edgeId"));
      return nodeId && edgeId ? { type, nodeId, edgeId } : null;
    }
    case "choose_resource": {
      const picked = resource(own(raw, "resource"));
      return picked ? { type, resource: picked } : null;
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
    case "add_action": {
      const action = parseAction(own(raw, "action"));
      return action ? { type, action } : null;
    }
    case "remove_action": {
      const index = integer(own(raw, "index"), 0, 7);
      return index === null ? null : { type, index };
    }
    case "vote": {
      const sector = integer(own(raw, "sector"), 0, 7);
      return sector === null ? null : { type, sector: sector as Sector };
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
