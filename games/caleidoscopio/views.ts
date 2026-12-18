import type { AbsentTurn } from "@party-games/game-sdk";
import { pickOptions } from "./moves";
import { completeRows } from "./scoring";
import type { HostView, PlayerView, SeatView, State } from "./types";

export interface ViewOptions {
  /** Time left in `tiling` / `final`, null otherwise. */
  nextInMs: number | null;
  /** The disconnected human the table is waiting on (computed by server.ts). */
  absent?: AbsentTurn | null;
}

function seatViews(state: State): SeatView[] {
  const starter = state.markerHolderId ?? state.startPlayerId;
  return state.seatIds.map((id) => {
    const board = state.boards[id] ?? { lines: [], wall: [], floor: [], score: 0 };
    return {
      playerId: id,
      board,
      completedRows: completeRows(board.wall),
      removed: state.removedIds.includes(id),
      autopilot: state.autopilotIds.includes(id),
      isStart: id === starter,
    };
  });
}

export function buildHostView(state: State, options: ViewOptions): HostView {
  return {
    phase: state.phase,
    round: state.round,
    seats: seatViews(state),
    factories: state.factories,
    center: state.center,
    markerInCenter: state.markerInCenter,
    turnId: state.phase === "playing" ? state.turnId : null,
    focus: state.phase === "playing" ? state.focus : null,
    bagCount: state.bag.length,
    discardCount: state.discard.length,
    endTriggered: state.endTriggered,
    lastTiling: state.lastTiling,
    endBonuses: state.endBonuses,
    winnerIds: state.winnerIds,
    nextInMs: state.phase === "playing" ? null : options.nextInMs,
    absent: state.phase === "playing" ? (options.absent ?? null) : null,
  };
}

export function buildPlayerView(
  state: State,
  player: { id: string },
  options: ViewOptions,
): PlayerView {
  const seated = state.seatIds.includes(player.id);
  const active = seated && !state.removedIds.includes(player.id);
  const host = buildHostView(state, options);
  return {
    ...host,
    spectator: !seated,
    myTurn: active && state.phase === "playing" && state.turnId === player.id,
    myBoard: seated ? (state.boards[player.id] ?? null) : null,
    options: active && state.phase === "playing" ? pickOptions(state, player.id) : [],
    autopilot: state.autopilotIds.includes(player.id),
    autopilotNotice: state.autopilotNoticeIds.includes(player.id),
  };
}

