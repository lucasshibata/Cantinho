/** Bot brain: pure, reads only what a human in that seat would see. */
import { rollOnce } from "@party-games/game-sdk";
import { add, bundle, missing, subtract, total } from "./bundle";
import { BELLOWS_PICKS } from "./constants";
import { BAZAAR, SECTORS, edgesOf, getEdge, getIsle, type Sector } from "./map";
import {
  activeIds,
  bestPlacement,
  isleHasRoom,
  otherEnd,
  prestigeOf,
  validAteliers,
  validBridges,
  validWorkshops,
} from "./network";
import { addBlocked, boardAfter, perksOf, planCosts } from "./planning";
import {
  acceptBlocked,
  bankRate,
  incomingOffer,
  inventionBlocked,
  offerLimitBlocked,
  vaneSectors,
} from "./trade";
import {
  RESOURCES,
  type Bundle,
  type Command,
  type Input,
  type PlannedAction,
  type Resource,
  type State,
} from "./types";

/** Offers a bot creates in one fair. */
const BOT_OFFERS = 2;
/** How much each missing unit lowers the appeal of a goal. */
const MISSING_WEIGHT = 0.7;

export type Random = () => number;

const handOf = (state: State, id: string): Bundle => state.hands[id] ?? bundle();

/* ------------------------------------------------------------------ request ids */

const PREFIX = "bot";

/** `bot:<phaseSeq>:<type>:<n>`, with `n` always growing: a fresh id for each new intention. */
export function botInput(state: State, botId: string, command: Command): Input {
  const last = (state.seenRequests[botId] ?? []).at(-1);
  const n = last?.startsWith(`${PREFIX}:`) ? Number(last.split(":").at(-1)) + 1 : 1;
  return { ...command, reqId: `${PREFIX}:${state.phaseSeq}:${command.type}:${n}` };
}

function sentThisPhase(state: State, botId: string, type: Command["type"]): number {
  const prefix = `${PREFIX}:${state.phaseSeq}:${type}:`;
  return (state.seenRequests[botId] ?? []).filter((id) => id.startsWith(prefix)).length;
}

/* ------------------------------------------------------------------ goals */

interface Goal {
  action: PlannedAction;
  cost: Bundle;
  value: number;
}

/** How good an isle is to build on: a sector and a resource I don't have yet. */
function isleValue(state: State, botId: string, nodeId: string): number {
  const mine = state.buildings.filter((b) => b.playerId === botId);
  const sector = getIsle(nodeId)?.sector;
  let value = mine.some((b) => getIsle(b.nodeId)?.sector === sector) ? 0 : 0.6;
  if (!mine.some((b) => state.isles[b.nodeId] === state.isles[nodeId])) value += 0.6;
  return value;
}

/** A bridge is worth it to reach the Bazar or to open a spot for a workshop. */
function bridgeValue(state: State, botId: string, edgeId: string, spots: number): number {
  const edge = getEdge(edgeId);
  if (!edge) return 0;
  if (edge.a === BAZAAR && !state.bazaarLinked.includes(botId)) return 3.2;
  if (spots > 0) return 0;
  const reach = [edge.a, edge.b].filter((n) => n !== BAZAAR && isleHasRoom(state, botId, n));
  if (reach.length > 0) return 2 + Math.max(...reach.map((n) => isleValue(state, botId, n)));
  const further = [edge.a, edge.b].some((n) =>
    edgesOf(n).some((e) => {
      const next = otherEnd(e, n);
      return next !== BAZAAR && isleHasRoom(state, botId, next);
    }),
  );
  return further ? 0.8 : 0;
}

function goals(state: State, botId: string, plan: readonly PlannedAction[]): Goal[] {
  const board = boardAfter(state, botId, plan);
  const spots = validWorkshops(board, botId);
  const perks = perksOf(state, botId);
  const list: Goal[] = [];
  const push = (action: PlannedAction, value: number) => {
    if (value <= 0) return;
    const costs = planCosts(state, botId, [...plan, action]);
    list.push({ action, value, cost: costs[costs.length - 1] ?? bundle() });
  };
  for (const { card, deliveredBy } of state.orders) {
    if (deliveredBy !== null) continue;
    if (plan.some((p) => p.kind === "order" && p.orderId === card.id)) continue;
    push({ kind: "order", orderId: card.id }, 1.5 + card.prestige * 1.7);
  }
  for (const nodeId of spots)
    push({ kind: "workshop", nodeId }, 4 + isleValue(state, botId, nodeId));
  for (const nodeId of validAteliers(board, botId)) push({ kind: "atelier", nodeId }, 4.2);
  for (const edgeId of validBridges(board, botId)) {
    push(
      { kind: "bridge", edgeId },
      perks.freeBridge
        ? 1 + bridgeValue(state, botId, edgeId, 0)
        : bridgeValue(state, botId, edgeId, spots.length),
    );
  }
  if ((state.inventions[botId]?.length ?? 0) < 2) push({ kind: "invention" }, 1.1);
  return list;
}

