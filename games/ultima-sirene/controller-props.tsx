import type { PublicPlayer } from "@party-games/protocol";
import type { Input, PlayerView } from "./types";

/** What every panel of the phone receives. */
export interface PanelProps {
  view: PlayerView;
  me: PublicPlayer;
  players: readonly PublicPlayer[];
  /** "você" for this player. */
  nameOf(playerId: string): string;
  /** Sends and locks the buttons until the view answers. False when ignored (double tap). */
  send(input: Input): boolean;
  locked: boolean;
  /** Shows a short message (why a button is blocked). */
  explain(message: string): void;
}
