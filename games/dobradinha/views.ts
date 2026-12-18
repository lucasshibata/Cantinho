import type { AbsentTurn, GamePlayer } from "@party-games/game-sdk";
import { handLimit, isRemovable } from "./rules";
import { validPlays } from "./plays";
import { activeSeatIds } from "./scoring";
import type { Card, HostView, PlayerView, SeatInfo, State } from "./types";

export interface ViewEnv {
  now: number;
  /** Time left to the next round (durations, never timestamps). */
  nextRoundInMs: number | null;
  /** The dropped player the table waits on (computed by server.ts). */
  absent?: AbsentTurn | null;
}

const KIND_ORDER: Record<Card["kind"], number> = { number: 0, wild: 1, skip: 2, reverse: 3 };

/** Hand sorted for display: numbers by value, then wild, skip, reverse. */
function sortedHand(hand: readonly Card[]): Card[] {
  return [...hand].sort(
    (a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.value - b.value || a.id.localeCompare(b.id),
  );
}

function seatInfo(state: State, playerId: string): SeatInfo {
  return {
    playerId,
    handCount: state.hands[playerId]?.length ?? 0,
    pileCount: state.scorePiles[playerId]?.length ?? 0,
    points: state.points[playerId] ?? 0,
    hasForgotten: state.forgottenId === playerId,
    isTurn: state.phase === "playing" && state.turnId === playerId,
    removed: state.removedIds.includes(playerId),
  };
}

function waitingFor(state: State): string | null {
  return state.phase === "playing" && state.waitingSince !== null ? state.turnId : null;
}

/** What the TV sees: counts only, never any card of a hand, draw pile or set-aside. */
export function buildHostView(state: State, env: ViewEnv): HostView {
  return {
    phase: state.phase,
    options: state.options,
    round: state.round,
    totalRounds: state.totalRounds,
    seats: state.seatIds.map((id) => seatInfo(state, id)),
    climb: state.climb,
    currentValue: state.currentValue,
    direction: state.direction,
    showDirection: activeSeatIds(state).length > 2,
    drawCount: state.drawPile.length,
    turnId: state.phase === "playing" ? state.turnId : null,
    turnStep: state.turnStep,
    forgottenId: state.forgottenId,
    waitingForId: waitingFor(state),
    absent: state.phase === "playing" ? (env.absent ?? null) : null,
    lastResult: state.results[state.results.length - 1] ?? null,
    nextRoundInMs: state.phase === "round_end" ? env.nextRoundInMs : null,
    winnerIds: state.phase === "final" ? state.winnerIds : [],
    stats: state.stats,
  };
}

export function buildPlayerView(
  state: State,
  viewer: GamePlayer,
  env: ViewEnv & { configurerId: string | null },
): PlayerView {
  const id = viewer.id;
  const seated = activeSeatIds(state).includes(id);
  const playing = state.phase === "playing";
  const myTurn = seated && playing && state.turnId === id;
  const act = myTurn && state.turnStep === "act";
  const refill = myTurn && state.turnStep === "refill";
  const hand = seated ? (state.hands[id] ?? []) : [];
  const limit = handLimit(state);
  const cardsLeft = state.drawPile.length > 0;
  const waitingForId = waitingFor(state);
  const removableIds =
    seated && playing && !viewer.isBot && viewer.connected
      ? activeSeatIds(state).filter((other) => other !== id && isRemovable(state, other, env.now))
      : [];
  return {
    phase: state.phase,
    options: state.options,
    spectator: !seated,
    canConfigure: state.phase === "setup" && seated && env.configurerId === id,
    round: state.round,
    totalRounds: state.totalRounds,
    hand: sortedHand(hand),
    handLimit: limit,
    currentValue: state.currentValue,
    climbOpen: state.climb.length === 0,
    direction: state.direction,
    drawCount: state.drawPile.length,
    myTurn,
    turnId: playing ? state.turnId : null,
    turnStep: state.turnStep,
    playOptions: act ? validPlays(state, id) : [],
    canTakePile: act && state.climb.length > 0,
    canDraw: refill && cardsLeft && hand.length < limit,
    canEndTurn: refill && !(hand.length === 0 && cardsLeft),
    endTurnForgets: refill && hand.length < limit && cardsLeft && state.forgottenId !== id,
    myPileCount: seated ? (state.scorePiles[id]?.length ?? 0) : 0,
    myPoints: state.points[id] ?? 0,
    hasForgotten: state.forgottenId === id,
    waitingForId,
    absent: playing ? (env.absent ?? null) : null,
    removableIds,
    autopilotNotice: state.autopilotNoticeIds.includes(id),
    lastResult: state.results[state.results.length - 1] ?? null,
    nextRoundInMs: state.phase === "round_end" ? env.nextRoundInMs : null,
    winnerIds: state.phase === "final" ? state.winnerIds : [],
  };
}
