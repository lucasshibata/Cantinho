/** Pure helpers of the phone UI (texts and gesture rules), tested in controller-format.test.ts. */
import type { DicePreview } from "./types";

/** Upward drag (px) that counts as a throw by itself. */
export const FLICK_DISTANCE_PX = 40;
/** Smaller drag (px) that still counts if released fast enough. */
export const FLICK_MIN_DISTANCE_PX = 12;
/** Upward speed (px/ms, positive = up) that turns a short drag into a throw. */
export const FLICK_SPEED = 0.8;

/** `dy` is the vertical displacement (negative = up); `speedUp` is the upward speed in px/ms. */
export function isFlick(dy: number, speedUp: number): boolean {
  if (dy <= -FLICK_DISTANCE_PX) return true;
  return dy <= -FLICK_MIN_DISTANCE_PX && speedUp >= FLICK_SPEED;
}

/** Lines of "if you stop now" (pt-BR). Empty effects give a single "nothing happens" line. */
export function previewLines(
  preview: DicePreview,
  nameOf: (id: string) => string,
  /** Name of the spot the roller would enter ("Olimpo", or "Santuário" when the Olimpo is taken). */
  enterSpotName = "Olimpo",
): string[] {
  const lines: string[] = [];
  if (preview.fame > 0) lines.push(`+${preview.fame} Fama`);
  if (preview.heal > 0) lines.push(`cura ${preview.heal}`);
  if (preview.energy > 0) lines.push(`+${preview.energy} Energia`);
  if (preview.damage > 0 && preview.targetIds.length > 0) {
    lines.push(`${preview.damage} de dano em ${preview.targetIds.map(nameOf).join(", ")}`);
  }
  if (preview.wouldEnter) lines.push(`Você entra no ${enterSpotName}`);
  if (lines.length === 0) lines.push("Nada acontece");
  return lines;
}

/** One-line version: "+2 Fama · cura 1 · 2 de dano em Fulano". */
export function previewSummary(preview: DicePreview, nameOf: (id: string) => string): string {
  return previewLines(preview, nameOf).join(" · ");
}

/** Whole seconds left, rounded up ("5"), never negative. */
export function secondsLeft(ms: number): number {
  return Math.max(0, Math.ceil(ms / 1000));
}
