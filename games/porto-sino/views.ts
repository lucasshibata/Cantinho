import { actingId, actionsFor, eligibleIds, mustCoup, reactFor } from "./rules";
import { clockRemaining, isAlive, isPaused, seatOf, type State } from "./state";
import type { HostView, PlayerView, Reaction } from "./types";

export interface ViewCtx {
  now: number;
  leaderId: string | null;
}

/** Public information only: no card face down, and no answer during the suspense. */
export function buildHostView(state: State, ctx: ViewCtx): HostView {
  const eligible = state.phase === "react" ? eligibleIds(state) : [];
  const reactionOf = (id: string): Reaction | null => {
    if (!eligible.includes(id)) return null;
    return state.window?.passedIds.includes(id) || seatOf(state, id)?.away ? "passed" : "thinking";
  };
  const { reveal, clock } = state;
  return {
    phase: state.phase,
    options: state.options,
    paused: state.tvGone ? "tv" : state.leaderPaused ? "leader" : null,
    match: state.match,
    seats: state.seats.map((seat) => ({
      playerId: seat.playerId,
      name: seat.name,
      coins: seat.coins,
      hidden: seat.hand.length,
      revealed: [...seat.revealed],
      isTurn: state.turnId === seat.playerId,
      eliminated: state.phase !== "setup" && !isAlive(seat),
      gone: seat.gone,
      away: seat.away,
      reaction: reactionOf(seat.playerId),
      place: seat.place,
      wins: seat.wins,
    })),
    turnId: state.turnId,
    turnSeq: state.turnSeq,
    deckCount: state.deck.length,
    action: state.action,
    window: state.window && { seq: state.window.seq, stage: state.window.stage },
    reveal: reveal && {
      claimantId: reveal.claimantId,
      challengerId: reveal.challengerId,
      character: reveal.character,
      ofBlock: reveal.ofBlock,
      honest: reveal.honest,
    },
    loss: state.loss,
    clock: clock && { seq: clock.seq, remainingMs: clockRemaining(clock, ctx.now), totalMs: clock.totalMs },
    winnerId: state.winnerId,
    leaderId: ctx.leaderId,
    leaderName: seatOf(state, ctx.leaderId)?.name ?? null,
    log: state.log,
  };
}

export function buildPlayerView(state: State, playerId: string, ctx: ViewCtx): PlayerView {
  const seat = seatOf(state, playerId);
  const hand = seat?.hand ?? [];
  const acting = actingId(state) === playerId && !isPaused(state);
  const myTurn = state.phase === "turn" && state.turnId === playerId;
  return {
    ...buildHostView(state, ctx),
    spectator: !seat,
    isLeader: ctx.leaderId === playerId,
    hand: [...hand],
    coins: seat?.coins ?? 0,
    actions: actionsFor(state, playerId),
    mustCoup: myTurn && !!seat && mustCoup(seat),
    react: isPaused(state) ? null : reactFor(state, playerId),
    mustLose: acting && state.phase === "lose",
    exchange: acting && state.phase === "exchange" ? { cards: [...hand, ...state.drawn], keep: hand.length } : null,
  };
}
