/** Pure decisions of the phone screen (tested in controller-logic.test.ts). */
import type { PlayerView, RaiseName, SuggestionChoice, Team, Variant } from "./types";
import { VARIANT_RULES } from "./constants";

/** How far up (px) a card has to be dragged to be played. */
export const PLAY_DRAG_PX = 70;
/** A press longer than this is a peek, not a tap that selects. */
export const TAP_MAX_MS = 450;
export const TAP_MAX_PX = 10;

/** Released here: does the card go to the table? Mostly upwards and far enough. */
export function isPlayDrag(dx: number, dy: number): boolean {
  return -dy >= PLAY_DRAG_PX && -dy >= Math.abs(dx) * 0.6;
}

export function isTap(dx: number, dy: number, heldMs: number): boolean {
  return Math.hypot(dx, dy) <= TAP_MAX_PX && heldMs <= TAP_MAX_MS;
}

export type ActionPanel = "decide" | "answer" | "suggest" | "turn" | "none";

export function actionPanel(view: PlayerView): ActionPanel {
  if (view.spectator || view.paused) return "none";
  if (view.phase !== "playing" && view.phase !== "decision") return "none";
  if (view.canAnswer) return view.phase === "decision" ? "decide" : "answer";
  if (view.canSuggest) return "suggest";
  if (view.phase === "playing" && (view.canPlay || view.raise)) return "turn";
  return "none";
}

/** What a partner may suggest right now. */
export function suggestChoices(view: PlayerView): SuggestionChoice[] {
  if (view.phase === "decision" || !view.pending) return ["accept", "run"];
  const raises = VARIANT_RULES[view.options.variant].raises;
  const last = raises[raises.length - 1]?.name;
  return view.pending.raise === last ? ["accept", "run"] : ["accept", "raise", "run"];
}

/** The raise that comes after the pending one. */
export function nextRaise(variant: Variant, current: RaiseName): RaiseName | null {
  const raises = VARIANT_RULES[variant].raises;
  return raises[raises.findIndex((r) => r.name === current) + 1]?.name ?? null;
}

export function teamLabel(team: Team, myTeam: Team | null): string {
  if (myTeam === null) return team === 0 ? "Time A" : "Time B";
  return team === myTeam ? "Nós" : "Eles";
}

export interface BuzzMemory {
  turn: string | null;
  truco: string | null;
}

export const BUZZ_TURN = [120, 60, 120];
export const BUZZ_TRUCO = [300, 100, 300, 100, 300];

/**
 * Which pattern to vibrate, if any. `memory` null = first view of this mount (game screen opened
 * or reconnected): only remembers, so nothing buzzes twice.
 */
export function buzzFor(
  memory: BuzzMemory | null,
  view: PlayerView,
): { memory: BuzzMemory; pattern: number[] | null } {
  const mine = view.canPlay || (view.phase === "decision" && view.canAnswer);
  const turn = mine ? `${view.matches}-${view.hand}-${view.turnSeq}` : null;
  const asked = view.pending && view.myTeam !== null && view.pending.byTeam !== view.myTeam;
  const truco = asked && view.pending ? `${view.matches}-${view.hand}-${view.pending.raise}` : null;
  let pattern: number[] | null = null;
  if (memory) {
    if (truco && truco !== memory.truco) pattern = BUZZ_TRUCO;
    else if (turn && turn !== memory.turn) pattern = BUZZ_TURN;
  }
  return { memory: { turn: turn ?? memory?.turn ?? null, truco: truco ?? memory?.truco ?? null }, pattern };
}

/** Changes whenever an input of mine was taken by the server: unlocks the buttons. */
export function inputKey(view: PlayerView): string {
  return `${view.phase}|${view.matches}|${view.hand}|${view.turnSeq}|${view.handSlots.length}|${view.pending?.value ?? 0}`;
}

/** Headline of the pause after a hand, seen from my team. */
export function handResultText(view: PlayerView): { title: string; detail: string } {
  const result = view.result;
  if (!result || result.winnerTeam === null) return { title: "Ninguém pontuou", detail: "Três vazas empatadas." };
  const winner = teamLabel(result.winnerTeam, view.myTeam);
  const loser = teamLabel(result.winnerTeam === 0 ? 1 : 0, view.myTeam);
  const ran = result.reason === "run" || result.reason === "eleven_run";
  const title = `${winner} ${winner === "Nós" ? "levamos" : winner === "Eles" ? "levaram" : "levou"} +${result.points}`;
  if (!ran) return { title, detail: "Ganhou nas vazas." };
  const verb = loser === "Nós" ? "corremos" : loser === "Eles" ? "correram" : "correu";
  return { title, detail: `${loser} ${verb}.` };
}
