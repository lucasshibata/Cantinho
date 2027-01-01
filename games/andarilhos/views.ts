import type { GamePlayer } from "@party-games/game-sdk";
import { AWARDS } from "./config";
import { absentOf, autoPlayTargets, leaderOf } from "./auto-play";
import { moveOptions, seatOf, usesDoubles } from "./queries";
import { places } from "./scoring";
import type { State } from "./state";
import type { AwardStep, HostView, PlayerView, SeatInfo } from "./types";

export interface ViewCtx {
  now: number;
  players: readonly GamePlayer[];
}

function seatViews(state: State): SeatInfo[] {
  const ranking = state.phase === "final" ? places(state) : new Map<string, number>();
  return state.seats.map(({ offers: _secret, ...seat }) => ({ ...seat, place: ranking.get(seat.playerId) ?? null }));
}

/** Nothing of the result leaves the server during the suspense. */
function awardView(state: State): AwardStep | null {
  const id = AWARDS[state.awardIndex];
  if (state.phase !== "awards" || !id) return null;
  const result = state.awardResult;
  return {
    index: state.awardIndex,
    total: AWARDS.length,
    id,
    winners: result?.winners ?? null,
    values: result?.values ?? null,
  };
}

const ON_TURN: readonly State["phase"][] = ["move", "walk", "decide", "show"];

export function buildHostView(state: State, ctx: ViewCtx): HostView {
  const leaderId = leaderOf(state, ctx.players);
  return {
    phase: state.phase,
    stepSeq: state.stepSeq,
    seats: seatViews(state),
    turnId: ON_TURN.includes(state.phase) ? state.turnId : null,
    doubles: usesDoubles(state),
    walk: state.phase === "walk" ? state.walk : null,
    decision: state.phase === "decide" ? state.decision : null,
    outcome: state.phase === "show" ? state.outcome : null,
    award: awardView(state),
    absentId: absentOf(state, ctx.players),
    leaderId,
    canAutoPlay: leaderId !== null && autoPlayTargets(state, ctx.players, ctx.now).length > 0,
  };
}

export function buildPlayerView(state: State, player: GamePlayer, ctx: ViewCtx): PlayerView {
  const seat = seatOf(state, player.id);
  const playing = seat !== undefined && !seat.removed;
  const onTurn = playing && state.turnId === player.id;
  const host = buildHostView(state, ctx);
  return {
    ...host,
    spectator: !playing,
    isLeader: host.leaderId === player.id,
    offers: playing && state.phase === "pick" && seat.travelerId === null ? seat.offers : [],
    moves: onTurn && state.phase === "move" ? moveOptions(state, player.id) : [],
    canDecide: onTurn && state.phase === "decide",
  };
}
