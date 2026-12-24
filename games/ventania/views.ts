/** What each device sees. Read the SECRETS block of types.ts before adding a field. */
import { bundle, total } from "./bundle";
import { activeIds, placementOptions, prestigeOf } from "./network";
import { actionOptions, available, orderOptions, planCosts } from "./planning";
import {
  acceptBlocked,
  bankRate,
  incomingOffer,
  inventionBlocked,
  offerLimitBlocked,
  vaneSectors,
} from "./trade";
import type { Offer, PlayerView, PrivateView, PublicView, SeatView, State } from "./types";

export interface ViewEnv {
  now: number;
  paused: boolean;
}

const copyOffer = (offer: Offer): Offer => ({ ...offer, refusedBy: [...offer.refusedBy] });
/** Who refused stays private: it could give away a (secret) counter offer. */
const anonymous = (offer: Offer): Offer => ({ ...offer, refusedBy: [] });

function seatReady(state: State, id: string): boolean {
  if (state.phase === "storm_vote") return state.votes[id] !== undefined;
  const readyPhase =
    state.phase === "intro" || state.phase === "fair" || state.phase === "planning";
  return readyPhase && state.readyIds.includes(id);
}

function seatView(state: State, id: string, index: number): SeatView {
  return {
    playerId: id,
    guild: index,
    prestige: prestigeOf(state, id),
    resourceCount: total(state.hands[id] ?? bundle()),
    inventionCount: state.inventions[id]?.length ?? 0,
    ordersDelivered: state.ordersDelivered[id] ?? 0,
    bazaarLinked: state.bazaarLinked.includes(id),
    ready: seatReady(state, id),
    removed: state.removedIds.includes(id),
  };
}

function stormView(state: State): PublicView["storm"] {
  const storm = state.storm;
  if (!storm) return null;
  const pending = state.phase === "storm_result" ? 0 : 1;
  const roundsLeft = storm.untilRound - state.round + pending;
  return roundsLeft > 0 ? { sector: storm.sector, roundsLeft } : null;
}

export function buildPublicView(state: State, env: ViewEnv): PublicView {
  const { phase } = state;
  const onTurn = state.placementQueue[0];
  return {
    phase,
    phaseSeq: state.phaseSeq,
    remainingMs: state.deadlineAt === null ? null : Math.max(0, state.deadlineAt - env.now),
    phaseMs: state.phaseMs,
    paused: env.paused,
    round: state.round,
    isles: state.isles,
    buildings: state.buildings,
    bridges: state.bridges,
    seats: state.seatIds.map((id, i) => seatView(state, id, i)),
    initiative: state.initiative,
    placement:
      phase === "placement" && onTurn
        ? { playerId: onTurn, turnsLeft: state.placementQueue.length }
        : null,
    wind: state.wind,
    production: phase === "wind" ? state.production : [],
    choosingIds: phase === "wind" ? state.mustChoose : [],
    publicOffers:
      phase === "fair" ? state.offers.filter((o) => o.toId === null).map(anonymous) : [],
    trades: state.trades,
    playedInventions: state.playedInventions,
    orders: state.orders,
    resolved:
      phase === "resolution" || phase === "round_end" || phase === "final" ? state.resolved : [],
    storm: stormView(state),
    ranking: state.ranking,
  };
}

function fairView(state: State, id: string): PrivateView["fair"] {
  if (state.phase !== "fair") return null;
  return {
    myOffers: state.offers.filter((o) => o.fromId === id).map(copyOffer),
    incoming: state.offers
      .filter((o) => incomingOffer(state, id, o.id) !== null)
      .map((o) => ({ offer: anonymous(o), blocked: acceptBlocked(state, id, o) })),
    offerBlocked: offerLimitBlocked(state, id),
    bankRate: bankRate(state, id),
    sealTrades: state.perks[id]?.sealTrades ?? 0,
  };
}

function planningView(state: State, id: string): PrivateView["planning"] {
  if (state.phase !== "planning") return null;
  const plan = state.plans[id] ?? [];
  const costs = planCosts(state, id, plan);
  return {
    plan: plan.map((action, i) => ({ action, cost: costs[i] ?? bundle() })),
    options: actionOptions(state, id),
    orders: orderOptions(state, id),
  };
}

function privateView(state: State, id: string): PrivateView {
  const { phase } = state;
  const canReady = phase === "intro" || phase === "fair" || phase === "planning";
  const gains = phase === "wind" ? (state.gains[id] ?? bundle()) : null;
  return {
    resources: state.hands[id] ?? bundle(),
    available: available(state, id),
    ready: canReady && state.readyIds.includes(id),
    canReady,
    placement:
      phase === "placement" && state.placementQueue[0] === id ? placementOptions(state, id) : null,
    mustChoose: phase === "wind" && state.mustChoose.includes(id),
    gains,
    fair: fairView(state, id),
    inventions: (state.inventions[id] ?? []).map((card) => ({
      card,
      blocked: inventionBlocked(state, id, card),
    })),
    vaneSectors: vaneSectors(state, id),
    planning: planningView(state, id),
    vote: phase === "storm_vote" ? (state.votes[id] ?? null) : null,
    notice: state.notices[id] ?? null,
  };
}

export function buildPlayerView(state: State, viewerId: string, env: ViewEnv): PlayerView {
  const seated = activeIds(state).includes(viewerId);
  return { ...buildPublicView(state, env), mine: seated ? privateView(state, viewerId) : null };
}
