import { actionOptions, applyAction } from "./betting";
import {
  DEFAULT_CONFIG,
  MAX_SEATS,
  MIN_STACK_IN_BB,
  SMALL_BLIND_CHOICES,
  STACK_CHOICES,
  TIMEOUTS_TO_AWAY,
} from "./constants";
import { progress, startHand, streetDue } from "./hand";
import { finalize, nextHand, tryStart } from "./match";
import { revealOf } from "./settle";
import { departSeat, markPresent, requestRebuy, sit } from "./seating";
import {
  canAct,
  isDealt,
  isPaused,
  seatOf,
  setClock,
  syncFreeze,
  type Ctx,
  type PlayerInfo,
  type Seat,
  type State,
} from "./state";
import type { Action, Input, MatchConfig, PauseReason, PreAction } from "./types";

export { join, leave } from "./seating";
export { parseInput } from "./parse-input";

export function createInitialState(playerIds: readonly string[]): State {
  const state: State = {
    phase: "setup",
    config: { ...DEFAULT_CONFIG },
    seats: [],
    records: {},
    removedIds: [],
    handNo: 0,
    buttonSeat: null,
    smallBlindSeat: null,
    smallDead: false,
    bigBlindSeat: null,
    street: "preflop",
    board: [],
    deck: [],
    currentBet: 0,
    lastFullRaise: 0,
    aggressorId: null,
    dead: 0,
    ghosts: [],
    turnId: null,
    turnSeq: 0,
    runout: false,
    result: null,
    leaderPaused: false,
    tvDown: false,
    ending: false,
    standings: null,
    clock: null,
    clockSeq: 0,
    level: 1,
    playedMs: 0,
    playedSince: null,
    totalBought: 0,
    chipsOut: 0,
    log: [],
  };
  for (const id of playerIds.slice(0, MAX_SEATS)) sit(state, id);
  return state;
}

/** Connected human VIP, else first connected human, else first human; never a removed one. */
export function leaderId(state: State, players: readonly PlayerInfo[]): string | null {
  const humans = players.filter((p) => !p.isBot && !state.removedIds.includes(p.id));
  const leader =
    humans.find((p) => p.isVip && p.connected) ?? humans.find((p) => p.connected) ?? humans[0];
  return leader?.id ?? null;
}

/** pt-BR reason for a refusal, or null when the input was applied. */
type Refusal = string | null;

/* ------------------------------------------ Setup ------------------------------------------ */

/** Keeps the stack worth at least `MIN_STACK_IN_BB` big blinds, adjusting what was not chosen. */
function fitConfig(current: MatchConfig, change: Partial<MatchConfig>): MatchConfig | null {
  const next = { ...current, ...change };
  const enough = (stack: number, small: number) => stack >= MIN_STACK_IN_BB * small * 2;
  if (enough(next.startingStack, next.smallBlind)) return next;
  if (change.startingStack === undefined) {
    const stack = STACK_CHOICES.find((s) => enough(s, next.smallBlind));
    return stack ? { ...next, startingStack: stack } : null;
  }
  if (change.smallBlind !== undefined) return null;
  const small = [...SMALL_BLIND_CHOICES].reverse().find((b) => enough(next.startingStack, b));
  return small ? { ...next, smallBlind: small } : null;
}

function setConfig(state: State, change: Partial<MatchConfig>): Refusal {
  if (state.phase !== "setup") return "A partida já começou.";
  const config = fitConfig(state.config, change);
  if (!config) return "Fichas insuficientes para esses blinds.";
  state.config = config;
  for (const seat of state.seats) {
    seat.stack = config.startingStack;
    seat.startStack = config.startingStack;
    const record = state.records[seat.playerId];
    if (record) record.bought = config.startingStack;
  }
  state.totalBought = state.seats.length * config.startingStack;
  return null;
}

/* ------------------------------------------ Leader ------------------------------------------ */

function setPause(state: State, ctx: Ctx, reason: PauseReason, on: boolean): void {
  const wasPaused = isPaused(state);
  if (reason === "leader") state.leaderPaused = on;
  else state.tvDown = on;
  syncFreeze(state, ctx.now);
  if (on && isPaused(state)) ctx.events.push({ type: "paused", reason });
  if (!on && wasPaused && !isPaused(state)) {
    ctx.events.push({ type: "resumed" });
    tryStart(state, ctx);
  }
}

