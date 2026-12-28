import type { GamePlayer } from "@party-games/game-sdk";
import { moveOptions } from "./rules";
import { standings } from "./standings";
import type { HostView, PlayerView, State } from "./types";

export function buildHostView(state: State, now: number): HostView {
  const final = state.phase === "final";
  const places = new Map(standings(state).map((s) => [s.playerId, s.place]));
  const waiting = state.phase === "roll" || state.phase === "choose";
  return {
    phase: state.phase,
    options: state.options,
    seats: state.seats.map((s) => ({
      playerId: s.playerId,
      position: s.position,
      ships: s.ships,
      removed: s.removed,
      place: final || state.finishedIds.includes(s.playerId) ? (places.get(s.playerId) ?? null) : null,
    })),
    turnId: final || state.phase === "setup" ? null : state.turnId,
    stepSeq: state.stepSeq,
    remainingMs: waiting ? Math.max(0, state.endsAt - now) : null,
    die: state.die,
    rollSeq: state.rollSeq,
    moves: state.phase === "choose" ? moveOptions(state, state.turnId, state.die ?? 0) : [],
    outcome: state.outcome,
  };
}

export function buildPlayerView(
  state: State,
  player: GamePlayer,
  ctx: { now: number; configurerId: string | null },
): PlayerView {
  const seat = state.seats.find((s) => s.playerId === player.id);
  const myTurn = state.turnId === player.id;
  return {
    ...buildHostView(state, ctx.now),
    spectator: !seat || seat.removed,
    removed: seat?.removed ?? false,
    canConfigure: ctx.configurerId === player.id,
    canRoll: myTurn && state.phase === "roll",
    canMove: myTurn && state.phase === "choose",
  };
}
