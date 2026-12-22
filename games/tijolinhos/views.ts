import type { AbsentTurn, GamePlayer } from "@party-games/game-sdk";
import { analyzeMeld } from "./melds";
import { activeSeatIds } from "./scoring";
import { draftSummary, isDraftUntouched, validateTurn } from "./turn";
import type { HostView, Meld, MeldView, PlayerView, SeatView, State, TurnView } from "./types";

export interface ViewEnv {
  now: number;
  /** Time left in `round_end` or `final` (a duration, never a timestamp). */
  nextInMs: number | null;
  /** The disconnected human the table waits on (computed by server.ts). */
  absent?: AbsentTurn | null;
}

function meldView(meld: Meld, committedIds: ReadonlySet<string>): MeldView {
  const a = analyzeMeld(meld.tiles);
  return {
    id: meld.id,
    tiles: [...meld.tiles],
    valid: a.valid,
    kind: a.kind,
    reason: a.reason,
    isNew: !committedIds.has(meld.id),
  };
}

/** The table people look at: the live draft during a turn, else the committed table. */
function tableViews(state: State): MeldView[] {
  const committed = new Set(state.table.map((m) => m.id));
  const melds = state.phase === "playing" && state.turn ? state.turn.table : state.table;
  return melds.map((m) => meldView(m, committed));
}

function seatView(state: State, id: string): SeatView {
  const removed = state.removedIds.includes(id);
  return {
    playerId: id,
    rackCount: removed ? 0 : (state.racks[id]?.length ?? 0),
    opened: state.opened[id] === true,
    removed,
    autopilot: state.autopilotIds.includes(id),
    score: state.scores[id] ?? 0,
  };
}

function turnView(state: State, env: ViewEnv, tableValid: boolean): TurnView | null {
  const turn = state.turn;
  if (state.phase !== "playing" || !turn) return null;
  const summary = draftSummary(state);
  const totalMs = state.options.turnSeconds === null ? null : state.options.turnSeconds * 1000;
  return {
    playerId: turn.playerId,
    seq: turn.seq,
    remainingMs: turn.deadlineAt === null ? null : Math.max(0, turn.deadlineAt - env.now),
    totalMs,
    tableValid,
    placedTileIds: summary.placedTileIds,
    movedTileIds: summary.movedTileIds,
    openingReady: summary.openingReady,
  };
}

interface Common {
  table: MeldView[];
  turn: TurnView | null;
}

function common(state: State, env: ViewEnv): Common {
  const table = tableViews(state);
  return { table, turn: turnView(state, env, table.every((m) => m.valid)) };
}

/** What the TV sees: counts only; never a rack or the pool. */
export function buildHostView(state: State, env: ViewEnv): HostView {
  const { table, turn } = common(state, env);
  return {
    phase: state.phase,
    options: state.options,
    round: state.round,
    totalRounds: state.totalRounds,
    seats: state.seatIds.map((id) => seatView(state, id)),
    table,
    turn,
    marks: Object.entries(state.marks).map(([tileId, mark]) => ({ tileId, ...mark })),
    poolCount: state.pool.length,
    consecutivePasses: state.consecutivePasses,
    lastRound: state.roundResults[state.roundResults.length - 1] ?? null,
    roundResults: state.roundResults,
    winnerIds: state.phase === "final" ? state.winnerIds : [],
    lastAction: state.lastAction,
    nextInMs: state.phase === "round_end" || state.phase === "final" ? env.nextInMs : null,
    absent: state.phase === "playing" ? (env.absent ?? null) : null,
  };
}

/** What one phone sees: the same as the TV plus its own rack. */
export function buildPlayerView(
  state: State,
  viewer: GamePlayer,
  env: ViewEnv & { configurerId: string | null },
): PlayerView {
  const id = viewer.id;
  const seated = activeSeatIds(state).includes(id);
  const myTurn = seated && state.phase === "playing" && state.turn?.playerId === id;
  const host = buildHostView(state, env);
  const check = myTurn ? validateTurn(state) : null;
  const placed = myTurn ? draftSummary(state).placedTileIds : [];
  return {
    ...host,
    marks: host.marks.filter((m) => m.playerId !== id),
    spectator: !seated,
    canConfigure: seated && env.configurerId === id && (state.phase === "setup" || state.phase === "round_end"),
    myTurn,
    rack: myTurn && state.turn ? [...state.turn.rack] : seated ? [...(state.racks[id] ?? [])] : [],
    newTileIds: seated ? [...(state.lastDrawn[id] ?? [])] : [],
    opened: state.opened[id] === true,
    canDraw: myTurn && placed.length === 0,
    drawIsPass: state.pool.length === 0,
    canUndo: myTurn && !isDraftUntouched(state),
    canConfirm: check?.ok === true,
    confirmBlockReason: check && !check.ok ? check.reason : null,
    autopilot: seated && state.autopilotIds.includes(id),
    autopilotNotice: state.autopilotNoticeIds.includes(id),
  };
}
