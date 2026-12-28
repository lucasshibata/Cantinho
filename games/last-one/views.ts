import type { GamePlayer } from "@party-games/game-sdk";
import { sortHand } from "./deck";
import { canCall, canDraw, canMass, canPass, canTap, playableCards, topCard } from "./rules";
import { activeIds } from "./scoring";
import type { HostView, PlayerView, State } from "./types";

interface ViewCtx {
  now: number;
  nextRoundInMs: number | null;
}

/** Public information only. */
export function buildHostView(state: State, ctx: ViewCtx): HostView {
  // During the race of the 9 it is nobody's turn.
  const playing = state.phase === "playing" && !state.race;
  const over = state.phase === "round_end" || state.phase === "final";
  return {
    phase: state.phase,
    options: state.options,
    round: state.round,
    seats: state.seatIds.map((playerId) => ({
      playerId,
      cardCount: state.hands[playerId]?.length ?? 0,
      points: state.points[playerId] ?? 0,
      called: state.calledIds.includes(playerId),
      isTurn: playing && state.turnId === playerId,
      removed: state.removedIds.includes(playerId),
    })),
    top: topCard(state),
    activeColor: state.activeColor,
    direction: state.direction,
    drawCount: state.drawPile.length,
    pending: state.pending,
    race: state.race && {
      tappedIds: state.race.tappedIds,
      remainingMs: Math.max(0, state.race.endsAt - ctx.now),
    },
    turnId: playing ? state.turnId : null,
    turnSeq: state.turnSeq,
    turnRemainingMs: playing ? Math.max(0, state.turnEndsAt - ctx.now) : null,
    result: over ? state.result : null,
    nextRoundInMs: ctx.nextRoundInMs,
    winnerIds: state.winnerIds,
    log: state.log,
  };
}

export function buildPlayerView(
  state: State,
  player: GamePlayer,
  ctx: ViewCtx & { configurerId: string | null },
): PlayerView {
  const id = player.id;
  const active = activeIds(state).includes(id);
  const myTurn = state.phase === "playing" && !state.race && state.turnId === id;
  return {
    ...buildHostView(state, ctx),
    spectator: !active,
    removed: state.removedIds.includes(id),
    canConfigure: active && ctx.configurerId === id,
    hand: active ? sortHand(state.hands[id] ?? []) : [],
    myTurn,
    playableIds: active ? playableCards(state, id).map((c) => c.id) : [],
    drawnId: myTurn ? state.drawnId : null,
    canDraw: active && canDraw(state, id),
    canPass: active && canPass(state, id),
    canCall: active && canCall(state, id, ctx.now),
    called: state.calledIds.includes(id),
    // Always on: noticing who forgot is part of the game, and a wrong call costs nothing.
    canDenounce: active && state.phase === "playing",
    canTap: canTap(state, id),
    canMass: active && canMass(state, id),
  };
}
