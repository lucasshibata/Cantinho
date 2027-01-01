import type { SoundCue } from "@party-games/ui";
import type { GameEvent, Outcome } from "./types";

/* Provisional synthesized sounds. To use recorded files, return `SoundClip`s from here. */

/** One soft step per space walked. */
export const STEP_CUE: SoundCue = "bounce";

/** Sound of an event. Walking sounds step by step and a stop sounds when its card shows. */
export function eventCue(event: GameEvent): SoundCue | null {
  switch (event.type) {
    case "journey_start":
      return "plim";
    case "award":
      if (event.stage === "suspense") return "roll";
      return event.someone ? "point" : "tap";
    case "final":
      return "win";
    default:
      return null;
  }
}

export function outcomeCue(outcome: Outcome): SoundCue {
  if (outcome.firstToFinish) return "scoreboard";
  if (outcome.part) return "match";
  switch (outcome.kind) {
    case "market":
      return outcome.itemIds.length ? "coin" : "tap";
    case "rice":
      return "coin";
    case "temple":
    case "spring":
      return "plim";
    case "encounter":
      return "turn";
    case "inn":
      return outcome.dishId ? "match" : "tap";
    default:
      return "whoosh";
  }
}
