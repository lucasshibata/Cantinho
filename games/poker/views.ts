import { actionOptions, toCall } from "./betting";
import { blindsAt } from "./constants";
import { evaluate } from "./evaluator";
import { canPre, canRebuy, canShow, leaderId } from "./rules";
import { potsOf } from "./settle";
import {
  chipsInHand,
  clockRemaining,
  isDealt,
  isLive,
  isPaused,
  playedTime,
  seatOf,
  type PlayerInfo,
  type Seat,
  type State,
} from "./state";
import type { HandResult, HostView, PauseReason, PlayerView, SeatStatus, SeatView } from "./types";

function statusOf(state: State, seat: Seat): SeatStatus {
  if ((state.phase === "hand" || state.phase === "result") && isDealt(seat)) {
    if (seat.folded) return "folded";
    if (seat.stack > 0) return "active";
    return state.phase === "hand" ? "all_in" : "busted";
  }
  if (state.phase === "setup") return "waiting";
  if (state.config.mode === "cash" && (seat.sittingOut || seat.away)) return "sitting_out";
  return seat.stack === 0 ? "busted" : "waiting";
}

function seatView(state: State, seat: Seat): SeatView {
  return {
    seat: seat.seat,
    playerId: seat.playerId,
    stack: seat.stack,
    bet: seat.bet,
    status: statusOf(state, seat),
    away: seat.away,
    hasCards: isLive(seat),
    cards: seat.shown && isDealt(seat) ? [...seat.cards] : null,
    lastAction: seat.lastAction ? { ...seat.lastAction } : null,
  };
}

function copyResult(result: HandResult | null): HandResult | null {
  return result ? structuredClone(result) : null;
}

function pauseReason(state: State): PauseReason | null {
  if (!isPaused(state)) return null;
  return state.tvDown ? "tv" : "leader";
}

function levelView(state: State, now: number): HostView["level"] {
  if (state.config.mode !== "tournament" || state.phase === "setup") return null;
  const levelMs = state.config.levelMinutes * 60_000;
  return {
    number: state.level,
    remainingMs: Math.max(0, state.level * levelMs - playedTime(state, now)),
    next: blindsAt(state.config, state.level + 1),
  };
}

export function buildHostView(state: State, now: number): HostView {
  const inHand = state.phase === "hand";
  const remaining = clockRemaining(state, now);
  const onTurn = state.turnId !== null && state.clock?.kind === "turn";
  return {
    phase: state.phase,
    config: { ...state.config },
    handNo: state.handNo,
    seats: state.seats.map((s) => seatView(state, s)),
    buttonSeat: state.buttonSeat,
    smallBlindSeat: state.smallDead ? null : state.smallBlindSeat,
    bigBlindSeat: state.bigBlindSeat,
    street: state.street,
    board: [...state.board],
    pots: inHand ? potsOf(state, true) : [],
    potTotal: inHand ? chipsInHand(state) : 0,
    blinds: blindsAt(state.config, state.level),
    level: levelView(state, now),
    turnId: state.turnId,
    turnSeq: state.turnSeq,
    turnRemainingMs: onTurn ? remaining : null,
    turnTotalMs: onTurn && state.clock ? state.clock.totalMs : state.config.turnSeconds * 1000,
    runout: state.runout,
    result: state.phase === "result" ? copyResult(state.result) : null,
    nextHandInMs: state.phase === "result" ? remaining : null,
    paused: pauseReason(state),
    ending: state.ending,
    standings: state.standings ? structuredClone(state.standings) : null,
    log: structuredClone(state.log),
  };
}

function meView(state: State, seat: Seat): NonNullable<PlayerView["me"]> {
  const myTurn = state.phase === "hand" && state.turnId === seat.playerId && !isPaused(state);
  const cards = isDealt(seat) ? [...seat.cards] : [];
  return {
    seat: seat.seat,
    status: statusOf(state, seat),
    away: seat.away,
    stack: seat.stack,
    bet: seat.bet,
    cards,
    handName: cards.length > 0 ? evaluate([...cards, ...state.board]).name : null,
    toCall: state.phase === "hand" && isLive(seat) ? toCall(state, seat) : 0,
    options: myTurn ? actionOptions(state, seat) : null,
    pre: seat.pre,
    canPre: canPre(state, seat),
    canShow: canShow(state, seat),
    canRebuy: canRebuy(state, seat),
    rebuyPending: seat.rebuyPending,
    sitOutNext: seat.sitOutNext,
  };
}

export function buildPlayerView(
  state: State,
  playerId: string,
  now: number,
  players: readonly PlayerInfo[],
): PlayerView {
  const seat = seatOf(state, playerId);
  // Eliminated players only watch, once the hand that took them out is over.
  const watching = seat && state.records[playerId]?.place != null && state.phase !== "result";
  return {
    ...buildHostView(state, now),
    isLeader: leaderId(state, players) === playerId,
    me: seat && !watching ? meView(state, seat) : null,
    myPlace: state.records[playerId]?.place ?? null,
    removed: state.removedIds.includes(playerId),
  };
}
