import { uncovered } from "./pots";
import { canAct, chipsInHand, isLive, type Ctx, type Seat, type State } from "./state";
import { clockwise } from "./table";
import type { Action, ActionOptions, LastAction } from "./types";

/** Somebody else can still put chips in, so bets may be raised and answered. */
const othersCanAct = (state: State, seat: Seat): boolean =>
  state.seats.some((s) => s !== seat && canAct(s));

/** Chips this player would have to put in to stay, capped by the stack. */
export function toCall(state: State, seat: Seat): number {
  const target = othersCanAct(state, seat)
    ? state.currentBet
    : Math.max(0, ...state.seats.filter((s) => s !== seat && isLive(s)).map((s) => s.bet));
  return Math.min(seat.stack, Math.max(0, target - seat.bet));
}

export function needsToAct(state: State, seat: Seat): boolean {
  if (!canAct(seat)) return false;
  if (!othersCanAct(state, seat)) return toCall(state, seat) > 0;
  return !seat.acted || seat.bet < state.currentBet;
}

export function nextToAct(state: State, from: number): Seat | null {
  return clockwise(state.seats, from).find((s) => needsToAct(state, s)) ?? null;
}

/** A player who already acted may raise again only after a full raise since then. */
const mayReopen = (state: State, seat: Seat): boolean =>
  !seat.acted || state.currentBet - seat.actedBet >= state.lastFullRaise;

function raiseOptions(state: State, seat: Seat, call: number): ActionOptions["raise"] {
  if (!othersCanAct(state, seat) || seat.stack <= call || !mayReopen(state, seat)) return null;
  const max = seat.bet + seat.stack;
  const min = Math.min(max, state.currentBet + state.lastFullRaise);
  const potAfterCall = chipsInHand(state) + call;
  const clamp = (value: number) => Math.min(max, Math.max(min, value));
  return {
    kind: state.currentBet === 0 ? "bet" : "raise",
    min,
    max,
    halfPot: clamp(state.currentBet + Math.floor(potAfterCall / 2)),
    pot: clamp(state.currentBet + potAfterCall),
  };
}

export function actionOptions(state: State, seat: Seat): ActionOptions {
  const call = toCall(state, seat);
  return {
    canCheck: call === 0,
    callAmount: call,
    callIsAllIn: call > 0 && call === seat.stack,
    raise: raiseOptions(state, seat, call),
  };
}

export function putIn(seat: Seat, amount: number): number {
  const chips = Math.min(seat.stack, amount);
  seat.stack -= chips;
  seat.bet += chips;
  seat.total += chips;
  return chips;
}

/** What `all_in` means for this player now: a call for less or equal, or a raise to everything. */
function resolveAllIn(options: ActionOptions, seat: Seat): Action | null {
  if (options.callIsAllIn || seat.stack <= options.callAmount) return { type: "call" };
  return options.raise ? { type: "raise", to: options.raise.max } : null;
}

/** pt-BR reason why the action is not allowed now, or null when it is. */
function refusal(options: ActionOptions, action: Action): string | null {
  switch (action.type) {
    case "check":
      return options.canCheck ? null : "Há uma aposta: pague ou desista.";
    case "call":
      return options.callAmount > 0 ? null : "Não há nada para pagar.";
    case "raise": {
      if (!options.raise) return "Você não pode aumentar agora.";
      const { min, max } = options.raise;
      return action.to >= min && action.to <= max ? null : "Valor de aposta inválido.";
    }
    default:
      return null;
  }
}

/** Puts the raise in and updates the bet to match; returns the label of what was done. */
function raiseTo(state: State, seat: Seat, to: number): LastAction["type"] {
  const kind = state.currentBet === 0 ? "bet" : "raise";
  putIn(seat, to - seat.bet);
  const increment = to - state.currentBet;
  if (increment >= state.lastFullRaise) state.lastFullRaise = increment;
  state.currentBet = to;
  state.aggressorId = seat.playerId;
  return kind;
}

/**
 * Applies the action of the player on turn. Returns the pt-BR reason when refused (nothing
 * changes then).
 */
export function applyAction(
  state: State,
  seat: Seat,
  action: Action,
  ctx: Ctx,
  timeout: boolean,
): string | null {
  const options = actionOptions(state, seat);
  const resolved = action.type === "all_in" ? resolveAllIn(options, seat) : action;
  if (!resolved) return "Você não pode aumentar agora.";
  const error = refusal(options, resolved);
  if (error) return error;

  const before = seat.bet;
  let label: LastAction["type"] =
    resolved.type === "raise" ? "raise" : (resolved.type as "fold" | "check" | "call");
  if (resolved.type === "fold") seat.folded = true;
  else if (resolved.type === "call") putIn(seat, options.callAmount);
  else if (resolved.type === "raise") label = raiseTo(state, seat, resolved.to);
  const amount = seat.bet - before;
  if (seat.stack === 0 && amount > 0) label = "all_in";
  seat.acted = true;
  seat.actedBet = state.currentBet;
  seat.lastAction = { type: label, amount };
  ctx.events.push({
    type: "action",
    playerId: seat.playerId,
    action: label,
    amount,
    to: seat.bet,
    timeout,
  });
  return null;
}

/** Returns the uncovered part of the largest bet and moves the bets into the pot. */
export function collectBets(state: State, ctx: Ctx): void {
  const bets = [
    ...state.seats.map((s) => ({ id: s.playerId as string | null, bet: s.bet })),
    ...state.ghosts.map((g) => ({ id: null, bet: g.bet })),
  ];
  const back = uncovered(bets);
  const seat = back && state.seats.find((s) => s.playerId === back.id);
  if (back && seat) {
    seat.stack += back.amount;
    seat.total -= back.amount;
    ctx.events.push({ type: "refund", playerId: seat.playerId, amount: back.amount });
  }
  for (const s of state.seats) s.bet = 0;
  for (const g of state.ghosts) g.bet = 0;
  state.currentBet = 0;
}
