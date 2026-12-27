/** Bot brain: pure, reads only what a human in that seat would see. */
import { add, bundle, missing, subtract, total } from "./bundle";
import { buildBlocked, canPay, costOf, targetsOf } from "./build";
import { BASE_YIELD, BELLOWS_PICKS } from "./constants";
import {
  activeIds,
  baseAt,
  bestPlacement,
  boardMap,
  cloudIsFree,
  cloudValue,
  networkOf,
  pips,
  prestigeOf,
  victimsAt,
} from "./network";
import {
  acceptBlocked,
  bankRate,
  incomingOffer,
  inventionBlocked,
  offerLimitBlocked,
} from "./trade";
import {
  RESOURCES,
  type BuildAction,
  type Bundle,
  type Command,
  type Input,
  type Resource,
  type State,
} from "./types";

/** Offers a bot creates in one turn. */
const BOT_OFFERS = 2;
/** How much each missing unit lowers the appeal of a goal. */
const MISSING_WEIGHT = 0.7;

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
  action: BuildAction;
  cost: Bundle;
  value: number;
}

/** A bridge is only worth it to reach a cloud where an outpost fits, one or two steps away. */
function bridgeValue(state: State, botId: string, edgeId: string): number {
  const map = boardMap(state);
  const edge = map.edge(edgeId);
  if (!edge) return 0;
  const network = networkOf(state, botId);
  const reach = [edge.a, edge.b].filter((c) => !network.has(c));
  const near = reach.filter((c) => cloudIsFree(state, c));
  if (near.length > 0) return 3 + 0.1 * Math.max(...near.map((c) => cloudValue(state, botId, c)));
  const far = reach
    .flatMap((c) => map.cloud(c)?.neighbours ?? [])
    .filter((c) => !network.has(c) && cloudIsFree(state, c));
  return far.length > 0 ? 2.2 + 0.1 * Math.max(...far.map((c) => cloudValue(state, botId, c))) : 0;
}

/** Everything the board allows the bot to do, no matter the money. */
function goals(state: State, botId: string): Goal[] {
  const list: Goal[] = [];
  const push = (action: BuildAction, value: number) => {
    if (value > 0) list.push({ action, value, cost: costOf(state, action) });
  };
  for (const { card, deliveredBy } of state.orders)
    if (deliveredBy === null) push({ kind: "order", orderId: card.id }, 1.5 + card.prestige * 1.7);
  const spots = targetsOf(state, botId, "outpost");
  for (const cloudId of spots)
    push({ kind: "outpost", cloudId }, 4.6 + 0.12 * cloudValue(state, botId, cloudId));
  for (const cloudId of targetsOf(state, botId, "village"))
    push({ kind: "village", cloudId }, 4 + 0.08 * cloudValue(state, botId, cloudId));
  for (const cloudId of targetsOf(state, botId, "citadel"))
    push({ kind: "citadel", cloudId }, 6 + 0.08 * cloudValue(state, botId, cloudId));
  if (spots.length === 0 || state.perks.freeBridge) {
    for (const edgeId of targetsOf(state, botId, "bridge"))
      push({ kind: "bridge", edgeId }, bridgeValue(state, botId, edgeId));
  }
  if ((state.inventions[botId]?.length ?? 0) < 2) push({ kind: "invention" }, 2.8);
  return list;
}

const appeal = (goal: Goal, hand: Bundle): number =>
  goal.value / (1 + MISSING_WEIGHT * total(missing(hand, goal.cost)));

