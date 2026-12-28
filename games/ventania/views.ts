/** What each device sees. Read the SECRETS block of types.ts before adding a field. */
import { add, bundle, total } from "./bundle";
import { buildOptions, orderOptions } from "./build";
import {
  absentMs,
  activeIds,
  awaitedId,
  boardMap,
  crowdedClouds,
  placementOptions,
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
import type { Bundle, Offer, PlayerView, PrivateView, PublicView, SeatView, State } from "./types";

export interface ViewEnv {
  now: number;
  paused: boolean;
  nameOf: (playerId: string) => string;
  leaderId: string | null;
}

const copyOffer = (offer: Offer): Offer => ({ ...offer, refusedBy: [...offer.refusedBy] });
/** Who refused stays private: it could give away a (secret) counter offer. */
const anonymous = (offer: Offer): Offer => ({ ...offer, refusedBy: [] });

function seatView(state: State, id: string, index: number): SeatView {
  return {
    playerId: id,
    guild: index,
    prestige: prestigeOf(state, id),
    resourceCount: total(state.hands[id] ?? bundle()),
    inventionCount: state.inventions[id]?.length ?? 0,
    ordersDelivered: state.ordersDelivered[id] ?? 0,
    removed: state.removedIds.includes(id),
  };
}

function absentView(state: State, env: ViewEnv): PublicView["absent"] {
  const playerId = awaitedId(state);
  const inMs = playerId === null ? null : absentMs(state, playerId, env.now);
  return playerId === null || inMs === null ? null : { playerId, name: env.nameOf(playerId), inMs };
}

/** By the bases of who is on turn: people who leave don't change it. */
function placementRound(state: State): 1 | 2 {
  return state.bases.some((b) => b.playerId === state.placementQueue[0]) ? 2 : 1;
}

export function buildPublicView(state: State, env: ViewEnv): PublicView {
  const placing = state.phase === "placement";
  // Without a limit, the clock of the tribute is only the grace period of who dropped.
  const hidden = state.phase === "tribute" && state.turnSeconds === null;
  const deadlineAt = hidden ? null : state.deadlineAt;
  return {
    phase: state.phase,
    phaseSeq: state.phaseSeq,
    turnSeconds: state.turnSeconds,
    leaderId: env.leaderId,
    remainingMs: deadlineAt === null ? null : Math.max(0, deadlineAt - env.now),
    phaseMs: state.phaseMs,
    paused: env.paused,
    round: state.round,
    mapSize: state.mapSize,
    isles: state.isles,
    bases: state.bases,
    bridges: state.bridges,
    crowdedClouds: crowdedClouds(state),
    guardian: state.guardian,
    seats: state.seatIds.map((id, i) => seatView(state, id, i)),
    turnOrder: state.turnOrder,
    activeId: placing ? (state.placementQueue[0] ?? null) : state.activeId,
    placementsLeft: placing ? state.placementQueue.length : null,
    placementRound: placing ? placementRound(state) : null,
    dice: state.dice,
    production: state.production,
    tribute: Object.entries(state.tribute).map(([playerId, count]) => ({ playerId, count })),
    publicOffers: state.offers.filter((o) => o.toId === null).map(anonymous),
    log: state.log,
    orders: state.orders,
    absent: absentView(state, env),
    ranking: state.ranking,
  };
}

function tradeView(state: State, id: string): PrivateView["trade"] {
  if (state.phase !== "turn") return null;
  const active = state.activeId === id;
  return {
    myOffers: state.offers.filter((o) => o.fromId === id).map(copyOffer),
    incoming: state.offers
      .filter((o) => incomingOffer(state, id, o.id) !== null)
      .map((o) => ({ offer: anonymous(o), blocked: acceptBlocked(state, id, o) })),
    offerBlocked: offerLimitBlocked(state, id),
    partners: activeIds(state).filter((o) => o !== id && (active || o === state.activeId)),
    canOfferAll: active,
  };
}

function gainsOf(state: State, id: string): Bundle {
  return state.production
    .filter((p) => p.playerId === id)
    .reduce((sum, p) => add(sum, bundle({ [p.resource]: p.amount })), bundle());
}

function privateView(state: State, id: string): PrivateView {
  const { phase } = state;
  const active = state.activeId === id;
  return {
    resources: state.hands[id] ?? bundle(),
    placement:
      phase === "placement" && state.placementQueue[0] === id ? placementOptions(state) : null,
    canRoll: phase === "roll" && active,
    gains: phase === "dice" ? gainsOf(state, id) : null,
    tribute: phase === "tribute" ? (state.tribute[id] ?? 0) : 0,
    guardian:
      phase === "guardian" && active
        ? boardMap(state)
            .isles.filter((i) => i.id !== state.guardian)
            .map((i) => ({ isleId: i.id, victims: victimsAt(state, i.id, id) }))
        : null,
    trade: tradeView(state, id),
    build:
      phase === "turn" && active
        ? {
            options: buildOptions(state, id),
            orders: orderOptions(state, id),
            bankRate: bankRate(state),
            sealTrades: state.perks.sealTrades,
          }
        : null,
    inventions: (state.inventions[id] ?? []).map((card) => ({
      card,
      blocked: inventionBlocked(state, id, card),
    })),
    notice: state.notices[id] ?? null,
  };
}

export function buildPlayerView(state: State, viewerId: string, env: ViewEnv): PlayerView {
  const seated = activeIds(state).includes(viewerId);
  return { ...buildPublicView(state, env), mine: seated ? privateView(state, viewerId) : null };
}
