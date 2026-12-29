import { PROPERTIES } from "./board";
import { MAX_PROPOSALS } from "./constants";
import { deadline } from "./flow";
import {
  blockedReason,
  debtTotal,
  groupHasBuildings,
  holdingAt,
  maxRaise,
  ownedBy,
  playingSeat,
  rentFor,
  seatOf,
} from "./property";
import { buildStandings } from "./standings";
import { proposeBlocked } from "./trade";
import type { Blocked, Goods, HostView, PlayerView, State } from "./types";

function debtView(state: State): HostView["debt"] {
  const { debt } = state;
  if (!debt) return null;
  const total = debtTotal(debt);
  const cash = seatOf(state, debt.debtorId)?.cash ?? 0;
  return { ...debt, creditorIds: [...debt.creditorIds], total, missing: Math.max(0, total - cash) };
}

export function buildHostView(state: State, now: number): HostView {
  const { phase } = state;
  const at = deadline(state);
  const timed = phase !== "setup" && !state.pickDone && phase !== "order" && phase !== "show" && at !== null;
  const playing = phase !== "setup" && phase !== "pick" && phase !== "order" && phase !== "final";
  const over = state.matchEndsAt !== null && now >= state.matchEndsAt;
  return {
    phase,
    pickDone: state.pickDone,
    options: { ...state.options },
    seats: state.seats.map((s) => ({
      playerId: s.playerId,
      token: s.token,
      cash: s.cash,
      position: s.position,
      jailed: s.jailed,
      jailCards: s.jailCards.length,
      out: s.out,
      properties: ownedBy(state, s.playerId).length,
    })),
    layout: [...state.layout],
    properties: PROPERTIES.filter((p) => state.layout.includes(p.id)).map((p) => {
      const holding = holdingAt(state, p.id);
      const charges = holding.ownerId !== null && !holding.mortgaged && p.kind !== "utility";
      return { id: p.id, ...holding, rent: charges ? rentFor(state, p.id, null) : null };
    }),
    turnId: playing ? state.turnId : null,
    actorId: state.actorId,
    round: state.round,
    again: state.again,
    stepSeq: state.stepSeq,
    remainingMs: timed ? Math.max(0, at - now) : null,
    limitMs: state.limitMs,
    dice: state.dice ? [state.dice[0], state.dice[1]] : null,
    rollSeq: state.rollSeq,
    motion: state.motion,
    card: state.card,
    auction: state.auction ? { ...state.auction } : null,
    trade: state.trade
      ? { proposerId: state.trade.proposerId, responderId: state.trade.responderId }
      : null,
    debt: debtView(state),
    pot: state.pot,
    matchRemainingMs: state.matchEndsAt === null ? null : Math.max(0, state.matchEndsAt - now),
    lastRound: state.lastRound || (over && phase !== "final"),
    log: [...state.log],
    standings: phase === "final" ? buildStandings(state) : [],
  };
}

const goods = (g: Goods): Goods => ({ ...g, properties: [...g.properties] });

export function buildPlayerView(
  state: State,
  player: { id: string },
  context: { now: number; configurerId: string | null },
): PlayerView {
  const { id } = player;
  const blocked: Record<number, Blocked> = {};
  for (const p of ownedBy(state, id)) {
    blocked[p.id] = {
      build: blockedReason(state, id, "build", p.id),
      sell: blockedReason(state, id, "sell", p.id),
      mortgage: blockedReason(state, id, "mortgage", p.id),
      redeem: blockedReason(state, id, "redeem", p.id),
    };
  }
  const trade = state.trade;
  const involved = trade && (trade.proposerId === id || trade.responderId === id);
  return {
    ...buildHostView(state, context.now),
    spectator: !playingSeat(state, id),
    canConfigure: state.phase === "setup" && context.configurerId === id,
    blocked,
    proposeBlocked: proposeBlocked(state, id),
    proposalsLeft: state.turnId === id ? Math.max(0, MAX_PROPOSALS - state.proposals) : 0,
    untradable: PROPERTIES.filter((p) => groupHasBuildings(state, p.id)).map((p) => p.id),
    myTrade:
      trade && involved ? { ...trade, give: goods(trade.give), want: goods(trade.want) } : null,
    maxRaise: maxRaise(state, id),
  };
}
