import type { SoundCue } from "@party-games/ui";
import { isGameEvent } from "./types";

/** Placeholder: shared synthesized cues until the game has its own recorded sounds. TV only. */
export function soundFor(event: unknown): SoundCue | null {
  if (!isGameEvent(event)) return null;
  switch (event.type) {
    case "round_start":
      return "start";
    case "played":
      if (event.cut) return "match";
      if (event.card.kind === "number") return "card";
      return event.card.kind === "wild" || event.card.kind === "wild4" ? "match" : "whoosh";
    case "blocked":
      return "plim";
    case "swapped":
      return "whoosh";
    case "race":
      return "turn";
    case "drew":
      return event.reason === "choice" ? "tap" : "hit";
    case "called":
      return "point";
    case "denounced":
      return "wrong";
    case "round_end":
      return "scoreboard";
    case "game_over":
      return "win";
    default:
      return null;
  }
}