const appeal = (goal: Goal, hand: Bundle): number =>
  goal.value / (1 + MISSING_WEIGHT * total(missing(hand, goal.cost)));

/** The two goals the bot is saving for, best first. */
function targets(state: State, botId: string, hand: Bundle): Goal[] {
  const sorted = goals(state, botId, []).sort((a, b) => appeal(b, hand) - appeal(a, hand));
  const first = sorted[0];
  if (!first) return [];
  const rest = subtract(add(hand, missing(hand, first.cost)), first.cost);
  const second = sorted
    .filter((g) => g.action.kind !== first.action.kind)
    .sort((a, b) => appeal(b, rest) - appeal(a, rest))[0];
  return second ? [first, second] : [first];
}

/** How happy the bot is with a hand: closeness to its goals, plus a little for every unit. */
function handScore(goalList: readonly Goal[], hand: Bundle): number {
  const [first, second] = goalList;
  let score = total(hand) * 0.05;
  if (first) score -= total(missing(hand, first.cost));
  if (second) {
    const rest = first ? subtract(add(hand, missing(hand, first.cost)), first.cost) : hand;
    score -= 0.4 * total(missing(rest, second.cost));
  }
  return score;
}

/** Units no goal needs. */
function surplus(goalList: readonly Goal[], hand: Bundle): Bundle {
  const needed = goalList.reduce((sum, g) => add(sum, g.cost), bundle());
  return missing(needed, hand);
}

function wanted(state: State, botId: string, hand: Bundle): Resource {
  for (const goal of targets(state, botId, hand)) {
    const lack = missing(hand, goal.cost);
    const found = RESOURCES.filter((r) => lack[r] > 0).sort((a, b) => hand[a] - hand[b])[0];
    if (found) return found;
  }
  return [...RESOURCES].sort((a, b) => hand[a] - hand[b])[0] as Resource;
}

/* ------------------------------------------------------------------ fair */

function bellowsPicks(state: State, botId: string): Resource[] {
  let hand = handOf(state, botId);
  return Array.from({ length: BELLOWS_PICKS }, () => {
    const pick = wanted(state, botId, hand);
    hand = { ...hand, [pick]: hand[pick] + 1 };
    return pick;
  });
}

function inventionCommand(state: State, botId: string): Command | null {
  const goalList = targets(state, botId, handOf(state, botId));
  for (const card of state.inventions[botId] ?? []) {
    if (inventionBlocked(state, botId, card)) continue;
    const base = { type: "play_invention" as const, cardId: card.id };
    if (card.kind === "bellows") return { ...base, picks: bellowsPicks(state, botId) };
    if (card.kind === "vane") {
      const sector = vaneSectors(state, botId)[0];
      if (sector !== undefined) return { ...base, sector };
    }
    if (card.kind === "rope" && goalList.some((g) => g.action.kind === "bridge")) return base;
    if (card.kind === "voucher" && goalList.some((g) => g.action.kind === "order")) return base;
    if (card.kind === "seal" && total(surplus(goalList, handOf(state, botId))) >= 2) return base;
  }
  return null;
}

/** Accepts a good offer or refuses it: every offer the bot sees gets an answer. */
function answerCommand(state: State, botId: string): Command | null {
  const offer = state.offers.find((o) => incomingOffer(state, botId, o.id) !== null);
  if (!offer) return null;
  const hand = handOf(state, botId);
  const goalList = targets(state, botId, hand);
  const after = add(subtract(hand, offer.want), offer.give);
  const good =
    acceptBlocked(state, botId, offer) === null &&
    handScore(goalList, after) > handScore(goalList, hand) + 0.01;
  return { type: good ? "accept_offer" : "refuse_offer", offerId: offer.id };
}

function bankCommand(state: State, botId: string): Command | null {
  const hand = handOf(state, botId);
  const goalList = targets(state, botId, hand);
  const spare = surplus(goalList, hand);
  const rate = bankRate(state, botId);
  const get = wanted(state, botId, hand);
  const give = RESOURCES.filter((r) => r !== get && spare[r] >= rate).sort(
    (a, b) => spare[b] - spare[a],
  )[0];
  if (!give) return null;
  const after = { ...hand, [give]: hand[give] - rate, [get]: hand[get] + 1 };
  const first = goalList[0];
  if (!first || total(missing(after, first.cost)) >= total(missing(hand, first.cost))) return null;
  return { type: "bank_trade", give, get };
}