function pause(state: State, ctx: Ctx, on: boolean): Refusal {
  if (state.phase === "setup" || state.phase === "final") return "Não há o que pausar agora.";
  if (state.leaderPaused === on) return on ? "O jogo já está pausado." : "O jogo não está pausado.";
  setPause(state, ctx, "leader", on);
  return null;
}

/** The TV dropped or came back. */
export function setTv(state: State, ctx: Ctx, connected: boolean): void {
  if (state.tvDown === !connected) return;
  setPause(state, ctx, "tv", !connected);
}

function end(state: State, ctx: Ctx): Refusal {
  if (state.phase === "final") return "A partida já terminou.";
  if (state.phase === "setup" || state.phase === "waiting") {
    state.ending = true;
    finalize(state, ctx);
    return null;
  }
  state.ending = !state.ending;
  if (state.ending && state.leaderPaused) setPause(state, ctx, "leader", false);
  return null;
}

function remove(state: State, ctx: Ctx, leader: string, targetId: string): Refusal {
  if (state.phase === "final") return "A partida já terminou.";
  if (targetId === leader) return "Você não pode remover a si mesmo.";
  const seat = seatOf(state, targetId);
  const known = seat || state.records[targetId] || ctx.players.some((p) => p.id === targetId);
  if (!known || state.removedIds.includes(targetId)) return "Jogador não encontrado.";
  state.removedIds.push(targetId);
  if (seat) departSeat(state, ctx, seat);
  return null;
}

type LeaderInput = Extract<
  Input,
  { type: "set_config" | "start" | "pause" | "resume" | "end" | "remove" }
>;

function leaderInput(state: State, ctx: Ctx, playerId: string, input: LeaderInput): Refusal {
  if (leaderId(state, ctx.players) !== playerId) return "Só quem lidera a mesa pode fazer isso.";
  switch (input.type) {
    case "set_config":
      return setConfig(state, input.config);
    case "start":
      if (state.phase !== "setup") return "A partida já começou.";
      if (state.seats.length < 2) return "São precisos pelo menos 2 jogadores.";
      startHand(state, ctx);
      return null;
    case "pause":
    case "resume":
      return pause(state, ctx, input.type === "pause");
    case "end":
      return end(state, ctx);
    case "remove":
      return remove(state, ctx, playerId, input.playerId);
  }
}

/* ------------------------------------------ Player ------------------------------------------ */

function act(state: State, ctx: Ctx, seat: Seat, seq: number, action: Action): Refusal {
  if (isPaused(state)) return "O jogo está pausado.";
  if (state.phase !== "hand" || state.turnId !== seat.playerId) return "Não é a sua vez.";
  if (seq !== state.turnSeq) return "Essa jogada já passou.";
  const error = applyAction(state, seat, action, ctx, false);
  if (error) return error;
  seat.pre = null;
  seat.away = false;
  seat.misses = 0;
  progress(state, ctx, seat.seat);
  return null;
}

/** A pre-action may be left while in the hand, out of turn, with bets still to come. */
export const canPre = (state: State, seat: Seat): boolean =>
  state.phase === "hand" && !state.runout && canAct(seat) && state.turnId !== seat.playerId;

function setPre(state: State, ctx: Ctx, seat: Seat, pre: PreAction | null): Refusal {
  const cancelling = pre === null && state.phase === "hand" && seat.pre !== null;
  if (!cancelling && !canPre(state, seat)) return "Não dá para escolher a jogada agora.";
  const onTurn = state.turnId === seat.playerId;
  seat.pre = pre;
  markPresent(state, ctx, seat);
  // Gave up the pre-action during its short wait: the turn gets the full time.
  if (onTurn) setClock(state, ctx, "turn", state.config.turnSeconds * 1000);
  return null;
}

export const canShow = (state: State, seat: Seat): boolean =>
  state.phase === "result" && isDealt(seat) && !seat.shown;

function show(state: State, ctx: Ctx, seat: Seat): Refusal {
  const { result } = state;
  if (!result || !canShow(state, seat)) return "Não há cartas para mostrar.";
  seat.shown = true;
  result.muckedIds = result.muckedIds.filter((id) => id !== seat.playerId);
  result.reveals.push(revealOf(state, seat));
  ctx.events.push({ type: "shown", playerId: seat.playerId });
  return null;
}

