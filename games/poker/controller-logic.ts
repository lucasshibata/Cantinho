import { chips } from "./format";
import type { Action, ActionOptions, PreAction } from "./types";

/* Pure decisions of the phone screen. The server validates everything again. */

export type Raise = NonNullable<ActionOptions["raise"]>;

export function clampAmount(value: number, raise: Raise): number {
  return Math.min(raise.max, Math.max(raise.min, Math.round(value)));
}

/*
 * Slider positions: min, min + step, ... and always `max` as the last one, so both ends are
 * reachable even when the range is not a multiple of the step (the big blind).
 */
export function sliderSteps(raise: Raise, step: number): number {
  return Math.ceil((raise.max - raise.min) / Math.max(1, step));
}

export function amountAt(position: number, raise: Raise, step: number): number {
  if (position >= sliderSteps(raise, step)) return raise.max;
  return clampAmount(raise.min + position * Math.max(1, step), raise);
}

/** Closest position to any value (a shortcut may sit between two steps). */
export function positionOf(value: number, raise: Raise, step: number): number {
  if (value >= raise.max) return sliderSteps(raise, step);
  return Math.max(0, Math.round((value - raise.min) / Math.max(1, step)));
}

export function stepUp(value: number, raise: Raise, step: number): number {
  const size = Math.max(1, step);
  return clampAmount(raise.min + (Math.floor((value - raise.min) / size) + 1) * size, raise);
}

export function stepDown(value: number, raise: Raise, step: number): number {
  const size = Math.max(1, step);
  return clampAmount(raise.min + (Math.ceil((value - raise.min) / size) - 1) * size, raise);
}

export interface Preset {
  key: "min" | "half" | "pot" | "max";
  label: string;
  value: number;
}

export function presets(raise: Raise): Preset[] {
  return [
    { key: "min", label: "Mínimo", value: raise.min },
    { key: "half", label: "½ pote", value: clampAmount(raise.halfPot, raise) },
    { key: "pot", label: "Pote", value: clampAmount(raise.pot, raise) },
    { key: "max", label: "All-in", value: raise.max },
  ];
}

export interface Buttons {
  /** Second slot, next to "Desistir". */
  middle: { action: Action; label: string };
  /** The "All-in" button. Hidden when calling already takes everything. */
  allIn: boolean;
  /** Slider and the bet/raise button. Hidden when the only raise is the all-in. */
  raise: Raise | null;
}

export function buttonsFor(options: ActionOptions): Buttons {
  const { canCheck, callAmount, callIsAllIn, raise } = options;
  const middle: Buttons["middle"] = canCheck
    ? { action: { type: "check" }, label: "Passar" }
    : { action: { type: "call" }, label: callIsAllIn ? `All-in ${chips(callAmount)}` : `Pagar ${chips(callAmount)}` };
  return { middle, allIn: raise !== null && !callIsAllIn, raise: raise && raise.min < raise.max ? raise : null };
}

/** The slider at the top sends the all-in itself. */
export function raiseAction(value: number, raise: Raise): Action {
  return value >= raise.max ? { type: "all_in" } : { type: "raise", to: value };
}

export function raiseLabel(value: number, raise: Raise): string {
  if (value >= raise.max) return `All-in ${chips(raise.max)}`;
  return raise.kind === "bet" ? `Apostar ${chips(value)}` : `Aumentar para ${chips(value)}`;
}

export interface Confirmation {
  title: string;
  body: string;
  confirm: string;
}

/** Null = sends right away. Anything that puts the whole stack in, or a fold that could be a check. */
export function confirmationFor(action: Action, options: ActionOptions): Confirmation | null {
  const { canCheck, callAmount, callIsAllIn, raise } = options;
  if (action.type === "fold") {
    return canCheck ? { title: "Desistir mesmo?", body: "Você pode passar sem pagar nada.", confirm: "Desistir" } : null;
  }
  const allIn =
    action.type === "all_in" ||
    (action.type === "call" && callIsAllIn) ||
    (action.type === "raise" && raise !== null && action.to >= raise.max);
  if (!allIn) return null;
  // `raise.max` is a total of the street: it says more than a number of chips would.
  const body = action.type === "call" || !raise ? `Você vai pagar ${chips(callAmount)}: todas as suas fichas.` : "Você vai colocar todas as suas fichas.";
  return { title: "All-in?", body, confirm: "All-in" };
}

export const PRE_LABELS: readonly { pre: PreAction; label: string }[] = [
  { pre: "fold", label: "Desistir" },
  { pre: "check_fold", label: "Passar/Desistir" },
  { pre: "call_any", label: "Pagar qualquer" },
];
