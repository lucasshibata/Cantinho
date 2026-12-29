import type { PublicPlayer } from "@party-games/protocol";
import type { Input, PlayerView } from "./types";

/** What every panel of the phone receives. */
export interface PanelProps {
  view: PlayerView;
  me: PublicPlayer;
  players: readonly PublicPlayer[];
  /** "Você" for this player. */
  nameOf(playerId: string): string;
  /** Sends and locks the buttons until the view answers. */
  send(input: Input): void;
  locked: boolean;
  /** Shows a short message (why a button is blocked). */
  explain(message: string): void;
  /** Asks before doing something that costs. */
  confirm(request: ConfirmRequest): void;
}

export interface ConfirmRequest {
  title: string;
  text: string;
  label: string;
  onConfirm(): void;
}