function offerCommand(state: State, botId: string): Command | null {
  const sent = sentThisPhase(state, botId, "create_offer");
  if (sent >= BOT_OFFERS || offerLimitBlocked(state, botId)) return null;
  if (state.offers.some((o) => o.fromId === botId)) return null;
  const hand = handOf(state, botId);
  const goalList = targets(state, botId, hand);
  const first = goalList[0];
  if (!first) return null;
  const lack = missing(hand, first.cost);
  const spare = surplus(goalList, hand);
  const need = RESOURCES.filter((r) => lack[r] > 0);
  const give = RESOURCES.filter((r) => spare[r] > 0 && lack[r] === 0).sort(
    (a, b) => spare[b] - spare[a],
  );
  const want = need[sent % Math.max(1, need.length)];
  const offered = give[0];
  if (!want || !offered) return null;
  // The second attempt sweetens the deal.
  const amount = sent > 0 && spare[offered] >= 2 ? 2 : 1;
  return {
    type: "create_offer",
    toId: null,
    give: bundle({ [offered]: amount }),
    want: bundle({ [want]: 1 }),
  };
}

/** Another bot still has to answer one of my offers. */
function awaitingBots(state: State, botId: string, others: (id: string) => boolean): boolean {
  const bots = activeIds(state).filter((id) => id !== botId && others(id));
  return state.offers.some(
    (o) => o.fromId === botId && bots.some((id) => incomingOffer(state, id, o.id) !== null),
  );
}

function fairCommand(state: State, botId: string, isBot: (id: string) => boolean): Command | null {
  const command =
    answerCommand(state, botId) ??
    inventionCommand(state, botId) ??
    bankCommand(state, botId) ??
    offerCommand(state, botId);
  if (command) return command;
  if (state.readyIds.includes(botId) || awaitingBots(state, botId, isBot)) return null;
  return { type: "ready", value: true };
}

/* ------------------------------------------------------------------ planning and storm */

function planCommand(state: State, botId: string): Command | null {
  if (state.readyIds.includes(botId)) return null;
  const plan = state.plans[botId] ?? [];
  const hand = handOf(state, botId);
  const affordable = goals(state, botId, plan)
    .filter((g) => addBlocked(state, botId, plan, g.action) === null)
    .sort((a, b) => b.value - a.value);
  // Keeps saving for something much better instead of spending on a small thing.
  const dream = targets(state, botId, hand)[0];
  const spent = planCosts(state, botId, plan).reduce(add, bundle());
  const lackFor = (extra: Bundle) =>
    dream ? total(missing(subtract(hand, add(spent, extra)), dream.cost)) : 0;
  const best = affordable.find(
    (g) => !dream || g.value >= dream.value * 0.6 || lackFor(g.cost) <= lackFor(bundle()),
  );
  return best ? { type: "add_action", action: best.action } : { type: "ready", value: true };
}

/** The sector whose storm hurts the leading rivals the most (and me the least). */
function stormChoice(state: State, botId: string, random: Random): Sector {
  const score = (sector: Sector): number =>
    state.buildings
      .filter((b) => getIsle(b.nodeId)?.sector === sector)
      .reduce((sum, b) => {
        const weight = b.kind === "atelier" ? 2 : 1;
        if (b.playerId === botId) return sum - weight * 15;
        return sum + weight * prestigeOf(state, b.playerId);
      }, 0);
  const tie = rollOnce(state, `storm:${botId}:${state.round}`, random);
  const start = Math.floor(tie * SECTORS.length);
  const rotated = SECTORS.map((_, i) => SECTORS[(start + i) % SECTORS.length] as Sector);
  return rotated.reduce((best, s) => (score(s) > score(best) ? s : best));
}

export function decideBotCommand(
  state: State,
  botId: string,
  random: Random,
  isBot: (id: string) => boolean,
): Command | null {
  if (!activeIds(state).includes(botId)) return null;
  switch (state.phase) {
    case "intro":
      return state.readyIds.includes(botId) ? null : { type: "ready", value: true };
    case "placement": {
      if (state.placementQueue[0] !== botId) return null;
      const spot = bestPlacement(state, botId);
      return spot ? { type: "place", ...spot } : null;
    }
    case "wind":
      return state.mustChoose.includes(botId)
        ? { type: "choose_resource", resource: wanted(state, botId, handOf(state, botId)) }
        : null;
    case "fair":
      return fairCommand(state, botId, isBot);
    case "planning":
      return planCommand(state, botId);
    case "storm_vote":
      return state.votes[botId] === undefined
        ? { type: "vote", sector: stormChoice(state, botId, random) }
        : null;
    default:
      return null;
  }
}