/** The two goals the bot is saving for, best first. */
function targets(state: State, botId: string, hand: Bundle): Goal[] {
  const sorted = goals(state, botId).sort((a, b) => appeal(b, hand) - appeal(a, hand));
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

/* ------------------------------------------------------------------ trades and inventions */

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
    if (card.kind === "flute" && blockedPips(state, botId) + bestTarget(state, botId).score > 6)
      return base;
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
  const rate = bankRate(state);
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

/* ------------------------------------------------------------------ the Guardian */

/** How much an isle gives to the rivals (weighted by their prestige) minus what it gives me. */
function isleScore(state: State, botId: string, isleId: string): number {
  const isle = boardMap(state).isle(isleId);
  const luck = pips(state.isles[isleId]?.number ?? null);
  return (isle?.clouds ?? []).reduce((sum, cloudId) => {
    const base = baseAt(state, cloudId);
    if (!base || state.removedIds.includes(base.playerId)) return sum;
    const worth = luck * BASE_YIELD[base.kind];
    if (base.playerId === botId) return sum - 2 * worth;
    return sum + worth * (0.5 + prestigeOf(state, base.playerId) / 10);
  }, 0);
}

/** What the Guardian costs me where it is now. */
const blockedPips = (state: State, botId: string): number =>
  Math.max(0, -isleScore(state, botId, state.guardian));

function bestTarget(state: State, botId: string): { isleId: string; score: number } {
  return boardMap(state)
    .isles.filter((i) => i.id !== state.guardian)
    .map((i) => ({ isleId: i.id, score: isleScore(state, botId, i.id) }))
    .reduce((best, i) => (i.score > best.score ? i : best));
}

function guardianCommand(state: State, botId: string): Command {
  const { isleId } = bestTarget(state, botId);
  const victims = victimsAt(state, isleId, botId).sort(
    (a, b) => prestigeOf(state, b) - prestigeOf(state, a),
  );
  return { type: "move_guardian", isleId, victimId: victims[0] ?? null };
}

/** Pays with what no goal needs, then with the biggest piles. */
function tributeCommand(state: State, botId: string, due: number): Command {
  const hand = handOf(state, botId);
  const spare = surplus(targets(state, botId, hand), hand);
  const left = { ...hand };
  const give = bundle();
  for (let i = 0; i < due; i++) {
    const weight = (r: Resource) =>
      left[r] === 0 ? -1 : left[r] + (spare[r] - give[r] > 0 ? 100 : 0);
    const top = RESOURCES.reduce((best, r) => (weight(r) > weight(best) ? r : best));
    left[top] -= 1;
    give[top] += 1;
  }
  return { type: "pay_tribute", give };
}

/* ------------------------------------------------------------------ the turn */

function buildCommand(state: State, botId: string): Command | null {
  const hand = handOf(state, botId);
  const affordable = goals(state, botId)
    .filter((g) => canPay(state, botId, g.cost) && !buildBlocked(state, botId, g.action))
    .sort((a, b) => b.value - a.value);
  // Keeps saving for something much better instead of spending on a small thing.
  const dream = targets(state, botId, hand)[0];
  const lackAfter = (cost: Bundle) =>
    dream ? total(missing(subtract(hand, cost), dream.cost)) : 0;
  const best = affordable.find(
    (g) => !dream || g.value >= dream.value * 0.6 || lackAfter(g.cost) <= lackAfter(bundle()),
  );
  return best ? { type: "build", action: best.action } : null;
}

function turnCommand(state: State, botId: string, isBot: (id: string) => boolean): Command | null {
  const answer = answerCommand(state, botId);
  if (answer || state.activeId !== botId) return answer;
  return (
    inventionCommand(state, botId) ??
    buildCommand(state, botId) ??
    bankCommand(state, botId) ??
    offerCommand(state, botId) ??
    (awaitingBots(state, botId, isBot) ? null : { type: "end_turn" })
  );
}

export function decideBotCommand(
  state: State,
  botId: string,
  isBot: (id: string) => boolean,
): Command | null {
  if (!activeIds(state).includes(botId)) return null;
  const active = state.activeId === botId;
  switch (state.phase) {
    case "intro":
      return state.readyIds.includes(botId) ? null : { type: "ready", value: true };
    case "placement": {
      if (state.placementQueue[0] !== botId) return null;
      const spot = bestPlacement(state, botId);
      return spot ? { type: "place", ...spot } : null;
    }
    case "roll":
      return active ? { type: "roll" } : null;
    case "tribute": {
      const due = state.tribute[botId];
      return due ? tributeCommand(state, botId, due) : null;
    }
    case "guardian":
      return active ? guardianCommand(state, botId) : null;
    case "turn":
      return turnCommand(state, botId, isBot);
    default:
      return null;
  }
}