export const canRebuy = (state: State, seat: Seat): boolean =>
  state.config.mode === "cash" &&
  state.phase !== "setup" &&
  state.phase !== "final" &&
  !seat.rebuyPending &&
  seat.stack < state.config.startingStack;

function rebuy(state: State, ctx: Ctx, seat: Seat): Refusal {
  if (!canRebuy(state, seat)) return "Você não pode recomprar agora.";
  requestRebuy(state, ctx, seat);
  return null;
}

function sitOut(state: State, seat: Seat): Refusal {
  if (state.config.mode !== "cash") return "No torneio não dá para sair da mão.";
  if (state.phase === "setup" || state.phase === "final") return "Não dá para sair agora.";
  if (state.phase === "waiting") seat.sittingOut = true;
  else seat.sitOutNext = true;
  return null;
}

function sitIn(state: State, ctx: Ctx, seat: Seat): Refusal {
  seat.sittingOut = false;
  seat.sitOutNext = false;
  markPresent(state, ctx, seat);
  tryStart(state, ctx);
  return null;
}

type SeatInput = Extract<Input, { type: "act" | "pre" | "show" | "rebuy" | "sit_out" | "sit_in" }>;

function seatInput(state: State, ctx: Ctx, seat: Seat, input: SeatInput): Refusal {
  switch (input.type) {
    case "act":
      return act(state, ctx, seat, input.seq, input.action);
    case "pre":
      return setPre(state, ctx, seat, input.pre);
    case "show":
      return show(state, ctx, seat);
    case "rebuy":
      return rebuy(state, ctx, seat);
    case "sit_out":
      return sitOut(state, seat);
    case "sit_in":
      return sitIn(state, ctx, seat);
  }
}

export function applyInput(state: State, ctx: Ctx, playerId: string, input: Input): Refusal {
  let refusal: Refusal;
  switch (input.type) {
    case "act":
    case "pre":
    case "show":
    case "rebuy":
    case "sit_out":
    case "sit_in": {
      const seat = seatOf(state, playerId);
      refusal =
        seat && state.phase !== "final"
          ? seatInput(state, ctx, seat, input)
          : "Você não está na mesa.";
      break;
    }
    default:
      refusal = leaderInput(state, ctx, playerId, input);
  }
  if (refusal === null) syncFreeze(state, ctx.now);
  return refusal;
}

/* ------------------------------------------ Clocks ------------------------------------------ */

const PRE_PLAYS: Record<PreAction, (canCheck: boolean) => Action> = {
  fold: () => ({ type: "fold" }),
  check_fold: (canCheck) => ({ type: canCheck ? "check" : "fold" }),
  call_any: (canCheck) => ({ type: canCheck ? "check" : "call" }),
};

/** A turn clock ran out: plays the pre-action, or checks or folds. */
function turnExpired(state: State, ctx: Ctx): void {
  const seat = state.turnId ? seatOf(state, state.turnId) : undefined;
  if (!seat) return progress(state, ctx, state.buttonSeat ?? 0);
  const { canCheck } = actionOptions(state, seat);
  const { pre } = seat;
  const action = pre ? PRE_PLAYS[pre](canCheck) : PRE_PLAYS.check_fold(canCheck);
  if (!pre && !seat.away) {
    const player = ctx.players.find((p) => p.id === seat.playerId);
    if (!player?.isBot) {
      seat.misses++;
      seat.away = seat.misses >= TIMEOUTS_TO_AWAY || !player?.connected;
    }
  }
  seat.pre = null;
  applyAction(state, seat, action, ctx, !pre);
  progress(state, ctx, seat.seat);
}

/** Does whatever is due when the current clock runs out. */
export function advance(state: State, ctx: Ctx): void {
  const { clock } = state;
  if (!clock || clock.left !== null) return;
  switch (clock.kind) {
    case "deal":
      progress(state, ctx, state.bigBlindSeat ?? 0);
      break;
    case "turn":
      turnExpired(state, ctx);
      break;
    case "street":
      streetDue(state, ctx);
      break;
    case "result":
      nextHand(state, ctx);
      break;
    case "final":
      return;
  }
  syncFreeze(state, ctx.now);
}
