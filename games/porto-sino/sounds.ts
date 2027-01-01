import type { SoundCue } from "@party-games/ui";
import type { GameEvent } from "./types";

/** Synthesized sounds for now: swap them for recorded clips (`SoundClip`) when there are files. */
export function soundFor(event: GameEvent): SoundCue | null {
  switch (event.type) {
    case "match_start":
      return "start";
    case "declared":
      return event.kind === "coup" ? "hit" : "card";
    case "block":
      return "bounce";
    case "challenge":
      return "roll";
    case "revealed":
      return event.honest ? "match" : "wrong";
    case "lost":
      return "hit";
    case "eliminated":
      return "death";
    case "gained":
    case "stole":
    case "refunded":
      return "coin";
    case "exchanged":
      return "whoosh";
    case "blocked":
      return "wrong";
    case "game_over":
      return "win";
    default:
      return null;
  }
}
